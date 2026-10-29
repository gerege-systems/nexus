/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/appinstall"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"
)

// Audit №32: a person's app history is capped like the organisation's timeline,
// newest first, and says when it was cut.
func TestPersonAppHistoryIsCapped(t *testing.T) {
	pool := guardedPool(t)
	stamp := time.Now().UnixNano()
	app := catalog.CatalogApp{
		ID: fmt.Sprintf("mn.test.personcap.%d", stamp), Slug: fmt.Sprintf("person-cap-%d", stamp),
		Name: "Person Cap", Version: "1.0.0", Visibility: "public",
		Manifest: catalog.Manifest{
			ID: fmt.Sprintf("mn.test.personcap.%d", stamp), Name: "Person Cap", Version: "1.0.0",
			Type: catalog.TypeExternal, Surfaces: []string{catalog.SurfacePerson},
			External: &catalog.ExternalSpec{LaunchURL: "https://person-cap.test/launch"},
		},
	}
	var userID string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Person')
		 RETURNING id::text`, fmt.Sprintf("person-cap-%d@isolation.test", stamp)).Scan(&userID); err != nil {
		t.Fatalf("create a person: %v", err)
	}
	t.Cleanup(func() {
		purgePersonCapRows(pool, userID)
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, userID)
	})
	const rows = 505
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
		 SELECT NULL, $1::varchar(64), 'person.app.enabled', $2::varchar(200), '{}'::jsonb
		   FROM generate_series(1, $3::int)`, userID, app.ID, rows); err != nil {
		t.Fatalf("insert history: %v", err)
	}

	h := appinstall.New(appinstall.Deps{DB: pool, Installer: appinstall.NewAppInstaller(pool, []catalog.CatalogApp{app}, "1.0.0")})
	router := chi.NewRouter()
	router.Get("/person/apps/{slug}/history", h.HandlePersonAppHistory)
	req := httptest.NewRequest(http.MethodGet, "/person/apps/"+app.Slug+"/history", nil).WithContext(personCtx(userID))
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("history answered %d: %s", rec.Code, rec.Body.String())
	}
	var body struct {
		Entries   []json.RawMessage `json:"entries"`
		Truncated bool              `json:"truncated"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Entries) >= rows || !body.Truncated {
		t.Fatalf("got %d entries (truncated=%v) out of %d; the list must be capped and say so", len(body.Entries), body.Truncated, rows)
	}
}

// purgePersonCapRows steps outside audit_events' DELETE refusal (00117) for one
// transaction, as the superuser test connection may. Best effort.
func purgePersonCapRows(pool *pgxpool.Pool, userID string) {
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		return
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SET LOCAL session_replication_role = replica`); err != nil {
		return
	}
	if _, err := tx.Exec(ctx, `DELETE FROM workspace.audit_events WHERE user_id = $1::varchar(64)`, userID); err != nil {
		return
	}
	_ = tx.Commit(ctx)
}
