/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The organisation's half: answering somebody who asked to be let in.
 *
 * Nothing here is privileged, which is what these tests are mostly saying. The
 * queue is this workspace's own rows and the decision is an ordinary write; the
 * only thing that leaves the workspace is the asker's copy, and it goes through
 * the capability the platform publishes for everybody.
 */

package access

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

func joinPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	pool := testutil.DB(t)
	return pool
}

// asker builds the whole situation in one call: a citizen with a home, an
// organisation, and an open request between them.
func asker(t *testing.T, pool *pgxpool.Pool) (userID, orgID, requestID string) {
	t.Helper()
	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]

	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x',$2) RETURNING id::text`,
		"joiner-"+suffix+"@example.mn", "Иргэн "+suffix).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, userID) })

	var homeID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name, kind, owner_user_id)
		 VALUES ($1, $2, 'personal', $3::uuid) RETURNING id::text`,
		"home-"+suffix, "Иргэн "+suffix, userID).Scan(&homeID); err != nil {
		t.Fatal(err)
	}

	var slug string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text, slug`,
		"org-"+suffix).Scan(&orgID, &slug); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, orgID) })

	// Asked through the real database function, so the row under test is the
	// one it makes rather than one this file invented. The person plane's Ask
	// is this call plus the asker's PENDING copy; it is not imported because a
	// workspace package must not import a plane (planes_test.go).
	feed := dbPersonFeed{pool}
	nexus.Provide[nexus.PersonFeed](feed)
	if err := pool.QueryRow(ctx,
		`SELECT request_id::text FROM registry.request_to_join($1::uuid, $2::text, $3::text)`,
		userID, slug, "Намайг оруулна уу").Scan(&requestID); err != nil {
		t.Fatal(err)
	}
	if err := feed.PublishTo(ctx, userID, nexus.PersonItem{
		SourceApp: "io.gerege.nexus.core", SourceRef: requestID, ProviderWorkspaceID: orgID,
		Code: "join_request", Status: "PENDING",
	}); err != nil {
		t.Fatal(err)
	}
	return userID, orgID, requestID
}

// dbPersonFeed is the PersonFeed capability as the platform provides it: the
// write is registry.publish_person_item, which is where every rule lives.
type dbPersonFeed struct{ db *pgxpool.Pool }

func (f dbPersonFeed) Publish(context.Context, int64, nexus.PersonItem) error {
	return errors.New("not used by these tests")
}

func (f dbPersonFeed) PublishTo(ctx context.Context, accountID string, item nexus.PersonItem) error {
	var provider any
	if item.ProviderWorkspaceID != "" {
		provider = item.ProviderWorkspaceID
	}
	_, err := f.db.Exec(ctx,
		`SELECT registry.publish_person_item($1::uuid, $2::uuid, $3::text, $4::text, $5::text, $6::text, $7::text)`,
		accountID, provider, item.SourceApp, item.SourceRef, item.Code, item.Status, item.Answer)
	return err
}

func handlersFor(pool *pgxpool.Pool) *Handlers {
	return New(pool, nil, auth.New(auth.Deps{DB: pool}))
}

// Accepting makes the membership and tells them.
func TestAcceptingAJoinRequestAddsTheMemberAndAnswersThem(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	userID, orgID, requestID := asker(t, pool)

	if err := handlersFor(pool).Decide(ctx, orgID, requestID, userID, true); err != nil {
		t.Fatalf("accept: %v", err)
	}

	var member bool
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM workspace.memberships WHERE tenant_id=$1::uuid AND user_id=$2::uuid)`,
		orgID, userID).Scan(&member); err != nil {
		t.Fatal(err)
	}
	if !member {
		t.Error("the request was accepted and no membership was written")
	}

	var status, copyStatus string
	if err := pool.QueryRow(ctx,
		`SELECT status FROM workspace.join_requests WHERE id = $1::uuid`, requestID).Scan(&status); err != nil {
		t.Fatal(err)
	}
	if err := pool.QueryRow(ctx,
		`SELECT status FROM registry.person_items WHERE source_ref = $1`, requestID).Scan(&copyStatus); err != nil {
		t.Fatalf("the asker was not told: %v", err)
	}
	if status != "ACCEPTED" || copyStatus != "ACCEPTED" {
		t.Errorf("the request says %q and the asker's copy says %q", status, copyStatus)
	}
}

// Declining tells them too, and adds nobody.
//
// The second half matters more than it looks: a decline that quietly wrote a
// membership would be the worst possible bug here, and it is one line away.
func TestDecliningAddsNobodyAndStillAnswers(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	userID, orgID, requestID := asker(t, pool)

	if err := handlersFor(pool).Decide(ctx, orgID, requestID, userID, false); err != nil {
		t.Fatalf("decline: %v", err)
	}

	var member bool
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM workspace.memberships WHERE tenant_id=$1::uuid AND user_id=$2::uuid)`,
		orgID, userID).Scan(&member); err != nil {
		t.Fatal(err)
	}
	if member {
		t.Error("a declined request added the person anyway")
	}

	var copyStatus string
	if err := pool.QueryRow(ctx,
		`SELECT status FROM registry.person_items WHERE source_ref = $1`, requestID).Scan(&copyStatus); err != nil {
		t.Fatalf("the asker was not told: %v", err)
	}
	if copyStatus != "DECLINED" {
		t.Errorf("the asker's copy says %q", copyStatus)
	}
}

