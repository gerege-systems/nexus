/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The messenger's HTTP API, end to end over a guarded pool: every request runs
 * as gerege_nexus_tenant with the GUCs dbguard sets, so what these tests see is
 * what the policies and the definer functions allow, not what the superuser
 * the test database connects as could read.
 */

package messages_test

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/access"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/messages"
	personplane "github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

func guardedPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	cfg, err := pgxpool.ParseConfig(testutil.DSN(t))
	if err != nil {
		t.Fatalf("parse dsn: %v", err)
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	pool, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(pool.Close)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := guard.Probe(ctx, pool); err != nil {
		t.Fatalf("probe: %v", err)
	}
	if !guard.Enabled() {
		testutil.Skip(t, "the test database carries no row-level security policies")
	}
	return pool
}

// world is the plain pool for fixtures and the API over the guarded one.
type world struct {
	t     *testing.T
	plain *pgxpool.Pool
	api   http.Handler
}

func newWorld(t *testing.T) *world {
	plain := testutil.DB(t)
	guarded := guardedPool(t)
	authn := auth.New(auth.Deps{DB: guarded, Permissions: access.NewSQLPermissionStore(guarded)})
	r := chi.NewRouter()
	messages.New(guarded, personplane.AsNotifier(personplane.New(guarded)), authn).Routes(r)
	return &world{t: t, plain: plain, api: r}
}

// home is the citizen's own workspace, where they write to organisations from.
func (w *world) home(citizen string) string {
	w.t.Helper()
	var id string
	if err := w.plain.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name, kind, owner_user_id) VALUES ($1, $1, 'personal', $2::uuid) RETURNING id::text`,
		"msg-home-"+strings.ReplaceAll(uuid.NewString(), "-", "")[:12], citizen).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	w.t.Cleanup(func() {
		_, _ = w.plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1::uuid`, id)
	})
	return id
}

func (w *world) slug(org string) string {
	w.t.Helper()
	var slug string
	if err := w.plain.QueryRow(context.Background(), `SELECT slug FROM registry.tenants WHERE id=$1::uuid`, org).Scan(&slug); err != nil {
		w.t.Fatal(err)
	}
	return slug
}

// do calls the API as user acting in tenant, the way auth.Middleware leaves a
// request, and decodes a JSON answer into out when out is not nil.
func (w *world) do(user, tenant, method, path string, body, out any) int {
	w.t.Helper()
	var reader *bytes.Reader
	if body != nil {
		raw, _ := json.Marshal(body)
		reader = bytes.NewReader(raw)
	} else {
		reader = bytes.NewReader(nil)
	}
	ctx := nexus.WithUser(context.Background(), nexus.UserClaims{UserID: user, WorkspaceID: tenant})
	ctx = nexus.WithWorkspaceID(ctx, tenant)
	req := httptest.NewRequest(method, path, reader).WithContext(ctx)
	rec := httptest.NewRecorder()
	w.api.ServeHTTP(rec, req)
	if out != nil && rec.Code < 300 {
		if err := json.Unmarshal(rec.Body.Bytes(), out); err != nil {
			w.t.Fatalf("%s %s: decode %q: %v", method, path, rec.Body.String(), err)
		}
	}
	return rec.Code
}

type conversation struct {
	ID      string `json:"id"`
	Kind    string `json:"kind"`
	Unread  int    `json:"unread"`
	Blocked bool   `json:"blocked"`
}

type message struct {
	ID        string `json:"id"`
	Body      string `json:"body"`
	CreatedAt string `json:"created_at"`
}

func (w *world) openOrg(citizen, home, org string) (int, conversation) {
	w.t.Helper()
	var c conversation
	code := w.do(citizen, home, http.MethodPost, "/messages/conversations", map[string]any{"kind": "org", "slug": w.slug(org)}, &c)
	return code, c
}

func (w *world) send(user, tenant, conv, body string) int {
	w.t.Helper()
	return w.do(user, tenant, http.MethodPost, "/messages/conversations/"+conv+"/messages", map[string]string{"body": body}, nil)
}

// rings counts user's message notifications for conv. The link names the
// workspace user reads conv from, so following it from anywhere can offer the
// switch there.
func (w *world) rings(user, workspace, conv string) int {
	w.t.Helper()
	var n int
	if err := w.plain.QueryRow(context.Background(),
		`SELECT count(*) FROM registry.notifications WHERE user_id=$1::uuid AND kind='message' AND link=$2`,
		user, "/account/messages?c="+conv+"&w="+workspace).Scan(&n); err != nil {
		w.t.Fatal(err)
	}
	return n
}

