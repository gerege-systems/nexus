/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * What the organisation legally is, and what the person using it prefers.
 *
 * Both used to live in the organisation app, and neither belonged there. An app
 * is installed per tenant and an administrator can remove it; these two are
 * read by things that have no opinion about which apps a tenant has:
 *
 *	the control plane names an organisation when it creates or suspends one;
 *	an SSO consent screen shows whose account the caller is about to hand over;
 *	every document and invoice prints the registered name and address.
 *
 * A tenant whose only installed app has been removed still has a legal name, and
 * a person with no apps at all still has a language. So the legal profile is a
 * property of the tenant and the preference is a property of the person, and
 * both are served here — on the platform path, behind authentication and
 * nothing else. What stays an app is the part that really is one: departments
 * and the people in them (the organisation app, which no longer lives in this
 * repository).
 */

package profile

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"reflect"
	"regexp"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/joinform"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/jackc/pgx/v5/pgconn"
)

// TenantProfile is what the tenant is, as opposed to what it is called.
//
// The name on the sidebar is in `tenants`; everything here is the version a
// document, an invoice or a government request has to carry — a legal name, a
// registration number, an address somebody could deliver to.
type TenantProfile struct {
	TenantID           string `json:"tenant_id"`
	Slug               string `json:"slug"`
	Name               string `json:"name"`
	LegalName          string `json:"legal_name"`
	RegistrationNumber string `json:"registration_number"`
	TaxNumber          string `json:"tax_number"`
	CountryCode        string `json:"country_code"`
	Province           string `json:"province"`
	District           string `json:"district"`
	Khoroo             string `json:"khoroo"`
	// The deepest of the three picked from the statistics office's list: MNS 5641, 2 digits an
	// aimag, 4 a soum, 6 a bag (migration 00205).
	AdminUnitCode string `json:"admin_unit_code"`
	AddressLine   string `json:"address_line"`
	PostalCode    string `json:"postal_code"`
	Phone         string `json:"phone"`
	Email         string `json:"email"`
	Website       string `json:"website"`
	LogoURL       string `json:"logo_url"`
	Timezone      string `json:"timezone"`
	Locale        string `json:"locale"`
	Currency      string `json:"currency"`
	// The organisation this one is a subsidiary of, if any. It is a statement
	// about the world and not a grant: see migration 00036. A branch or an
	// office is a department, not this.
	ParentTenantID string `json:"parent_tenant_id,omitempty"`
	ParentName     string `json:"parent_name,omitempty"`
	// How somebody who is not a member gets in: "on_request" (they ask, an
	// administrator answers), "open" (they join at the moment of asking) or
	// "closed" (nobody asks: not listed, the door shut; migration 00175).
	// Migration 00104. It sits on the organisation rather than in the
	// platform's settings because it is this organisation's decision and two
	// organisations on one deployment may answer differently.
	JoinPolicy string `json:"join_policy"`
	// What a person is asked beside what e-ID says when they join through the
	// organisation's door (/join/<slug>, its QR). Migration 00153.
	JoinFields []joinform.Field `json:"join_fields"`
}

// The two answers an organisation can give. Named here as well as in the
// database's CHECK because a handler that refuses early says which values are
// allowed, and a column constraint reached through a 500 says nothing.
const (
	JoinOnRequest = "on_request"
	JoinOpen      = "open"
	JoinClosed    = "closed"
)

// EmailUnverifiedCode refuses an organisation email that was not proven by a code.
const EmailUnverifiedCode = "email_unverified"

// EIDVouchedCode refuses a hand edit of what e-ID vouched for at founding.
const EIDVouchedCode = "eid_vouched"

// An MNS 5641 administrative unit: an aimag, a soum or a bag; empty clears it.
var adminUnitCode = regexp.MustCompile(`^([0-9]{2}){0,3}$`)

