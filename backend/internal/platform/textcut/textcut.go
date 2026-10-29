// Package textcut shortens strings for storage and prompts without cutting a
// UTF-8 rune in half: Cyrillic prose cut mid-rune is stored as mojibake.
package textcut

import "unicode/utf8"

// Bytes returns at most limit bytes of s, backing up to the start of the rune
// the cut landed inside. For columns and fields with a byte budget.
func Bytes(s string, limit int) string {
	if len(s) <= limit {
		return s
	}
	for limit > 0 && !utf8.RuneStart(s[limit]) {
		limit--
	}
	return s[:limit]
}

// Runes returns at most n runes of s.
func Runes(s string, n int) string {
	r := []rune(s)
	if len(r) > n {
		return string(r[:n])
	}
	return s
}
