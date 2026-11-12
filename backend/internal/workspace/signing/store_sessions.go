/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
	"github.com/jackc/pgx/v5"
)

// ─── Signing sessions ────────────────────────────────────────────────────────

const sessionColumns = `
	id, tenant_id::text, COALESCE(document_id::text, ''), provider, state,
	COALESCE(failure_reason, ''), file_name, document_hash, COALESCE(verification_code, ''),
	COALESCE(signer_name, ''), COALESCE(signer_etsi, ''), COALESCE(on_behalf_of_etsi, ''),
	COALESCE(on_behalf_of_name, ''), COALESCE(certificate_level, ''),
	created_at, completed_at, expires_at, verify_url`

func scanSession(row pgx.Row) (*SignSession, error) {
	var s SignSession
	err := row.Scan(&s.ID, &s.TenantID, &s.DocumentID, &s.Provider, &s.State,
		&s.FailureReason, &s.FileName, &s.DocumentHash, &s.VerificationCode,
		&s.SignerName, &s.SignerEtsi, &s.OnBehalfOfEtsi, &s.OnBehalfOfName,
		&s.CertificateLevel, &s.CreatedAt, &s.CompletedAt, &s.ExpiresAt, &s.VerifyURL)
	if err != nil {
		return nil, err
	}
	return &s, nil
}

type newSession struct {
	ID               string
	TenantID         string
	DocumentID       string
	EIDSessionID     string
	FileName         string
	DocumentHash     string
	VerificationCode string
	SignerUserID     string
	SignerEtsi       string
	SignerName       string
	OnBehalfOfEtsi   string
	OnBehalfOfName   string
}

// createSession records a started ceremony. Its horizon is sessionTTL added to
// the database's clock — the one the waiting sweep compares it with.
func (s *store) createSession(ctx context.Context, in newSession) (*SignSession, error) {
	return scanSession(s.db.QueryRow(ctx,
		`INSERT INTO workspace.esign_sign_sessions
		     (id, tenant_id, document_id, provider, eid_session_id, state, file_name,
		      document_hash, verification_code, signer_user_id, signer_etsi, signer_name,
		      on_behalf_of_etsi, on_behalf_of_name, expires_at)
		 VALUES ($1, $2, $3, 'EID', $4, 'pending', $5, $6, $7, $8, $9, $10, $11, $12, NOW() + $13::interval)
		 RETURNING `+sessionColumns,
		in.ID, in.TenantID, nullable(in.DocumentID), nullable(in.EIDSessionID),
		in.FileName, in.DocumentHash, nullable(in.VerificationCode),
		nullable(in.SignerUserID), nullable(in.SignerEtsi), nullable(in.SignerName),
		nullable(in.OnBehalfOfEtsi), nullable(in.OnBehalfOfName),
		sessionTTL.String()))
}

func (s *store) getSession(ctx context.Context, tenantID, id string) (*SignSession, error) {
	session, err := scanSession(s.db.QueryRow(ctx,
		`SELECT `+sessionColumns+` FROM workspace.esign_sign_sessions WHERE id = $1 AND tenant_id = $2`, id, tenantID))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, notFound("signing session not found")
	}
	return session, err
}

// startedSession is getSession for the routes a browser reaches a ceremony by
// its id — poll, cancel: the ceremony has to be one this user started
// (signer_user_id is who asked for the signature, whoever's phone was
// prompted). A colleague's ceremony in the same organisation answers exactly
// as an id that does not exist. What the organisation may see of a finished
// signature is the library's and the log's to say, under their own permissions.
//
// getSession stays for the work that belongs to no one caller: the stamp, the
// sweep, a batch's reconciliation.
func (s *store) startedSession(ctx context.Context, tenantID, id, userID string) (*SignSession, error) {
	session, err := scanSession(s.db.QueryRow(ctx,
		`SELECT `+sessionColumns+` FROM workspace.esign_sign_sessions
		  WHERE id = $1 AND tenant_id = $2 AND signer_user_id = NULLIF($3, '')::uuid`, id, tenantID, userID))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, notFound("signing session not found")
	}
	return session, err
}

type sessionCompletion struct {
	SignedPDF          []byte
	CertificateLevel   string
	SignatureAlgorithm string
	OnBehalfOfEtsi     string
	OnBehalfOfName     string
	// VerifyURL is e-ID's page for the document, when e-ID has registered it.
	VerifyURL string
}

