package profile

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
)

// The organisation's legal identity prints on documents; changing it by hand
// or from the register leaves an audit row naming who did it.
func TestOrganisationProfileChangesAreAudited(t *testing.T) {
	f := newProfileFixture(t)
	audit.UseDatabase(f.pool)
	t.Cleanup(func() { audit.UseDatabase(nil) })

	core := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"reg_no":"1234567","name":"Бүртгэлийн нэр ХХК"}`))
	}))
	t.Cleanup(core.Close)
	t.Setenv("GEREGE_CORE_URL", core.URL)
	t.Setenv("GEREGE_CORE_TOKEN", "test-token")
	srv := New(f.pool, f.sessions, nil)
	f.router.Post("/api/v1/tenant/profile/sync-core", srv.HandleSyncTenantProfileFromCore)

	if res := f.do(t, http.MethodPut, "/api/v1/tenant/profile", `{"registration_number":"1234567"}`); res.Code != http.StatusOK {
		t.Fatalf("edit answered %d: %s", res.Code, res.Body)
	}
	if res := f.do(t, http.MethodPost, "/api/v1/tenant/profile/sync-core", ""); res.Code != http.StatusOK {
		t.Fatalf("sync answered %d: %s", res.Code, res.Body)
	}
	for _, action := range []string{"tenant.profile_updated", "tenant.profile_synced_from_core"} {
		var n int
		if err := f.pool.QueryRow(context.Background(),
			`SELECT count(*) FROM workspace.audit_events WHERE tenant_id = $1::uuid AND action = $2 AND user_id = $3`,
			f.tenantID, action, f.userID).Scan(&n); err != nil {
			t.Fatal(err)
		}
		if n == 0 {
			t.Errorf("no %s audit row", action)
		}
	}
}
