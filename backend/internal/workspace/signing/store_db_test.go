/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
)

// What the signing store promises, asked of a database.
//
// The file it sits beside says it in one line — "every statement here is scoped
// by tenant_id; there is no query here that can read across tenants" — and
// until now nothing checked it. It cannot be checked anywhere else: the
// scoping is in the WHERE clauses, the batch's refusal is a subquery's row
// count, the archive is a column rather than a DELETE, and the sweep is a
// predicate over three states. Every one of those is a claim about what
// PostgreSQL does with these statements.
//
// This is also the app whose output is evidence. A signature that the wrong
// organisation can read, or that a sweep expires while somebody is still
// holding their card to the reader, is not a rendering bug.

func testStore(t *testing.T) (*store, *pgxpool.Pool) {
	t.Helper()
	pool := testutil.DB(t)
	return &store{db: pool}, pool
}

// boundStore is the store on the API's own pool (testutil.AppPool), so each
// call runs as the role its production caller binds: gerege_nexus_tenant for a
// request acting in an organisation (actingIn), gerege_nexus_api under
// platform_path for the housekeeping sweeps, which carry no tenant. The tests in
// this file run on it; pool is the superuser, for fixtures and read-backs only.
func boundStore(t *testing.T) (*store, *pgxpool.Pool) {
	t.Helper()
	return &store{db: testutil.AppPool(t)}, testutil.DB(t)
}

// actingIn is a request acting in tenantID, as the session middleware binds it.
func actingIn(tenantID string) context.Context { return testutil.TenantContext(tenantID, "") }

