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

// reasonStampStateLost is the failure_reason of a ceremony whose verified
// signature can no longer be completed; reasonStampUnavailable is that of one
// whose completing never came — the reason the sweep closes a ceremony with
// when its stamp window runs out (expireStaleSessions).
const (
	reasonStampStateLost   = "stamp_state_lost"
	reasonStampUnavailable = "stamp_unavailable"
)

// stampCloseTimeout is the time the writes that close a ceremony are given.
// Their own, because the attempt that leads here may have spent all of its.
const stampCloseTimeout = 5 * time.Second

// closingReason decides what a failed stamp attempt means for its ceremony:
// the failure_reason to close it with, or "" to leave it stamping for the next
// attempt on the backoff. attempt is the one that failed, as claimStampAttempt
// numbered it.
//
// A panic in the PDF library (eidsign.ErrPDFPanicked) used to close the
// ceremony at once, as if the signing state were gone. It is not gone — the
// attempt wrote nothing — and one panic does not show that the next attempt
// panics too, so the ceremony is kept until the attempt numbered
// stampPanicAttempts. The row counts attempts of every kind, not panics: a
// ceremony that first waited out an outage and then panics on a later attempt
// is closed by that panic.
//
// Running out of time in the document work (eidsign.ErrPDFTooSlow, which
// arrives inside ErrStampUnavailable) is retried too, but not for the whole
// stamp window: the work cannot be cancelled, so every such attempt may leave
// a goroutine behind for as long as the library takes, and a library that
// never returns would leave one per attempt for a day. The attempt numbered
// stampTimeoutAttempts closes the ceremony as the window's end would have.
// An outage the timestamp or revocation service reports itself is not counted
// and keeps the whole window. Again the number is of all attempts.
func closingReason(err error, attempt int) string {
	switch {
	case errors.Is(err, eidsign.ErrPDFPanicked):
		if attempt < stampPanicAttempts {
			return ""
		}
		return reasonStampStateLost
	case errors.Is(err, eidsign.ErrPDFTooSlow):
		if attempt < stampTimeoutAttempts {
			return ""
		}
		return reasonStampUnavailable
	case retryableStamp(err):
		return ""
	default:
		return reasonStampStateLost
	}
}

// stampFailed records what a failed attempt came to: nothing, when the
// ceremony stays stamping, or the ceremony closed and the signature log saying
// why. It answers the ceremony as it then stands.
func (m *Rails) stampFailed(ctx context.Context, tenantID, actorUserID string, session *SignSession, attempt int, cause error) (*SignSession, error) {
	reason := closingReason(cause, attempt)
	if reason == "" {
		slog.ErrorContext(ctx, "esign: the signed document cannot be completed yet; the verified signature is kept and completing will be retried",
			"session_id", session.ID, "attempt", attempt, "error", cause)
		return m.store.getSession(ctx, tenantID, session.ID)
	}
	slog.ErrorContext(ctx, "esign: a verified signature cannot be stamped; the ceremony is closed",
		"session_id", session.ID, "attempt", attempt, "reason", reason, "error", cause)
	// A timeout is one of the ways here, and then ctx is already over: the
	// close has to be written all the same, or the ceremony is retried for ever.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), stampCloseTimeout)
	defer cancel()
	if err := m.store.failStamping(ctx, tenantID, session.ID, reason); err != nil {
		return nil, err
	}
	m.logContext(ctx, logEntry{
		TenantID: tenantID, DocumentID: session.DocumentID, SessionID: session.ID,
		Provider: ProviderEID, Action: ActionSign, Outcome: OutcomeFailed,
		RegNo: session.SignerEtsi, ActorUserID: actorUserID, Detail: reason,
	})
	return m.store.getSession(ctx, tenantID, session.ID)
}

// stamp makes one attempt at completing the signed document for a stamping
// ceremony, if one is due, and keeps the result when there is one. actorUserID is who the log and
// audit name: the poller, or the citizen who started the ceremony when the
// housekeeping retrier makes the attempt.
//
// Only the citizen's own signature is kept: StampSigned completes the PAdES
// signature e-ID returned and produces nothing else. An outage of the
// timestamp or revocation services (ErrStampUnavailable) leaves the ceremony
// stamping for the next attempt, and so does a panic in the PDF library until
// stampPanicAttempts of them, or its running out of time until
// stampTimeoutAttempts (closingReason);
// anything else — the signing state gone — cannot come right by retrying,
// and closes it. The result is kept by completeSigned: the ceremony and the
// document it signed, in one transaction.
func (m *Rails) stamp(ctx context.Context, tenantID, actorUserID string, session *SignSession) (*SignSession, error) {
	attempt, err := m.store.claimStampAttempt(ctx, tenantID, session.ID, stampRetryBase, stampRetryCap)
	if err != nil {
		return nil, err
	}
	if attempt == 0 {
		// Not due yet, or another poll — perhaps on another backend — has it.
		return m.store.getSession(ctx, tenantID, session.ID)
	}

	// Detached from whoever claimed it: a browser that gives up on its poll
	// must not throw away a stamp e-ID has already produced.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), stampWorkTimeout)
	defer cancel()

	signed, err := m.eid.StampSigned(ctx, civilIDFromEtsi(session.SignerEtsi), session.ID)
	if err != nil {
		return m.stampFailed(ctx, tenantID, actorUserID, session, attempt, err)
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
