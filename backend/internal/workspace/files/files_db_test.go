/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Through a guarded pool — bound to gerege_nexus_tenant exactly as dbguard
 * binds a request — because the plain pool is a superuser, outside every
 * policy.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/files/...
 */

package files

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

func pools(t *testing.T) (plain, guarded *pgxpool.Pool) {
	t.Helper()
	dsn := testutil.DSN(t)
	plain = testutil.DB(t)
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	guarded, err = pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(guarded.Close)
	probeCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := guard.Probe(probeCtx, guarded); err != nil {
		t.Fatal(err)
	}
	if !guard.Enabled() {
		t.Fatal("the test database carries no row-level security policies")
	}
	return plain, guarded
}

// org makes a tenant and a user, and returns a context acting in it. Deleting
// the tenant at cleanup is also the cascade path the append-only trigger lets
// through.
func org(t *testing.T, plain *pgxpool.Pool) (string, string, context.Context) {
	t.Helper()
	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var tenant, user string
	if err := plain.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"files-"+suffix).Scan(&tenant); err != nil {
		t.Fatal(err)
	}
	if err := plain.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Filer') RETURNING id::text`,
		"files-"+suffix+"@example.mn").Scan(&user); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, tenant); err != nil {
			t.Errorf("the organisation could not be deleted with its files: %v", err)
		}
		_, _ = plain.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, user)
	})
	acting := nexus.WithUser(context.Background(), nexus.UserClaims{UserID: user, WorkspaceID: tenant})
	return tenant, user, nexus.WithAppID(nexus.WithWorkspaceID(acting, tenant), "io.example.registry")
}

var pdf = []byte("%PDF-1.7\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n")

func TestAFileComesBackAsItWasPut(t *testing.T) {
	plain, guarded := pools(t)
	store := New(guarded)
	tenantA, userA, asA := org(t, plain)
	tenantB, _, asB := org(t, plain)

	ref, err := store.Put(asA, tenantA, "../../Гэрчилгээ <1>.pdf", "application/pdf", bytes.NewReader(pdf))
	if err != nil {
		t.Fatal(err)
	}
	digest := sha256.Sum256(pdf)
	if ref.SHA256 != hex.EncodeToString(digest[:]) || ref.Size != int64(len(pdf)) ||
		ref.Name != "Гэрчилгээ 1.pdf" || ref.ContentType != "application/pdf" || ref.CreatedBy != userA {
		t.Fatalf("stored as %+v", ref)
	}

	got, body, err := store.Open(asA, tenantA, ref.ID)
	if err != nil {
		t.Fatal(err)
	}
	data, _ := io.ReadAll(body)
	_ = body.Close()
	if !bytes.Equal(data, pdf) || got != ref {
		t.Fatalf("opened %+v, %d bytes", got, len(data))
	}

	var appID, action string
	if err := plain.QueryRow(context.Background(),
		`SELECT f.app_id, a.action FROM workspace.files f
		   JOIN workspace.audit_events a ON a.resource = f.id::text AND a.tenant_id = f.tenant_id
		  WHERE f.id = $1`, ref.ID).Scan(&appID, &action); err != nil {
		t.Fatalf("no audit row for the file: %v", err)
	}
	if appID != "io.example.registry" || action != "files.put" {
		t.Errorf("app_id %q, action %q", appID, action)
	}

	// B asking for A's file, by B's own workspace and by A's.
	if _, _, err := store.Open(asB, tenantB, ref.ID); !errors.Is(err, nexus.ErrFileNotFound) {
		t.Errorf("B opened A's file through its own workspace: %v", err)
	}
	if _, err := store.Stat(asB, tenantA, ref.ID); !errors.Is(err, nexus.ErrForbidden) {
		t.Errorf("B named A's workspace: %v", err)
	}
	if _, err := store.Put(context.Background(), tenantA, "x.pdf", "", bytes.NewReader(pdf)); !errors.Is(err, nexus.ErrWorkspaceMissing) {
		t.Errorf("Put with no workspace: %v", err)
	}

	// Even outside every policy, the row cannot be changed or removed while
	// its organisation exists.
	if _, err := plain.Exec(context.Background(), `UPDATE workspace.files SET name = 'x' WHERE id = $1`, ref.ID); err == nil {
		t.Error("a stored file was renamed")
	}
	if _, err := plain.Exec(context.Background(), `DELETE FROM workspace.files WHERE id = $1`, ref.ID); err == nil {
		t.Error("a stored file was deleted")
	}
	if _, err := guarded.Exec(asA, `DELETE FROM workspace.files WHERE id = $1`, ref.ID); err == nil {
		t.Error("the tenant role deleted a stored file")
	}
}