const tenantProfileColumns = `SELECT t.id::text, t.slug, t.name,
	p.legal_name, p.registration_number, p.tax_number, p.country_code,
	p.province, p.district, p.khoroo, p.admin_unit_code, p.address_line, p.postal_code,
	p.phone, p.email, p.website, p.logo_url, p.timezone, p.locale, p.currency,
	COALESCE(p.parent_tenant_id::text, ''), COALESCE(parent.name, ''), t.join_policy, t.join_fields
	FROM registry.tenants t
	JOIN workspace.tenant_profiles p ON p.tenant_id = t.id
	LEFT JOIN registry.tenants parent ON parent.id = p.parent_tenant_id
	WHERE t.id = $1`

// HandleGetTenantProfile answers for any member of the organisation. It used to
// require the organisation app's read permission, which every role held anyway
// — and the name it returns is already on the sidebar of every screen.
func (h *Handlers) HandleGetTenantProfile(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}

	var o TenantProfile
	var joinFields []byte
	err := h.db.QueryRow(r.Context(), tenantProfileColumns, tenantID).Scan(
		&o.TenantID, &o.Slug, &o.Name, &o.LegalName, &o.RegistrationNumber, &o.TaxNumber,
		&o.CountryCode, &o.Province, &o.District, &o.Khoroo, &o.AdminUnitCode, &o.AddressLine, &o.PostalCode,
		&o.Phone, &o.Email, &o.Website, &o.LogoURL, &o.Timezone, &o.Locale, &o.Currency,
		&o.ParentTenantID, &o.ParentName, &o.JoinPolicy, &joinFields)
	o.JoinFields = joinform.Parse(joinFields)
	if err != nil {
		// The profile row is created with the tenant and by the migration, so
		// its absence is a broken invariant rather than a missing page.
		slog.Error("tenant: could not read the profile", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not load the organisation")
		return
	}
	httpx.JSON(w, http.StatusOK, o)
}

