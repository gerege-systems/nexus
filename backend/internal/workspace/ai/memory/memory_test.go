package memory

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/google/uuid"
)

// The trail becomes one passage per workspace, day and person; a search reads only its own
// workspace; IDs and secrets never enter the memory.
func TestTheMemoryIsTheWorkspacesOwnTrail(t *testing.T) {
	db := testutil.DB(t)
	ctx := context.Background()
	tenant := func() string {
		id := uuid.NewString()
		if _, err := db.Exec(ctx, `INSERT INTO registry.tenants (id, slug, name) VALUES ($1, $2, 'Memory test')`, id, "mem-"+id[:8]); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = db.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, id) })
		return id
	}
	ours, theirs := tenant(), tenant()
	person := func(name string) string {
		id := uuid.NewString()
		if _, err := db.Exec(ctx, `INSERT INTO registry.users (id, email, password_hash, name) VALUES ($1, $2, '', $3)`,
			id, "mem-"+id[:8]+"@example.mn", name); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = db.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, id) })
		return id
	}
	user, colleague := person("Бат Дорж"), person("Сараа Болд")
	now := time.Now()
	for _, e := range []struct{ tenant, user, action, details string }{
		{ours, user, "integration.connected", `{"provider":"tokenhub","id":"x-1","api_key":"sk-secret"}`},
		{ours, user, "esign.signed", `{"file_name":"Түрээсийн гэрээ.pdf","token":"t-1"}`},
		{ours, colleague, "members.invited", `{"role":"нягтлан"}`},
		{theirs, user, "integration.connected", `{"provider":"dropbox"}`},
	} {
		if _, err := db.Exec(ctx, `INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details, created_at)
			VALUES ($1, $2, $3, 'test', $4::jsonb, $5)`, e.tenant, e.user, e.action, e.details, now); err != nil {
			t.Fatal(err)
		}
	}

	// A signature with no signer name recorded (both name columns are nullable): one such row
	// used to fail the whole refresh with «cannot scan NULL into *string».
	if _, err := db.Exec(ctx, `INSERT INTO workspace.esign_sign_sessions
		(id, tenant_id, file_name, document_hash, expires_at, state, completed_at)
		VALUES (md5(random()::text), $1, 'Нэргүй гарын үсэг.pdf', md5(random()::text), $2, 'completed', $2)`, ours, now); err != nil {
		t.Fatal(err)
	}

	if err := Refresh(ctx, db, now.Add(time.Minute)); err != nil {
		t.Fatalf("refresh: %v", err)
	}
	if err := Refresh(ctx, db, now.Add(2*time.Minute)); err != nil {
		t.Fatalf("a second refresh: %v", err)
	}
	admin := Reader{TenantID: ours, UserID: user, Admin: true}
	found, err := Search(ctx, db, admin, "түрээсийн гэрээ", 3)
	if err != nil || len(found) == 0 {
		t.Fatalf("search = %v, %v; want the day's activity", found, err)
	}
	got := found[0].Title + "\n" + found[0].Content
	for _, want := range []string{"Бат Дорж", "integration.connected", "provider: tokenhub", "Түрээсийн гэрээ.pdf"} {
		if !strings.Contains(got, want) {
			t.Errorf("the activity lacks %q:\n%s", want, got)
		}
	}
	for _, leak := range []string{"sk-secret", "x-1", "t-1", "dropbox"} {
		if strings.Contains(got, leak) {
			t.Errorf("the memory carries %q:\n%s", leak, got)
		}
	}
	var rows int
	_ = db.QueryRow(ctx, `SELECT count(*) FROM workspace.ai_memory WHERE tenant_id = $1 AND kind = 'activity'`, ours).Scan(&rows)
	if rows != 2 {
		t.Errorf("%d passages for one day and two people; want 2 (a refresh rewrites, never adds)", rows)
	}
	if other, _ := Search(ctx, db, Reader{TenantID: theirs, UserID: user, Admin: true}, "түрээсийн гэрээ", 3); len(other) != 0 {
		t.Errorf("another workspace found %q", other[0].Title)
	}

	// The administrator reads every member's day.
	if all, _ := Search(ctx, db, admin, "нягтлан", 3); len(all) == 0 || !strings.Contains(all[0].Title, "Сараа Болд") {
		t.Errorf("the administrator did not find a colleague's activity: %v", all)
	}
	// A member who is not one reads their own day and the workspace's documents, and
	// nobody else's activity, whatever is asked.
	if mine, _ := Search(ctx, db, Reader{TenantID: ours, UserID: user}, "түрээсийн гэрээ", 3); len(mine) == 0 ||
		!strings.Contains(mine[0].Title, "Бат Дорж") {
		t.Errorf("a member did not find their own activity: %v", mine)
	}
	seen, err := Search(ctx, db, Reader{TenantID: ours, UserID: colleague}, "Бат Дорж түрээсийн гэрээ tokenhub нэргүй гарын үсэг нягтлан", 20)
	if err != nil {
		t.Fatal(err)
	}
	document, own := false, false
	for _, c := range seen {
		if c.Source == "activity" && strings.Contains(c.Title, "Бат Дорж") {
			t.Errorf("a member read another member's activity: %s", c.Title)
		}
		document = document || c.Source == "document"
		own = own || (c.Source == "activity" && strings.Contains(c.Title, "Сараа Болд"))
	}
	if !document || !own {
		t.Errorf("a member should still find the workspace's documents (%v) and their own day (%v): %v", document, own, seen)
	}
	// Nobody named reads nothing.
	if none, _ := Search(ctx, db, Reader{TenantID: ours}, "нягтлан", 3); len(none) != 0 {
		t.Errorf("a reader with no user found %v", none)
	}
}
