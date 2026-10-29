package pushtokens

import (
	"context"
	"encoding/base64"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/jackc/pgx/v5/pgxpool"
)

func pushFixture(t *testing.T) (pool *pgxpool.Pool, tenantID, userID string) {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	audit.UseDatabase(pool)
	t.Cleanup(func() { audit.UseDatabase(nil) })
	stamp := time.Now().UnixNano()
	if err := pool.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		fmt.Sprintf("pushreg-%d", stamp)).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, tenantID)
	})
	if err := pool.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Admin') RETURNING id::text`,
		fmt.Sprintf("pushreg-%d@example.mn", stamp)).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1::uuid`, userID)
	})
	return pool, tenantID, userID
}

func audited(t *testing.T, pool *pgxpool.Pool, tenantID, action string) bool {
	t.Helper()
	var n int
	if err := pool.QueryRow(context.Background(),
		`SELECT count(*) FROM workspace.audit_events WHERE tenant_id = $1::uuid AND action = $2`, tenantID, action).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n > 0
}

// A push token is registered for the organisation a session acts in. A
// session in none answers 409 saying so, rather than a 503 from a NOT NULL
// column; a session in one registers and leaves an audit row.
func TestPushRegistration(t *testing.T) {
	pool, tenantID, userID := pushFixture(t)
	key := make([]byte, 32)
	t.Setenv("PUSH_TOKEN_ENCRYPTION_KEY", base64.StdEncoding.EncodeToString(key))
	h := New(pool)
	register := func(claims auth.UserClaims) int {
		r := httptest.NewRequest(http.MethodPost, "/api/v1/push-tokens",
			strings.NewReader(`{"provider":"fcm","token":"`+claims.UserID+claims.WorkspaceID+`"}`))
		ctx := r.Context()
		if claims.WorkspaceID != "" {
			ctx = nexus.WithWorkspaceID(ctx, claims.WorkspaceID)
		}
		r = r.WithContext(auth.WithUserContext(ctx, claims))
		w := httptest.NewRecorder()
		h.HandleRegisterPushToken(w, r)
		return w.Code
	}
	if code := register(auth.UserClaims{UserID: userID}); code != http.StatusConflict {
		t.Errorf("a person-scope push registration answered %d", code)
	}
	if code := register(auth.UserClaims{UserID: userID, WorkspaceID: tenantID}); code != http.StatusNoContent {
		t.Fatalf("a push registration answered %d", code)
	}
	if !audited(t, pool, tenantID, "push_token.registered") {
		t.Error("a push token was registered and no audit row says so")
	}
}
