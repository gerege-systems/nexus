/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// A person with no eID and no organisation opens one sandbox: the first ask
// creates it (201), every later one answers it (200), the sandbox apps are
// asked for each time, and a failed install never loses the sandbox.
func TestAPersonOpensOneSandbox(t *testing.T) {
	pool := openPool(t)
	store := person.New(pool)
	_, userID := seedPerson(t, pool)
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE founded_by = $1::uuid AND sandbox`, userID)
	})

	var installs []string
	store.WithSandboxApps(func(_ context.Context, tenantID, who string) error {
		if who != userID {
			t.Errorf("installed for %q, want the person %q", who, userID)
		}
		installs = append(installs, tenantID)
		return errors.New("the catalogue is refreshing")
	})

	call := func(method, body string, claims nexus.UserClaims) (int, map[string]any) {
		t.Helper()
		var req *http.Request
		if body == "" {
			req = httptest.NewRequest(method, "/api/v1/me/sandbox", nil)
		} else {
			req = httptest.NewRequest(method, "/api/v1/me/sandbox", strings.NewReader(body))
		}
		req = req.WithContext(nexus.WithPersonScope(nexus.WithUser(context.Background(), claims)))
		rec := httptest.NewRecorder()
		if method == http.MethodGet {
			store.HandleSandbox(rec, req)
		} else {
			store.HandleOpenSandbox(rec, req)
		}
		var out map[string]any
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return rec.Code, out
	}
	me := nexus.UserClaims{UserID: userID}

	// No sandbox is an answer, not an error: 204, so a dashboard that asks
	// on every load does not log a failed request for everybody without one.
	if code, out := call(http.MethodGet, "", me); code != http.StatusNoContent || out != nil {
		t.Fatalf("before opening: %d %v, want 204 and no body", code, out)
	}
	if code, _ := call(http.MethodPost, "", nexus.UserClaims{UserID: userID, Impersonated: true}); code != http.StatusForbidden {
		t.Errorf("an operator acting as the person opened a sandbox: %d", code)
	}

	code, first := call(http.MethodPost, `{"name": "  Миний   туршилт  "}`, me)
	if code != http.StatusCreated {
		t.Fatalf("first open: %d %v, want 201", code, first)
	}
	id, _ := first["workspace_id"].(string)
	if first["workspace_name"] != "Миний туршилт · Sandbox" || !strings.HasPrefix(first["slug"].(string), "sbx-") {
		t.Errorf("opened %v", first)
	}
	if _, scheduled := first["deletion_scheduled_at"]; scheduled {
		t.Errorf("a new sandbox is scheduled for deletion: %v", first)
	}

	code, again := call(http.MethodPost, `{}`, me)
	if code != http.StatusOK || again["workspace_id"] != id || again["workspace_name"] != first["workspace_name"] {
		t.Errorf("second open: %d %v, want 200 and the first sandbox unchanged", code, again)
	}
	if code, got := call(http.MethodGet, "", me); code != http.StatusOK || got["workspace_id"] != id {
		t.Errorf("read back: %d %v", code, got)
	}
	if len(installs) != 2 || installs[0] != id || installs[1] != id {
		t.Errorf("sandbox apps were asked for %v, want the sandbox twice", installs)
	}

	// Its founder may schedule it for deletion like any organisation they
	// opened; until it is purged it is still their one sandbox.
	if _, err := store.DeleteOrganisation(context.Background(), userID, id); err != nil {
		t.Fatalf("the founder could not schedule the sandbox's deletion: %v", err)
	}
	if code, got := call(http.MethodGet, "", me); code != http.StatusOK || got["deletion_scheduled_at"] == nil {
		t.Errorf("after scheduling deletion: %d %v, want the date", code, got)
	}
}

// Nothing given and nothing in the account's name: the sandbox is named after
// the person anyway, and a name longer than the cap is cut, not refused.
func TestASandboxIsNamedAfterItsPerson(t *testing.T) {
	pool := openPool(t)
	store := person.New(pool)
	_, userID := seedPerson(t, pool)
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE founded_by = $1::uuid AND sandbox`, userID)
	})
	var personName string
	if err := pool.QueryRow(context.Background(), `SELECT name FROM registry.users WHERE id = $1::uuid`, userID).Scan(&personName); err != nil {
		t.Fatal(err)
	}
	sb, created, err := store.OpenSandbox(context.Background(), userID, "")
	if err != nil || !created {
		t.Fatalf("open: %v (created %v)", err, created)
	}
	if sb.WorkspaceName != personName+" · Sandbox" {
		t.Errorf("named %q, want the person's name", sb.WorkspaceName)
	}

	_, other := seedPerson(t, pool)
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE founded_by = $1::uuid AND sandbox`, other)
	})
	long := strings.Repeat("ж", 200)
	sb, _, err = store.OpenSandbox(context.Background(), other, long)
	if err != nil {
		t.Fatal(err)
	}
	if sb.WorkspaceName != strings.Repeat("ж", 80)+" · Sandbox" {
		t.Errorf("a long name became %q", sb.WorkspaceName)
	}
}
