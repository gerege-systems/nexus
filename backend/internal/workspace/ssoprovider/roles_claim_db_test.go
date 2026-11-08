package ssoprovider

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"
)

// The `roles` scope, and the one claim on it that grants real authority.
//
// Grafana is told `platform_admin && 'GrafanaAdmin' || 'Viewer'`, so whatever
// this claim says is who owns the monitoring stack. What makes it worth a test
// of its own is that "an admin" and "the admin" look identical from inside a
// single organisation: every tenant on a deployment has an `admin` role, and if
// this claim were true for all of them then anybody who could get an
// organisation created here would become a server administrator of Grafana.

func withRolesScope(c *Client) {
	c.Scopes = append(c.Scopes, "roles")
}

func TestRolesClaimNamesTheDeploymentsFirstAdministrator(t *testing.T) {
	f := newFixture(t, withRolesScope)
	ctx := context.Background()
	makeTenantAdmin(t, f)

	// The developer organisation every deployment is built with (migration
	// 00195), not whichever happens to be oldest.
	var founding string
	if err := f.pool.QueryRow(ctx, `SELECT id::text FROM registry.tenants WHERE root`).Scan(&founding); err != nil {
		t.Fatalf("the root tenant: %v", err)
	}

	t.Run("the founder is the platform admin from any workspace", func(t *testing.T) {
		// The founding organisation, with the fixture's person as its admin —
		// but the token below is issued for the fixture's *other* organisation.
		// The claim is about the person, so it must be true anyway. It was not:
		// the first version compared the token's tenant against the founding
		// one, and the founder signing in from their personal workspace, which
		// is where a session often starts, was silently not an administrator.
		makeAdminOf(t, f, founding)
		t.Cleanup(func() { removeAdminOf(t, f, founding) })

		claims := verifyIDToken(t, f, idTokenWithRoles(t, f))
		if claims["platform_admin"] != true {
			t.Errorf("platform_admin is %v for the founding organisation's admin",
				claims["platform_admin"])
		}
	})

	t.Run("an admin of a later organisation is not the platform admin", func(t *testing.T) {
		claims := verifyIDToken(t, f, idTokenWithRoles(t, f))

		if roles := stringsOf(claims["roles"]); !slices.Contains(roles, "admin") {
			t.Errorf("roles claim is %v, expected it to contain \"admin\"", claims["roles"])
		}
		if claims["platform_admin"] != false {
			t.Errorf("platform_admin is %v for an organisation that is not the first one",
				claims["platform_admin"])
		}
	})

	t.Run("the oldest organisation is not the root for being oldest", func(t *testing.T) {
		if _, err := f.pool.Exec(ctx,
			`UPDATE registry.tenants SET created_at = '1960-01-01T00:00:00Z' WHERE id = $1::uuid`,
			f.tenantID); err != nil {
			t.Fatalf("backdate the organisation: %v", err)
		}
		claims := verifyIDToken(t, f, idTokenWithRoles(t, f))
		if claims["platform_admin"] != false {
			t.Errorf("platform_admin is %v for an organisation that is merely the oldest",
				claims["platform_admin"])
		}
	})
}

// userinfo has to answer the same thing as the id_token. Grafana reads whichever
// it can: the two disagreeing would make an operator an administrator or not
// depending on which endpoint won a race.
func TestUserInfoCarriesTheSameRoles(t *testing.T) {
	f := newFixture(t, withRolesScope)
	makeTenantAdmin(t, f)

	accessToken, _ := exchangeForTokens(t, f, "openid profile email roles")

	req := httptest.NewRequest(http.MethodGet, "/oauth2/userinfo", nil)
	req.Header.Set("Authorization", "Bearer "+accessToken)
	rec := httptest.NewRecorder()
	f.provider.HandleUserInfo(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("userinfo returned %d: %s", rec.Code, rec.Body.String())
	}

	var info map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &info)
	if roles := stringsOf(info["roles"]); !slices.Contains(roles, "admin") {
		t.Errorf("userinfo roles is %v, expected it to contain \"admin\"", info["roles"])
	}
	if _, present := info["platform_admin"]; !present {
		t.Error("userinfo carried no platform_admin claim")
	}
}

// Without the scope, neither claim appears at all. A relying party that was
// never granted this must not be able to read the org chart out of a token it
// asked for something else with.
func TestRolesAreAbsentWithoutTheScope(t *testing.T) {
	f := newFixture(t)
	makeTenantAdmin(t, f)

	claims := verifyIDToken(t, f, idTokenWithRoles(t, f, "openid profile email"))
	if _, present := claims["roles"]; present {
		t.Errorf("roles leaked into a token that was not granted the scope: %v", claims["roles"])
	}
	if _, present := claims["platform_admin"]; present {
		t.Error("platform_admin leaked into a token that was not granted the roles scope")
	}
}

// helpers

// makeTenantAdmin gives the fixture's user the `admin` role in the fixture's
// organisation — the three rows tenants.ensureAdmin writes for the first
// account on a deployment.
func makeTenantAdmin(t *testing.T, f *fixture) {
	t.Helper()
	makeAdminOf(t, f, f.tenantID)
}

// makeAdminOf gives the fixture's user the `admin` role in any organisation.
func makeAdminOf(t *testing.T, f *fixture, tenantID string) {
	t.Helper()
	ctx := context.Background()

	var membershipID string
	if err := f.pool.QueryRow(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)
		 ON CONFLICT (tenant_id, user_id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id
		 RETURNING id::text`, tenantID, f.userID).Scan(&membershipID); err != nil {
		t.Fatalf("membership: %v", err)
	}

	var roleID string
	if err := f.pool.QueryRow(ctx,
		`INSERT INTO workspace.roles (tenant_id, code, name) VALUES ($1::uuid, 'admin', 'Tenant Admin')
		 ON CONFLICT (tenant_id, code) DO UPDATE SET name = EXCLUDED.name
		 RETURNING id::text`, tenantID).Scan(&roleID); err != nil {
		t.Fatalf("role: %v", err)
	}

	if _, err := f.pool.Exec(ctx,
		`INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES ($1::uuid, $2::uuid)
		 ON CONFLICT DO NOTHING`, membershipID, roleID); err != nil {
		t.Fatalf("grant: %v", err)
	}
}

// removeAdminOf undoes it, so the subtest that follows sees the person as an
// ordinary member again.
func removeAdminOf(t *testing.T, f *fixture, tenantID string) {
	t.Helper()
	if _, err := f.pool.Exec(context.Background(),
		`DELETE FROM workspace.membership_roles mr
		  USING workspace.memberships m, workspace.roles r
		  WHERE mr.membership_id = m.id AND mr.role_id = r.id
		    AND m.tenant_id = $1::uuid AND m.user_id = $2::uuid AND r.code = 'admin'`,
		tenantID, f.userID); err != nil {
		t.Fatalf("revoke: %v", err)
	}
}

// idTokenWithRoles runs one authorization-code exchange asking for the given
// scopes, defaulting to the set Grafana asks for.
func idTokenWithRoles(t *testing.T, f *fixture, scope ...string) string {
	t.Helper()
	requested := "openid profile email roles"
	if len(scope) > 0 {
		requested = scope[0]
	}
	_, idToken := exchangeForTokens(t, f, requested)
	return idToken
}

func stringsOf(claim any) []string {
	raw, ok := claim.([]any)
	if !ok {
		return nil
	}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		if s, ok := item.(string); ok {
			out = append(out, s)
		}
	}
	return out
}
