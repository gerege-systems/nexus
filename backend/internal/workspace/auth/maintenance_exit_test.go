/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
)

// Maintenance must not trap anybody in the organisation it is on.
//
// Reading works, signing out works — and moving to another organisation has to
// work too, because it is the other way out. It did not: switching is a POST,
// the read-only gate refused every POST, and the administrator who had just
// turned Maintenance on could reach none of their other organisations until
// somebody turned it off again.
func TestMaintenanceLetsSomebodyLeave(t *testing.T) {
	pool := testutil.DB(t)
	// The settings are loaded, and the handlers run, as the API runs them: on
	// the platform path, as gerege_nexus_api. pool is the superuser, for the row.
	app := testutil.AppPool(t)

	store := settings.NewStore(app)
	settings.UseStore(store)
	t.Cleanup(func() { settings.UseStore(nil) })
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO registry.platform_settings (key, value) VALUES ($1, 'true')
		 ON CONFLICT (key) DO UPDATE SET value = 'true'`, settings.Maintenance); err != nil {
		t.Fatalf("turn Maintenance on: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(),
			`DELETE FROM registry.platform_settings WHERE key = $1`, settings.Maintenance)
	})
	if err := store.Load(context.Background()); err != nil {
		t.Fatalf("load the settings: %v", err)
	}

	handlers := New(Deps{DB: app})
	for _, probe := range []struct {
		path    string
		refused bool
	}{
		{"/api/v1/auth/switch-tenant", false},
		{"/api/v1/auth/logout", false},
		{"/api/v1/organisation", true},
	} {
		recorder := httptest.NewRecorder()
		request := httptest.NewRequest(http.MethodPost, probe.path, nil)
		if got := handlers.RefuseIfReadOnly(recorder, request, ""); got != probe.refused {
			t.Errorf("POST %s refused=%v, want %v", probe.path, got, probe.refused)
		}
	}
}
