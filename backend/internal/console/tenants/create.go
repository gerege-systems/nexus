package tenants

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/support"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/platform/geregecore"

	"github.com/jackc/pgx/v5"
)

// NewTenant is what the console was asked to create.
//
// An organisation is opened from its registration number and nothing else:
// the name, the legal name and the slug come from the Gerege API Gateway's
// register (api.gerege.mn), never from a form. Typed details are how a
// deployment ends up with a name that does not match the one on the invoice.
type NewTenant struct {
	RegistrationNumber string `json:"registration_number"`
	// Apps are catalogue slugs, installed in the order given. A bundle — the
	// "trade" or "government office" template of §3.A — is a list the console
	// sends, not a concept the backend needs to know.
	Apps []string `json:"apps"`
	// AllowedApps is the apps the organisation may have (apps.go). Absent or
	// null is every app, today's and any the catalogue gains; a list — even an
	// empty one — is exactly those. Apps outside it are not installed.
	AllowedApps *[]string `json:"allowed_apps"`
	// AdminUserID is the person who will run it, chosen from those this
	// platform has already watched prove who they are with e-ID. Preferred over
	// AdminEmail: an address is typed and a choice is not, and somebody who has
	// signed in already needs no invitation to find their way back.
	AdminUserID string `json:"admin_user_id"`
	// AdminEmail is the same person when nobody has met them yet. They receive
	// an invitation rather than a password: a password an operator chose is a
	// password an operator knows.
	AdminEmail string `json:"admin_email"`
	AdminName  string `json:"admin_name"`
	Reason     string `json:"reason"`
}

// CreatedTenant reports what happened, including the parts that did not.
type CreatedTenant struct {
	ID   string `json:"id"`
	Slug string `json:"slug"`
	Name string `json:"name"`
	// Installed and Failed are separate because installing five apps is five
	// independent acts. An organisation created with four of the five apps its
	// operator asked for is a fact they need on the screen, not a failure that
	// throws the organisation away.
	Installed []string `json:"installed"`
	Failed    []string `json:"failed"`
	// Invited says whether the first administrator was actually sent
	// something. False on a deployment with no mail configured — the account
	// exists and the operator has to reach them another way.
	Invited bool `json:"invited"`
	// InviteError explains a false Invited to the operator looking at the
	// screen, rather than only to the log.
	InviteError string `json:"invite_error,omitempty"`
	// AdminExisted is true when the administrator was chosen rather than
	// invited: no mail was sent because none was needed.
	AdminExisted bool `json:"admin_existed,omitempty"`
	// SetPasswordURL is where the invited administrator types the mailed code:
	// the verification service's mail carries no link, so the operator passes
	// this on. Empty unless Invited.
	SetPasswordURL string `json:"set_password_url,omitempty"`
}

