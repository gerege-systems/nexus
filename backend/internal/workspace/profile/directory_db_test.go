/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Withdrawing a published service is the owner's alone.
 *
 * The directory reads wide on purpose, and until 00123 its one policy used the
 * same USING (true) for DELETE. Two layers now say no to another organisation's
 * row — the tenant_id in WithdrawService and the delete policy — and each is
 * tested on its own: the first through a guarded pool bound the way dbguard
 * binds a request, the second with the Go clause out of the way entirely.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/profile/...
 */

package profile

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/dbguard"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

type directoryFixture struct {
	plain, guarded *pgxpool.Pool
	orgA, orgB     string
	admin          string
	ours, theirs   string
}

func newDirectoryFixture(t *testing.T) directoryFixture {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	plain, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(plain.Close)

	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatalf("parse dsn: %v", err)
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	guarded, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(guarded.Close)
	probeCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := guard.Probe(probeCtx, guarded); err != nil {
		t.Fatalf("probe: %v", err)
	}
	if !guard.Enabled() {
		t.Skip("the test database carries no row-level security policies")
	}

	f := directoryFixture{plain: plain, guarded: guarded}
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	for _, made := range []struct {
		slug string
		into *string
	}{{"dir-a-" + suffix, &f.orgA}, {"dir-b-" + suffix, &f.orgB}} {
		if err := plain.QueryRow(ctx,
			`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`, made.slug).Scan(made.into); err != nil {
			t.Fatalf("tenant: %v", err)
		}
		id := *made.into
		t.Cleanup(func() { _, _ = plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, id) })
	}
	if err := plain.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name, is_admin) VALUES ($1, 'x', 'Directory admin', TRUE)
		 RETURNING id::text`, "dir-"+suffix+"@example.com").Scan(&f.admin); err != nil {
		t.Fatalf("user: %v", err)
	}
	t.Cleanup(func() { _, _ = plain.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, f.admin) })
	if _, err := plain.Exec(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)`, f.orgA, f.admin); err != nil {
		t.Fatalf("membership: %v", err)
	}
	// Each row published by the organisation that really owns it.
	for _, row := range []struct {
		tenant, code string
		into         *string
	}{{f.orgA, "D-OURS-" + suffix, &f.ours}, {f.orgB, "D-THEIRS-" + suffix, &f.theirs}} {
		if err := plain.QueryRow(ctx,
			`INSERT INTO registry.service_directory (tenant_id, code) VALUES ($1::uuid, $2) RETURNING id::text`,
			row.tenant, row.code).Scan(row.into); err != nil {
			t.Fatalf("publish: %v", err)
		}
	}
	return f
}

func (f directoryFixture) exists(t *testing.T, id string) bool {
	t.Helper()
	var n int
	if err := f.plain.QueryRow(context.Background(),
		`SELECT count(*) FROM registry.service_directory WHERE id = $1::uuid`, id).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n == 1
}

func TestAnOrganisationWithdrawsOnlyItsOwnServices(t *testing.T) {
	f := newDirectoryFixture(t)
	actingInA := func(ctx context.Context) context.Context {
		return nexus.WithWorkspaceID(
			nexus.WithUser(ctx, nexus.UserClaims{UserID: f.admin, WorkspaceID: f.orgA, IsAdmin: true}), f.orgA)
	}
	fromA := actingInA(context.Background())
	h := New(f.guarded, nil, nil)

	router := chi.NewRouter()
	router.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Built on the request's own context: chi keeps the route (and
			// the {id} parameter) there.
			next.ServeHTTP(w, r.WithContext(actingInA(r.Context())))
		})
	})
	router.Delete("/api/v1/tenant/services/{id}", h.HandleWithdrawService)
	withdraw := func(id string) int {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodDelete, "/api/v1/tenant/services/"+id, nil))
		return rec.Code
	}

	if code := withdraw(f.theirs); code != http.StatusNotFound {
		t.Errorf("withdrawing another organisation's service answered %d, want 404", code)
	}
	if !f.exists(t, f.theirs) {
		t.Fatal("another organisation's published service was deleted")
	}
	if code := withdraw("not-a-uuid"); code != http.StatusNotFound {
		t.Errorf("a malformed id answered %d, want 404", code)
	}

	if code := withdraw(f.ours); code != http.StatusOK {
		t.Fatalf("withdrawing our own service answered %d, want 200", code)
	}
	if f.exists(t, f.ours) {
		t.Error("our own service is still published after withdrawing it")
	}
	if err := h.WithdrawService(fromA, f.orgA, f.ours); !errors.Is(err, ErrNoSuchService) {
		t.Errorf("withdrawing it again: got %v, want ErrNoSuchService", err)
	}
}

// The policies by themselves, with no tenant_id in the statement.
//
// `directory_is_public` still reads every organisation's row;
// `directory_is_withdrawn_by_its_owner` deletes none of another's even with
// both organisations switched on; `directory_is_published_by_its_owner` refuses
// a row in another's name; `directory_is_renamed_by_its_owner` renames none of
// another's (00143 granted UPDATE (title)).
func TestTheDirectoryPoliciesReadWideAndWriteNarrow(t *testing.T) {
	f := newDirectoryFixture(t)
	ctx := context.Background()
	tx, err := f.plain.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatalf("become the tenant role: %v", err)
	}
	if _, err := tx.Exec(ctx,
		`SELECT set_config('app.current_tenant', $1, true), set_config('app.allowed_tenants', $2, true),
		        set_config('app.current_user', $3, true)`,
		f.orgA, "{"+f.orgA+","+f.orgB+"}", f.admin); err != nil {
		t.Fatalf("bind: %v", err)
	}

	var visible int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM registry.service_directory WHERE id = ANY ($1::uuid[])`,
		[]string{f.ours, f.theirs}).Scan(&visible); err != nil {
		t.Fatalf("read the directory: %v", err)
	}
	if visible != 2 {
		t.Errorf("the directory shows %d of the two organisations' rows, want 2", visible)
	}

	tag, err := tx.Exec(ctx, `DELETE FROM registry.service_directory WHERE id = $1::uuid`, f.theirs)
	if err != nil {
		t.Fatalf("delete: %v", err)
	}
	if tag.RowsAffected() != 0 {
		t.Errorf("the tenant role deleted %d of another organisation's rows", tag.RowsAffected())
	}

	nested, err := tx.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	_, err = nested.Exec(ctx,
		`INSERT INTO registry.service_directory (tenant_id, code) VALUES ($1::uuid, 'D-IN-THEIR-NAME')`, f.orgB)
	_ = nested.Rollback(ctx)
	if err == nil {
		t.Error("an organisation published a service in another's name")
	} else if !strings.Contains(err.Error(), "row-level security") {
		t.Errorf("the insert was refused for an unexpected reason: %v", err)
	}

	tag, err = tx.Exec(ctx, `DELETE FROM registry.service_directory WHERE id = $1::uuid`, f.ours)
	if err != nil {
		t.Fatalf("delete our own: %v", err)
	}
	if tag.RowsAffected() != 1 {
		t.Errorf("the tenant role deleted %d of its own rows, want 1", tag.RowsAffected())
	}

	// 00143 granted UPDATE (title), so the rename policy is a statement now.
	tag, err = tx.Exec(ctx, `UPDATE registry.service_directory SET title = 'renamed' WHERE id = $1::uuid`, f.theirs)
	if err != nil {
		t.Fatalf("rename: %v", err)
	}
	if tag.RowsAffected() != 0 {
		t.Errorf("the tenant role renamed %d of another organisation's rows", tag.RowsAffected())
	}
}
