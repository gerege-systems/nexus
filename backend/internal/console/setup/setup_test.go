/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package setup

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
)

func complete(t *testing.T, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/setup/complete", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	New(nil, Probes{}).handleComplete(rec, req)
	return rec
}

// The two passwords are compared before anything touches the database.
func TestTheLastStepRefusesPasswordsThatDiffer(t *testing.T) {
	rec := complete(t, `{"name":"A","email":"a@b.mn","password":"a-long-password","confirm_password":"another-password"}`)
	if rec.Code != http.StatusBadRequest {
		t.Errorf("answered %d %s, want 400", rec.Code, rec.Body.String())
	}
}

// Every step asks for the setup token: none, a wrong one, or any at all
// before the wizard is armed is refused; the armed one goes through; and once
// setup completes (disarm) the same token opens nothing.
func TestTheStepsAskForTheSetupToken(t *testing.T) {
	wizard := New(nil, Probes{})
	reached := 0
	step := wizard.requireToken(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		reached++
		w.WriteHeader(http.StatusNoContent)
	}))
	ask := func(token string) int {
		t.Helper()
		req := httptest.NewRequest(http.MethodPost, "/api/platform/v1/setup/enrol", strings.NewReader(`{}`))
		if token != "" {
			req.Header.Set(TokenHeader, token)
		}
		rec := httptest.NewRecorder()
		step.ServeHTTP(rec, req)
		if rec.Code == http.StatusForbidden && !strings.Contains(rec.Body.String(), `"code":"setup_token"`) {
			t.Errorf("a refusal without its code: %s", rec.Body.String())
		}
		return rec.Code
	}

	if code := ask(""); code != http.StatusForbidden {
		t.Errorf("an unarmed wizard with no token answered %d, want 403", code)
	}
	wizard.arm("the-right-token")
	for _, token := range []string{"", "the-wrong-token", "the-right-token-", "the-right-toke"} {
		if code := ask(token); code != http.StatusForbidden {
			t.Errorf("token %q answered %d, want 403", token, code)
		}
	}
	if reached != 0 {
		t.Fatalf("a refused request reached the step %d times", reached)
	}
	if code := ask("the-right-token"); code != http.StatusNoContent || reached != 1 {
		t.Errorf("the right token answered %d (reached %d), want the step", code, reached)
	}
	wizard.disarm()
	if code := ask("the-right-token"); code != http.StatusForbidden || reached != 1 {
		t.Errorf("after setup the old token answered %d, want 403", code)
	}
}

// The wizard ends on the console's own host, in the public origin's scheme.
func TestTheWizardEndsAtTheConsole(t *testing.T) {
	t.Setenv("CONTROL_PLANE_HOST", "")
	if got := ConsoleURL(); got != "/cp" {
		t.Errorf("no console host: %s", got)
	}
	t.Setenv("CONTROL_PLANE_HOST", "admin.nexus.test")
	t.Setenv("PUBLIC_ORIGIN", "https://nexus.test")
	if got := ConsoleURL(); got != "https://admin.nexus.test/cp" {
		t.Errorf("console host: %s", got)
	}
}

func TestTheWizardShowsRefusalsButNotTheDatabase(t *testing.T) {
	rec := httptest.NewRecorder()
	refuse(rec, operator.Invalid("the password must be at least %d characters", 12), "set up")
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "at least 12") {
		t.Errorf("a refusal answered %d %q", rec.Code, rec.Body.String())
	}

	// A bare error from underneath wraps nothing, which is what a refusal used
	// to be recognised by: its text is not the wizard's to show.
	rec = httptest.NewRecorder()
	refuse(rec, errors.New("dial tcp 10.0.0.5:5432: connect: connection refused"), "set up")
	if rec.Code != http.StatusInternalServerError || strings.Contains(rec.Body.String(), "10.0.0.5") {
		t.Errorf("a bare failure answered %d %q", rec.Code, rec.Body.String())
	}

	rec = httptest.NewRecorder()
	refuse(rec, fmt.Errorf("begin: %w", &pgconn.PgError{Code: "42501", Message: "permission denied for schema registry"}), "set up")
	if rec.Code != http.StatusInternalServerError || strings.Contains(rec.Body.String(), "registry") {
		t.Errorf("a database failure answered %d %q", rec.Code, rec.Body.String())
	}
}