func TestACitizenOpensOneThreadPerOrganisation(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)

	code, first := w.openOrg(citizen, home, org)
	if code != http.StatusCreated || first.ID == "" || first.Kind != "org" {
		t.Fatalf("first open: %d %+v, want 201 and an org conversation", code, first)
	}
	code, again := w.openOrg(citizen, home, org)
	if code != http.StatusOK || again.ID != first.ID {
		t.Errorf("second open: %d %s, want 200 and the same %s", code, again.ID, first.ID)
	}
}

func TestAClosedOrganisationCannotBeWritten(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	if _, err := w.plain.Exec(context.Background(), `UPDATE registry.tenants SET join_policy='closed' WHERE id=$1::uuid`, org); err != nil {
		t.Fatal(err)
	}
	if code, _ := w.openOrg(citizen, home, org); code != http.StatusNotFound {
		t.Errorf("opening a closed organisation: %d, want 404", code)
	}
}

func TestAfterCursorMissesNothing(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	_, c := w.openOrg(citizen, home, org)

	at := time.Now().UTC().Truncate(time.Microsecond)
	for _, body := range []string{"нэг", "хоёр"} {
		if _, err := w.plain.Exec(context.Background(),
			`INSERT INTO registry.messages (conversation_id, sender_id, body, created_at)
			 VALUES ($1::uuid, $2::uuid, $3, $4)`, c.ID, citizen, body, at); err != nil {
			t.Fatal(err)
		}
	}
	// The cursor walks (created_at, id): whichever of the pair sorts first is "the first".
	var lower string
	if err := w.plain.QueryRow(context.Background(),
		`SELECT id::text FROM registry.messages WHERE conversation_id=$1::uuid ORDER BY created_at, id LIMIT 1`, c.ID).Scan(&lower); err != nil {
		t.Fatal(err)
	}
	cursor := base64.RawURLEncoding.EncodeToString([]byte(at.Format(time.RFC3339Nano) + "|" + lower))

	var page struct {
		Messages []message `json:"messages"`
	}
	path := "/messages/conversations/" + c.ID + "/messages?after=" + cursor
	if code := w.do(citizen, home, http.MethodGet, path, nil, &page); code != http.StatusOK {
		t.Fatalf("after: %d", code)
	}
	if len(page.Messages) != 1 || page.Messages[0].ID == lower {
		t.Errorf("after the first of two in the same instant: %+v, want only the second", page.Messages)
	}
}

func TestAReplyRingsTheCitizenOnce(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager := staff(t, w.plain, org, "manager")
	_, c := w.openOrg(citizen, home, org)

	for _, body := range []string{"Сайн байна уу", "Тусалъя"} {
		if code := w.send(manager, org, c.ID, body); code != http.StatusCreated {
			t.Fatalf("staff reply: %d", code)
		}
	}
	if n := w.rings(citizen, home, c.ID); n != 1 {
		t.Errorf("two replies to an unread thread rang %d times, want 1", n)
	}
	if code := w.do(citizen, home, http.MethodPost, "/messages/conversations/"+c.ID+"/read", nil, nil); code != http.StatusNoContent {
		t.Fatalf("read: %d", code)
	}
	if code := w.send(manager, org, c.ID, "Дахиад"); code != http.StatusCreated {
		t.Fatalf("staff reply after read: %d", code)
	}
	if n := w.rings(citizen, home, c.ID); n != 2 {
		t.Errorf("a reply after reading: %d rings, want 2", n)
	}
	if n := w.rings(manager, org, c.ID); n != 0 {
		t.Errorf("the writer was rung %d times", n)
	}
}

