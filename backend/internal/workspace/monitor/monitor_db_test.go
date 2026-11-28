/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Nobody reads another organisation's figures: not by a session, not by the
 * users' Grafana's token, and not by an address or a variable.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/monitor
 */

package monitor

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
)

// tokens stands for the authorization server: a token is «user tenant».
type tokens struct{}

func (tokens) ClientUser(_ context.Context, token, clientID string) (string, string, bool) {
	user, tenant, ok := strings.Cut(token, " ")
	return user, tenant, ok && clientID == ClientID
}

func TestAWorkspacesFiguresAreItsOwn(t *testing.T) {
	owner := testutil.DB(t)
	ctx := context.Background()
	one := func(sql string, args ...any) (id string) {
		t.Helper()
		if err := owner.QueryRow(ctx, sql, args...).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	org := func() string {
		id := one(`INSERT INTO registry.tenants (slug, name) VALUES ('mon-' || substr(gen_random_uuid()::text, 1, 8), 'Monitor test') RETURNING id::text`)
		t.Cleanup(func() { _, _ = owner.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, id) })
		return id
	}
	person := func(tenant string, admin bool) string {
		id := one(`INSERT INTO registry.users (email, password_hash, name)
			VALUES ('mon-' || substr(gen_random_uuid()::text, 1, 8) || '@example.com', 'x', 'Monitor') RETURNING id::text`)
		t.Cleanup(func() { _, _ = owner.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, id) })
		membership := one(`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2) RETURNING id::text`, tenant, id)
		if admin {
			one(`INSERT INTO workspace.membership_roles (membership_id, role_id)
				SELECT $1, id FROM workspace.roles WHERE tenant_id = $2 AND code = 'admin' RETURNING role_id::text`, membership, tenant)
		}
		return id
	}
	acted := func(tenant, user string, times int) {
		t.Helper()
		if _, err := owner.Exec(ctx, `INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource)
			SELECT $1, $2, 'test.monitor.acted', 'test' FROM generate_series(1, $3)`, tenant, user, times); err != nil {
			t.Fatal(err)
		}
	}
	// The trail refuses a delete; a test's own rows go with the triggers aside, in one transaction.
	t.Cleanup(func() {
		ctx := context.Background()
		tx, err := owner.Begin(ctx)
		if err != nil {
			return
		}
		defer func() { _ = tx.Rollback(ctx) }()
		if _, err := tx.Exec(ctx, `SET LOCAL session_replication_role = replica`); err != nil {
			return
		}
		if _, err := tx.Exec(ctx, `DELETE FROM workspace.audit_events WHERE action = 'test.monitor.acted'`); err == nil {
			_ = tx.Commit(ctx)
		}
	})

	ours, theirs := org(), org()
	admin, member, stranger := person(ours, true), person(ours, false), person(theirs, true)
	acted(ours, admin, 3)
	acted(ours, member, 2)
	acted(theirs, stranger, 7)

	h := New(testutil.AppPool(t), tokens{}, Config{URL: "http://grafana.test", Secret: "s"})
	router := chi.NewRouter()
	h.GrafanaRoutes(router)
	ask := func(user, tenant, path string) (int, string) {
		req := httptest.NewRequest(http.MethodGet, "/monitoring/grafana"+path, nil)
		req.Header.Set("Authorization", "Bearer "+user+" "+tenant)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		return rec.Code, rec.Body.String()
	}
	figure := func(user, tenant, name, scope string) float64 {
		t.Helper()
		code, body := ask(user, tenant, "/series?names="+name+"&scope="+scope)
		var out struct {
			Series []Series `json:"series"`
		}
		if code != http.StatusOK || json.Unmarshal([]byte(body), &out) != nil || len(out.Series) != 1 || out.Series[0].Value == nil {
			t.Fatalf("%s as %s: %d %s", name, scope, code, body)
		}
		if got := len(out.Series[0].Lines[0].Points); got != 24 {
			t.Errorf("%s: %d steps in a day, want 24", name, got)
		}
		return *out.Series[0].Value
	}

	// The organisation's whole is its own five actions, never the other's seven.
	if got := figure(admin, ours, "actions", "org"); got != 5 {
		t.Errorf("the organisation's actions: %v, want 5", got)
	}
	if got := figure(admin, ours, "active_people", "org"); got != 2 {
		t.Errorf("the organisation's active people: %v, want 2", got)
	}
	if got := figure(admin, ours, "members", "org"); got != 2 {
		t.Errorf("the organisation's members: %v, want 2", got)
	}
	// One's own is one's own.
	if got := figure(member, ours, "me_actions", "me"); got != 2 {
		t.Errorf("the member's own actions: %v, want 2", got)
	}
	// A member is not given the organisation's whole.
	if code, body := ask(member, ours, "/series?names=actions&scope=org"); code != http.StatusForbidden {
		t.Errorf("a member asking for the organisation: %d %s", code, body)
	}
	// A token naming an organisation its person is not in reads nothing — whatever the address says.
	if code, body := ask(stranger, ours, "/series?names=actions&scope=org&tenant="+ours); code != http.StatusForbidden {
		t.Errorf("another organisation's administrator: %d %s", code, body)
	}
	// A series of another reach is left out, an unknown one refuses the question, and no token is nobody.
	if code, body := ask(admin, ours, "/series?names=me_actions&scope=org"); code != http.StatusOK || !strings.Contains(body, `"series":[]`) {
		t.Errorf("a series of another reach: %d %s", code, body)
	}
	if code, _ := ask(admin, ours, "/series?names=nothing"); code != http.StatusBadRequest {
		t.Errorf("an unknown series: %d", code)
	}
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/monitoring/grafana/whoami", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Errorf("no token: %d", rec.Code)
	}
	// Every series answers for the reach it belongs to.
	for name, def := range series {
		if code, body := ask(admin, ours, "/stats?names="+name+"&scope="+def.scope+"&range=30d"); code != http.StatusOK || strings.Contains(body, "could not read") {
			t.Errorf("%s: %d %s", name, code, body)
		}
		if code, body := ask(admin, ours, "/series?names="+name+"&scope="+def.scope+"&range=7d"); code != http.StatusOK || strings.Contains(body, "could not read") {
			t.Errorf("%s: %d %s", name, code, body)
		}
	}
}
