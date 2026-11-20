/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A ceremony and the document it signed are written together: completeSigned
 * and the stamp that calls it, asked of a database.
 */

package signing

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
)

// stampingCeremony is a ceremony for doc whose signature e-ID has returned:
// the state completeSigned is called in.
func stampingCeremony(t *testing.T, s *store, tenantID, documentID, file string) *SignSession {
	t.Helper()
	ctx := context.Background()
	session, err := s.createSession(ctx, newSession{
		ID: ceremonyID(t), TenantID: tenantID, DocumentID: documentID,
		FileName: file, DocumentHash: "sha256:" + file,
	})
	if err != nil {
		t.Fatalf("create the ceremony: %v", err)
	}
	if err := s.beginStamping(ctx, tenantID, session.ID, time.Hour); err != nil {
		t.Fatalf("begin stamping: %v", err)
	}
	return session
}

// written reads what the two rows hold, straight from the database: the
// ceremony's state and signed PDF, the document's status and signed PDF.
func written(t *testing.T, pool *pgxpool.Pool, sessionID, documentID string) (state string, ceremonyPDF []byte, status string, documentPDF []byte) {
	t.Helper()
	if err := pool.QueryRow(context.Background(),
		`SELECT s.state, s.signed_pdf, d.status, d.signed_pdf
		   FROM workspace.esign_sign_sessions s, workspace.esign_documents d
		  WHERE s.id = $1 AND d.id = $2::uuid`, sessionID, documentID).
		Scan(&state, &ceremonyPDF, &status, &documentPDF); err != nil {
		t.Fatalf("read the ceremony and its document: %v", err)
	}
	return state, ceremonyPDF, status, documentPDF
}

func signedBy(pdf []byte) signedDocument {
	return signedDocument{
		Provider: ProviderEID, SignedPDF: pdf, SignerName: "Дорж Бат",
		SignerRegNo: "УБ00000000", SignerEtsi: "PNOMN-УБ00000000",
	}
}

// Completing a ceremony writes the ceremony and its document, once: a second
// attempt finds the ceremony completed and writes neither again.
func TestCompletingACeremonySignsItsDocument(t *testing.T) {
	s, pool := testStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "complete")
	doc := document(t, s, mine, "contract")
	session := stampingCeremony(t, s, mine, doc.ID, "contract.pdf")

	first := []byte("%PDF-1.4 the signature")
	outcome, err := s.completeSigned(ctx, mine, session.ID, sessionCompletion{SignedPDF: first}, doc.ID, signedBy(first))
	if err != nil || outcome != completionSigned {
		t.Fatalf("completing answered %d, %v", outcome, err)
	}
	state, ceremonyPDF, status, documentPDF := written(t, pool, session.ID, doc.ID)
	if state != SessionCompleted || !bytes.Equal(ceremonyPDF, first) {
		t.Errorf("the ceremony is %q holding %q", state, ceremonyPDF)
	}
	if status != StatusSigned || !bytes.Equal(documentPDF, first) {
		t.Errorf("the document is %q holding %q", status, documentPDF)
	}
	after, err := s.getDocument(ctx, mine, doc.ID)
	if err != nil {
		t.Fatal(err)
	}
	if after.SignerName != "Дорж Бат" || after.SignedAt == nil {
		t.Errorf("the signer was not recorded: %q at %v", after.SignerName, after.SignedAt)
	}

	// The retry of an attempt that has already landed: nothing to do, no
	// error, and neither row is rewritten.
	again := []byte("%PDF-1.4 a second attempt")
	outcome, err = s.completeSigned(ctx, mine, session.ID, sessionCompletion{SignedPDF: again}, doc.ID, signedBy(again))
	if err != nil || outcome != completionLost {
		t.Fatalf("a second completion answered %d, %v", outcome, err)
	}
	if _, ceremonyPDF, _, documentPDF := written(t, pool, session.ID, doc.ID); !bytes.Equal(ceremonyPDF, first) || !bytes.Equal(documentPDF, first) {
		t.Errorf("a second completion rewrote the signature: ceremony %q, document %q", ceremonyPDF, documentPDF)
	}
}

