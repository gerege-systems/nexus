/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Who may read a conversation, held by the database itself (migration 00197).
 *
 * The policy under test: conversation_party (SELECT on all three tables).
 * The tenant role writes nothing directly; read marks move only through
 * mark_conversation_read and post_message.
 *
 * Every read below runs as gerege_nexus_tenant with the GUCs a bound session
 * sets, because the test database connects as a superuser and a query made as
 * that would see every row whether or not the policies were there.
 */

package messages_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
)

func person(t *testing.T, pool *pgxpool.Pool) string {
	t.Helper()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x',$2) RETURNING id::text`,
		"msg-"+suffix+"@example.mn", "Хүн "+suffix).Scan(&id); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1::uuid`, id) })
	return id
}

func organisation(t *testing.T, pool *pgxpool.Pool) string {
	t.Helper()
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"msg-org-"+strings.ReplaceAll(uuid.NewString(), "-", "")[:12]).Scan(&id); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1::uuid`, id) })
	return id
}

// staff makes a member of org holding role (the membership trigger already
// gives every member 'user').
func staff(t *testing.T, pool *pgxpool.Pool, org, role string) string {
	t.Helper()
	ctx := context.Background()
	id := person(t, pool)
	var membership string
	if err := pool.QueryRow(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid,$2::uuid) RETURNING id::text`,
		org, id).Scan(&membership); err != nil {
		t.Fatal(err)
	}
	if role != "user" {
		if _, err := pool.Exec(ctx,
			`INSERT INTO workspace.membership_roles (membership_id, role_id)
			 SELECT $1::uuid, id FROM workspace.roles WHERE tenant_id = $2::uuid AND code = $3`,
			membership, org, role); err != nil {
			t.Fatal(err)
		}
	}
	return id
}

func orgThread(t *testing.T, pool *pgxpool.Pool, org, citizen string) string {
	t.Helper()
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.conversations (kind, tenant_id, citizen_id, created_by)
		 VALUES ('org', $1::uuid, $2::uuid, $2::uuid) RETURNING id::text`, org, citizen).Scan(&id); err != nil {
		t.Fatal(err)
	}
	return id
}