// tenant makes an organisation for one test and takes it away afterwards.
// Everything this file writes hangs off it, so the cleanup is one statement.
func tenant(t *testing.T, pool *pgxpool.Pool, suffix string) string {
	t.Helper()
	slug := fmt.Sprintf("signing-%s-%d", suffix, time.Now().UnixNano())
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`, slug).Scan(&id); err != nil {
		t.Fatalf("create an organisation: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, id)
	})
	return id
}

// ceremonyID is the shape the signing library issues and sessionIDPattern
// guards: sixteen random bytes, hex. A test id of another shape would be one
// the browser refuses to poll.
func ceremonyID(t *testing.T) string {
	t.Helper()
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		t.Fatal(err)
	}
	id := hex.EncodeToString(buf)
	if !sessionIDPattern.MatchString(id) {
		t.Fatalf("the test made an id the app would refuse: %q", id)
	}
	return id
}

func document(t *testing.T, s *store, tenantID, title string) *Document {
	t.Helper()
	doc, err := s.createDocument(actingIn(tenantID), tenantID, "", title, title+".pdf",
		"sha256:"+title, 1, []byte("%PDF-1.4 "+title))
	if err != nil {
		t.Fatalf("create a document: %v", err)
	}
	return doc
}

// The one-line promise at the top of store.go, asked of every read a document
// can be reached through.
func TestADocumentIsInvisibleToAnotherOrganisation(t *testing.T) {
	s, pool := boundStore(t)
	mine := tenant(t, pool, "mine")
	theirs := tenant(t, pool, "theirs")
	doc := document(t, s, mine, "quarterly-report")

	if _, err := s.getDocument(actingIn(mine), mine, doc.ID); err != nil {
		t.Fatalf("the owner cannot read their own document: %v", err)
	}
	if _, err := s.getDocument(actingIn(theirs), theirs, doc.ID); err == nil {
		t.Error("a sibling organisation read the document")
	}
	if _, _, err := s.documentPDF(actingIn(theirs), theirs, doc.ID, "original"); err == nil {
		t.Error("a sibling organisation read the file")
	}
	if err := s.softDeleteDocument(actingIn(theirs), theirs, doc.ID); err == nil {
		t.Error("a sibling organisation deleted the document")
	}

	list, total, err := s.listDocuments(actingIn(theirs), theirs, "", "", 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	if total != 0 || len(list) != 0 {
		t.Errorf("a sibling organisation's listing has %d rows (total %d)", len(list), total)
	}
}

// The comment above the subquery in createBatch says a caller cannot pull
// another organisation's document into their batch by guessing an id. This is
// that sentence, run.
func TestABatchCannotBorrowAnotherOrganisationsDocument(t *testing.T) {
	s, pool := boundStore(t)
	mine := tenant(t, pool, "batch-mine")
	theirs := tenant(t, pool, "batch-theirs")
	ours := document(t, s, mine, "ours")
	stolen := document(t, s, theirs, "theirs")

	if _, err := s.createBatch(actingIn(mine), mine, "", "borrowed", "EID", []string{ours.ID, stolen.ID}); err == nil {
		t.Fatal("a batch was created across two organisations")
	}

	// And nothing was left behind: the failure happens inside the transaction
	// that made the batch row, so a rolled-back attempt must not leave an empty
	// batch in somebody's list.
	_, total, err := s.listBatches(actingIn(mine), mine, 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	if total != 0 {
		t.Errorf("the failed batch left %d rows behind", total)
	}
}

// A document that is already signed is not available for signing again. The
// rule is in the same subquery, and it is the one that stops a batch from
// re-stamping evidence.
func TestABatchRefusesADocumentThatIsAlreadySigned(t *testing.T) {
	s, pool := boundStore(t)
	mine := tenant(t, pool, "batch-signed")
	doc := document(t, s, mine, "already-signed")

	if _, err := s.markSigned(actingIn(mine), mine, doc.ID, signedDocument{
		Provider: "EID", SignedPDF: []byte("%PDF-1.4 signed"), SignerName: "Б. Баяр",
		SignerRegNo: "УБ00000000",
	}); err != nil {
		t.Fatalf("sign the document: %v", err)
	}
	if _, err := s.createBatch(actingIn(mine), mine, "", "again", "EID", []string{doc.ID}); err == nil {
		t.Error("a signed document was put in a batch to be signed again")
	}
}

// "A signed PDF is evidence, and a tenant clearing their list must not destroy
// it" — softDeleteDocument's own comment.
func TestDeletingADocumentArchivesTheEvidence(t *testing.T) {
	s, pool := boundStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "archive")
	doc := document(t, s, mine, "receipt")
	if _, err := s.markSigned(actingIn(mine), mine, doc.ID, signedDocument{
		Provider: "EID", SignedPDF: []byte("%PDF-1.4 signed evidence"), SignerName: "Б. Баяр",
		SignerRegNo: "УБ00000000",
	}); err != nil {
		t.Fatalf("sign the document: %v", err)
	}
	if err := s.softDeleteDocument(actingIn(mine), mine, doc.ID); err != nil {
		t.Fatalf("delete the document: %v", err)
	}

	if _, err := s.getDocument(actingIn(mine), mine, doc.ID); err == nil {
		t.Error("a deleted document is still readable through the app")
	}
	_, total, err := s.listDocuments(actingIn(mine), mine, "", "", 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	if total != 0 {
		t.Errorf("a deleted document is still in the listing (%d rows)", total)
	}

	var kept []byte
	if err := pool.QueryRow(ctx,
		`SELECT signed_pdf FROM workspace.esign_documents WHERE id = $1::uuid`, doc.ID).Scan(&kept); err != nil {
		t.Fatalf("the row itself is gone: %v", err)
	}
	if len(kept) == 0 {
		t.Error("the signed file was destroyed by a delete that promised to archive it")
	}

	// Deleting it twice is not an error the second time round for the caller to
	// interpret as "somebody else's document": it is the same not-found.
	if err := s.softDeleteDocument(actingIn(mine), mine, doc.ID); err == nil {
		t.Error("deleting an already deleted document reported success")
	}
}

// The sweep must reach abandoned ceremonies and nothing else. A ceremony that
// is still within its sessionTTL belongs to somebody standing at a card
// reader.
func TestOnlyAbandonedCeremoniesExpire(t *testing.T) {
	s, pool := boundStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "sweep")

	live, err := s.createSession(actingIn(mine), newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "live.pdf", DocumentHash: "sha256:live",
	})
	if err != nil {
		t.Fatalf("create the live session: %v", err)
	}
	stale, err := s.createSession(actingIn(mine), newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "stale.pdf", DocumentHash: "sha256:stale",
	})
	if err != nil {
		t.Fatalf("create the stale session: %v", err)
	}
	if _, err := pool.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`,
		stale.ID); err != nil {
		t.Fatalf("age the session: %v", err)
	}

	if _, _, err := s.expireStaleSessions(ctx); err != nil {
		t.Fatalf("sweep: %v", err)
	}

	after, err := s.getSession(actingIn(mine), mine, stale.ID)
	if err != nil {
		t.Fatal(err)
	}
	if after.State != "expired" {
		t.Errorf("an abandoned ceremony is still %q", after.State)
	}
	untouched, err := s.getSession(actingIn(mine), mine, live.ID)
	if err != nil {
		t.Fatal(err)
	}
	if untouched.State != "pending" {
		t.Errorf("a live ceremony was swept: %q", untouched.State)
	}

	// And an expired ceremony can no longer be completed, which is the point of
	// expiring it: completeSigned only moves a pending or stamping row.
	done, err := s.completeSigned(actingIn(mine), mine, stale.ID, sessionCompletion{SignedPDF: []byte("%PDF-1.4")}, "", signedDocument{})
	if err != nil {
		t.Fatal(err)
	}
	if done != completionLost {
		t.Error("an expired ceremony was completed anyway")
	}
}