func TestABlockedCitizenReadsButCannotWrite(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager := staff(t, w.plain, org, "manager")
	_, c := w.openOrg(citizen, home, org)
	if code := w.send(citizen, home, c.ID, "Асуулт"); code != http.StatusCreated {
		t.Fatalf("citizen writes: %d", code)
	}
	// From the citizen's home to the organisation's reply-holders.
	if n := w.rings(manager, org, c.ID); n != 1 {
		t.Errorf("the citizen's message rang the manager %d times, want 1", n)
	}

	if code := w.do(manager, org, http.MethodPost, "/messages/conversations/"+c.ID+"/block", nil, nil); code != http.StatusNoContent {
		t.Fatalf("block: %d", code)
	}
	if code := w.do(citizen, home, http.MethodGet, "/messages/conversations/"+c.ID+"/messages", nil, nil); code != http.StatusOK {
		t.Errorf("a blocked citizen reading: %d, want 200", code)
	}
	if code := w.send(citizen, home, c.ID, "Яагаад?"); code != http.StatusForbidden {
		t.Errorf("a blocked citizen writing: %d, want 403", code)
	}
	if code, _ := w.openOrg(citizen, home, org); code != http.StatusForbidden {
		t.Errorf("a blocked citizen opening the thread: %d, want 403", code)
	}

	// A plain member holds no messages.reply and cannot block.
	plainMember := staff(t, w.plain, org, "user")
	if code := w.do(plainMember, org, http.MethodDelete, "/messages/conversations/"+c.ID+"/block", nil, nil); code != http.StatusForbidden {
		t.Errorf("a member without messages.reply unblocking: %d, want 403", code)
	}
	if code := w.do(manager, org, http.MethodDelete, "/messages/conversations/"+c.ID+"/block", nil, nil); code != http.StatusNoContent {
		t.Fatalf("unblock: %d", code)
	}
	if code := w.send(citizen, home, c.ID, "Баярлалаа"); code != http.StatusCreated {
		t.Errorf("an unblocked citizen writing: %d, want 201", code)
	}
}

func TestUnreadCountsConversationsNotMessages(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager := staff(t, w.plain, org, "manager")
	_, c := w.openOrg(citizen, home, org)
	for _, body := range []string{"1", "2", "3"} {
		if code := w.send(manager, org, c.ID, body); code != http.StatusCreated {
			t.Fatalf("reply: %d", code)
		}
	}
	var unread struct {
		Count int `json:"count"`
	}
	if code := w.do(citizen, home, http.MethodGet, "/messages/unread", nil, &unread); code != http.StatusOK || unread.Count != 1 {
		t.Errorf("unread: %d %d, want 200 and 1", code, unread.Count)
	}
	// The writer has nothing unread: what they wrote is not news to them.
	if code := w.do(manager, org, http.MethodGet, "/messages/unread", nil, &unread); code != http.StatusOK || unread.Count != 0 {
		t.Errorf("the writer's unread: %d %d, want 200 and 0", code, unread.Count)
	}
	if code := w.do(citizen, home, http.MethodPost, "/messages/conversations/"+c.ID+"/read", nil, nil); code != http.StatusNoContent {
		t.Fatalf("read: %d", code)
	}
	if code := w.do(citizen, home, http.MethodGet, "/messages/unread", nil, &unread); code != http.StatusOK || unread.Count != 0 {
		t.Errorf("unread after reading: %d %d, want 200 and 0", code, unread.Count)
	}
}

func TestStaffCannotAddAnOutsider(t *testing.T) {
	w := newWorld(t)
	org, other := organisation(t, w.plain), organisation(t, w.plain)
	a, b := staff(t, w.plain, org, "user"), staff(t, w.plain, org, "user")
	outsider := staff(t, w.plain, other, "user")

	body := map[string]any{"kind": "staff", "member_ids": []string{b, outsider}}
	if code := w.do(a, org, http.MethodPost, "/messages/conversations", body, nil); code != http.StatusBadRequest {
		t.Errorf("a conversation with another organisation's member: %d, want 400", code)
	}

	// Two people, no title: the second open finds the first.
	var first, again conversation
	pair := map[string]any{"kind": "staff", "member_ids": []string{b}}
	if code := w.do(a, org, http.MethodPost, "/messages/conversations", pair, &first); code != http.StatusCreated {
		t.Fatalf("open a pair: %d", code)
	}
	if code := w.do(b, org, http.MethodPost, "/messages/conversations", map[string]any{"kind": "staff", "member_ids": []string{a}}, &again); code != http.StatusOK || again.ID != first.ID {
		t.Errorf("the pair opened from the other side: %d %s, want 200 and %s", code, again.ID, first.ID)
	}
	if code := w.do(a, org, http.MethodPost, "/messages/conversations/"+first.ID+"/members", map[string]any{"user_ids": []string{outsider}}, nil); code != http.StatusBadRequest {
		t.Errorf("adding an outsider: %d, want 400", code)
	}
}

