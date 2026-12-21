package settings

import (
	"fmt"
	"regexp"
	"strings"
)

// labelMatcher is one PromQL label matcher: a label name, an operator and a
// double-quoted value with Go/PromQL escapes.
var labelMatcher = regexp.MustCompile(`^\s*[a-zA-Z_][a-zA-Z0-9_]*\s*(=~|!~|!=|=)\s*"(?:[^"\\]|\\.)*"\s*$`)

// LabelMatchers reports whether value is a comma-separated list of PromQL
// label matchers without the braces — `job="geregeapp"`, `job="a",env!~"dev.*"`.
//
// The value is spliced into every query the console sends, so anything else —
// a brace, an operator, a second expression — is refused rather than trusted.
func LabelMatchers(value string) error {
	for _, part := range SplitMatchers(value) {
		if !labelMatcher.MatchString(part) {
			return fmt.Errorf("%q is not a label matcher such as job=\"name\"", strings.TrimSpace(part))
		}
	}
	return nil
}

// SplitMatchers splits on the commas between matchers, not the ones inside a
// quoted value.
func SplitMatchers(value string) []string {
	var parts []string
	start, quoted, escaped := 0, false, false
	for i, r := range value {
		switch {
		case escaped:
			escaped = false
		case r == '\\' && quoted:
			escaped = true
		case r == '"':
			quoted = !quoted
		case r == ',' && !quoted:
			parts = append(parts, value[start:i])
			start = i + 1
		}
	}
	return append(parts, value[start:])
}
