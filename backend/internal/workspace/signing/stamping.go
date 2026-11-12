/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	eidsign "github.com/gerege-systems/nexus/backend/internal/platform/eid/sign"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// stampWorkTimeout bounds one stamp attempt and the writes that keep its
// result. It is under stampRetryBase, so an attempt is over before the claim
// that took it lets another begin (the e-ID client itself gives up at 15s).
const stampWorkTimeout = 25 * time.Second

// settle asks the library for the ceremony's state and records the outcome.
//
// A signature e-ID returns and this server verifies is recorded as 'stamping'
// before the signed document is completed (eidsign.Usecase.Stamp: timestamp,
// revocation data, e-ID's registration), so that an outage leaves a ceremony
// that is waiting — for eidsign.StampWindow, retried on a backoff — rather
// than one the waiting sweep (sessionTTL) closes as abandoned.
func (m *Rails) settle(r *http.Request, tenantID string, actor Actor, session *SignSession) (*SignSession, error) {
	if session.State == SessionPending {
		state, err := m.eid.PollSign(r.Context(), civilIDFromEtsi(session.SignerEtsi), session.ID)
		if err != nil {
			return nil, err
		}
		switch mapped := stateFromLibrary(state); mapped {
		case SessionPending:
			return session, nil
		case SessionCompleted:
			if err := m.store.beginStamping(r.Context(), tenantID, session.ID, time.Now().Add(eidsign.StampWindow)); err != nil {
				return nil, err
			}
			// PIN2 is in and verified: the answer says so at once ('stamping'),
			// so the signer sees the document being signed, while the stamp —
			// timestamp, revocation data, the document itself, seconds of work —
			// runs on its own. Its claim keeps the next polls from a second attempt.
			ctx := context.WithoutCancel(r.Context())
			async.Go("esign-first-stamp", func() {
				if _, err := m.stamp(ctx, tenantID, actor.UserID, session); err != nil {
					slog.ErrorContext(ctx, "esign: the first stamp attempt failed; the next poll or the sweep tries again",
						"session_id", session.ID, "error", err)
				}
			})
			return m.store.getSession(r.Context(), tenantID, session.ID)
		default:
			if err := m.store.failSession(r.Context(), tenantID, session.ID, mapped, state); err != nil {
				return nil, err
			}
			m.log(r, logEntry{
				TenantID: tenantID, DocumentID: session.DocumentID, SessionID: session.ID,
				Provider: ProviderEID, Action: ActionSign,
				Outcome: map[string]string{
					SessionRejected: OutcomeRejected,
					SessionExpired:  OutcomeExpired,
					SessionFailed:   OutcomeFailed,
				}[mapped],
				RegNo: session.SignerEtsi, ActorUserID: actor.UserID, Detail: state,
			})
			return m.store.getSession(r.Context(), tenantID, session.ID)
		}
	}
	return m.stamp(r.Context(), tenantID, actor.UserID, session)
}

// retryableStamp is a stamp attempt that came to nothing but lost nothing: the
// timestamp or revocation services are down, or the attempt ran out of time or
// was cancelled. The verified signature is still held, so the ceremony stays
// stamping for the next attempt instead of being closed as a lost signature.
func retryableStamp(err error) bool {
	return errors.Is(err, eidsign.ErrStampUnavailable) || errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled)
}