// HandleUpdateTenantProfile is mounted behind requireAdmin.
//
// It was behind the organisation app's manage permission, which the manager role
// also held. Tightening it to the tenant administrator is deliberate: the fields
// here are the organisation's legal identity, they print on documents and a
// signature names the organisation by them, and this is now a
// platform setting rather than a screen inside an app somebody chose to install.
func (h *Handlers) HandleUpdateTenantProfile(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}

	var body struct {
		Name               *string           `json:"name"`
		LegalName          *string           `json:"legal_name"`
		RegistrationNumber *string           `json:"registration_number"`
		TaxNumber          *string           `json:"tax_number"`
		CountryCode        *string           `json:"country_code"`
		Province           *string           `json:"province"`
		District           *string           `json:"district"`
		Khoroo             *string           `json:"khoroo"`
		AdminUnitCode      *string           `json:"admin_unit_code"`
		AddressLine        *string           `json:"address_line"`
		PostalCode         *string           `json:"postal_code"`
		Phone              *string           `json:"phone"`
		Email              *string           `json:"email"`
		Website            *string           `json:"website"`
		LogoURL            *string           `json:"logo_url"`
		Timezone           *string           `json:"timezone"`
		Locale             *string           `json:"locale"`
		Currency           *string           `json:"currency"`
		ParentTenantID     *string           `json:"parent_tenant_id"`
		JoinPolicy         *string           `json:"join_policy"`
		JoinFields         *[]joinform.Field `json:"join_fields"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	// Both are rendered as links and images on screens other people open, so a
	// javascript: or data: address here would be a stored script. Empty clears
	// the field; anything else must be an absolute http(s) address.
	for _, field := range []struct {
		name  string
		value *string
	}{{"website", body.Website}, {"logo_url", body.LogoURL}} {
		if field.value == nil {
			continue
		}
		trimmed := strings.TrimSpace(*field.value)
		*field.value = trimmed
		if trimmed != "" && !nexusWebURL(trimmed) {
			httpx.Error(w, http.StatusBadRequest, field.name+" must be an http or https address")
			return
		}
	}

	// An organisation founded through e-ID has its legal name and register from the state register
	// (person/found.go, migration 00205 marks them vouched for): they are not typed over by hand. The
	// register sync (core_sync.go) is the way they change.
	if anyNonBlank(body.LegalName, body.RegistrationNumber) {
		var vouched bool
		if err := h.db.QueryRow(r.Context(),
			`SELECT t.founded_by IS NOT NULL AND NOT t.sandbox
			        AND (($2::text IS NOT NULL AND btrim($2) <> p.legal_name) OR ($3::text IS NOT NULL AND btrim($3) <> p.registration_number))
			   FROM registry.tenants t JOIN workspace.tenant_profiles p ON p.tenant_id = t.id WHERE t.id = $1`,
			tenantID, body.LegalName, body.RegistrationNumber).Scan(&vouched); err != nil {
			slog.Error("tenant: could not read how the organisation was founded", "error", err, "tenant_id", tenantID)
			httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
			return
		}
		if vouched {
			httpx.ErrorCode(w, http.StatusConflict, EIDVouchedCode, "the legal name and register come from the state register through e-ID")
			return
		}
	}

	// The organisation's email is proven by a code first (POST /verify/send, /verify/check with
	// purpose org_email, frontend features/profile-detail/org-email): an address nobody here can
	// read is not one partners should write to. Clearing it, or sending the one it has, needs nothing.
	if body.Email != nil {
		address := strings.ToLower(strings.TrimSpace(*body.Email))
		*body.Email = address
		if address != "" {
			var proven bool
			if err := h.db.QueryRow(r.Context(),
				`SELECT EXISTS (SELECT 1 FROM workspace.tenant_profiles WHERE tenant_id = $1 AND lower(email) = $2)
				     OR EXISTS (SELECT 1 FROM workspace.email_verifications
				                 WHERE tenant_id = $1 AND lower(email) = $2 AND status = 'VERIFIED'
				                   AND verified_at > now() - interval '1 hour')`,
				tenantID, address).Scan(&proven); err != nil {
				slog.Error("tenant: could not read the email's verification", "error", err, "tenant_id", tenantID)
				httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
				return
			}
			if !proven {
				httpx.ErrorCode(w, http.StatusConflict, EmailUnverifiedCode, "verify the organisation's email with a code first")
				return
			}
		}
	}

	if body.AdminUnitCode != nil && !adminUnitCode.MatchString(*body.AdminUnitCode) {
		httpx.Error(w, http.StatusBadRequest, "admin_unit_code must be 2, 4 or 6 digits, or empty")
		return
	}

	// Pointers rather than values, so a form that sends three fields changes
	// three fields. A struct of plain strings would blank everything the caller
	// happened not to mention — which is how a registration number disappears
	// because somebody edited a phone number.
	// The parent is settled before anything is written, because two of its
	// three refusals are about other tenants and one of them has to look
	// outside this one — which is not something to do half way through a
	// transaction that has already changed the profile.
	var parent *string
	if body.ParentTenantID != nil {
		resolved, ok := h.resolveParentTenant(w, r, tenantID, strings.TrimSpace(*body.ParentTenantID))
		if !ok {
			return
		}
		parent = resolved
	}

	// A sandbox (migration 00164) never carries a legal identity: it is a
	// person's test organisation, and a register on it would be the one thing
	// that let it pass for a company — KYB and the organisation signature both
	// start from the register. The trigger refuses it too; this says it in a
	// code the screen can explain.
	if anyNonBlank(body.LegalName, body.RegistrationNumber, body.TaxNumber) {
		var sandbox bool
		if err := h.db.QueryRow(r.Context(),
			`SELECT sandbox FROM registry.tenants WHERE id = $1`, tenantID).Scan(&sandbox); err != nil {
			slog.Error("tenant: could not read whether the organisation is a sandbox", "error", err, "tenant_id", tenantID)
			httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
			return
		}
		if sandbox {
			httpx.ErrorCode(w, http.StatusConflict, SandboxTenantCode, errSandboxIdentity)
			return
		}
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.ServerError(w, r, err, "could not save the organisation")
		return
	}
	defer func() { _ = tx.Rollback(r.Context()) }()

	if body.Name != nil {
		if strings.TrimSpace(*body.Name) == "" {
			httpx.Error(w, http.StatusBadRequest, "an organisation needs a name")
			return
		}
		if _, err := tx.Exec(r.Context(),
			`UPDATE registry.tenants SET name = $1 WHERE id = $2`, strings.TrimSpace(*body.Name), tenantID); err != nil {
			slog.Error("tenant: could not rename the organisation", "error", err, "tenant_id", tenantID)
			httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
			return
		}
	}

	// Refused here rather than left to the column's CHECK: a value this
	// endpoint does not know is somebody's typo or an older client, and both
	// deserve a sentence naming what is allowed instead of a 500 carrying a
	// constraint name.
	if body.JoinPolicy != nil {
		policy := strings.TrimSpace(*body.JoinPolicy)
		if policy != JoinOnRequest && policy != JoinOpen && policy != JoinClosed {
			httpx.Error(w, http.StatusBadRequest, "join_policy must be on_request, open or closed")
			return
		}
		if _, err := tx.Exec(r.Context(),
			`UPDATE registry.tenants SET join_policy = $1 WHERE id = $2`, policy, tenantID); err != nil {
			slog.Error("tenant: could not set the join policy", "error", err, "tenant_id", tenantID)
			httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
			return
		}
	}

	if body.JoinFields != nil {
		fields, err := joinform.Normalize(*body.JoinFields)
		if err != nil {
			httpx.Error(w, http.StatusBadRequest, err.Error())
			return
		}
		raw, _ := json.Marshal(fields)
		if _, err := tx.Exec(r.Context(),
			`UPDATE registry.tenants SET join_fields = $1::jsonb WHERE id = $2`, string(raw), tenantID); err != nil {
			slog.Error("tenant: could not set the join form", "error", err, "tenant_id", tenantID)
			httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
			return
		}
	}

	if body.ParentTenantID != nil {
		if _, err := tx.Exec(r.Context(),
			`UPDATE workspace.tenant_profiles SET parent_tenant_id = $2::uuid, updated_at = NOW()
			 WHERE tenant_id = $1`, tenantID, parent); err != nil {
			slog.Error("tenant: could not set the parent organisation", "error", err, "tenant_id", tenantID)
			httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
			return
		}
	}

	if _, err := tx.Exec(r.Context(),
		`UPDATE workspace.tenant_profiles SET
		     legal_name          = COALESCE($2, legal_name),
		     registration_number = COALESCE($3, registration_number),
		     tax_number          = COALESCE($4, tax_number),
		     country_code        = COALESCE($5, country_code),
		     province            = COALESCE($6, province),
		     district            = COALESCE($7, district),
		     khoroo              = COALESCE($8, khoroo),
		     address_line        = COALESCE($9, address_line),
		     postal_code         = COALESCE($10, postal_code),
		     phone               = COALESCE($11, phone),
		     email               = COALESCE($12, email),
		     website             = COALESCE($13, website),
		     logo_url            = COALESCE($14, logo_url),
		     timezone            = COALESCE($15, timezone),
		     locale              = COALESCE($16, locale),
		     currency            = COALESCE($17, currency),
		     admin_unit_code     = COALESCE($18, admin_unit_code),
		     updated_at          = NOW()
		 WHERE tenant_id = $1`,
		tenantID, body.LegalName, body.RegistrationNumber, body.TaxNumber, body.CountryCode,
		body.Province, body.District, body.Khoroo, body.AddressLine, body.PostalCode,
		body.Phone, body.Email, body.Website, body.LogoURL, body.Timezone, body.Locale,
		body.Currency, body.AdminUnitCode); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Hint == SandboxTenantCode {
			httpx.ErrorCode(w, http.StatusConflict, SandboxTenantCode, errSandboxIdentity)
			return
		}
		slog.Error("tenant: could not save the profile", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
		return
	}

	if err := tx.Commit(r.Context()); err != nil {
		httpx.ServerError(w, r, err, "could not save the organisation")
		return
	}
	actor, _ := auth.UserFromContext(r.Context())
	audit.Record(r.Context(), tenantID, actor.UserID, "tenant.profile_updated", "tenant_profile",
		map[string]any{"fields": sentFields(body)})
	h.HandleGetTenantProfile(w, r)
}

// SandboxTenantCode refuses a legal identity on a sandbox organisation.
const SandboxTenantCode = "sandbox_tenant"

const errSandboxIdentity = "a sandbox organisation has no legal name, registration number or tax number; open your real organisation to go live"

// anyNonBlank reports whether any of the fields was sent with something in it.
func anyNonBlank(fields ...*string) bool {
	for _, f := range fields {
		if f != nil && strings.TrimSpace(*f) != "" {
			return true
		}
	}
	return false
}

// sentFields names the fields a partial update carried (the non-nil pointers),
// by their JSON names: what the audit row says was changed.
func sentFields(body any) []string {
	v := reflect.ValueOf(body)
	fields := make([]string, 0, v.NumField())
	for i := 0; i < v.NumField(); i++ {
		if !v.Field(i).IsNil() {
			fields = append(fields, v.Type().Field(i).Tag.Get("json"))
		}
	}
	return fields
}

// resolveParentTenant decides whether this organisation may be recorded as a
// subsidiary of the one named, and answers the caller itself when it may not.
//
// Three refusals, and each is a different kind of wrong:
//
//	itself — the schema refuses that one too, but saying so in words beats a
//	  constraint violation surfacing as "could not save the organisation";
//
//	a chain that comes back round — A under B under A. The schema cannot see
//	  this; a CHECK constrains one row and this is a walk. Left in, every
//	  reader that follows the chain hangs;
//
//	an organisation the caller has nothing to do with. Anyone could otherwise
//	  declare their company a subsidiary of a ministry, and the claim would
//	  print on documents. Membership of the parent is the smallest honest
//	  proof of a relationship this platform can check, and it is the same
//	  proof the tenant switcher already trusts.
func (h *Handlers) resolveParentTenant(w http.ResponseWriter, r *http.Request, tenantID, parentID string) (*string, bool) {
	if parentID == "" {
		return nil, true // "no parent" is a value, not an omission
	}
	if parentID == tenantID {
		httpx.Error(w, http.StatusBadRequest, "an organisation cannot be a subsidiary of itself")
		return nil, false
	}
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return nil, false
	}

	// Crossing tenants is the point here, so the tenant binding comes off for
	// these two reads — the same thing the tenant switcher does, and for the
	// same reason: under this tenant's policies, another tenant's rows are not
	// visible at all, and the answer would always be "no such organisation".
	ctx := nexus.WithoutWorkspace(r.Context())

	var member bool
	if err := h.db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM workspace.memberships
		                 WHERE tenant_id = $1::uuid AND user_id = $2 AND active)`,
		parentID, claims.UserID).Scan(&member); err != nil {
		slog.Error("tenant: could not check the parent organisation", "error", err, "parent", parentID)
		httpx.Error(w, http.StatusInternalServerError, "could not check that organisation")
		return nil, false
	}
	if !member {
		// Deliberately the same answer whether the organisation does not exist
		// or the caller simply does not belong to it. Which of the two it is
		// would itself be an answer about somebody else's organisation.
		httpx.Error(w, http.StatusBadRequest,
			"you can only record an organisation you belong to as the parent")
		return nil, false
	}

	// Walk up from the proposed parent, in one statement. Meeting ourselves
	// means the link would close a loop. The bound is a guard against a cycle
	// that already exists in the data rather than a limit on how deep a group
	// may be: thirty-two organisations are looked at, as the loop this replaced
	// did with a query for each.
	var loops bool
	if err := h.db.QueryRow(ctx, `
		WITH RECURSIVE chain (id, depth) AS (
		    SELECT $1::uuid, 1
		    UNION ALL
		    SELECT p.parent_tenant_id, c.depth + 1
		      FROM chain c
		      JOIN workspace.tenant_profiles p ON p.tenant_id = c.id
		     WHERE p.parent_tenant_id IS NOT NULL AND c.depth < 32
		)
		SELECT EXISTS (SELECT 1 FROM chain WHERE id = $2::uuid)`,
		parentID, tenantID).Scan(&loops); err != nil {
		slog.Error("tenant: could not walk the organisation chain", "error", err, "from", parentID)
		httpx.Error(w, http.StatusInternalServerError, "could not check that organisation")
		return nil, false
	}
	if loops {
		httpx.Error(w, http.StatusConflict,
			"that organisation is already below this one; the two would report to each other")
		return nil, false
	}

	return &parentID, true
}

