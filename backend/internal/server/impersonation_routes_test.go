package server

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// What an operator acting as somebody may not do, asked of the real router.
//
// Each of these changes who the person is or outlives the impersonation: a
// password, a linked identity, a grant to an application, a device that may
// notify them, their sessions elsewhere, or the organisations the session
// reaches. The guard is one middleware per route (auth.RefuseImpersonated), and
// a route that loses it in a refactor answers something other than 403 here.
var impersonationRefused = []string{
	"/api/v1/profile/password",
	"/api/v1/profile/identities/unlink",
	"/api/v1/profile/identities/eid",
	"/api/v1/auth/logout-all",
	"/api/v1/auth/tenants/active",
	"/api/v1/auth/switch-tenant",
	"/api/v1/push-tokens",
	"/api/v1/oauth2/consent",
}

// Reads that are the person's own business at the e-ID CA rather than the
// organisation's: their children, devices and certificates.
var impersonationRefusedReads = []string{
	"/api/v1/profile/eid/summary",
}

func TestAnImpersonatedSessionIsRefusedWhatChangesThePerson(t *testing.T) {
	router := routerUnderTest(t)
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, testutil.DSN(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)

	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var tenantID, userID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.tenants (name, slug) VALUES ($1,$1) RETURNING id::text`,
		"imptest-"+suffix).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, tenantID)
	})
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x','t') RETURNING id::text`,
		"imptest-"+suffix+"@example.mn").Scan(&userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, userID)
	})
	if _, err := pool.Exec(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1,$2)`, tenantID, userID); err != nil {
		t.Fatal(err)
	}
	token, err := auth.NewSessionToken()
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx,
		`INSERT INTO workspace.sessions (token_hash, user_id, tenant_id, auth_method, user_agent, ip_address,
		                                 expires_at, impersonated_by)
		 VALUES ($1, $2::uuid, $3::uuid, 'impersonation', 'test', '127.0.0.1', NOW() + interval '30 minutes', $4::uuid)`,
		auth.HashSessionToken(token), userID, tenantID, uuid.NewString()); err != nil {
		t.Fatal(err)
	}

	for _, path := range impersonationRefused {
		req := httptest.NewRequest(http.MethodPost, path, strings.NewReader("{}"))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		router.(http.Handler).ServeHTTP(rec, req)
		if rec.Code != http.StatusForbidden {
			t.Errorf("POST %s answered %d to an impersonated session, want 403 (body %q)",
				path, rec.Code, rec.Body.String())
		}
	}
	for _, path := range impersonationRefusedReads {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		router.(http.Handler).ServeHTTP(rec, req)
		if rec.Code != http.StatusForbidden {
			t.Errorf("GET %s answered %d to an impersonated session, want 403 (body %q)",
				path, rec.Code, rec.Body.String())
		}
	}
}