// stamp makes one attempt at completing the signed document for a stamping
// ceremony, if one is due, and keeps the result when there is one. actorUserID is who the log and
// audit name: the poller, or the citizen who started the ceremony when the
// housekeeping retrier makes the attempt.
//
// Only the citizen's own signature is kept: StampSigned completes the PAdES
// signature e-ID returned and produces nothing else. An outage of the
// timestamp or revocation services (ErrStampUnavailable) leaves the ceremony
// stamping for the next attempt;
// anything else — the signing state gone — cannot come right by retrying,
// and closes it. The result is kept by completeSigned: the ceremony and the
// document it signed, in one transaction.
func (m *Rails) stamp(ctx context.Context, tenantID, actorUserID string, session *SignSession) (*SignSession, error) {
	claimed, err := m.store.claimStampAttempt(ctx, tenantID, session.ID, stampRetryBase, stampRetryCap)
	if err != nil {
		return nil, err
	}
	if !claimed {
		// Not due yet, or another poll — perhaps on another backend — has it.
		return m.store.getSession(ctx, tenantID, session.ID)
	}

	// Detached from whoever claimed it: a browser that gives up on its poll
	// must not throw away a stamp e-ID has already produced.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), stampWorkTimeout)
	defer cancel()

	signed, err := m.eid.StampSigned(ctx, civilIDFromEtsi(session.SignerEtsi), session.ID)
	if retryableStamp(err) {
		slog.ErrorContext(ctx, "esign: the signed document cannot be completed yet; the verified signature is kept and completing will be retried",
			"session_id", session.ID, "error", err)
		return m.store.getSession(ctx, tenantID, session.ID)
	}
	if err != nil {
		slog.ErrorContext(ctx, "esign: a verified signature cannot be stamped; the ceremony is closed",
			"session_id", session.ID, "error", err)
		if err := m.store.failStamping(ctx, tenantID, session.ID, "stamp_state_lost"); err != nil {
			return nil, err
		}
		m.logContext(ctx, logEntry{
			TenantID: tenantID, DocumentID: session.DocumentID, SessionID: session.ID,
			Provider: ProviderEID, Action: ActionSign, Outcome: OutcomeFailed,
			RegNo: session.SignerEtsi, ActorUserID: actorUserID, Detail: "stamp_state_lost",
		})
		return m.store.getSession(ctx, tenantID, session.ID)
	}

	// The ceremony and its document are written together or not at all: an
	// error here leaves the ceremony stamping, and the next due attempt is
	// handed the same signed bytes (eidsign keeps them) and writes both.
	outcome, err := m.store.completeSigned(ctx, tenantID, session.ID,
		sessionCompletion{SignedPDF: signed.PDF, VerifyURL: signed.VerifyURL},
		session.DocumentID, signedDocument{
			Provider:       ProviderEID,
			SignedPDF:      signed.PDF,
			SignerName:     session.SignerName,
			SignerRegNo:    civilIDFromEtsi(session.SignerEtsi),
			SignerEtsi:     session.SignerEtsi,
			OnBehalfOfEtsi: session.OnBehalfOfEtsi,
			OnBehalfOfName: session.OnBehalfOfName,
		})
	if err != nil {
		return nil, err
	}
	switch outcome {
	case completionLost:
		// Another attempt completed the ceremony, or it was closed; that one
		// wrote the log.
	case completionSuperseded:
		// The ceremony completed but the document was signed by another
		// ceremony first. Both signatures exist at the provider; this one
		// is recorded as superseded and the poll answers with the settled
		// session instead of pretending it is still pending.
		m.logContext(ctx, logEntry{
			TenantID: tenantID, DocumentID: session.DocumentID, SessionID: session.ID,
			Provider: ProviderEID, Action: ActionSign, Outcome: OutcomeFailed,
			RegNo: session.SignerEtsi, FirstName: session.SignerName,
			ActorUserID: actorUserID, Detail: supersededDetail,
		})
		nexus.Audit(ctx, tenantID, actorUserID, "esign.signature_superseded", "esign", map[string]any{
			"session_id": session.ID, "document_id": session.DocumentID, "provider": ProviderEID,
		})
	case completionSigned, completionDocumentGone:
		entry := logEntry{
			TenantID: tenantID, DocumentID: session.DocumentID, SessionID: session.ID,
			Provider: ProviderEID, Action: ActionSign, Outcome: OutcomeOK,
			RegNo: session.SignerEtsi, FirstName: session.SignerName,
			ActorUserID: actorUserID,
		}
		details := map[string]any{
			"session_id": session.ID, "document_id": session.DocumentID, "provider": ProviderEID,
		}
		if outcome == completionDocumentGone {
			// The signature was given and is kept on the ceremony; the log and
			// the audit say that no document carries it.
			entry.Detail = archivedDetail
			details["document_archived"] = true
		}
		m.logContext(ctx, entry)
		nexus.Audit(ctx, tenantID, actorUserID, "esign.document_signed", "esign", details)
	}
	return m.store.getSession(ctx, tenantID, session.ID)
}

// archivedDetail is the log line of a signature whose document was archived or
// removed while the ceremony ran.
const archivedDetail = "document archived: the signed PDF is kept on the ceremony"