// staff_name is who typed a reply made as the organisation. The citizen reads
// the organisation's name as sender_name and the staff member's under it,
// although person_isolation hides that person from them (message_staff_name).
func TestAReplyAsTheOrganisationNamesWhoTypedIt(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager, colleague := staff(t, w.plain, org, "manager"), staff(t, w.plain, org, "manager")
	_, c := w.openOrg(citizen, home, org)
	if code := w.send(citizen, home, c.ID, "Асуулт"); code != http.StatusCreated {
		t.Fatalf("citizen writes: %d", code)
	}
	if code := w.send(manager, org, c.ID, "Хариулт"); code != http.StatusCreated {
		t.Fatalf("staff reply: %d", code)
	}
	var orgName, managerName string
	if err := w.plain.QueryRow(context.Background(),
		`SELECT (SELECT name FROM registry.tenants WHERE id=$1::uuid), (SELECT name FROM registry.users WHERE id=$2::uuid)`,
		org, manager).Scan(&orgName, &managerName); err != nil {
		t.Fatal(err)
	}
	type page struct {
		Messages []struct {
			SenderName string  `json:"sender_name"`
			StaffName  *string `json:"staff_name"`
		} `json:"messages"`
	}
	var mine, theirs page
	if code := w.do(colleague, org, http.MethodGet, "/messages/conversations/"+c.ID+"/messages", nil, &theirs); code != http.StatusOK || len(theirs.Messages) != 2 {
		t.Fatalf("colleague reads: %d, %d messages", code, len(theirs.Messages))
	}
	if q := theirs.Messages[0]; q.StaffName != nil {
		t.Errorf("the citizen's message carries staff_name %q", *q.StaffName)
	}
	if r := theirs.Messages[1]; r.StaffName == nil || *r.StaffName != managerName {
		t.Errorf("the colleague reads staff_name %v, want %q", r.StaffName, managerName)
	}
	if code := w.do(citizen, home, http.MethodGet, "/messages/conversations/"+c.ID+"/messages", nil, &mine); code != http.StatusOK || len(mine.Messages) != 2 {
		t.Fatalf("citizen reads: %d, %d messages", code, len(mine.Messages))
	}
	if q := mine.Messages[0]; q.StaffName != nil {
		t.Errorf("the citizen's own message carries staff_name %q for the citizen", *q.StaffName)
	}
	if r := mine.Messages[1]; r.SenderName != orgName || r.StaffName == nil || *r.StaffName != managerName {
		t.Errorf("the citizen reads the reply as %q / %v, want %q / %q", r.SenderName, r.StaffName, orgName, managerName)
	}
}

func TestAnyMemberListsOnlyTheirOwnColleagues(t *testing.T) {
	w := newWorld(t)
	org, other := organisation(t, w.plain), organisation(t, w.plain)
	a, b := staff(t, w.plain, org, "user"), staff(t, w.plain, org, "user")
	outsider := staff(t, w.plain, other, "user")

	var got struct {
		Colleagues []struct {
			ID   string `json:"id"`
			Name string `json:"name"`
		} `json:"colleagues"`
	}
	if code := w.do(a, org, http.MethodGet, "/messages/colleagues", nil, &got); code != http.StatusOK {
		t.Fatalf("a plain member lists colleagues: %d", code)
	}
	ids := map[string]bool{}
	for _, c := range got.Colleagues {
		ids[c.ID] = true
	}
	if !ids[b] || ids[a] || ids[outsider] || len(ids) != 1 {
		t.Errorf("colleagues %v, want only %s (not the caller %s, not the outsider %s)", ids, b, a, outsider)
	}

	citizen := person(t, w.plain)
	if code := w.do(citizen, w.home(citizen), http.MethodGet, "/messages/colleagues", nil, &got); code != http.StatusOK || len(got.Colleagues) != 0 {
		t.Errorf("at home: %d, %d colleagues, want 200 and none", code, len(got.Colleagues))
	}
}

// A citizen's message rings those who may answer it, in the organisation, and
// nobody else: a plain member reads no citizen thread, so is not told of one.
func TestACitizensMessageRingsOnlyThoseWhoAnswer(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager, plainMember := staff(t, w.plain, org, "manager"), staff(t, w.plain, org, "user")
	_, c := w.openOrg(citizen, home, org)
	if code := w.send(citizen, home, c.ID, "Асуулт"); code != http.StatusCreated {
		t.Fatalf("citizen writes: %d", code)
	}
	if n := w.rings(manager, org, c.ID); n != 1 {
		t.Errorf("the manager was rung %d times at the organisation's link, want 1", n)
	}
	var rung int
	if err := w.plain.QueryRow(context.Background(),
		`SELECT count(*) FROM registry.notifications WHERE user_id=$1::uuid AND kind='message'`, plainMember).Scan(&rung); err != nil {
		t.Fatal(err)
	}
	if rung != 0 {
		t.Errorf("a member without messages.reply was rung %d times, want 0", rung)
	}
}

