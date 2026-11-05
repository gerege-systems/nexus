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
