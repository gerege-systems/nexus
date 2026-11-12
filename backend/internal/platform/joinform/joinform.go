// Package joinform is an organisation's join form: the fields it asks a
// person for beside what e-ID already says (migration 00153), and the check
// of a person's answers against them.
//
// In kernel because two planes read it: the workspace plane, where an
// administrator sets the form (internal/workspace/profile), and the person
// plane, where somebody answers it (internal/workspace/person). Neither may import the
// other (internal/planes_test.go).
package joinform

import (
	"encoding/json"
	"fmt"
	"net/mail"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

// Field is one question on the form.
type Field struct {
	// Key names the answer; stable once people have answered, so a renamed
	// label does not orphan what they said.
	Key      string   `json:"key"`
	Label    string   `json:"label"`
	Type     string   `json:"type"`
	Required bool     `json:"required"`
	Options  []string `json:"options,omitempty"`
	// Code links the question to a profile detail (migration 00205, e.g.
	// person.phone): the form is filled in from the person's profile, which
	// they then only check.
	Code string `json:"code,omitempty"`
}

// The kinds of field. A small set on purpose: each is one input a phone draws
// well, and anything richer is a document, not a join form.
const (
	TypeText     = "text"
	TypeTextarea = "textarea"
	TypePhone    = "phone"
	TypeEmail    = "email"
	TypeDate     = "date"
	TypeNumber   = "number"
	TypeSelect   = "select"
)

const (
	maxFields  = 20
	maxLabel   = 100
	maxOptions = 30
	maxAnswer  = 1000
)

var (
	keyPattern   = regexp.MustCompile(`^[a-z0-9_]{1,40}$`)
	codePattern  = regexp.MustCompile(`^person\.[a-z0-9_.]{1,57}$`)
	phonePattern = regexp.MustCompile(`^\+?[0-9][0-9 \-]{5,19}$`)
	numberRE     = regexp.MustCompile(`^-?[0-9]+([.,][0-9]+)?$`)
)

// Normalize checks a form an administrator sent and returns it cleaned: labels
// trimmed, keys filled in where missing, options kept only on a select.
func Normalize(fields []Field) ([]Field, error) {
	if len(fields) > maxFields {
		return nil, fmt.Errorf("a join form has at most %d fields", maxFields)
	}
	out := make([]Field, 0, len(fields))
	seen := map[string]bool{}
	for i, f := range fields {
		f.Label = strings.TrimSpace(f.Label)
		if f.Label == "" || utf8.RuneCountInString(f.Label) > maxLabel {
			return nil, fmt.Errorf("field %d needs a label of 1–%d characters", i+1, maxLabel)
		}
		switch f.Type {
		case TypeText, TypeTextarea, TypePhone, TypeEmail, TypeDate, TypeNumber:
			f.Options = nil
		case TypeSelect:
			var opts []string
			for _, o := range f.Options {
				if o = strings.TrimSpace(o); o != "" {
					opts = append(opts, o)
				}
			}
			if len(opts) == 0 || len(opts) > maxOptions {
				return nil, fmt.Errorf("«%s» needs 1–%d options", f.Label, maxOptions)
			}
			f.Options = opts
		default:
			return nil, fmt.Errorf("«%s» has an unknown type %q", f.Label, f.Type)
		}
		f.Key = strings.TrimSpace(f.Key)
		if f.Key == "" {
			f.Key = fmt.Sprintf("f%d", i+1)
			for seen[f.Key] {
				f.Key += "_"
			}
		}
		if !keyPattern.MatchString(f.Key) || seen[f.Key] {
			return nil, fmt.Errorf("«%s» has a key that is malformed or repeated", f.Label)
		}
		f.Code = strings.TrimSpace(f.Code)
		if f.Code != "" && !codePattern.MatchString(f.Code) {
			return nil, fmt.Errorf("«%s» names a profile detail that is not a person's", f.Label)
		}
		seen[f.Key] = true
		out = append(out, f)
	}
	return out, nil
}

// Parse reads a stored form; an unreadable one is an empty form rather than a
// door that will not open.
func Parse(raw []byte) []Field {
	var fields []Field
	if len(raw) == 0 || json.Unmarshal(raw, &fields) != nil {
		return []Field{}
	}
	return fields
}

// Check holds a person's answers up against the form and returns what is
// kept: only the form's keys, trimmed. The error names the field to fix.
func Check(fields []Field, answers map[string]string) (map[string]string, error) {
	out := map[string]string{}
	for _, f := range fields {
		v := strings.TrimSpace(answers[f.Key])
		if v == "" {
			if f.Required {
				return nil, fmt.Errorf("«%s» is required", f.Label)
			}
			continue
		}
		if utf8.RuneCountInString(v) > maxAnswer {
			return nil, fmt.Errorf("«%s» is too long", f.Label)
		}
		ok := true
		switch f.Type {
		case TypePhone:
			ok = phonePattern.MatchString(v)
		case TypeEmail:
			_, err := mail.ParseAddress(v)
			ok = err == nil && !strings.ContainsAny(v, "<> ")
		case TypeDate:
			_, err := time.Parse("2006-01-02", v)
			ok = err == nil
		case TypeNumber:
			ok = numberRE.MatchString(v)
		case TypeSelect:
			ok = false
			for _, o := range f.Options {
				ok = ok || o == v
			}
		case TypeText:
			ok = !strings.ContainsAny(v, "\n\r")
		}
		if !ok {
			return nil, fmt.Errorf("«%s» is not a valid %s", f.Label, f.Type)
		}
		out[f.Key] = v
	}
	return out, nil
}