// Preferences are the person's own, and follow them between organisations.
type Preferences struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Phone    string `json:"phone"`
	Locale   string `json:"locale"`
	Timezone string `json:"timezone"`
	// What the organisation would use if the person expresses no preference.
	// Sent alongside so a screen can say "Mongolian (organisation default)"
	// rather than showing an empty selector.
	OrganisationLocale   string `json:"organisation_locale"`
	OrganisationTimezone string `json:"organisation_timezone"`
}

func (h *Handlers) HandleGetPreferences(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}

	// The person's own, so a session in no workspace has them too; only the
	// organisation's defaults need one, and they are empty without it.
	var workspace any
	if claims.WorkspaceID != "" {
		workspace = claims.WorkspaceID
	}
	var p Preferences
	if err := h.db.QueryRow(r.Context(),
		`SELECT u.name, u.email, u.phone, u.locale, u.timezone,
		        COALESCE(tp.locale, ''), COALESCE(tp.timezone, '')
		   FROM registry.users u
		   LEFT JOIN workspace.tenant_profiles tp ON tp.tenant_id = $2::uuid
		  WHERE u.id = $1`, claims.UserID, workspace).
		Scan(&p.Name, &p.Email, &p.Phone, &p.Locale, &p.Timezone,
			&p.OrganisationLocale, &p.OrganisationTimezone); err != nil {
		slog.Error("tenant: could not read preferences", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "could not load your preferences")
		return
	}
	httpx.JSON(w, http.StatusOK, p)
}

