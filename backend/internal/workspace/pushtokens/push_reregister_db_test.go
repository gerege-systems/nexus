package pushtokens

import (
	"context"
	"encoding/base64"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/jackc/pgx/v5/pgxpool"
)

// A phone keeps its push token when its person switches organisation. The
// token is unique platform-wide, and under row-level security the row the
// first organisation holds is invisible to the second, so the upsert's
// conflicting row could not be updated and every such registration answered
// 503. registry_push_token (00144) moves it, on the session's own binding.
func TestAPushTokenFollowsItsPersonToAnotherOrganisation(t *testing.T) {
	plain, first, userID := pushFixture(t)
	cfg, err := pgxpool.ParseConfig(plain.Config().ConnString())
	if err != nil {
		t.Fatal(err)
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	ctx := context.Background()
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	probeCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := guard.Probe(probeCtx, pool); err != nil {
		t.Fatalf("probe: %v", err)
	}
	if !guard.Enabled() {
		testutil.Skip(t, "the test database carries no row-level security policies")
	}
	var second string
	if err := plain.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ('push-'||$1, 'Push') RETURNING id::text`,
		fmt.Sprint(time.Now().UnixNano())).Scan(&second); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, second)
	})

	t.Setenv("PUSH_TOKEN_ENCRYPTION_KEY", base64.StdEncoding.EncodeToString(make([]byte, 32)))
	h := New(pool)
	token := "push-follows-" + userID
	register := func(tenantID string) int {
		r := httptest.NewRequest(http.MethodPost, "/api/v1/push-tokens",
			strings.NewReader(`{"provider":"apns","token":"`+token+`"}`))
		c := nexus.WithWorkspaceID(r.Context(), tenantID)
		r = r.WithContext(auth.WithUserContext(c, auth.UserClaims{UserID: userID, WorkspaceID: tenantID}))
		w := httptest.NewRecorder()
		h.HandleRegisterPushToken(w, r)
		return w.Code
	}
	if code := register(first); code != http.StatusNoContent {
		t.Fatalf("the first registration answered %d", code)
	}
	if code := register(second); code != http.StatusNoContent {
		t.Fatalf("re-registering the same token in another organisation answered %d", code)
	}
	var holder string
	if err := plain.QueryRow(ctx, `SELECT tenant_id::text FROM workspace.push_tokens WHERE user_id = $1::uuid`, userID).Scan(&holder); err != nil {
		t.Fatal(err)
	}
	if holder != second {
		t.Errorf("the token is held by %s, want the organisation it was last registered in", holder)
	}
}
