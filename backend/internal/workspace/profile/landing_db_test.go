package profile

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
)

// Where an organisation opens is its administrator's to choose; a member who
// is not one is refused, and an empty choice goes back to the dashboard.
func TestOnlyAnAdministratorChoosesWhereAnOrganisationOpens(t *testing.T) {
	f := newProfileFixture(t)
	srv := New(f.pool, f.sessions, nil)
	set := func(admin bool, body string) int {
		r := httptest.NewRequest(http.MethodPut, "/api/v1/tenant/landing", strings.NewReader(body))
		r = r.WithContext(auth.WithUserContext(r.Context(), auth.UserClaims{UserID: f.userID, WorkspaceID: f.tenantID, IsAdmin: admin}))
		w := httptest.NewRecorder()
		srv.HandleSetLanding(w, r)
		return w.Code
	}
	landing := func() string {
		var app *string
		if err := f.pool.QueryRow(context.Background(), `SELECT landing_app FROM registry.tenants WHERE id = $1`, f.tenantID).Scan(&app); err != nil {
			t.Fatal(err)
		}
		if app == nil {
			return ""
		}
		return *app
	}

	if code := set(false, `{"app_id":"io.example.crm"}`); code != http.StatusForbidden {
		t.Errorf("a member who is not an administrator answered %d, want 403", code)
	}
	if code := set(true, `{"app_id":"io.example.crm"}`); code != http.StatusOK || landing() != "io.example.crm" {
		t.Errorf("an administrator's choice answered %d and left %q", code, landing())
	}
	if code := set(true, `{"app_id":""}`); code != http.StatusOK || landing() != "" {
		t.Errorf("clearing answered %d and left %q", code, landing())
	}
}
