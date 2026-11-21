package tenants

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"regexp"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"

	"github.com/jackc/pgx/v5"
)

// An organisation's life, from the console.
//
// The shape is §3.A of the plan and the one thing it insists on is that
// nothing is sudden:
//
//	active → suspended        (reversible, one operator, reason recorded)
//	       → deletion pending (two superadmins, then thirty days, reversible)
//	       → deleted          (a sweep, not a button)
//
// There is no hard delete of an organisation in this package, and the console's
// database role holds no DELETE privilege beyond workspace.membership_roles
// (members.go replaces a member's roles) — the sweep runs on the platform
// path, after the grace period, and it is the only thing that removes a row.
// An operator who wants an organisation gone today cannot have it, and that is
// the feature: the mistake this protects against is not malice, it is the
// wrong row selected in a list.

// slugPattern is what an organisation's slug may look like. It ends up in URLs
// and in the OAuth issuer's audience list, so it is deliberately narrow.
var slugPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$`)

// reservedSlug are the words after /org/ that name a screen rather than an organisation
// (frontends/classic/src/shared/org-path.ts ORG_SECTIONS): an organisation's address is /org/<slug>/….
var reservedSlug = map[string]bool{"dashboard": true, "settings": true, "reports": true, "messages": true, "services": true}

var (
	// ErrSlugTaken is a slug another organisation already has.
	ErrSlugTaken = errors.New("that slug is already in use")
	// ErrInvalidSlug is one that could not be.
	ErrInvalidSlug = errors.New("a slug is 3-64 characters of lowercase letters, digits and hyphens")
	// ErrNotSuspended is asking to resume an organisation that is running.
	ErrNotSuspended = errors.New("that organisation is not suspended")
	// ErrNotScheduled is asking to cancel a deletion nobody asked for.
	ErrNotScheduled = errors.New("that organisation is not scheduled for deletion")
	// ErrAlreadyScheduled is deleting an organisation already on its way out.
	// A conflict the console itself recognises, so it is a 409 wherever it
	// surfaces, not only through this screen's table.
	ErrAlreadyScheduled = operator.Conflict("that organisation is already scheduled for deletion")
	// ErrRootTenant is suspending or deleting the developer organisation.
	ErrRootTenant = operator.Conflict("the developer organisation cannot be suspended or deleted")
	// ErrNameRequired and ErrAdminEmailRequired are a form, or a row of a bulk
	// file, missing what an organisation cannot be opened without. Named so
	// their text is known to be written for the operator and may be shown.
	ErrNameRequired       = errors.New("a name is required")
	ErrAdminEmailRequired = errors.New("the first administrator's e-mail address is required")
	// ErrRegistrationRequired, ErrNotInRegister and ErrRegisterNotConfigured
	// are opening an organisation without the one thing it is opened from.
	ErrRegistrationRequired  = errors.New("the organisation's registration number is required")
	ErrNotInRegister         = errors.New("the Gerege register has no organisation with that registration number")
	ErrRegisterNotConfigured = errors.New("the Gerege API Gateway is not connected (gerege.api_key), so no organisation can be opened")
)

// refusals are this screen's own answers, checked before the console's.
var refusals = []operator.Refuse{
	{Err: ErrInvalidSlug, Status: http.StatusBadRequest},
	// A conflict with what is already there, whichever saw it first: the check
	// before the insert or the unique constraint under it (insertTenant).
	{Err: ErrSlugTaken, Status: http.StatusConflict},
	{Err: ErrNotSuspended, Status: http.StatusBadRequest},
	{Err: ErrNotScheduled, Status: http.StatusBadRequest},
	{Err: ErrUnknownEnforcement, Status: http.StatusBadRequest},
	{Err: ErrUnknownApp, Status: http.StatusBadRequest},
	{Err: ErrUnknownRole, Status: http.StatusBadRequest},
	{Err: ErrNameRequired, Status: http.StatusBadRequest},
	{Err: ErrAdminEmailRequired, Status: http.StatusBadRequest},
	{Err: ErrRegistrationRequired, Status: http.StatusBadRequest},
	{Err: ErrNotInRegister, Status: http.StatusBadRequest},
	{Err: ErrRegisterNotConfigured, Status: http.StatusServiceUnavailable},
	{Err: ErrPersonNotVerified, Status: http.StatusBadRequest},
	{Err: ErrNotAPerson, Status: http.StatusBadRequest},
	{Err: ErrAlreadyMember, Status: http.StatusConflict},
	{Err: ErrLastAdministrator, Status: http.StatusConflict},
	{Err: ErrRootRole, Status: http.StatusForbidden},
}

// Suspend closes an organisation. Signing in stops working, every API call is
// refused, and the data is untouched.
func (s *Service) Suspend(ctx context.Context, sess operator.Session, tenantID, reason string) error {
	before, err := s.op.StateOf(ctx, tenantID)
	if err != nil {
		return err
	}
	if before.Root {
		return ErrRootTenant
	}
	// After the transaction either way: a rollback leaves the platform's cache
	// holding what is still true, and a needless invalidation costs one query.
	defer s.changed(tenantID)
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.suspend",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     reason,
		Before:     before,
		After:      map[string]any{"suspended": true, "reason": reason},
	}, func(ctx context.Context, tx pgx.Tx) error {
		if _, err := tx.Exec(ctx,
			`UPDATE registry.tenants SET suspended_at = NOW(), suspension_reason = $2 WHERE id = $1::uuid`,
			tenantID, reason); err != nil {
			return fmt.Errorf("suspend the organisation: %w", err)
		}
		// The sessions people are holding right now. Without this, suspension
		// would only stop the next sign-in, and everybody already signed in
		// would keep working until their session expired hours later.
		if _, err := tx.Exec(ctx,
			`UPDATE workspace.sessions SET revoked_at = NOW()
			  WHERE tenant_id = $1::uuid AND revoked_at IS NULL AND expires_at > NOW()`,
			tenantID); err != nil {
			return fmt.Errorf("end the organisation's sessions: %w", err)
		}
		return nil
	})
}

// Resume reopens a suspended organisation.
func (s *Service) Resume(ctx context.Context, sess operator.Session, tenantID, reason string) error {
	before, err := s.op.StateOf(ctx, tenantID)
	if err != nil {
		return err
	}
	if before.SuspendedAt == nil {
		return ErrNotSuspended
	}
	defer s.changed(tenantID)
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.resume",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     reason,
		Before:     before,
		After:      map[string]any{"suspended": false},
	}, func(ctx context.Context, tx pgx.Tx) error {
		_, err := tx.Exec(ctx,
			`UPDATE registry.tenants SET suspended_at = NULL, suspension_reason = '' WHERE id = $1::uuid`,
			tenantID)
		return err
	})
}
