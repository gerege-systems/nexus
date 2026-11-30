/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages

import (
	"strings"
	"testing"
)

func TestAnAttachmentKeepsOnlyWhatIsChecked(t *testing.T) {
	good := Attachment{ID: "7D1B4A5E-2C3F-4A6B-8C9D-0E1F2A3B4C5D", Name: " Гэрээ.pdf ", Size: 1 << 20,
		Type: "Application/PDF", Root: strings.Repeat("AB", 32)}
	got, err := cleanAttachments([]Attachment{good})
	if err != nil || got[0].Name != "Гэрээ.pdf" || got[0].ID != strings.ToLower(good.ID) || got[0].Type != "application/pdf" {
		t.Fatalf("%v %+v", err, got)
	}
	for name, change := range map[string]func(*Attachment){
		"no id":          func(a *Attachment) { a.ID = "x" },
		"short root":     func(a *Attachment) { a.Root = "ab" },
		"empty name":     func(a *Attachment) { a.Name = "  " },
		"a path":         func(a *Attachment) { a.Name = "../etc/passwd" },
		"no size":        func(a *Attachment) { a.Size = 0 },
		"too big":        func(a *Attachment) { a.Size = maxFileBytes + 1 },
		"no type":        func(a *Attachment) { a.Type = "" },
		"script thumb":   func(a *Attachment) { a.Thumb = "javascript:alert(1)" },
		"an svg thumb":   func(a *Attachment) { a.Thumb = "data:image/svg+xml;base64,PHN2Zz4=" },
		"too long thumb": func(a *Attachment) { a.Thumb = thumbPrefix + strings.Repeat("A", maxThumbChars) },
		"a short key":    func(a *Attachment) { a.Key = "AAAA" },
		"a key not b64":  func(a *Attachment) { a.Key = strings.Repeat("!", 44) },
	} {
		a := good
		change(&a)
		if _, err := cleanAttachments([]Attachment{a}); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	keyed := good
	keyed.Key = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8="
	if got, err := cleanAttachments([]Attachment{keyed}); err != nil || got[0].Key != keyed.Key {
		t.Errorf("a 32-byte key: %v %+v", err, got)
	}
	if _, err := cleanAttachments([]Attachment{good, good}); err == nil {
		t.Error("the same id twice: accepted")
	}
	many := make([]Attachment, maxAttachments+1)
	if _, err := cleanAttachments(many); err == nil {
		t.Error("eleven: accepted")
	}
}