// beginStamping records that e-ID's signature for this ceremony has verified
// and only its stamp is outstanding. Pinned to 'pending'; the ceremony's
// horizon moves from the waiting sweep's to window from now, so a stamp outage
// cannot turn a signature the citizen has given into an abandoned ceremony.
// The first attempt is due at once.
//
// window is a length and the database's clock adds it, here as in
// createSession: both sweeps compare expires_at with the database's NOW().
func (s *store) beginStamping(ctx context.Context, tenantID, id string, window time.Duration) error {
	_, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions
		    SET state = 'stamping', expires_at = NOW() + $1::interval, stamp_next_at = NOW()
		  WHERE id = $2 AND tenant_id = $3 AND state = 'pending'`,
		window.String(), id, tenantID)
	return err
}

// claimStampAttempt takes the next stamp attempt for a stamping ceremony, or
// reports that it is not due. The claim and the next due time are one
// statement, so of two pollers — or two backend slots during a deploy — only
// one sends the document to e-ID; the other finds stamp_next_at in the future.
// The wait doubles from base per attempt, up to limit.
//
// It answers which attempt was claimed — 1 for the first — and 0 when none
// was. The number is the ceremony's count of attempts of every kind, which is
// all the row keeps: stamp's limits on repeated failures are counted in it.
func (s *store) claimStampAttempt(ctx context.Context, tenantID, id string, base, limit time.Duration) (int, error) {
	var attempt int
	err := s.db.QueryRow(ctx,
		`UPDATE workspace.esign_sign_sessions
		    SET stamp_attempts = stamp_attempts + 1,
		        stamp_next_at = NOW() + make_interval(secs =>
		            LEAST($1::float8 * power(2, LEAST(stamp_attempts, 16)), $2::float8))
		  WHERE id = $3 AND tenant_id = $4 AND state = 'stamping'
		    AND (stamp_next_at IS NULL OR stamp_next_at <= NOW())
		  RETURNING stamp_attempts`,
		base.Seconds(), limit.Seconds(), id, tenantID).Scan(&attempt)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	return attempt, nil
}

// completionOutcome is what completing a ceremony came to.
type completionOutcome int

const (
	// completionLost: the ceremony was no longer pending or stamping — another
	// attempt completed it first, or it was closed. Nothing was written.
	completionLost completionOutcome = iota
	// completionSigned: the ceremony is completed and, when it signs a stored
	// document, that document is marked signed by it.
	completionSigned
	// completionSuperseded: the ceremony is completed, but another signature
	// reached its document first; the document is left as that one signed it.
	completionSuperseded
	// completionDocumentGone: the ceremony is completed, but its document was
	// archived or removed while it ran. The signed PDF is kept on the ceremony.
	completionDocumentGone
)

// completeSigned stores the signed PDF on the ceremony and marks the document
// it signed (documentID; "" for an upload that is not stored) in one
// transaction: both are written or neither is, so a ceremony is never
// 'completed' beside a document still waiting for its signature. A failure
// leaves the ceremony as it was — stamping, for the next attempt its claim
// allows.
//
// The ceremony's UPDATE pins state to 'pending' or 'stamping' and holds the
// row's lock until commit, so of two attempts — a poll and the sweep, two
// backend slots — the second waits, finds the ceremony completed and reports
// completionLost without touching the document. The document's UPDATE is
// pinned to status <> 'SIGNED' (signDocument), so a second ceremony on the
// same document completes as superseded and leaves the first signature in
// place. The lock order is always ceremony, then document.
//
// Only these statements run inside: the signed PDF is already in hand.
func (s *store) completeSigned(ctx context.Context, tenantID, id string, in sessionCompletion, documentID string, doc signedDocument) (completionOutcome, error) {
	outcome, err := s.completeSignedTx(ctx, tenantID, id, in, documentID, doc)
	// Counted as markSigned counts the other rail: a signature that reached
	// the document, or one that could not be recorded. A lost race, a
	// superseded signature and a document that is gone are not this
	// document's to count either way.
	if documentID != "" && (err != nil || outcome == completionSigned) {
		telemetry.RecordDocumentSigned(doc.Provider, err == nil)
	}
	return outcome, err
}

func (s *store) completeSignedTx(ctx context.Context, tenantID, id string, in sessionCompletion, documentID string, doc signedDocument) (completionOutcome, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return completionLost, fmt.Errorf("esign: begin completing the ceremony: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	tag, err := tx.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions SET
		     state = 'completed', signed_pdf = $1, certificate_level = $2,
		     signature_algorithm = $3, on_behalf_of_etsi = COALESCE($4, on_behalf_of_etsi),
		     on_behalf_of_name = COALESCE($5, on_behalf_of_name), completed_at = NOW(), verify_url = $8
		 WHERE id = $6 AND tenant_id = $7 AND state IN ('pending', 'stamping')`,
		in.SignedPDF, nullable(in.CertificateLevel), nullable(in.SignatureAlgorithm),
		nullable(in.OnBehalfOfEtsi), nullable(in.OnBehalfOfName), id, tenantID, in.VerifyURL)
	if err != nil {
		return completionLost, fmt.Errorf("esign: complete the ceremony: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return completionLost, nil
	}

	outcome := completionSigned
	if documentID != "" {
		if outcome, err = signInCeremony(ctx, tx, tenantID, documentID, doc); err != nil {
			return completionLost, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return completionLost, fmt.Errorf("esign: commit the completed ceremony: %w", err)
	}
	return outcome, nil
}

// signInCeremony marks the ceremony's document signed inside the ceremony's
// transaction and, when nothing moved, says what became of the document.
func signInCeremony(ctx context.Context, tx pgx.Tx, tenantID, documentID string, doc signedDocument) (completionOutcome, error) {
	_, written, err := signDocument(ctx, tx, tenantID, documentID, doc)
	if err != nil {
		return completionLost, err
	}
	if written {
		return completionSigned, nil
	}
	var status string
	err = tx.QueryRow(ctx,
		`SELECT status FROM workspace.esign_documents
		  WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`, documentID, tenantID).Scan(&status)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return completionDocumentGone, nil
	case err != nil:
		return completionLost, fmt.Errorf("esign: read the document a ceremony signed: %w", err)
	case status == StatusSigned:
		return completionSuperseded, nil
	}
	// Live and unsigned, yet not written: no state of the row explains it, so
	// nothing is committed and the next attempt asks again.
	return completionLost, fmt.Errorf("esign: document %s is %s but could not be marked signed", documentID, status)
}

