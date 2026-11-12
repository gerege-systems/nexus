/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * What a failed stamp attempt means for its ceremony: kept for the next
 * attempt, or closed and for which reason. No database.
 */

package signing

import (
	"context"
	"errors"
	"fmt"
	"testing"

	eidsign "github.com/gerege-systems/nexus/backend/internal/platform/eid/sign"
)

// Errors as eidsign hands them to stamp: wrapped the way complete wraps them.
var (
	errStampPanicked = fmt.Errorf("eidsign: complete the signed document (): %w",
		fmt.Errorf("%w: malformed xref", eidsign.ErrPDFPanicked))
	errStampOutage    = fmt.Errorf("%w: %w", eidsign.ErrStampUnavailable, errors.New("the timestamp service did not answer"))
	errStampTimedOut  = fmt.Errorf("%w: %w", eidsign.ErrStampUnavailable, eidsign.ErrPDFTooSlow)
	errStampStateGone = eidsign.ErrSessionNotFound
)

func TestClosingReason(t *testing.T) {
	for _, tc := range []struct {
		name    string
		err     error
		attempt int
		want    string
	}{
		{"a first panic is tried again", errStampPanicked, 1, ""},
		{"a second panic is tried again", errStampPanicked, stampPanicAttempts - 1, ""},
		{"the third panic closes", errStampPanicked, stampPanicAttempts, reasonStampStateLost},
		{"a panic on a later attempt closes", errStampPanicked, stampPanicAttempts + 4, reasonStampStateLost},

		{"a first timeout of the document work is tried again", errStampTimedOut, 1, ""},
		{"a ninth timeout is tried again", errStampTimedOut, stampTimeoutAttempts - 1, ""},
		{"the tenth timeout closes, as the window's end would", errStampTimedOut, stampTimeoutAttempts, reasonStampUnavailable},
		{"a timeout on a later attempt closes", errStampTimedOut, stampTimeoutAttempts + 30, reasonStampUnavailable},
		{"a timeout past the panic limit is still only a timeout", errStampTimedOut, stampPanicAttempts, ""},

		{"an outage is tried again", errStampOutage, 1, ""},
		{"an outage is tried again however long it lasts", errStampOutage, 200, ""},
		{"a cancelled attempt is tried again", context.Canceled, 1, ""},
		{"an attempt out of time before the document work is tried again", context.DeadlineExceeded, 50, ""},

		{"a state that is gone closes at once", errStampStateGone, 1, reasonStampStateLost},
		{"an error nobody named closes at once", errors.New("eidsign: the stored signature does not parse"), 1, reasonStampStateLost},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := closingReason(tc.err, tc.attempt); got != tc.want {
				t.Fatalf("closingReason(%v, attempt %d) = %q, want %q", tc.err, tc.attempt, got, tc.want)
			}
		})
	}
}