// Inside one organisation a file belongs to the module whose request stored
// it. Another module's request does not find it, a caller outside every app
// gate does, and a file stored with no module is the organisation's.
//
// Through the guarded pool, as the tenant role: the organisation's policy lets
// every one of these rows through, so what is asserted is the store's own rule.
func TestAModuleReadsItsOwnFilesNotAnotherModules(t *testing.T) {
	plain, guarded := pools(t)
	store := New(guarded)
	tenant, _, asRegistry := org(t, plain)
	asOther := nexus.WithAppID(asRegistry, "io.example.other")
	asPlatform := nexus.WithAppID(asRegistry, "")

	registrys, err := store.Put(asRegistry, tenant, "permit.pdf", "application/pdf", bytes.NewReader(pdf))
	if err != nil {
		t.Fatal(err)
	}
	platforms, err := store.Put(asPlatform, tenant, "notice.pdf", "application/pdf", bytes.NewReader(pdf))
	if err != nil {
		t.Fatal(err)
	}

	// The module that stored it, and the platform, read it.
	for name, ctx := range map[string]context.Context{"its own module": asRegistry, "the platform": asPlatform} {
		got, body, err := store.Open(ctx, tenant, registrys.ID)
		if err != nil {
			t.Fatalf("%s could not open the module's file: %v", name, err)
		}
		_ = body.Close()
		if got != registrys {
			t.Errorf("%s opened %+v, want %+v", name, got, registrys)
		}
		if _, err := store.Stat(ctx, tenant, registrys.ID); err != nil {
			t.Errorf("%s could not stat the module's file: %v", name, err)
		}
	}

	// Another module of the same organisation gets the answer an unknown id gets.
	if _, body, err := store.Open(asOther, tenant, registrys.ID); !errors.Is(err, nexus.ErrFileNotFound) {
		if body != nil {
			_ = body.Close()
		}
		t.Errorf("another module opened the file: %v", err)
	}
	if _, err := store.Stat(asOther, tenant, registrys.ID); !errors.Is(err, nexus.ErrFileNotFound) {
		t.Errorf("another module saw the file's details: %v", err)
	}
	if _, err := store.Stat(asOther, tenant, uuid.NewString()); !errors.Is(err, nexus.ErrFileNotFound) {
		t.Errorf("an id nobody stored: %v", err)
	}

	// A file stored outside every app gate is the organisation's: each of its
	// modules reads it.
	for name, ctx := range map[string]context.Context{"one module": asRegistry, "another module": asOther, "the platform": asPlatform} {
		if _, err := store.Stat(ctx, tenant, platforms.ID); err != nil {
			t.Errorf("%s could not read a file stored with no module: %v", name, err)
		}
	}
}

type refuseAll struct{}

func (refuseAll) Scan(context.Context, nexus.FileRef, io.Reader) error {
	return errors.New("infected")
}

func TestAFileIsRefusedBeforeItIsKept(t *testing.T) {
	plain, guarded := pools(t)
	store := New(guarded)
	tenant, _, as := org(t, plain)

	t.Setenv("FILES_MAX_MB", "1")
	big := append(bytes.Clone(pdf), make([]byte, 1<<20)...)
	if _, err := store.Put(as, tenant, "big.pdf", "application/pdf", bytes.NewReader(big)); !errors.Is(err, nexus.ErrFileTooLarge) {
		t.Errorf("oversize: %v", err)
	}
	if _, err := store.Put(as, tenant, "a.png", "image/png", bytes.NewReader(pdf)); !errors.Is(err, nexus.ErrFileType) {
		t.Errorf("a PDF said to be a PNG: %v", err)
	}
	if _, err := store.Put(as, tenant, "a.html", "", strings.NewReader("<html><script>x</script></html>")); !errors.Is(err, nexus.ErrFileType) {
		t.Errorf("HTML: %v", err)
	}

	nexus.Provide[nexus.FileScanner](refuseAll{})
	t.Cleanup(func() { nexus.Provide[nexus.FileScanner](nil) })
	if _, err := store.Put(as, tenant, "ok.pdf", "application/pdf", bytes.NewReader(pdf)); err == nil {
		t.Error("the scanner's refusal was ignored")
	}

	var kept int
	if err := plain.QueryRow(context.Background(),
		`SELECT count(*) FROM workspace.files WHERE tenant_id = $1`, tenant).Scan(&kept); err != nil {
		t.Fatal(err)
	}
	if kept != 0 {
		t.Errorf("%d refused file(s) were kept", kept)
	}
}