// CreateTenant opens an organisation.
//
// The organisation, its profile, its administrator's account and their
// membership are one transaction with the audit row. The apps are installed
// after it, through the platform's own installer — the same code path the
// store endpoint uses, with its dependency resolution and its compiled-module
// check — because writing app_installations rows here would let the console
// create an organisation whose apps have no Go module behind them.
func (s *Service) CreateTenant(ctx context.Context, sess operator.Session, params NewTenant) (CreatedTenant, error) {
	if strings.TrimSpace(params.RegistrationNumber) == "" {
		return CreatedTenant{}, ErrRegistrationRequired
	}
	org, err := s.FindOrganisation(ctx, params.RegistrationNumber)
	switch {
	case errors.Is(err, geregecore.ErrNotFound):
		return CreatedTenant{}, ErrNotInRegister
	case errors.Is(err, geregecore.ErrNotConfigured):
		return CreatedTenant{}, ErrRegisterNotConfigured
	case err != nil:
		return CreatedTenant{}, err
	}
	name := strings.TrimSpace(org.Name)
	slug := strings.ToLower(strings.TrimSpace(org.SuggestedSlug))
	adminEmail := strings.ToLower(strings.TrimSpace(params.AdminEmail))
	adminName := strings.TrimSpace(params.AdminName)

	// A chosen person answers both fields, and answers them with what this
	// platform already holds rather than with what somebody typed into a
	// dialog. The identity is required rather than merely looked up: choosing
	// from the verified list is the point, and an id for an account that never
	// signed in with e-ID has come from somewhere else.
	if chosen := strings.TrimSpace(params.AdminUserID); chosen != "" {
		person, err := s.verifiedPerson(ctx, chosen)
		if err != nil {
			return CreatedTenant{}, err
		}
		adminEmail, adminName = person.Email, person.Name
	}

	switch {
	case name == "":
		return CreatedTenant{}, ErrNameRequired
	case !slugPattern.MatchString(slug) || reservedSlug[slug]:
		return CreatedTenant{}, ErrInvalidSlug
	case adminEmail == "" || !strings.Contains(adminEmail, "@"):
		return CreatedTenant{}, ErrAdminEmailRequired
	}

	var allowed []string
	if params.AllowedApps != nil {
		var err error
		if allowed, err = normaliseAllowed(s.catalogApps(config.SupportedLocales[0]), *params.AllowedApps); err != nil {
			return CreatedTenant{}, err
		}
	}

	created := CreatedTenant{Slug: slug, Name: name}
	var adminUserID string
	err = s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.create",
		TargetType: "tenant",
		Reason:     params.Reason,
		After: map[string]any{
			"name": name, "slug": slug, "registration_number": org.RegistrationNumber,
			"admin_email": adminEmail, "apps": params.Apps,
			"allowed_apps": allowedForAudit(params.AllowedApps != nil, allowed),
		},
	}, func(ctx context.Context, tx pgx.Tx) error {
		// The fast path. Two requests arriving together both pass it; the
		// unique constraint decides, and insertTenant answers the same way.
		var taken bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE slug = $1)`, slug).
			Scan(&taken); err != nil {
			return fmt.Errorf("check the slug: %w", err)
		}
		if taken {
			return ErrSlugTaken
		}

		var err error
		if created.ID, err = insertTenant(ctx, tx, slug, name, org.LegalName, org.RegistrationNumber); err != nil {
			return err
		}
		adminUserID, err = ensureAdmin(ctx, tx, created.ID, adminEmail, adminName, "")
		if err != nil {
			return err
		}
		// Before the apps below are installed: the installer asks this row.
		if params.AllowedApps != nil {
			return writeAppAccess(ctx, tx, created.ID, false, allowed, sess.Email)
		}
		return nil
	})
	if err != nil {
		return CreatedTenant{}, err
	}

	// A replica that looked the slug up before it existed may hold the miss.
	s.changed(created.ID)

	// Everything below is outside the transaction, and each part reports
	// itself. The organisation exists either way; what varies is how complete
	// it is, and the operator is told which parts landed.
	created.Installed, created.Failed = s.installApps(ctx, created.ID, adminUserID, params.Apps)

	// Somebody chosen from the verified list has an account and a way into it
	// already; an invitation would be a second door for a person standing in
	// front of the first one.
	if strings.TrimSpace(params.AdminUserID) != "" {
		created.AdminExisted = true
		return created, nil
	}

	if err := s.support.Invite(ctx, created.ID, adminUserID, adminEmail, name, sess); err != nil {
		// The operator sees a sentence, not the error: its text can quote the
		// mail provider or the database. The log below carries the detail.
		created.InviteError = inviteFailure(err)
		slog.Warn("control plane: the first administrator could not be invited",
			"tenant_id", created.ID, "error", err)
	} else {
		created.Invited = true
		created.SetPasswordURL = support.SetPasswordURL()
	}

	return created, nil
}

// inviteFailure explains a false Invited. A deployment with no mail is the one
// cause the operator can act on from here; every other failure reads the same,
// with the detail in the log beside it.
func inviteFailure(err error) string {
	if errors.Is(err, support.ErrMailNotConfigured) {
		return err.Error()
	}
	return "the invitation could not be sent; send a password link from the person's page instead"
}

// ensureAdmin gives the organisation its first person and makes them its
// administrator.
//
// The account is created without a usable password — a random one nobody
// keeps — because the way in is the invitation. An operator who could set the
// first password would be an operator who could sign in as the customer, which
// is exactly what impersonation exists to make deliberate and visible.
//
// passwordHash is empty for exactly that reason on every call from the console.
// The one caller that passes one is the first-boot bootstrap, where there is no
// operator to distrust and no mail to invite anybody with: see bootstrap.go.
//
// An address that already belongs to somebody is reused rather than refused:
// one person administering two organisations is ordinary, and their existing
// password is not touched.
func ensureAdmin(ctx context.Context, tx pgx.Tx, tenantID, email, name, passwordHash string) (string, error) {
	if name == "" {
		name = email
	}
	// A hash the caller chose (the bootstrap command's) is a password the
	// person knows; an unusable one is not, and the profile lets them set
	// their first without asking for a current one (migration 00122).
	chosen := passwordHash != ""
	if passwordHash == "" {
		var err error
		if passwordHash, err = support.UnusablePassword(); err != nil {
			return "", err
		}
	}

	// Insert-or-select rather than an upsert, in all three of the statements
	// below, and the reason is the database's rather than Go's: the console's
	// role holds INSERT on these tables and UPDATE on almost none of their
	// columns (migrations 00050 and 00051). An `ON CONFLICT DO UPDATE` asks
	// for UPDATE even when the conflict never happens, so the natural way to
	// write this is refused by PostgreSQL — which is the grant working, not a
	// problem with it. The conflict is a real case here: 00008's trigger
	// creates an `admin` role the moment the organisation row lands.
	userID, err := insertOrSelect(ctx, tx,
		`INSERT INTO registry.users (email, password_hash, name, is_admin, password_set_at)
		 VALUES ($1, $2, $3, FALSE, CASE WHEN $4::boolean THEN NOW() END) ON CONFLICT (email) DO NOTHING
		 RETURNING id::text`,
		`SELECT id::text FROM registry.users WHERE email = $1`,
		[]any{email, passwordHash, name, chosen}, []any{email})
	if err != nil {
		return "", fmt.Errorf("create the administrator's account: %w", err)
	}

	membershipID, err := insertOrSelect(ctx, tx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)
		 ON CONFLICT (tenant_id, user_id) DO NOTHING RETURNING id::text`,
		`SELECT id::text FROM workspace.memberships WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
		[]any{tenantID, userID}, []any{tenantID, userID})
	if err != nil {
		return "", fmt.Errorf("add the administrator to the organisation: %w", err)
	}

	roleID, err := insertOrSelect(ctx, tx,
		`INSERT INTO workspace.roles (tenant_id, code, name) VALUES ($1::uuid, 'admin', 'Tenant Admin')
		 ON CONFLICT (tenant_id, code) DO NOTHING RETURNING id::text`,
		`SELECT id::text FROM workspace.roles WHERE tenant_id = $1::uuid AND code = 'admin'`,
		[]any{tenantID}, []any{tenantID})
	if err != nil {
		return "", fmt.Errorf("create the administrator role: %w", err)
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES ($1::uuid, $2::uuid)
		 ON CONFLICT DO NOTHING`, membershipID, roleID); err != nil {
		return "", fmt.Errorf("grant the administrator role: %w", err)
	}
	return userID, nil
}