// The finding this file exists for: when the document cannot be written the
// ceremony is not completed either, and the attempt after it writes both.
func TestAFailedDocumentWriteLeavesTheCeremonyStamping(t *testing.T) {
	s, pool := testStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "atomic")
	doc := document(t, s, mine, "contract")
	session := stampingCeremony(t, s, mine, doc.ID, "contract.pdf")
	pdf := []byte("%PDF-1.4 the signature")

	// The second statement fails in the database: signer_reg_no is
	// varchar(64). By then the ceremony's UPDATE has already run.
	broken := signedBy(pdf)
	broken.SignerRegNo = strings.Repeat("9", 65)
	outcome, err := s.completeSigned(ctx, mine, session.ID, sessionCompletion{SignedPDF: pdf}, doc.ID, broken)
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) || pgErr.Code != "22001" {
		t.Fatalf("the document write answered %d, %v; want the database's 22001", outcome, err)
	}
	if outcome != completionLost {
		t.Errorf("a failed completion reported outcome %d", outcome)
	}

	state, ceremonyPDF, status, documentPDF := written(t, pool, session.ID, doc.ID)
	if state != SessionStamping || ceremonyPDF != nil {
		t.Errorf("the ceremony was completed without its document: %q holding %d bytes", state, len(ceremonyPDF))
	}
	if status != StatusPending || documentPDF != nil {
		t.Errorf("the document was touched by a failed completion: %q holding %d bytes", status, len(documentPDF))
	}
	var completedAt *time.Time
	if err := pool.QueryRow(ctx,
		`SELECT completed_at FROM workspace.esign_sign_sessions WHERE id = $1`, session.ID).Scan(&completedAt); err != nil {
		t.Fatal(err)
	}
	if completedAt != nil {
		t.Errorf("a ceremony that did not complete carries completed_at %v", completedAt)
	}

	// The retry: the same ceremony, the same bytes, both rows.
	outcome, err = s.completeSigned(ctx, mine, session.ID, sessionCompletion{SignedPDF: pdf}, doc.ID, signedBy(pdf))
	if err != nil || outcome != completionSigned {
		t.Fatalf("the retry answered %d, %v", outcome, err)
	}
	state, ceremonyPDF, status, documentPDF = written(t, pool, session.ID, doc.ID)
	if state != SessionCompleted || status != StatusSigned || !bytes.Equal(ceremonyPDF, pdf) || !bytes.Equal(documentPDF, pdf) {
		t.Errorf("after the retry: ceremony %q, document %q", state, status)
	}
}

// A poll, the sweep and another backend slot may all reach the end of one
// ceremony together. One of them writes it; the ceremony and the document
// carry that one's bytes, and the rest write nothing.
func TestConcurrentCompletionsOfOneCeremonyWriteOnce(t *testing.T) {
	s, pool := testStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "race")
	doc := document(t, s, mine, "contract")
	session := stampingCeremony(t, s, mine, doc.ID, "contract.pdf")

	const attempts = 8
	outcomes := make([]completionOutcome, attempts)
	errs := make([]error, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Add(1)
		go func() {
			defer wg.Done()
			pdf := fmt.Appendf(nil, "%%PDF-1.4 attempt %d", i)
			outcomes[i], errs[i] = s.completeSigned(ctx, mine, session.ID, sessionCompletion{SignedPDF: pdf}, doc.ID, signedBy(pdf))
		}()
	}
	wg.Wait()

	winner := -1
	for i := range attempts {
		switch {
		case errs[i] != nil:
			t.Errorf("attempt %d failed: %v", i, errs[i])
		case outcomes[i] == completionSigned && winner >= 0:
			t.Errorf("attempts %d and %d both completed the ceremony", winner, i)
		case outcomes[i] == completionSigned:
			winner = i
		case outcomes[i] != completionLost:
			t.Errorf("attempt %d answered %d, want signed or lost", i, outcomes[i])
		}
	}
	if winner < 0 {
		t.Fatal("no attempt completed the ceremony")
	}
	want := fmt.Appendf(nil, "%%PDF-1.4 attempt %d", winner)
	state, ceremonyPDF, status, documentPDF := written(t, pool, session.ID, doc.ID)
	if state != SessionCompleted || status != StatusSigned {
		t.Fatalf("ceremony %q, document %q", state, status)
	}
	if !bytes.Equal(ceremonyPDF, want) || !bytes.Equal(documentPDF, want) {
		t.Errorf("the rows do not carry the winner's bytes: ceremony %q, document %q, want %q", ceremonyPDF, documentPDF, want)
	}
}