// Signing writes the signer onto the document, and onto that document only.
func TestSigningRecordsTheSignerAndTouchesNobodyElsesRow(t *testing.T) {
	s, pool := boundStore(t)
	mine := tenant(t, pool, "sign-mine")
	theirs := tenant(t, pool, "sign-theirs")
	doc := document(t, s, mine, "contract")
	sibling := document(t, s, theirs, "sibling-contract")

	signedAt, err := s.markSigned(actingIn(mine), mine, doc.ID, signedDocument{
		Provider: "EID", SignedPDF: []byte("%PDF-1.4 signed"), SignerName: "Б. Баяр",
		SignerRegNo: "УБ00000000", SignerEtsi: "MNIDCI-УБ00000000",
	})
	if err != nil {
		t.Fatalf("sign: %v", err)
	}
	if signedAt.IsZero() {
		t.Error("markSigned did not return the database's signing time")
	}

	after, err := s.getDocument(actingIn(mine), mine, doc.ID)
	if err != nil {
		t.Fatal(err)
	}
	if after.Status != "SIGNED" || after.SignerName != "Б. Баяр" || after.SignedAt == nil {
		t.Errorf("the signature was not recorded: status=%q signer=%q at=%v",
			after.Status, after.SignerName, after.SignedAt)
	}

	// The other organisation's document is untouched — same statement, same
	// id space, different tenant.
	other, err := s.getDocument(actingIn(theirs), theirs, sibling.ID)
	if err != nil {
		t.Fatal(err)
	}
	if other.Status == "SIGNED" {
		t.Error("signing one organisation's document signed another's")
	}

	// Signing on behalf of the wrong organisation changes nothing at all, and
	// says so as not-found rather than as "already signed": the document is
	// not theirs to learn the state of.
	_, err = s.markSigned(actingIn(theirs), theirs, doc.ID, signedDocument{
		Provider: "EID", SignedPDF: []byte("%PDF-1.4 forged"), SignerName: "Хэн нэгэн",
		SignerRegNo: "УБ99999999",
	})
	var domainErr *Error
	if !errors.As(err, &domainErr) || domainErr.Status != http.StatusNotFound {
		t.Fatalf("a sibling organisation's sign was answered with %v, want not found", err)
	}
	unchanged, err := s.getDocument(actingIn(mine), mine, doc.ID)
	if err != nil {
		t.Fatal(err)
	}
	if unchanged.SignerName != "Б. Баяр" {
		t.Errorf("a sibling organisation overwrote the signer: %q", unchanged.SignerName)
	}
}