func staffThread(t *testing.T, pool *pgxpool.Pool, org string, members ...string) string {
	t.Helper()
	ctx := context.Background()
	var id string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.conversations (kind, tenant_id, title) VALUES ('staff', $1::uuid, 'Баг') RETURNING id::text`,
		org).Scan(&id); err != nil {
		t.Fatal(err)
	}
	for _, m := range members {
		if _, err := pool.Exec(ctx,
			`INSERT INTO registry.conversation_participants (conversation_id, user_id) VALUES ($1::uuid,$2::uuid)`,
			id, m); err != nil {
			t.Fatal(err)
		}
	}
	return id
}

// as runs fn in a transaction bound the way a session binds one, and rolls it
// back unless commit is set.
func as(t *testing.T, pool *pgxpool.Pool, user, tenant string, commit bool, fn func(pgx.Tx) error) error {
	t.Helper()
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx,
		`SELECT set_config('app.current_user', $1, true), set_config('app.current_tenant', $2, true)`,
		user, tenant); err != nil {
		t.Fatal(err)
	}
	if err := fn(tx); err != nil {
		return err
	}
	if commit {
		return tx.Commit(ctx)
	}
	return nil
}

func count(t *testing.T, pool *pgxpool.Pool, user, tenant, query string) int {
	t.Helper()
	var n int
	if err := as(t, pool, user, tenant, false, func(tx pgx.Tx) error {
		return tx.QueryRow(context.Background(), query).Scan(&n)
	}); err != nil {
		t.Fatalf("%s: %v", query, err)
	}
	return n
}

func post(t *testing.T, pool *pgxpool.Pool, user, tenant, conversation, body string) error {
	t.Helper()
	return as(t, pool, user, tenant, true, func(tx pgx.Tx) error {
		_, err := tx.Exec(context.Background(), `SELECT registry.post_message($1::uuid, $2)`, conversation, body)
		return err
	})
}

func sqlstate(err error) string {
	var pg *pgconn.PgError
	if errors.As(err, &pg) {
		return pg.Code
	}
	return ""
}

func TestACitizenReadsOnlyTheirOwnThread(t *testing.T) {
	pool := testutil.DB(t)
	org := organisation(t, pool)
	a, b := person(t, pool), person(t, pool)
	ta, tb := orgThread(t, pool, org, a), orgThread(t, pool, org, b)
	for i := 0; i < 2; i++ {
		if err := post(t, pool, a, "", ta, "Сайн байна уу"); err != nil {
			t.Fatalf("A posts: %v", err)
		}
	}
	if err := post(t, pool, b, "", tb, "Асуулт"); err != nil {
		t.Fatalf("B posts: %v", err)
	}

	if n := count(t, pool, a, "", `SELECT count(*) FROM registry.messages`); n != 2 {
		t.Errorf("A reads %d messages, want their own 2", n)
	}
	if n := count(t, pool, a, "", `SELECT count(*) FROM registry.conversations`); n != 1 {
		t.Errorf("A sees %d conversations, want 1", n)
	}
	if err := post(t, pool, a, "", tb, "Хөндлөнгөөс"); sqlstate(err) != "42501" {
		t.Errorf("A posting into B's thread: %v, want insufficient_privilege", err)
	}
}

func TestAnotherOrganisationsStaffSeesNothing(t *testing.T) {
	pool := testutil.DB(t)
	org, other := organisation(t, pool), organisation(t, pool)
	citizen := person(t, pool)
	thread := orgThread(t, pool, org, citizen)
	if err := post(t, pool, citizen, "", thread, "Сайн уу"); err != nil {
		t.Fatal(err)
	}
	admin := staff(t, pool, other, "admin")

	// Even naming the first organisation as the tenant: the membership is
	// what counts, not the GUC.
	for _, tenant := range []string{other, org} {
		if n := count(t, pool, admin, tenant, `SELECT count(*) FROM registry.conversations`); n != 0 {
			t.Errorf("another organisation's admin (tenant %s) sees %d conversations", tenant, n)
		}
		if n := count(t, pool, admin, tenant, `SELECT count(*) FROM registry.messages`); n != 0 {
			t.Errorf("another organisation's admin (tenant %s) reads %d messages", tenant, n)
		}
	}
}

func TestAMemberWithoutReplySeesNoCitizenThreads(t *testing.T) {
	pool := testutil.DB(t)
	org := organisation(t, pool)
	citizen := person(t, pool)
	orgThread(t, pool, org, citizen)
	user, manager, admin := staff(t, pool, org, "user"), staff(t, pool, org, "manager"), staff(t, pool, org, "admin")

	const q = `SELECT count(*) FROM registry.conversations WHERE kind = 'org'`
	if n := count(t, pool, user, org, q); n != 0 {
		t.Errorf("a plain member sees %d citizen threads, want 0", n)
	}
	if n := count(t, pool, manager, org, q); n != 1 {
		t.Errorf("a manager sees %d citizen threads, want 1", n)
	}
	if n := count(t, pool, admin, org, q); n != 1 {
		t.Errorf("an admin sees %d citizen threads, want 1", n)
	}
}

func TestAnInactiveMemberLosesTheStaffConversation(t *testing.T) {
	pool := testutil.DB(t)
	org := organisation(t, pool)
	a, b := staff(t, pool, org, "user"), staff(t, pool, org, "user")
	thread := staffThread(t, pool, org, a, b)
	if err := post(t, pool, a, org, thread, "Уулзалт 3 цагт"); err != nil {
		t.Fatalf("an active participant posts: %v", err)
	}
	if n := count(t, pool, b, org, `SELECT count(*) FROM registry.conversations`); n != 1 {
		t.Fatalf("an active participant sees %d conversations, want 1", n)
	}

	if _, err := pool.Exec(context.Background(),
		`UPDATE workspace.memberships SET active = false WHERE tenant_id = $1::uuid AND user_id = $2::uuid`, org, b); err != nil {
		t.Fatal(err)
	}
	if n := count(t, pool, b, org, `SELECT count(*) FROM registry.conversations`); n != 0 {
		t.Errorf("an inactive member still sees %d conversations", n)
	}
	if n := count(t, pool, b, org, `SELECT count(*) FROM registry.messages`); n != 0 {
		t.Errorf("an inactive member still reads %d messages", n)
	}
	if err := post(t, pool, b, org, thread, "Би байна"); sqlstate(err) != "42501" {
		t.Errorf("an inactive member posting: %v, want insufficient_privilege", err)
	}
}

func TestABlockedCitizenCannotPost(t *testing.T) {
	pool := testutil.DB(t)
	org := organisation(t, pool)
	citizen := person(t, pool)
	manager := staff(t, pool, org, "manager")
	thread := orgThread(t, pool, org, citizen)
	if _, err := pool.Exec(context.Background(),
		`UPDATE registry.conversations SET blocked_at = now() WHERE id = $1::uuid`, thread); err != nil {
		t.Fatal(err)
	}

	err := post(t, pool, citizen, "", thread, "Яагаад?")
	if sqlstate(err) != "42501" || !strings.Contains(err.Error(), "blocked") {
		t.Errorf("a blocked citizen posting: %v, want insufficient_privilege 'blocked'", err)
	}
	if err := post(t, pool, manager, org, thread, "Хаалттай"); err != nil {
		t.Errorf("the organisation answering a blocked thread: %v", err)
	}
}

func TestPostingIsRateLimited(t *testing.T) {
	pool := testutil.DB(t)
	org := organisation(t, pool)
	citizen := person(t, pool)
	thread := orgThread(t, pool, org, citizen)
	for i := 0; i < 30; i++ {
		if err := post(t, pool, citizen, "", thread, "мессеж"); err != nil {
			t.Fatalf("message %d: %v", i+1, err)
		}
	}
	err := post(t, pool, citizen, "", thread, "дахиад")
	if sqlstate(err) != "54000" || !strings.Contains(err.Error(), "rate") {
		t.Errorf("the 31st message in a minute: %v, want 54000 'rate'", err)
	}
}

func TestAStaffReplyIsTheOrganisations(t *testing.T) {
	pool := testutil.DB(t)
	org := organisation(t, pool)
	citizen := person(t, pool)
	manager := staff(t, pool, org, "manager")
	thread := orgThread(t, pool, org, citizen)
	if err := post(t, pool, citizen, "", thread, "Асуулт"); err != nil {
		t.Fatal(err)
	}
	if err := post(t, pool, manager, org, thread, "Хариулт"); err != nil {
		t.Fatal(err)
	}

	rows, err := pool.Query(context.Background(),
		`SELECT sender_id::text, as_tenant FROM registry.messages WHERE conversation_id = $1::uuid`, thread)
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]bool{}
	for rows.Next() {
		var sender string
		var asTenant bool
		if err := rows.Scan(&sender, &asTenant); err != nil {
			t.Fatal(err)
		}
		got[sender] = asTenant
	}
	if rows.Err() != nil {
		t.Fatal(rows.Err())
	}
	if len(got) != 2 || got[citizen] || !got[manager] {
		t.Errorf("as_tenant by sender = %v; want the citizen false and the manager true", got)
	}

	// Posting marks the thread read for the one who wrote.
	var marked int
	if err := pool.QueryRow(context.Background(),
		`SELECT count(*) FROM registry.conversation_participants p
		   JOIN registry.conversations c ON c.id = p.conversation_id
		  WHERE p.conversation_id = $1::uuid AND p.last_read_at = c.last_message_at`, thread).Scan(&marked); err != nil {
		t.Fatal(err)
	}
	if marked != 1 {
		t.Errorf("%d participants are marked read up to the last message, want the last sender", marked)
	}
}

// Read marks move only through the definer functions: the tenant role has no
// UPDATE on the table, so a direct write is refused rather than filtered.
func TestTheTenantRoleCannotWriteReadMarks(t *testing.T) {
	pool := testutil.DB(t)
	org := organisation(t, pool)
	a, b := staff(t, pool, org, "user"), staff(t, pool, org, "user")
	thread := staffThread(t, pool, org, a, b)

	for _, whose := range []string{a, b} {
		err := as(t, pool, a, org, false, func(tx pgx.Tx) error {
			_, err := tx.Exec(context.Background(),
				`UPDATE registry.conversation_participants SET last_read_at = now()
				  WHERE conversation_id = $1::uuid AND user_id = $2::uuid`, thread, whose)
			return err
		})
		if sqlstate(err) != "42501" {
			t.Errorf("a direct update of %s's read mark: %v, want insufficient_privilege", whose, err)
		}
	}
}

// A later post never moves the writer's read mark back (greatest, as
// mark_conversation_read does).
func TestPostingNeverMovesTheReadMarkBack(t *testing.T) {
	pool := testutil.DB(t)
	org := organisation(t, pool)
	a, b := staff(t, pool, org, "user"), staff(t, pool, org, "user")
	thread := staffThread(t, pool, org, a, b)
	if _, err := pool.Exec(context.Background(),
		`UPDATE registry.conversation_participants SET last_read_at = now() + interval '1 day'
		  WHERE conversation_id = $1::uuid AND user_id = $2::uuid`, thread, a); err != nil {
		t.Fatal(err)
	}
	if err := post(t, pool, a, org, thread, "Сайн уу"); err != nil {
		t.Fatal(err)
	}
	var ahead bool
	if err := pool.QueryRow(context.Background(),
		`SELECT last_read_at > now() + interval '1 hour' FROM registry.conversation_participants
		  WHERE conversation_id = $1::uuid AND user_id = $2::uuid`, thread, a).Scan(&ahead); err != nil {
		t.Fatal(err)
	}
	if !ahead {
		t.Error("posting moved the writer's read mark back")
	}
}

// message_staff_name tells who typed a reply only to someone who may read the
// conversation: not to another organisation's staff, nor to a member without
// messages.reply.
func TestTheStaffNameIsHiddenFromNonReaders(t *testing.T) {
	pool := testutil.DB(t)
	org, other := organisation(t, pool), organisation(t, pool)
	citizen := person(t, pool)
	manager := staff(t, pool, org, "manager")
	user := staff(t, pool, org, "user")
	stranger := staff(t, pool, other, "admin")
	thread := orgThread(t, pool, org, citizen)
	if err := post(t, pool, manager, org, thread, "Хариулт"); err != nil {
		t.Fatal(err)
	}
	var msg string
	if err := pool.QueryRow(context.Background(),
		`SELECT id::text FROM registry.messages WHERE conversation_id = $1::uuid`, thread).Scan(&msg); err != nil {
		t.Fatal(err)
	}

	name := func(who, tenant string) *string {
		var n *string
		if err := as(t, pool, who, tenant, false, func(tx pgx.Tx) error {
			return tx.QueryRow(context.Background(), `SELECT registry.message_staff_name($1::uuid)`, msg).Scan(&n)
		}); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if n := name(citizen, ""); n == nil || *n == "" {
		t.Error("the citizen does not read who typed the reply")
	}
	for label, who := range map[string][2]string{
		"another organisation's admin":         {stranger, other},
		"another organisation's admin, naming": {stranger, org},
		"a member without messages.reply":      {user, org},
	} {
		if n := name(who[0], who[1]); n != nil {
			t.Errorf("%s reads the staff name %q, want NULL", label, *n)
		}
	}
}
