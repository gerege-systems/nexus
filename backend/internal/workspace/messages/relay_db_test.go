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

// Only the sender puts their own file on the relay; the other parties read it; once every other party
// has it, it is gone.
func TestTheRelayIsTheSendersAndGoesWhenEveryoneHasIt(t *testing.T) {
	t.Setenv("MESSAGES_RELAY_ENDPOINT", "http://127.0.0.1:9") // nothing there: the early delete only logs
	t.Setenv("MESSAGES_RELAY_BUCKET", "messenger-relay")
	t.Setenv("MESSAGES_RELAY_KEY_ID", "GKtest")
	t.Setenv("MESSAGES_RELAY_SECRET", "secret")
	w := newWorld(t)
	org, citizen, outsider := organisation(t, w.plain), person(t, w.plain), person(t, w.plain)
	home, away := w.home(citizen), w.home(outsider)
	manager := staff(t, w.plain, org, "manager")
	_, c := w.openOrg(citizen, home, org)
	file := uuid.NewString()
	att := map[string]any{"id": file, "name": "a.pdf", "size": 10, "type": "application/pdf", "root": strings.Repeat("ab", 32),
		"key": "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8="}
	if code := w.do(citizen, home, http.MethodPost, "/messages/conversations/"+c.ID+"/messages",
		map[string]any{"body": "", "attachments": []any{att}}, nil); code != http.StatusCreated {
		t.Fatalf("post: %d", code)
	}
	if code := w.do(manager, org, http.MethodPost, "/messages/conversations/"+c.ID+"/read", nil, nil); code != http.StatusNoContent {
		t.Fatalf("staff reads: %d", code)
	}
	path := "/messages/conversations/" + c.ID + "/attachments/" + file

	for name, who := range map[string][2]string{"the recipient": {manager, org}, "an outsider": {outsider, away}} {
		if code := w.do(who[0], who[1], http.MethodPost, path+"/relay", nil, nil); code != http.StatusNotFound {
			t.Errorf("%s puts it on the relay: %d, want 404", name, code)
		}
	}
	if code := w.do(manager, org, http.MethodGet, path+"/relay", nil, nil); code != http.StatusNotFound {
		t.Errorf("before it is relayed: %d, want 404", code)
	}
	var put struct{ URL, ExpiresAt string }
	if code := w.do(citizen, home, http.MethodPost, path+"/relay", nil, &put); code != http.StatusCreated ||
		!strings.HasPrefix(put.URL, "http://127.0.0.1:9/messenger-relay/"+c.ID+"/"+file+"?") || !strings.Contains(put.URL, "X-Amz-Signature=") {
		t.Fatalf("the sender relays it: %d %+v", code, put)
	}
	if code := w.do(outsider, away, http.MethodGet, path+"/relay", nil, nil); code != http.StatusNotFound {
		t.Errorf("an outsider reads it: %d, want 404", code)
	}
	var get struct{ URL string }
	if code := w.do(manager, org, http.MethodGet, path+"/relay", nil, &get); code != http.StatusOK || !strings.Contains(get.URL, "X-Amz-Signature=") {
		t.Fatalf("the recipient reads it: %d %+v", code, get)
	}
	if code := w.do(manager, org, http.MethodPost, path+"/held", nil, nil); code != http.StatusNoContent {
		t.Fatalf("held: %d", code)
	}
	if code := w.do(manager, org, http.MethodGet, path+"/relay", nil, nil); code != http.StatusNotFound {
		t.Errorf("after everyone has it: %d, want 404", code)
	}
}
