package signing

import (
	"context"
	"errors"
	"fmt"
	"testing"

	eidsign "github.com/gerege-systems/nexus/backend/internal/platform/eid/sign"
)

// A 3 MB document ran the stamp past its deadline and the ceremony was closed
// as lost, though the signature was held: running out of time is a retry.
func TestAStampThatRanOutOfTimeIsRetriedNotClosed(t *testing.T) {
	for _, err := range []error{
		eidsign.ErrStampUnavailable,
		fmt.Errorf("eidsign: keep the signed document: storing signing state: %w", context.DeadlineExceeded),
		context.Canceled,
	} {
		if !retryableStamp(err) {
			t.Errorf("%v closes the ceremony", err)
		}
	}
	if retryableStamp(errors.New("eidsign: this ceremony signed no document that can be completed")) {
		t.Error("a ceremony that can never be stamped is retried")
	}
}

// What the signer is told when a document cannot be signed as it stands.
func TestASignedDocumentsRefusalsAreNamed(t *testing.T) {
	for err, code := range map[error]string{
		eidsign.ErrMarksOnSigned: "MARKS_ON_SIGNED",
		fmt.Errorf("eidsign: prepare the document (PDF_PRIOR_SIGNATURE_INVALID): %w", errors.New("pades")): "PRIOR_SIGNATURE_INVALID",
		fmt.Errorf("eidsign: prepare the document (PDF_ENCRYPTED): %w", errors.New("pades")):               "PDF_ENCRYPTED",
	} {
		var got *Error
		if !errors.As(translateEIDError(err), &got) || got.Code != code {
			t.Errorf("%v → %+v, want %s", err, got, code)
		}
	}
}
