package textcut

import (
	"testing"
	"unicode/utf8"
)

// A byte limit that lands mid-rune must not store half a character. Purpose
// and Source are prose a caller writes, and Mongolian prose is two bytes a
// letter, so every odd limit used to cut one in half.
// (Moved from internal/workspace/emailverify/truncate_test.go.)
func TestTruncateKeepsValidUTF8(t *testing.T) {
	const cyrillic = "Баталгаажуулах хүсэлт"
	for limit := range len(cyrillic) + 2 {
		got := Bytes(cyrillic, limit)
		if !utf8.ValidString(got) {
			t.Fatalf("limit %d produced invalid UTF-8: %q", limit, got)
		}
		if len(got) > limit {
			t.Fatalf("limit %d produced %d bytes", limit, len(got))
		}
	}
}

func TestRunesCountsCharactersNotBytes(t *testing.T) {
	if got := Runes("Сайн", 3); got != "Сай" {
		t.Errorf("Runes(Сайн, 3) = %q, want Сай", got)
	}
	if got := Runes("abc", 5); got != "abc" {
		t.Errorf("Runes under the limit changed the string: %q", got)
	}
}
