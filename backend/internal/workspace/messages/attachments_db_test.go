/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages_test

import (
	"net/http"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// A message may be only a file; the other side reads what the file is, and the server never had it.
func TestAMessageMayBeAFileAlone(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	_, c := w.openOrg(citizen, home, org)
	manager := staff(t, w.plain, org, "manager")
	path := "/messages/conversations/" + c.ID + "/messages"
	file := map[string]any{"id": uuid.NewString(), "name": "зураг.jpg", "size": 524288, "type": "image/jpeg",
		"root": strings.Repeat("0f", 32), "thumb": "data:image/webp;base64,UklGRg=="}

	if code := w.do(citizen, home, http.MethodPost, path, map[string]any{"body": "", "attachments": []any{file}}, nil); code != http.StatusCreated {
		t.Fatalf("a file alone: %d", code)
	}
	if code := w.do(citizen, home, http.MethodPost, path, map[string]any{"body": "  "}, nil); code != http.StatusBadRequest {
		t.Errorf("nothing at all: %d, want 400", code)
	}
	bad := map[string]any{"id": "x", "name": "a", "size": 1, "type": "text/plain", "root": "00"}
	if code := w.do(citizen, home, http.MethodPost, path, map[string]any{"body": "hi", "attachments": []any{bad}}, nil); code != http.StatusBadRequest {
		t.Errorf("a bad attachment: %d, want 400", code)
	}

	var page struct {
		Messages []struct {
			Body        string `json:"body"`
			Attachments []struct {
				ID, Name, Type, Root, Thumb string
				Size                        int64
			} `json:"attachments"`
		} `json:"messages"`
	}
	if code := w.do(manager, org, http.MethodGet, path, nil, &page); code != http.StatusOK || len(page.Messages) != 1 {
		t.Fatalf("staff reads: %d %d", code, len(page.Messages))
	}
	got := page.Messages[0]
	if got.Body != "" || len(got.Attachments) != 1 || got.Attachments[0].Name != "зураг.jpg" ||
		got.Attachments[0].Size != 524288 || got.Attachments[0].Thumb == "" {
		t.Errorf("staff read %+v", got)
	}
}