// insertOrSelect runs an insert that may find the row already there, and
// returns the id either way.
//
// Two statements in one transaction rather than an upsert. See the note in
// ensureAdmin for why the upsert is not available to this role, and note that
// the pair is safe here for the ordinary reason: they are in the caller's
// transaction, and the unique constraint is what decides the race.
func insertOrSelect(ctx context.Context, tx pgx.Tx, insert, selectExisting string,
	insertArgs, selectArgs []any,
) (string, error) {
	var id string
	err := tx.QueryRow(ctx, insert, insertArgs...).Scan(&id)
	if err == nil {
		return id, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return "", err
	}
	// No rows from the insert means the conflict clause swallowed it, so the
	// row belongs to somebody else's earlier statement — or to a trigger.
	if err := tx.QueryRow(ctx, selectExisting, selectArgs...).Scan(&id); err != nil {
		return "", err
	}
	return id, nil
}

// installApps asks the platform to install each app and reports both lists.
//
// It runs on the platform path rather than as the operator role (the request's
// context carries AsOperator, so it is stepped off explicitly), and the
// distinction is worth being precise about: this is not the console writing to
// a tenant's tables, it is the console asking the platform to do the same
// thing a tenant's own administrator does from the store. The installer opens
// its own transaction, resolves dependencies and records an installation event
// — none of which the console should be reimplementing with its own grants.
func (s *Service) installApps(ctx context.Context, tenantID, userID string, apps []string) (installed, failed []string) {
	installed, failed = []string{}, []string{}
	if s.installer == nil {
		return installed, apps
	}
	for _, slug := range apps {
		slug = strings.TrimSpace(slug)
		if slug == "" {
			continue
		}
		// context.WithoutCancel: the browser hanging up half way through must
		// not leave an organisation with three of its five apps.
		if err := s.installer.InstallAppForTenant(dbguard.OnPlatformPath(context.WithoutCancel(ctx)), tenantID, slug, userID); err != nil {
			slog.Warn("control plane: could not install an app for a new organisation",
				"tenant_id", tenantID, "app", slug, "error", err)
			failed = append(failed, slug)
			continue
		}
		installed = append(installed, slug)
	}
	return installed, failed
}
