package access

import (
	"log/slog"
	"net/http"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
)

// maxOverviewRows bounds each list the access screen reads. An organisation
// with more roles or members than this is told so by `*_truncated` rather than
// handed a response the size of its whole directory; the screen writes one row
// at a time, so a truncated list hides rows but can never revoke them.
const maxOverviewRows = 500

// adminSetLockSQL serialises the changes to who holds which role in one
// organisation ($1), until the transaction ends. The key is spelled the
// same in console/tenants/members.go — the two planes do not import each
// other — so a demotion here and one from the console wait for each other.
const adminSetLockSQL = `SELECT pg_advisory_xact_lock(hashtextextended('access.admins:' || $1::uuid::text, 0))`

type accessRole struct {
	ID          string   `json:"id"`
	Code        string   `json:"code"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Active      bool     `json:"active"`
	System      bool     `json:"system"`
	Permissions []string `json:"permissions"`
}

type accessPermission struct {
	Code        string `json:"code"`
	Name        string `json:"name"`
	Description string `json:"description"`
	App         string `json:"app"`
	// RootOnly is the organisation's root's alone; the screen shows it and
	// cannot hand it out.
	RootOnly bool `json:"root_only"`
}

type accessMember struct {
	MembershipID string   `json:"membership_id"`
	UserID       string   `json:"user_id"`
	Name         string   `json:"name"`
	Email        string   `json:"email"`
	IsAdmin      bool     `json:"is_admin"`
	Roles        []string `json:"roles"`
}

func (h *Handlers) HandleAccessOverview(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}

	rows, err := h.db.Query(r.Context(), `
		SELECT r.id::text,r.code,r.name,r.description,r.active,r.is_system,
		       COALESCE(array_agg(p.code ORDER BY p.code) FILTER (WHERE p.code IS NOT NULL),'{}')
		FROM workspace.roles r
		LEFT JOIN workspace.role_permissions rp ON rp.role_id=r.id
		LEFT JOIN registry.permissions p ON p.id=rp.permission_id
		WHERE r.tenant_id=$1 GROUP BY r.id ORDER BY r.is_system DESC,r.name LIMIT $2`, tenantID, maxOverviewRows+1)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to load roles")
		return
	}
	// A stream that fails partway through leaves rows.Next() returning false —
	// exactly like a clean end. CollectRows reports it, so the screen never
	// renders a short list as if it were the whole one, and the administrator
	// never saves that truncated view back, silently revoking whatever fell off
	// the end.
	roles, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (accessRole, error) {
		var v accessRole
		err := row.Scan(&v.ID, &v.Code, &v.Name, &v.Description, &v.Active, &v.System, &v.Permissions)
		return v, err
	})
	if err != nil {
		httpx.ServerError(w, r, err, "failed to read roles")
		return
	}

	rows, err = h.db.Query(r.Context(), `SELECT code,name,description,split_part(code,'.',1),root_only FROM registry.permissions ORDER BY split_part(code,'.',1),code`)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to load permissions")
		return
	}
	permissions, err := pgx.CollectRows(rows, pgx.RowToStructByPos[accessPermission])
	if err != nil {
		httpx.ServerError(w, r, err, "failed to read permissions")
		return
	}

	rows, err = h.db.Query(r.Context(), `
		SELECT m.id::text,u.id::text,u.name,u.email,
		       `+auth.HoldsAdminSQL+`,
		       COALESCE(array_agg(r.id::text ORDER BY r.name) FILTER (WHERE r.id IS NOT NULL),'{}')
		FROM workspace.memberships m JOIN registry.users u ON u.id=m.user_id
		LEFT JOIN workspace.membership_roles mr ON mr.membership_id=m.id
		LEFT JOIN workspace.roles r ON r.id=mr.role_id AND r.tenant_id=m.tenant_id
		WHERE m.tenant_id=$1 GROUP BY m.id,u.id ORDER BY u.name,u.email LIMIT $2`, tenantID, maxOverviewRows+1)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to load members")
		return
	}
	members, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (accessMember, error) {
		var v accessMember
		err := row.Scan(&v.MembershipID, &v.UserID, &v.Name, &v.Email, &v.IsAdmin, &v.Roles)
		return v, err
	})
	if err != nil {
		httpx.ServerError(w, r, err, "failed to read members")
		return
	}

	rolesTruncated := len(roles) > maxOverviewRows
	if rolesTruncated {
		roles = roles[:maxOverviewRows]
	}
	membersTruncated := len(members) > maxOverviewRows
	if membersTruncated {
		members = members[:maxOverviewRows]
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"roles": roles, "permissions": permissions, "members": members,
		"roles_truncated": rolesTruncated, "members_truncated": membersTruncated,
	})
}

func (h *Handlers) HandleSetMembershipRoles(w http.ResponseWriter, r *http.Request) {
	tenantID, _ := nexus.WorkspaceID(r.Context())
	claims, _ := auth.UserFromContext(r.Context())
	id := chi.URLParam(r, "id")
	var req struct {
		Roles []string `json:"roles"`
	}
	if httpx.DecodeLimited(r, &req, 1<<16) != nil {
		httpx.Error(w, 400, "invalid role assignment payload")
		return
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.ServerError(w, r, err, "failed to start role assignment")
		return
	}
	defer func() { _ = tx.Rollback(r.Context()) }()
	var exists bool
	if tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM workspace.memberships WHERE id=$1 AND tenant_id=$2)`, id, tenantID).Scan(&exists) != nil || !exists {
		httpx.Error(w, 404, "membership not found")
		return
	}
	// One change to an organisation's role assignments at a time, held to the
	// commit and taken before anything below is read: two changes cannot each
	// count the other's administrator as the one who remains. The console
	// takes the same lock (console/tenants/members.go).
	//
	// Lock order, the same on both planes: this lock first, the organisation's
	// registry.tenants row second — here that is the key writeAccessChange's
	// row takes on it below, in the console a FOR UPDATE. Nothing above this
	// line may lock the tenant row.
	if _, err = tx.Exec(r.Context(), adminSetLockSQL, tenantID); err != nil {
		httpx.ServerError(w, r, err, "failed to start role assignment")
		return
	}
	seen := map[string]bool{}
	clean := []string{}
	for _, v := range req.Roles {
		if !seen[v] {
			seen[v] = true
			clean = append(clean, v)
		}
	}
	var valid int
	if len(clean) > 0 {
		_ = tx.QueryRow(r.Context(), `SELECT count(*) FROM workspace.roles WHERE tenant_id=$1 AND active AND id=ANY($2)`, tenantID, clean).Scan(&valid)
		if valid != len(clean) {
			httpx.Error(w, 400, "one or more roles are invalid or inactive")
			return
		}
	}
	before, err := collectStrings(r.Context(), tx, `SELECT role_id::text FROM workspace.membership_roles WHERE membership_id=$1 ORDER BY role_id`, id)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to read the current role assignment")
		return
	}
	// Root is the founder's, set by founding the organisation; nobody assigns
	// or removes it here. Handing it to someone else is a transfer of the
	// organisation, which this screen does not do (out of scope for now).
	var rootChanges bool
	if err = tx.QueryRow(r.Context(), `
		SELECT EXISTS(SELECT 1 FROM workspace.membership_roles mr JOIN workspace.roles r ON r.id=mr.role_id WHERE mr.membership_id=$1 AND r.code=$4)
		    <> EXISTS(SELECT 1 FROM workspace.roles r WHERE r.id=ANY($2) AND r.tenant_id=$3 AND r.code=$4)`,
		id, clean, tenantID, nexus.RoleRoot).Scan(&rootChanges); err != nil {
		httpx.ServerError(w, r, err, "failed to validate the root assignment")
		return
	}
	if rootChanges {
		httpx.Error(w, http.StatusForbidden, "the root role belongs to the director who founded the organisation and cannot be assigned or removed")
		return
	}
	// The admin role is the root's to hand out and take back (root_admins.go):
	// an administrator who is not root changes nobody's, the root's included.
	var adminChanges, callerIsRoot bool
	if err = tx.QueryRow(r.Context(), `
		SELECT EXISTS(SELECT 1 FROM workspace.membership_roles mr JOIN workspace.roles r ON r.id=mr.role_id WHERE mr.membership_id=$1 AND r.code='admin')
		    <> EXISTS(SELECT 1 FROM workspace.roles r WHERE r.id=ANY($2) AND r.tenant_id=$3 AND r.code='admin'),
		       EXISTS(SELECT 1 FROM workspace.memberships m
		                JOIN workspace.membership_roles mr ON mr.membership_id=m.id
		                JOIN workspace.roles ro ON ro.id=mr.role_id AND ro.tenant_id=m.tenant_id
		               WHERE m.tenant_id=$3 AND m.user_id=$4 AND m.active AND ro.code=$5)`,
		id, clean, tenantID, claims.UserID, nexus.RoleRoot).Scan(&adminChanges, &callerIsRoot); err != nil {
		httpx.ServerError(w, r, err, "failed to validate administrator assignment")
		return
	}
	if adminChanges && !callerIsRoot {
		httpx.Error(w, http.StatusForbidden, "forbidden: only the organisation's root may do this")
		return
	}
	var removedAdmin bool
	if err = tx.QueryRow(r.Context(), `
		SELECT EXISTS(SELECT 1 FROM workspace.membership_roles mr JOIN workspace.roles r ON r.id=mr.role_id WHERE mr.membership_id=$1 AND r.code='admin')
		   AND NOT EXISTS(SELECT 1 FROM workspace.roles r WHERE r.id=ANY($2) AND r.tenant_id=$3 AND r.code='admin')`, id, clean, tenantID).Scan(&removedAdmin); err != nil {
		httpx.ServerError(w, r, err, "failed to validate administrator assignment")
		return
	}
	if removedAdmin {
		// Somebody else who can still act as one: an active membership holding
		// the active admin role. A deactivated administrator cannot sign in to
		// the organisation, so they are not who it is left with.
		var otherAdmin bool
		if err = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM workspace.memberships m WHERE m.tenant_id=$1 AND m.active AND m.id<>$2 AND `+auth.HoldsAdminSQL+`)`, tenantID, id).Scan(&otherAdmin); err != nil {
			httpx.ServerError(w, r, err, "failed to validate administrators")
			return
		}
		if !otherAdmin {
			httpx.Error(w, http.StatusConflict, "the tenant must keep at least one administrator")
			return
		}
	}
	if _, err = tx.Exec(r.Context(), `DELETE FROM workspace.membership_roles WHERE membership_id=$1`, id); err == nil && len(clean) > 0 {
		_, err = tx.Exec(r.Context(), `INSERT INTO workspace.membership_roles(membership_id,role_id) SELECT $1,id FROM workspace.roles WHERE tenant_id=$2 AND active AND id=ANY($3)`, id, tenantID, clean)
	}
	if err == nil {
		err = writeAccessChange(r.Context(), tx, tenantID, claims.UserID, "membership.roles", "membership", id, before, clean)
	}
	if err == nil {
		err = tx.Commit(r.Context())
	}
	if err != nil {
		slog.Error("access: could not assign roles", "error", err, "tenant_id", tenantID, "membership_id", id)
		httpx.Error(w, 500, "failed to assign roles")
		return
	}
	h.afterAccessChange(r, claims.UserID, "membership.roles", "membership", id)
	httpx.JSON(w, 200, map[string]string{"status": "updated"})
}
