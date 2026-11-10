package tenants

import (
	"context"
	"net/http"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

// The developer organisation's first admin.
//
// Migration 00195 builds the developer organisation into every deployment, so
// there is no «create the first organisation» step: there is a first admin to
// name. The console asks for it the moment an operator first signs in — while
// the organisation has no active admin — by reading the e-ID QR code then and
// there: whoever approves it becomes a platform person (the same Provision as
// people.handleEID) and the organisation's admin (GrantRootAdmin). It rides on
// the operator's own session and capability; no other token.

// rootAdminNeeded reports whether the developer organisation has no active admin yet.
func (s *Service) rootAdminNeeded(ctx context.Context) (bool, error) {
	var needed bool
	err := s.db.QueryRow(operator.Scoped(ctx),
		`SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE root)
		    AND NOT EXISTS (
		        SELECT 1 FROM registry.tenants t
		          JOIN workspace.memberships m ON m.tenant_id = t.id AND m.active
		          JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		          JOIN workspace.roles r ON r.id = mr.role_id AND r.code = 'admin'
		         WHERE t.root)`).Scan(&needed)
	return needed, err
}

func (s *Service) handleRootAdminNeeded(w http.ResponseWriter, r *http.Request) {
	needed, err := s.rootAdminNeeded(r.Context())
	if err != nil {
		operator.Fail(w, err, "could not read the developer organisation")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"needed": needed})
}

// handleRootAdmin finishes the e-ID session this browser started on the
// console's door and makes the approver the developer organisation's admin.
func (s *Service) handleRootAdmin(w http.ResponseWriter, r *http.Request) {
	sess, ok := operator.SessionFrom(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	// The first admin only: once the organisation has one, more are added on its page.
	if needed, err := s.rootAdminNeeded(r.Context()); err != nil {
		operator.Fail(w, err, "could not read the developer organisation")
		return
	} else if !needed {
		httpx.Error(w, http.StatusConflict, "the developer organisation already has an admin")
		return
	}
	result, ok := s.op.ProveEID(w, r)
	if !ok {
		return
	}
	if result.Provision == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "this e-ID cannot be made a platform person here")
		return
	}
	userID, err := result.Provision(r.Context())
	if err != nil {
		operator.Fail(w, err, "could not name the first admin")
		return
	}
	if err := GrantRootAdmin(r.Context(), s.db, userID); err != nil {
		operator.Fail(w, err, "could not name the first admin")
		return
	}
	if err := s.op.Record(r.Context(), sess, operator.Change{
		Action: "tenant.root_admin.eid", TargetType: "user", TargetID: userID,
		After: map[string]any{"name": result.Name},
	}, nil); err != nil {
		operator.Fail(w, err, "could not name the first admin")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"state": "COMPLETE", "user_id": userID, "name": result.Name})
}
