package people

import (
	"errors"
	"testing"
	"time"
)

func TestARosterCursorRoundTrips(t *testing.T) {
	key := rosterKey{
		CreatedAt: time.Date(2026, 9, 13, 8, 30, 0, 123456000, time.UTC),
		ID:        "0f8fad5b-d9cb-469f-a165-70867728950e",
	}
	got, err := decodeCursor(encodeCursor(key))
	if err != nil {
		t.Fatal(err)
	}
	if !got.CreatedAt.Equal(key.CreatedAt) || got.ID != key.ID {
		t.Errorf("got %+v, want %+v", got, key)
	}
}

func TestACursorThisListDidNotIssueIsRefused(t *testing.T) {
	for _, bad := range []string{"", "!!!", "bm90LWEtY3Vyc29y", encodeCursor(rosterKey{ID: "short"}),
		// Thirty-six characters that are not a UUID: before the parse this
		// reached ::uuid and answered 500.
		encodeCursor(rosterKey{CreatedAt: time.Now(), ID: "zzzzzzzz-zzzz-zzzz-zzzz-zzzzzzzzzzzz"})} {
		if _, err := decodeCursor(bad); !errors.Is(err, ErrBadCursor) {
			t.Errorf("%q: got %v, want ErrBadCursor", bad, err)
		}
	}
}