func (s *store) failSession(ctx context.Context, tenantID, id, state, reason string) error {
	_, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions SET state = $1, failure_reason = $2, completed_at = NOW()
		 WHERE id = $3 AND tenant_id = $4 AND state = 'pending'`,
		state, nullable(reason), id, tenantID)
	return err
}

// failStamping closes a stamping ceremony whose stamp can no longer come.
// Pinned to 'stamping'; a cancel from the browser (failSession) never reaches
// a signature the citizen has already given.
func (s *store) failStamping(ctx context.Context, tenantID, id, reason string) error {
	_, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions SET state = 'failed', failure_reason = $1, completed_at = NOW()
		 WHERE id = $2 AND tenant_id = $3 AND state = 'stamping'`,
		reason, id, tenantID)
	return err
}

// dueStamp is a stamping ceremony whose next attempt is due.
type dueStamp struct {
	TenantID     string
	ID           string
	SignerUserID string
}

// dueStamps lists stamping ceremonies whose next attempt is due, for the
// housekeeping retrier — the stamp must not depend on a browser still being
// open. Across tenants by design (it is the sweep's view, like
// expireStaleSessions); each attempt is then claimed and run within its own
// tenant.
func (s *store) dueStamps(ctx context.Context, limit int) ([]dueStamp, error) {
	rows, err := s.db.Query(ctx,
		`SELECT tenant_id::text, id, COALESCE(signer_user_id::text, '')
		   FROM workspace.esign_sign_sessions
		  WHERE state = 'stamping' AND stamp_next_at <= NOW()
		  ORDER BY stamp_next_at
		  LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (dueStamp, error) {
		var d dueStamp
		err := row.Scan(&d.TenantID, &d.ID, &d.SignerUserID)
		return d, err
	})
}

// sessionSignedPDF is the signed document of a ceremony userID started — the
// same rule as startedSession, and the same answer for anybody else's.
func (s *store) sessionSignedPDF(ctx context.Context, tenantID, id, userID string) ([]byte, string, error) {
	var pdf []byte
	var fileName, state string
	err := s.db.QueryRow(ctx,
		`SELECT signed_pdf, file_name, state FROM workspace.esign_sign_sessions
		 WHERE id = $1 AND tenant_id = $2 AND signer_user_id = NULLIF($3, '')::uuid`,
		id, tenantID, userID).Scan(&pdf, &fileName, &state)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, "", notFound("signing session not found")
	}
	if err != nil {
		return nil, "", err
	}
	if state != SessionCompleted || len(pdf) == 0 {
		return nil, "", conflict("NOT_COMPLETED", "this signing session has not completed")
	}
	return pdf, fileName, nil
}

// expireStaleSessions closes ceremonies nobody came back to. It is a
// housekeeping sweep, not a deadline: the horizon is generous precisely so it
// never cuts off a citizen who is still being pushed a notification.
//
// A stamping ceremony is not abandoned — the citizen signed — and is closed
// only once its stamp window has run out with e-ID never stamping it; that is
// counted apart (unstamped) because it is a signature lost, not a wait.
func (s *store) expireStaleSessions(ctx context.Context) (abandoned, unstamped int64, err error) {
	tag, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions
		    SET state = 'expired', failure_reason = 'abandoned', completed_at = NOW()
		  WHERE state = 'pending' AND expires_at < NOW()`)
	if err != nil {
		return 0, 0, err
	}
	abandoned = tag.RowsAffected()
	tag, err = s.db.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions
		    SET state = 'failed', failure_reason = 'stamp_unavailable', completed_at = NOW()
		  WHERE state = 'stamping' AND expires_at < NOW()`)
	if err != nil {
		return abandoned, 0, err
	}
	return abandoned, tag.RowsAffected(), nil
}