// Two ceremonies on one document, finishing together: both complete — each
// signature exists at e-ID — the document carries one of them, and the other
// is told it was superseded rather than failing.
func TestTwoCeremoniesOnOneDocumentSignItOnce(t *testing.T) {
	s, pool := testStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "superseded")
	doc := document(t, s, mine, "contract")
	sessions := []*SignSession{
		stampingCeremony(t, s, mine, doc.ID, "first.pdf"),
		stampingCeremony(t, s, mine, doc.ID, "second.pdf"),
	}

	outcomes := make([]completionOutcome, len(sessions))
	errs := make([]error, len(sessions))
	var wg sync.WaitGroup
	for i, session := range sessions {
		wg.Add(1)
		go func() {
			defer wg.Done()
			pdf := []byte("%PDF-1.4 " + session.FileName)
			outcomes[i], errs[i] = s.completeSigned(ctx, mine, session.ID, sessionCompletion{SignedPDF: pdf}, doc.ID, signedBy(pdf))
		}()
	}
	wg.Wait()
	for i, err := range errs {
		if err != nil {
			t.Fatalf("ceremony %d failed: %v", i, err)
		}
	}
	signed := 0
	if outcomes[1] == completionSigned {
		signed = 1
	}
	if outcomes[signed] != completionSigned || outcomes[1-signed] != completionSuperseded {
		t.Fatalf("the two ceremonies answered %d and %d, want one signed and one superseded", outcomes[0], outcomes[1])
	}
	for i, session := range sessions {
		state, ceremonyPDF, status, documentPDF := written(t, pool, session.ID, doc.ID)
		if state != SessionCompleted || !bytes.Equal(ceremonyPDF, []byte("%PDF-1.4 "+session.FileName)) {
			t.Errorf("ceremony %d is %q holding %q", i, state, ceremonyPDF)
		}
		if status != StatusSigned || !bytes.Equal(documentPDF, []byte("%PDF-1.4 "+sessions[signed].FileName)) {
			t.Errorf("the document is %q holding %q, want the signature of ceremony %d", status, documentPDF, signed)
		}
	}
}

// A document archived while its ceremony ran has nothing to mark, and the
// signature the citizen gave is still kept: the ceremony completes.
func TestACeremonyCompletesWhenItsDocumentWasArchived(t *testing.T) {
	s, pool := testStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "archived")
	doc := document(t, s, mine, "contract")
	session := stampingCeremony(t, s, mine, doc.ID, "contract.pdf")
	// Archived as the store did before its intake left (2026-11-20): rows
	// archived then are still in the table.
	if _, err := pool.Exec(ctx, `UPDATE workspace.esign_documents SET deleted_at = NOW() WHERE id = $1::uuid`, doc.ID); err != nil {
		t.Fatal(err)
	}

	pdf := []byte("%PDF-1.4 the signature")
	outcome, err := s.completeSigned(ctx, mine, session.ID, sessionCompletion{SignedPDF: pdf}, doc.ID, signedBy(pdf))
	if err != nil || outcome != completionDocumentGone {
		t.Fatalf("completing answered %d, %v", outcome, err)
	}
	state, ceremonyPDF, status, documentPDF := written(t, pool, session.ID, doc.ID)
	if state != SessionCompleted || !bytes.Equal(ceremonyPDF, pdf) {
		t.Errorf("the ceremony is %q holding %q", state, ceremonyPDF)
	}
	if status != StatusPending || documentPDF != nil {
		t.Errorf("an archived document was written: %q holding %d bytes", status, len(documentPDF))
	}
}

// guardedStore is the store over a pool that binds each connection as
// production does (dbguard): gerege_nexus_tenant and the acting organisation,
// decided when the transaction takes its connection.
func guardedStore(t *testing.T) *store {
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
	return &store{db: pool}
}