// Answering twice is answered once.
//
// Two administrators open the screen, both press accept. The second finds the
// row no longer pending and stops — without this the membership insert would
// run twice, and the asker's copy would be rewritten by whichever landed last.
func TestARequestIsAnsweredOnlyOnce(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	userID, orgID, requestID := asker(t, pool)
	handlers := handlersFor(pool)

	if err := handlers.Decide(ctx, orgID, requestID, userID, true); err != nil {
		t.Fatal(err)
	}
	err := handlers.Decide(ctx, orgID, requestID, userID, false)
	if err == nil {
		t.Fatal("the same request was answered twice")
	}
	if !strings.Contains(err.Error(), "no open request") {
		t.Errorf("the second answer failed for an unexpected reason: %v", err)
	}
}

// An approved request makes somebody a member and nothing more.
//
// The role comes from 00008's trigger — `user`, the smallest the platform has
// — and nothing in this path adds to it. The check is here because the
// opposite is invisible until it matters: an approval that quietly granted
// `admin` would look exactly like this one until the day somebody deleted an
// organisation's data.
func TestAnApprovedRequestGrantsOnlyTheSmallestRole(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	userID, tenantID, requestID := asker(t, pool)

	if err := handlersFor(pool).Decide(ctx, tenantID, requestID, userID, true); err != nil {
		t.Fatalf("approve the request: %v", err)
	}

	rows, err := pool.Query(ctx, `
		SELECT r.code FROM workspace.memberships m
		  JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		  JOIN workspace.roles r ON r.id = mr.role_id
		 WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid
		 ORDER BY r.code`, tenantID, userID)
	if err != nil {
		t.Fatalf("read the roles: %v", err)
	}
	defer rows.Close()
	var codes []string
	for rows.Next() {
		var code string
		if err := rows.Scan(&code); err != nil {
			t.Fatalf("read a role: %v", err)
		}
		codes = append(codes, code)
	}
	if len(codes) != 1 || codes[0] != "user" {
		t.Fatalf("an approved request granted %v, want exactly the user role", codes)
	}
}

// recordingNotifier is the Notifier capability, keeping what it was asked to ring.
type recordingNotifier struct{ sent *[]nexus.Notification }

func (n recordingNotifier) Notify(_ context.Context, msg nexus.Notification) error {
	*n.sent = append(*n.sent, msg)
	return nil
}

// The person hears the answer on their bell, pointing at their «Илгээсэн»
// (docs/REQUESTS.md): one notification per decision, accepted or declined.
func TestADecisionRingsThePerson(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	var sent []nexus.Notification
	nexus.Provide[nexus.Notifier](recordingNotifier{&sent})

	for _, accept := range []bool{true, false} {
		sent = nil
		userID, orgID, requestID := asker(t, pool)
		if err := handlersFor(pool).Decide(ctx, orgID, requestID, userID, accept); err != nil {
			t.Fatalf("decide %v: %v", accept, err)
		}
		if len(sent) != 1 {
			t.Fatalf("decide %v rang %d times, want once", accept, len(sent))
		}
		n := sent[0]
		if n.UserID != userID || n.Kind != "join.decided" || n.Link != "/account/messages?f=requests" || n.Title["mn"] == "" {
			t.Errorf("decide %v rang %+v", accept, n)
		}
		if got := strings.Contains(n.Title["mn"], "гишүүнээр авлаа"); got != accept {
			t.Errorf("decide %v said %q", accept, n.Title["mn"])
		}
	}
}

// The organisation's own «Хүсэлт» (00176): a citizen's request to it is in its
// Inbox, its "ask" to a citizen in its Outbox, and neither is another's.
func TestAnOrganisationReadsItsOwnRequests(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	userID, orgID, requestID := asker(t, pool)
	if _, err := pool.Exec(ctx,
		`INSERT INTO registry.notifications (user_id, sender_tenant_id, app_id, key, kind, title, body, link)
		 VALUES ($1::uuid, $2::uuid, 'mn.document.app', $3, 'ask.sign', '{"mn":"Гарын үсэг зурна уу"}', '{"mn":""}', '/my')`,
		userID, orgID, "sign:"+requestID); err != nil {
		t.Fatal(err)
	}

	var inbox, outbox int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM registry.organisation_inbox($1::uuid) WHERE id::text <> ''`, orgID).Scan(&inbox); err != nil {
		t.Fatal(err)
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM registry.organisation_outbox($1::uuid, 'mn') WHERE title = 'Гарын үсэг зурна уу'`, orgID).Scan(&outbox); err != nil {
		t.Fatal(err)
	}
	if inbox != 1 || outbox != 1 {
		t.Fatalf("the organisation reads %d requests in and %d out, want 1 and 1", inbox, outbox)
	}

	// A session acting in another organisation is refused.
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SELECT set_config('app.current_tenant', $1, true)`, uuid.NewString()); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SELECT * FROM registry.organisation_inbox($1::uuid)`, orgID); err == nil {
		t.Error("another organisation's session read this one's Inbox")
	}
}