// The organisation's side lists what its staff may answer; a member's own
// thread with their organisation stays in their home. A plain member lists
// only the staff conversations they are in.
func TestTheOrganisationSideListsWhatItsStaffAnswer(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager, plainMember, colleague := staff(t, w.plain, org, "manager"), staff(t, w.plain, org, "user"), staff(t, w.plain, org, "user")
	managerHome := w.home(manager)
	_, theirs := w.openOrg(citizen, home, org)
	_, own := w.openOrg(manager, managerHome, org)
	var pair conversation
	if code := w.do(plainMember, org, http.MethodPost, "/messages/conversations",
		map[string]any{"kind": "staff", "member_ids": []string{colleague}}, &pair); code != http.StatusCreated {
		t.Fatalf("open a pair: %d", code)
	}

	list := func(user, tenant string) map[string]bool {
		var got struct {
			Conversations []conversation `json:"conversations"`
		}
		if code := w.do(user, tenant, http.MethodGet, "/messages/conversations", nil, &got); code != http.StatusOK {
			t.Fatalf("list: %d", code)
		}
		ids := map[string]bool{}
		for _, c := range got.Conversations {
			ids[c.ID] = true
		}
		return ids
	}
	// Their own citizen thread too: they may answer it as the organisation (migration 00198).
	if ids := list(manager, org); !ids[theirs.ID] || !ids[own.ID] {
		t.Errorf("the manager at the organisation lists %v, want the citizen's %s and their own %s", ids, theirs.ID, own.ID)
	}
	// Written from the organisation it is the organisation's reply; from home, the citizen's.
	var fromOrg, fromHome struct {
		AsTenant bool `json:"as_tenant"`
	}
	w.do(manager, org, http.MethodPost, "/messages/conversations/"+own.ID+"/messages", map[string]string{"body": "Байгууллагаас"}, &fromOrg)
	w.do(manager, managerHome, http.MethodPost, "/messages/conversations/"+own.ID+"/messages", map[string]string{"body": "Гэрээс"}, &fromHome)
	if !fromOrg.AsTenant || fromHome.AsTenant {
		t.Errorf("as_tenant from the organisation %v, from home %v; want true, false", fromOrg.AsTenant, fromHome.AsTenant)
	}
	if ids := list(manager, managerHome); !ids[own.ID] || len(ids) != 1 {
		t.Errorf("the manager at home lists %v, want only their own %s", ids, own.ID)
	}
	if ids := list(plainMember, org); !ids[pair.ID] || len(ids) != 1 {
		t.Errorf("a plain member lists %v, want only their pair %s", ids, pair.ID)
	}
}

// The citizen reads a reply as the organisation's: no staff account id.
func TestTheCitizenIsNotToldWhichAccountReplied(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager := staff(t, w.plain, org, "manager")
	_, c := w.openOrg(citizen, home, org)
	if code := w.send(manager, org, c.ID, "Хариулт"); code != http.StatusCreated {
		t.Fatalf("staff reply: %d", code)
	}
	type page struct {
		Messages []struct {
			SenderID *string `json:"sender_id"`
		} `json:"messages"`
	}
	var mine, theirs page
	if code := w.do(citizen, home, http.MethodGet, "/messages/conversations/"+c.ID+"/messages", nil, &mine); code != http.StatusOK || len(mine.Messages) != 1 {
		t.Fatalf("citizen reads: %d", code)
	}
	if id := mine.Messages[0].SenderID; id != nil {
		t.Errorf("the citizen reads sender_id %q on the organisation's reply, want none", *id)
	}
	if code := w.do(manager, org, http.MethodGet, "/messages/conversations/"+c.ID+"/messages", nil, &theirs); code != http.StatusOK || len(theirs.Messages) != 1 {
		t.Fatalf("staff reads: %d", code)
	}
	if id := theirs.Messages[0].SenderID; id == nil || *id != manager {
		t.Errorf("the organisation reads sender_id %v, want %s", id, manager)
	}
}