// The transaction runs as the tenant role, on a connection bound to the acting
// organisation — not as the role the other tests in this file connect with,
// which row-level security does not apply to. Both of its writes pass the
// policies for the organisation's own rows, and neither reaches another's even
// when the statement names that organisation.
func TestCompletingACeremonyRunsUnderTheTenantRole(t *testing.T) {
	s, pool := testStore(t)
	guarded := guardedStore(t)
	mine := tenant(t, pool, "role-mine")
	theirs := tenant(t, pool, "role-theirs")
	member, _ := citizen(t, pool, mine)
	outsider, _ := citizen(t, pool, theirs)
	doc := document(t, s, mine, "contract")
	session := stampingCeremony(t, s, mine, doc.ID, "contract.pdf")
	pdf := []byte("%PDF-1.4 the signature")

	// Acting in another organisation, with a statement that names this one:
	// the WHERE clauses match, so only the policies stand in the way.
	outcome, err := guarded.completeSigned(actingAs(theirs, outsider, true), mine, session.ID,
		sessionCompletion{SignedPDF: pdf}, doc.ID, signedBy(pdf))
	if err != nil || outcome != completionLost {
		t.Fatalf("another organisation's completion answered %d, %v; want lost", outcome, err)
	}
	if state, _, status, _ := written(t, pool, session.ID, doc.ID); state != SessionStamping || status != StatusPending {
		t.Fatalf("another organisation moved the rows: ceremony %q, document %q", state, status)
	}

	outcome, err = guarded.completeSigned(actingAs(mine, member, true), mine, session.ID,
		sessionCompletion{SignedPDF: pdf}, doc.ID, signedBy(pdf))
	if err != nil || outcome != completionSigned {
		t.Fatalf("the organisation's own completion answered %d, %v", outcome, err)
	}
	state, ceremonyPDF, status, documentPDF := written(t, pool, session.ID, doc.ID)
	if state != SessionCompleted || status != StatusSigned || !bytes.Equal(ceremonyPDF, pdf) || !bytes.Equal(documentPDF, pdf) {
		t.Errorf("under the tenant role: ceremony %q, document %q", state, status)
	}

	// And the read that tells a superseded signature from a vanished document
	// sees the document under the same role: a second ceremony on it completes
	// as superseded, not as one whose document is gone.
	second := stampingCeremony(t, s, mine, doc.ID, "again.pdf")
	later := []byte("%PDF-1.4 a later signature")
	outcome, err = guarded.completeSigned(actingAs(mine, member, true), mine, second.ID,
		sessionCompletion{SignedPDF: later}, doc.ID, signedBy(later))
	if err != nil || outcome != completionSuperseded {
		t.Fatalf("a second ceremony under the tenant role answered %d, %v; want superseded", outcome, err)
	}
	if state, _, _, documentPDF := written(t, pool, second.ID, doc.ID); state != SessionCompleted || !bytes.Equal(documentPDF, pdf) {
		t.Errorf("the superseded ceremony is %q and the document holds %q", state, documentPDF)
	}
}

// approvedMockCeremony is a mock e-ID ceremony the citizen approved an hour
// ago, so StampSigned hands pdf back at once (eidmongolia/mock.go keeps a
// ceremony under this key in this shape, and approves it after two seconds).
func approvedMockCeremony(t *testing.T, pool *pgxpool.Pool, sessionID string, pdf []byte) {
	t.Helper()
	value, err := json.Marshal(map[string]string{
		"file_name":  "contract.pdf",
		"pdf_b64":    base64.StdEncoding.EncodeToString(pdf),
		"started_at": time.Now().Add(-time.Hour).Format(time.RFC3339Nano),
	})
	if err != nil {
		t.Fatal(err)
	}
	key := "mocksign:" + sessionID
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO registry.eid_sign_state (key, value, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
		key, string(value)); err != nil {
		t.Fatalf("keep the mock ceremony: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.eid_sign_state WHERE key = $1`, key)
	})
}

