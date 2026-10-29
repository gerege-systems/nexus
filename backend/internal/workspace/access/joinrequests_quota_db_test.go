package access

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
)

// An organisation at its hard limit refuses the join in words the
// administrator can act on — 409, not the 500 "failed to decide" it was.
func TestAcceptingPastAHardLimitIsAConflict(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	userID, orgID, requestID := asker(t, pool)
	if _, err := pool.Exec(ctx,
		`INSERT INTO registry.tenant_quotas (tenant_id, max_users, enforcement) VALUES ($1::uuid, 0, 'hard')`,
		orgID); err != nil {
		t.Fatal(err)
	}

	r := httptest.NewRequest(http.MethodPost, "/join-requests/"+requestID+"/decide", strings.NewReader(`{"accept":true}`))
	rc := chi.NewRouteContext()
	rc.URLParams.Add("id", requestID)
	r = r.WithContext(context.WithValue(
		auth.WithUserContext(ctx, auth.UserClaims{UserID: userID, WorkspaceID: orgID}),
		chi.RouteCtxKey, rc))
	w := httptest.NewRecorder()
	handlersFor(pool).HandleDecideJoinRequest(w, r)

	if w.Code != http.StatusConflict {
		t.Fatalf("a hard-limit refusal answered %d: %s", w.Code, w.Body)
	}
	var member bool
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM workspace.memberships WHERE tenant_id=$1::uuid AND user_id=$2::uuid)`,
		orgID, userID).Scan(&member); err != nil {
		t.Fatal(err)
	}
	if member {
		t.Error("the refused join still wrote a membership")
	}
}