// Step 1 against a real database: the version is read, a schema behind the
// release blocks, a missing Redis only warns, and production without an
// encryption key, a public origin or a reachable console blocks.
func TestTheSystemCheck(t *testing.T) {
	pool := testutil.DB(t)

	byID := func(checks []Check) map[string]Check {
		out := map[string]Check{}
		for _, c := range checks {
			out[c.ID] = c
		}
		return out
	}

	t.Setenv("ENVIRONMENT", "development")
	t.Setenv("PUBLIC_ORIGIN", "https://nexus.test")
	t.Setenv("CONTROL_PLANE_HOST", "admin.nexus.test")
	t.Setenv("CONTROL_PLANE_ALLOWED_CIDRS", "")
	t.Setenv("CONTROL_PLANE_ALLOW_ALL", "")
	checks := byID(New(pool, Probes{
		Schema: func(context.Context) error { return nil },
		Redis:  func(context.Context) error { return ErrNotConfigured },
	}).runChecks(context.Background()))
	if c := checks["database"]; c.Status != statusOK || !strings.HasPrefix(c.Detail, "PostgreSQL ") {
		t.Errorf("database: %+v", c)
	}
	if c := checks["redis"]; c.Status != statusWarning {
		t.Errorf("a missing Redis should warn, not block: %+v", c)
	}
	if c := checks["origin"]; c.Status != statusOK || c.Detail != "https://nexus.test" {
		t.Errorf("origin: %+v", c)
	}
	if c := checks["console"]; c.Status != statusWarning {
		t.Errorf("a console with no address list should warn outside production: %+v", c)
	}

	behind := byID(New(pool, Probes{
		Schema: func(context.Context) error { return errors.New("the schema is at 130, this release needs 138") },
	}).runChecks(context.Background()))
	if behind["schema"].Status != statusBlocking {
		t.Errorf("a schema behind the release should block: %+v", behind["schema"])
	}

	t.Setenv("ENVIRONMENT", "production")
	t.Setenv("PUBLIC_ORIGIN", "")
	prod := byID(New(pool, Probes{}).runChecks(context.Background()))
	if prod["origin"].Status != statusBlocking {
		t.Errorf("production without PUBLIC_ORIGIN should block: %+v", prod["origin"])
	}
	if prod["console"].Status != statusBlocking {
		t.Errorf("production with a console nobody can reach should block: %+v", prod["console"])
	}
	t.Setenv("CONTROL_PLANE_ALLOW_ALL", "true")
	if c := byID(New(pool, Probes{}).runChecks(context.Background()))["console"]; c.Status != statusOK || c.Detail != "admin.nexus.test" {
		t.Errorf("a console open by decision: %+v", c)
	}
}

// The wizard is a door only while there is no organisation and no operator:
// on a deployment that has one, every step is absent (404), and the status
// says it is done.
func TestTheStepsAreGoneOnceThereIsAnOrganisation(t *testing.T) {
	pool := testutil.DB(t)
	var tenantID string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ('setup-door-' || substr(gen_random_uuid()::text, 1, 8), 'Door')
		 RETURNING id::text`).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, tenantID)
	})

	// Booting on it arms nothing; and even a wizard holding a token, asked
	// with that token, is closed on a deployment that is set up.
	wizard := New(pool, Probes{})
	wizard.Arm(context.Background())
	if wizard.tokenMatches("") || wizard.token != "" {
		t.Fatal("Arm made a setup token on a deployment that is set up")
	}
	wizard.arm("a-token-from-before")

	r := chi.NewRouter()
	wizard.Routes(r, func(next http.Handler) http.Handler { return next })
	for _, step := range []struct{ method, path string }{
		{http.MethodGet, "/api/platform/v1/setup/checks"},
		{http.MethodPost, "/api/platform/v1/setup/enrol"},
		{http.MethodPost, "/api/platform/v1/setup/complete"},
	} {
		req := httptest.NewRequest(step.method, step.path, strings.NewReader(`{}`))
		req.Header.Set(TokenHeader, "a-token-from-before")
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != http.StatusNotFound {
			t.Errorf("%s %s on a set-up deployment answered %d, want 404", step.method, step.path, rec.Code)
		}
	}
	req := httptest.NewRequest(http.MethodGet, "/api/v1/setup/status", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if !strings.Contains(rec.Body.String(), `"required":false`) {
		t.Errorf("status on a set-up deployment: %s", rec.Body.String())
	}
}

// Where the console lives is not part of the public status of a deployment
// that is set up: a stranger is told the two flags and nothing else, while
// somebody signed in, and anybody already on the console's own host, is told
// the address as before.
func TestThePublicStatusKeepsTheConsoleAddressFromAStranger(t *testing.T) {
	pool := testutil.DB(t)
	var tenantID string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ('setup-status-' || substr(gen_random_uuid()::text, 1, 8), 'Status')
		 RETURNING id::text`).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, tenantID)
	})
	t.Setenv("CONTROL_PLANE_HOST", "admin.nexus.test")
	t.Setenv("PUBLIC_ORIGIN", "https://nexus.test")
	const address = `"console_url":"https://admin.nexus.test/cp"`

	status := func(wizard *Service, path string, signedIn bool) string {
		t.Helper()
		r := chi.NewRouter()
		wizard.Routes(r, func(next http.Handler) http.Handler { return next })
		req := httptest.NewRequest(http.MethodGet, path, nil)
		if signedIn {
			req.Header.Set("X-Test-Signed-In", "yes")
		}
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"required":false`) ||
			!strings.Contains(rec.Body.String(), `"launched":`) {
			t.Fatalf("GET %s answered %d %s", path, rec.Code, rec.Body.String())
		}
		return rec.Body.String()
	}

	wizard := New(pool, Probes{})
	wizard.DiscloseConsoleTo(func(r *http.Request) bool { return r.Header.Get("X-Test-Signed-In") == "yes" })
	if body := status(wizard, "/api/v1/setup/status", false); strings.Contains(body, "console_url") || strings.Contains(body, "admin.nexus.test") {
		t.Errorf("the public status told a stranger where the console is: %s", body)
	}
	if body := status(wizard, "/api/v1/setup/status", true); !strings.Contains(body, address) {
		t.Errorf("the public status did not tell somebody signed in where the console is: %s", body)
	}
	if body := status(wizard, "/api/platform/v1/setup/status", false); !strings.Contains(body, address) {
		t.Errorf("the console's own status did not name the console: %s", body)
	}

	// Nobody was named: the public status tells nobody.
	if body := status(New(pool, Probes{}), "/api/v1/setup/status", true); strings.Contains(body, "console_url") {
		t.Errorf("a wizard nobody was named to told a caller where the console is: %s", body)
	}
}