func (h *Handlers) HandleUpdatePreferences(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}

	var body struct {
		Name     *string `json:"name"`
		Phone    *string `json:"phone"`
		Locale   *string `json:"locale"`
		Timezone *string `json:"timezone"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<14)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	if body.Name != nil && strings.TrimSpace(*body.Name) == "" {
		httpx.Error(w, http.StatusBadRequest, "a name cannot be empty")
		return
	}
	// The email is deliberately not editable here. It is the login and the
	// address a verification link goes to, so changing it is a proof-of-address
	// flow rather than a text field — see emailverify.
	if _, err := h.db.Exec(r.Context(),
		`UPDATE registry.users SET
		     name     = COALESCE($2, name),
		     phone    = COALESCE($3, phone),
		     locale   = COALESCE($4, locale),
		     timezone = COALESCE($5, timezone)
		 WHERE id = $1`,
		claims.UserID, body.Name, body.Phone, body.Locale, body.Timezone); err != nil {
		slog.Error("tenant: could not save preferences", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "could not save your preferences")
		return
	}
	h.HandleGetPreferences(w, r)
}

// nexusWebURL reports whether raw is an absolute http(s) URL with a host and no
// credentials — the only kind of address this profile stores for a link or an
// image.
func nexusWebURL(raw string) bool {
	if len(raw) > 2048 {
		return false
	}
	parsed, err := url.Parse(raw)
	if err != nil || parsed.Host == "" || parsed.User != nil {
		return false
	}
	return parsed.Scheme == "http" || parsed.Scheme == "https"
}