// The listing's filters are SQL, and a filter that quietly matches everything
// is a screen that shows another status than the one asked for.
func TestTheListingFiltersByStatusAndSearchesTitleAndFileName(t *testing.T) {
	s, pool := boundStore(t)
	mine := tenant(t, pool, "listing")
	first := document(t, s, mine, "gerege-invoice")
	document(t, s, mine, "other-paper")

	if _, err := s.markSigned(actingIn(mine), mine, first.ID, signedDocument{
		Provider: "EID", SignedPDF: []byte("%PDF-1.4"), SignerName: "Б. Баяр",
		SignerRegNo: "УБ00000000",
	}); err != nil {
		t.Fatal(err)
	}

	signed, total, err := s.listDocuments(actingIn(mine), mine, "SIGNED", "", 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	if total != 1 || len(signed) != 1 || signed[0].ID != first.ID {
		t.Errorf("the status filter returned %d rows (total %d)", len(signed), total)
	}

	// Case-insensitive, and it reaches the file name as well as the title.
	found, total, err := s.listDocuments(actingIn(mine), mine, "", "GEREGE", 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	if total != 1 || len(found) != 1 || found[0].ID != first.ID {
		t.Errorf("the search returned %d rows (total %d)", len(found), total)
	}

	none, total, err := s.listDocuments(actingIn(mine), mine, "", "nothing-like-this", 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	if total != 0 || len(none) != 0 {
		t.Errorf("a search for nothing returned %d rows (total %d)", len(none), total)
	}
}

// A retry must never sign twice. The HSM rail can reach markSigned twice for one
// document — a browser that lost the first response and asked again — and the
// second write has to leave the first signature alone and say what is there.
func TestASecondSignatureLeavesTheFirstInPlace(t *testing.T) {
	s, pool := boundStore(t)
	mine := tenant(t, pool, "sign-twice")
	doc := document(t, s, mine, "signed-once")

	first := []byte("%PDF-1.4 first signature")
	if _, err := s.markSigned(actingIn(mine), mine, doc.ID, signedDocument{
		Provider: ProviderHSM, SignedPDF: first, SignerName: "Б. Баяр", SignerRegNo: "УБ00000000",
	}); err != nil {
		t.Fatalf("first signature: %v", err)
	}

	_, err := s.markSigned(actingIn(mine), mine, doc.ID, signedDocument{
		Provider: ProviderHSM, SignedPDF: []byte("%PDF-1.4 second signature"),
		SignerName: "Хэн нэгэн", SignerRegNo: "УБ99999999",
	})
	var already *AlreadySignedError
	if !errors.As(err, &already) {
		t.Fatalf("the second signature was answered with %v, want AlreadySignedError", err)
	}
	if already.Document == nil || already.Document.ID != doc.ID || already.Document.SignerName != "Б. Баяр" {
		t.Errorf("the conflict does not carry the document as first signed: %+v", already.Document)
	}

	stored, _, err := s.documentPDF(actingIn(mine), mine, doc.ID, "signed")
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(stored, first) {
		t.Errorf("the second signature overwrote the first: %q", stored)
	}

	// And the pre-check a retry meets first gives the same answer.
	if _, _, _, err := s.documentForSigning(actingIn(mine), mine, doc.ID); !errors.As(err, &already) {
		t.Errorf("documentForSigning on a signed document answered %v", err)
	}
}

// A signature e-ID has returned and this server verified is not abandoned by the
// waiting sweep while its stamp is outstanding: beginStamping moves the
// horizon to the stamp window, and only a window that runs out closes it — as
// a lost stamp, not an abandoned wait. And once stamping, it still completes.
func TestAStampingCeremonyOutlivesTheWaitingSweep(t *testing.T) {
	s, pool := boundStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "stamping")

	signed, err := s.createSession(actingIn(mine), newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "signed.pdf", DocumentHash: "sha256:signed",
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := s.beginStamping(actingIn(mine), mine, signed.ID, 24*time.Hour); err != nil {
		t.Fatalf("begin stamping: %v", err)
	}
	// Past the waiting horizon a pending ceremony would have had.
	if _, err := pool.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions SET created_at = NOW() - INTERVAL '25 minutes' WHERE id = $1`,
		signed.ID); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.expireStaleSessions(ctx); err != nil {
		t.Fatalf("sweep: %v", err)
	}
	after, err := s.getSession(actingIn(mine), mine, signed.ID)
	if err != nil {
		t.Fatal(err)
	}
	if after.State != SessionStamping {
		t.Fatalf("a signed ceremony waiting on its stamp became %q", after.State)
	}
	if time.Until(after.ExpiresAt) < 23*time.Hour {
		t.Errorf("the stamping horizon is %v away, want the stamp window", time.Until(after.ExpiresAt))
	}

	// A stamping ceremony is not moved again by beginStamping, nor cancelled.
	if err := s.failSession(actingIn(mine), mine, signed.ID, SessionFailed, "cancelled_by_user"); err != nil {
		t.Fatal(err)
	}
	if again, _ := s.getSession(actingIn(mine), mine, signed.ID); again.State != SessionStamping {
		t.Errorf("a cancel reached a signed ceremony: %q", again.State)
	}

	// Once stamped it completes.
	won, err := s.completeSigned(actingIn(mine), mine, signed.ID, sessionCompletion{SignedPDF: []byte("%PDF-1.4 stamped")}, "", signedDocument{})
	if err != nil || won != completionSigned {
		t.Fatalf("a stamping ceremony did not complete: %d, %v", won, err)
	}

	// A second, whose window ran out: closed as a lost stamp.
	lost, err := s.createSession(actingIn(mine), newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "lost.pdf", DocumentHash: "sha256:lost",
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := s.beginStamping(actingIn(mine), mine, lost.ID, -time.Minute); err != nil {
		t.Fatal(err)
	}
	_, unstamped, err := s.expireStaleSessions(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if unstamped < 1 {
		t.Errorf("the sweep reported %d unstamped ceremonies, want at least 1", unstamped)
	}
	closed, err := s.getSession(actingIn(mine), mine, lost.ID)
	if err != nil {
		t.Fatal(err)
	}
	if closed.State != SessionFailed || closed.FailureReason != "stamp_unavailable" {
		t.Errorf("a stamp window that ran out left %q / %q", closed.State, closed.FailureReason)
	}
}

// One stamp attempt at a time, and a backoff between them that lives in the
// row: a second claim — another poll, another backend slot — gets nothing
// until the wait has passed, and the wait doubles up to its cap.
func TestAStampAttemptIsClaimedOnceAndBacksOff(t *testing.T) {
	s, pool := boundStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "stamp-claim")
	session, err := s.createSession(actingIn(mine), newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "claim.pdf", DocumentHash: "sha256:claim",
	})
	if err != nil {
		t.Fatal(err)
	}

	// A pending ceremony has nothing to stamp.
	if got, err := s.claimStampAttempt(actingIn(mine), mine, session.ID, stampRetryBase, stampRetryCap); err != nil || got != 0 {
		t.Fatalf("a pending ceremony was claimed for stamping: attempt %d, %v", got, err)
	}
	if err := s.beginStamping(actingIn(mine), mine, session.ID, time.Hour); err != nil {
		t.Fatal(err)
	}

	// Another organisation cannot claim it.
	theirs := tenant(t, pool, "stamp-claim-theirs")
	if got, err := s.claimStampAttempt(actingIn(theirs), theirs, session.ID, stampRetryBase, stampRetryCap); err != nil || got != 0 {
		t.Fatalf("a sibling organisation claimed the stamp: attempt %d, %v", got, err)
	}

	wait := func() time.Duration {
		t.Helper()
		var d float64
		if err := pool.QueryRow(ctx,
			`SELECT EXTRACT(EPOCH FROM stamp_next_at - NOW()) FROM workspace.esign_sign_sessions WHERE id = $1`,
			session.ID).Scan(&d); err != nil {
			t.Fatal(err)
		}
		return time.Duration(d * float64(time.Second))
	}
	due := func() {
		t.Helper()
		if _, err := pool.Exec(ctx,
			`UPDATE workspace.esign_sign_sessions SET stamp_next_at = NOW() - INTERVAL '1 second' WHERE id = $1`,
			session.ID); err != nil {
			t.Fatal(err)
		}
	}

	// Two pollers at once: exactly one wins, and it is the first attempt.
	results := make(chan int, 2)
	for range 2 {
		go func() {
			got, err := s.claimStampAttempt(actingIn(mine), mine, session.ID, stampRetryBase, stampRetryCap)
			if err != nil {
				t.Error(err)
			}
			results <- got
		}()
	}
	if a, b := <-results, <-results; a+b != 1 {
		t.Fatalf("two concurrent claims answered attempts %d and %d, want 1 from exactly one of them", a, b)
	}

	for i, want := range []time.Duration{30 * time.Second, time.Minute, 2 * time.Minute, 4 * time.Minute, 5 * time.Minute, 5 * time.Minute} {
		if i > 0 {
			due()
			// The claim answers which attempt it is: stamp's limits count in it.
			if got, err := s.claimStampAttempt(actingIn(mine), mine, session.ID, stampRetryBase, stampRetryCap); err != nil || got != i+1 {
				t.Fatalf("attempt %d when due was claimed as attempt %d, %v", i+1, got, err)
			}
		}
		if got := wait(); got < want-2*time.Second || got > want+time.Second {
			t.Errorf("after attempt %d the next is %v away, want %v", i+1, got, want)
		}
		if got, err := s.claimStampAttempt(actingIn(mine), mine, session.ID, stampRetryBase, stampRetryCap); err != nil || got != 0 {
			t.Fatalf("attempt %d was claimed again before its backoff: attempt %d, %v", i+1, got, err)
		}
	}
}

// The housekeeping retrier finds a stamping ceremony whose attempt is due and
// not one whose backoff is still running; a ceremony whose stamp cannot come
// is closed by failStamping, which a pending one is out of reach of.
func TestDueStampsAndAStampThatCannotCome(t *testing.T) {
	s, pool := boundStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "stamp-due")

	due, err := s.createSession(actingIn(mine), newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "due.pdf", DocumentHash: "sha256:due",
	})
	if err != nil {
		t.Fatal(err)
	}
	waiting, err := s.createSession(actingIn(mine), newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "waiting.pdf", DocumentHash: "sha256:waiting",
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{due.ID, waiting.ID} {
		if err := s.beginStamping(actingIn(mine), mine, id, time.Hour); err != nil {
			t.Fatal(err)
		}
	}
	if got, err := s.claimStampAttempt(actingIn(mine), mine, waiting.ID, stampRetryBase, stampRetryCap); err != nil || got != 1 {
		t.Fatalf("claim: attempt %d, %v", got, err)
	}

	list, err := s.dueStamps(ctx, 1000)
	if err != nil {
		t.Fatal(err)
	}
	found := map[string]bool{}
	for _, d := range list {
		found[d.ID] = true
		if d.ID == due.ID && d.TenantID != mine {
			t.Errorf("a due stamp carries tenant %q, want %q", d.TenantID, mine)
		}
	}
	if !found[due.ID] {
		t.Error("a due stamp was not listed")
	}
	if found[waiting.ID] {
		t.Error("a stamp inside its backoff was listed")
	}

	pending, err := s.createSession(actingIn(mine), newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "pending.pdf", DocumentHash: "sha256:pending",
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{due.ID, pending.ID} {
		if err := s.failStamping(ctx, mine, id, "stamp_state_lost"); err != nil {
			t.Fatal(err)
		}
	}
	if got, _ := s.getSession(actingIn(mine), mine, due.ID); got.State != SessionFailed || got.FailureReason != "stamp_state_lost" {
		t.Errorf("a stamp that cannot come left %q / %q", got.State, got.FailureReason)
	}
	if got, _ := s.getSession(actingIn(mine), mine, pending.ID); got.State != SessionPending {
		t.Errorf("failStamping reached a pending ceremony: %q", got.State)
	}
}

// «Баримтын сан»: a home shows the person's own finished signatures from every
// workspace; an organisation shows every finished signature made in it. A
// ceremony still waiting on the phone is in neither.
//
// Both are asked as production asks them: the organisation's bound to the
// organisation, the home's bound to the home (signedListHandler passes
// r.Context(), whose workspace is the home). A home's session reads the
// person's signatures from other organisations through migration 00210's
// home_signed_* functions — its own person, from its own home, and nobody
// else's; an organisation's session, or another person's home, cannot use them.
func TestTheLibraryIsAPersonsSignaturesOrAnOrganisations(t *testing.T) {
	s, pool := boundStore(t)
	org, other := tenant(t, pool, "library-org"), tenant(t, pool, "library-other")
	me, _ := citizen(t, pool, org)
	someone, _ := citizen(t, pool, org)
	atHome := testutil.TenantContext(home(t, pool, me), me)
	theirHome := testutil.TenantContext(home(t, pool, someone), someone)

	sign := func(tenantID, user, file string, finish bool) string {
		t.Helper()
		session, err := s.createSession(actingIn(tenantID), newSession{
			ID: ceremonyID(t), TenantID: tenantID, FileName: file, DocumentHash: "sha256:" + file, SignerUserID: user,
		})
		if err != nil {
			t.Fatal(err)
		}
		if finish {
			if _, err := s.completeSigned(actingIn(tenantID), tenantID, session.ID, sessionCompletion{SignedPDF: []byte("%PDF-1.4 " + file)}, "", signedDocument{}); err != nil {
				t.Fatal(err)
			}
		}
		return session.ID
	}
	sign(org, me, "mine-at-org.pdf", true)
	elsewhere := sign(other, me, "mine-elsewhere.pdf", true)
	sign(org, me, "waiting.pdf", false)
	theirs := sign(org, someone, "theirs.pdf", true)

	names := func(ctx context.Context, sc libraryScope) map[string]bool {
		t.Helper()
		docs, err := s.library(ctx, sc)
		if err != nil {
			t.Fatal(err)
		}
		got := map[string]bool{}
		for _, d := range docs {
			got[d.FileName] = true
		}
		return got
	}
	if got := names(atHome, libraryScope{userID: me}); len(got) != 2 || !got["mine-at-org.pdf"] || !got["mine-elsewhere.pdf"] {
		t.Errorf("the person's library holds %v, want their two finished signatures", got)
	}
	if got := names(theirHome, libraryScope{userID: someone}); len(got) != 1 || !got["theirs.pdf"] {
		t.Errorf("someone else's library holds %v, want their one signature and none of mine", got)
	}
	if got := names(actingIn(org), libraryScope{tenantID: org}); len(got) != 2 || !got["mine-at-org.pdf"] || !got["theirs.pdf"] {
		t.Errorf("the organisation's library holds %v, want the two finished in it", got)
	}

	// The PDF of a signature made in another organisation, from the home.
	if pdf, name, err := s.libraryPDF(atHome, libraryScope{userID: me}, elsewhere); err != nil || name != "mine-elsewhere.pdf" || string(pdf) != "%PDF-1.4 mine-elsewhere.pdf" {
		t.Errorf("my signature from another organisation: %q %q %v", name, pdf, err)
	}
	var domainErr *Error
	if _, _, err := s.libraryPDF(atHome, libraryScope{userID: me}, theirs); !errors.As(err, &domainErr) || domainErr.Status != http.StatusNotFound {
		t.Errorf("someone else's signature from my home: %v; want not found", err)
	}

	// A note is written only on the person's own, from their own home.
	if ok, err := s.setNote(atHome, libraryScope{userID: me}, theirs, "not mine"); err != nil || ok {
		t.Errorf("my home wrote a note on someone else's document: ok=%v err=%v", ok, err)
	}
	if ok, err := s.setNote(atHome, libraryScope{userID: me}, elsewhere, "гэрээ"); err != nil || !ok {
		t.Fatalf("my note was refused: ok=%v err=%v", ok, err)
	}
	var note string
	if err := pool.QueryRow(context.Background(),
		`SELECT note FROM workspace.esign_sign_sessions WHERE id = $1`, elsewhere).Scan(&note); err != nil || note != "гэрээ" {
		t.Errorf("the note reads %q (%v)", note, err)
	}

	// The path is the person's home's alone: not an organisation's session, even
	// the person's own, and not another person's home asking for mine.
	for name, call := range map[string]func() error{
		"list from an organisation": func() error {
			_, err := s.library(testutil.TenantContext(org, me), libraryScope{userID: me})
			return err
		},
		"list from their home": func() error {
			_, err := s.library(theirHome, libraryScope{userID: me})
			return err
		},
		"pdf from their home": func() error {
			_, _, err := s.libraryPDF(theirHome, libraryScope{userID: me}, elsewhere)
			return err
		},
		"note from their home": func() error {
			_, err := s.setNote(theirHome, libraryScope{userID: me}, elsewhere, "x")
			return err
		},
	} {
		var pgErr *pgconn.PgError
		if err := call(); !errors.As(err, &pgErr) || pgErr.Code != "42501" {
			t.Errorf("%s: %v; want 42501", name, err)
		}
	}
}

// home makes userID's own home, as signing up does, and takes it away afterwards.
func home(t *testing.T, pool *pgxpool.Pool, userID string) string {
	t.Helper()
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name, kind, owner_user_id) VALUES ($1, $1, 'personal', $2::uuid) RETURNING id::text`,
		fmt.Sprintf("signing-home-%d", time.Now().UnixNano()), userID).Scan(&id); err != nil {
		t.Fatalf("create a home: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, id)
	})
	return id
}
