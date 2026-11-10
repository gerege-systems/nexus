/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"errors"
	"time"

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

func (s *store) createSession(ctx context.Context, in newSession) (*SignSession, error) {
	return scanSession(s.db.QueryRow(ctx,
		`INSERT INTO workspace.esign_sign_sessions
		     (id, tenant_id, document_id, provider, eid_session_id, state, file_name,
		      document_hash, verification_code, signer_user_id, signer_etsi, signer_name,
		      on_behalf_of_etsi, on_behalf_of_name, expires_at)
		 VALUES ($1, $2, $3, 'EID', $4, 'pending', $5, $6, $7, $8, $9, $10, $11, $12, $13)
		 RETURNING `+sessionColumns,
		in.ID, in.TenantID, nullable(in.DocumentID), nullable(in.EIDSessionID),
		in.FileName, in.DocumentHash, nullable(in.VerificationCode),
		nullable(in.SignerUserID), nullable(in.SignerEtsi), nullable(in.SignerName),
		nullable(in.OnBehalfOfEtsi), nullable(in.OnBehalfOfName),
		time.Now().Add(sessionTTL)))
}

func (s *store) getSession(ctx context.Context, tenantID, id string) (*SignSession, error) {
	session, err := scanSession(s.db.QueryRow(ctx,
		`SELECT `+sessionColumns+` FROM workspace.esign_sign_sessions WHERE id = $1 AND tenant_id = $2`, id, tenantID))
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
// horizon moves from the waiting sweep's to until, so a stamp outage cannot
// turn a signature the citizen has given into an abandoned ceremony. The
// first attempt is due at once.
func (s *store) beginStamping(ctx context.Context, tenantID, id string, until time.Time) error {
	_, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions
		    SET state = 'stamping', expires_at = $1, stamp_next_at = NOW()
		  WHERE id = $2 AND tenant_id = $3 AND state = 'pending'`,
		until, id, tenantID)
	return err
}

// claimStampAttempt takes the next stamp attempt for a stamping ceremony, or
// reports that it is not due. The claim and the next due time are one
// statement, so of two pollers — or two backend slots during a deploy — only
// one sends the document to e-ID; the other finds stamp_next_at in the future.
// The wait doubles from base per attempt, up to limit.
func (s *store) claimStampAttempt(ctx context.Context, tenantID, id string, base, limit time.Duration) (bool, error) {
	var attempts int
	err := s.db.QueryRow(ctx,
		`UPDATE workspace.esign_sign_sessions
		    SET stamp_attempts = stamp_attempts + 1,
		        stamp_next_at = NOW() + make_interval(secs =>
		            LEAST($1::float8 * power(2, LEAST(stamp_attempts, 16)), $2::float8))
		  WHERE id = $3 AND tenant_id = $4 AND state = 'stamping'
		    AND (stamp_next_at IS NULL OR stamp_next_at <= NOW())
		  RETURNING stamp_attempts`,
		base.Seconds(), limit.Seconds(), id, tenantID).Scan(&attempts)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return true, nil
}

// completeSession stores the signed PDF. The WHERE clause pins state to
// 'pending' or 'stamping' so two concurrent pollers cannot both complete the
// same ceremony and double-write the document; the caller checks RowsAffected
// to learn whether it was the one that won.
func (s *store) completeSession(ctx context.Context, tenantID, id string, in sessionCompletion) (bool, error) {
	tag, err := s.db.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions SET
		     state = 'completed', signed_pdf = $1, certificate_level = $2,
		     signature_algorithm = $3, on_behalf_of_etsi = COALESCE($4, on_behalf_of_etsi),
		     on_behalf_of_name = COALESCE($5, on_behalf_of_name), completed_at = NOW(), verify_url = $8
		 WHERE id = $6 AND tenant_id = $7 AND state IN ('pending', 'stamping')`,
		in.SignedPDF, nullable(in.CertificateLevel), nullable(in.SignatureAlgorithm),
		nullable(in.OnBehalfOfEtsi), nullable(in.OnBehalfOfName), id, tenantID, in.VerifyURL)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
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

func (s *store) sessionSignedPDF(ctx context.Context, tenantID, id string) ([]byte, string, error) {
	var pdf []byte
	var fileName, state string
	err := s.db.QueryRow(ctx,
		`SELECT signed_pdf, file_name, state FROM workspace.esign_sign_sessions
		 WHERE id = $1 AND tenant_id = $2`, id, tenantID).Scan(&pdf, &fileName, &state)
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