// The stamp itself, e-ID mocked: an attempt whose document write fails leaves
// the ceremony stamping and the document unsigned; the next due attempt signs
// both; and when the first stamp and the sweep make that attempt together,
// one of them is claimed and the signature is recorded once.
func TestAStampSignsTheCeremonyAndItsDocumentOnce(t *testing.T) {
	r, s, pool := signingRails(t)
	ctx := context.Background()
	org := tenant(t, pool, "stamp")
	signer, etsi := citizen(t, pool, org)
	doc := document(t, s, org, "contract")
	pdf := []byte(testPDF)

	session, err := s.createSession(ctx, newSession{
		ID: ceremonyID(t), TenantID: org, DocumentID: doc.ID, FileName: "contract.pdf",
		DocumentHash: "sha256:contract", SignerUserID: signer, SignerEtsi: etsi, SignerName: "Дорж Бат",
	})
	if err != nil {
		t.Fatal(err)
	}
	approvedMockCeremony(t, pool, session.ID, pdf)
	if err := s.beginStamping(ctx, org, session.ID, time.Hour); err != nil {
		t.Fatal(err)
	}
	okLogs := func() int {
		t.Helper()
		var n int
		if err := pool.QueryRow(ctx,
			`SELECT count(*) FROM workspace.esign_signature_logs
			  WHERE session_id = $1 AND action = $2 AND outcome = $3`,
			session.ID, ActionSign, OutcomeOK).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}

	// The first attempt: e-ID hands the document back, the ceremony's UPDATE
	// runs, and the document's is refused (signer_name is varchar(255)).
	broken := *session
	broken.SignerName = strings.Repeat("x", 256)
	if _, err := r.stamp(ctx, org, signer, &broken); err == nil {
		t.Fatal("a stamp whose document write failed reported success")
	}
	if state, ceremonyPDF, status, documentPDF := written(t, pool, session.ID, doc.ID); state != SessionStamping || ceremonyPDF != nil || status != StatusPending || documentPDF != nil {
		t.Fatalf("a failed stamp left ceremony %q (%d bytes), document %q (%d bytes)",
			state, len(ceremonyPDF), status, len(documentPDF))
	}
	if n := okLogs(); n != 0 {
		t.Errorf("a failed stamp logged %d signatures", n)
	}

	// Inside its backoff nothing is attempted, and that is not an error.
	if got, err := r.stamp(ctx, org, signer, session); err != nil || got.State != SessionStamping {
		t.Fatalf("a stamp inside its backoff answered %+v, %v", got, err)
	}

	// Due again, and two callers at once — the first stamp and the sweep.
	if _, err := pool.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions SET stamp_next_at = NOW() - INTERVAL '1 second' WHERE id = $1`,
		session.ID); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	errs := make([]error, 2)
	for i := range errs {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, errs[i] = r.stamp(ctx, org, signer, session)
		}()
	}
	wg.Wait()
	for i, err := range errs {
		if err != nil {
			t.Errorf("concurrent stamp %d failed: %v", i, err)
		}
	}

	state, ceremonyPDF, status, documentPDF := written(t, pool, session.ID, doc.ID)
	if state != SessionCompleted || !bytes.Equal(ceremonyPDF, pdf) {
		t.Errorf("the ceremony is %q holding %d bytes", state, len(ceremonyPDF))
	}
	if status != StatusSigned || !bytes.Equal(documentPDF, pdf) {
		t.Errorf("the document is %q holding %d bytes", status, len(documentPDF))
	}
	after, err := s.getDocument(ctx, org, doc.ID)
	if err != nil {
		t.Fatal(err)
	}
	if after.SignerName != "Дорж Бат" || after.SignerEtsi != etsi || after.SignerRegNo != civilIDFromEtsi(etsi) {
		t.Errorf("the document names signer %q / %q / %q", after.SignerName, after.SignerEtsi, after.SignerRegNo)
	}
	if n := okLogs(); n != 1 {
		t.Errorf("the signature was logged %d times, want once", n)
	}
	var attempts int
	if err := pool.QueryRow(ctx,
		`SELECT stamp_attempts FROM workspace.esign_sign_sessions WHERE id = $1`, session.ID).Scan(&attempts); err != nil {
		t.Fatal(err)
	}
	if attempts != 2 {
		t.Errorf("%d stamp attempts were claimed, want 2: the one that failed and one of the concurrent pair", attempts)
	}

	// A completed ceremony is not stamped again, due or not.
	if got, err := r.stamp(ctx, org, signer, session); err != nil || got.State != SessionCompleted {
		t.Fatalf("a stamp after completion answered %+v, %v", got, err)
	}
	if n := okLogs(); n != 1 {
		t.Errorf("a stamp after completion logged again: %d", n)
	}
}
