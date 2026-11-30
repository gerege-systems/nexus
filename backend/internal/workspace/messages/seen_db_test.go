/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages_test

import (
	"net/http"
	"testing"
)

// «Уншсан» is the other side's reading: the citizen sees the organisation read it, the staff see the
// citizen did; a colleague reading the thread is not the citizen reading it.
func TestSeenIsTheOtherSidesReading(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager, colleague := staff(t, w.plain, org, "manager"), staff(t, w.plain, org, "manager")
	_, c := w.openOrg(citizen, home, org)
	path := "/messages/conversations/" + c.ID
	if code := w.send(citizen, home, c.ID, "Сайн байна уу"); code != http.StatusCreated {
		t.Fatalf("citizen writes: %d", code)
	}
	seen := func(user, tenant string) string {
		t.Helper()
		var page struct {
			SeenAt string `json:"seen_at"`
		}
		if code := w.do(user, tenant, http.MethodGet, path+"/messages", nil, &page); code != http.StatusOK {
			t.Fatalf("read: %d", code)
		}
		return page.SeenAt
	}
	if got := seen(citizen, home); got != "" {
		t.Errorf("nobody at the organisation read it yet, the citizen sees seen_at %q", got)
	}
	if code := w.do(manager, org, http.MethodPost, path+"/read", nil, nil); code != http.StatusNoContent {
		t.Fatalf("manager reads: %d", code)
	}
	if seen(citizen, home) == "" {
		t.Error("the organisation read it: the citizen should see seen_at")
	}
	if code := w.send(manager, org, c.ID, "Сайн"); code != http.StatusCreated {
		t.Fatalf("manager replies: %d", code)
	}
	if code := w.do(colleague, org, http.MethodPost, path+"/read", nil, nil); code != http.StatusNoContent {
		t.Fatalf("colleague reads: %d", code)
	}
	// The citizen read when they wrote (post_message marks it), before the reply: seen_at is that moment,
	// not the colleague's later reading.
	var page struct {
		SeenAt   string `json:"seen_at"`
		Messages []struct {
			CreatedAt string `json:"created_at"`
		} `json:"messages"`
	}
	if code := w.do(manager, org, http.MethodGet, path+"/messages", nil, &page); code != http.StatusOK || len(page.Messages) != 2 {
		t.Fatalf("staff read: %d", code)
	}
	if page.SeenAt == "" || page.SeenAt >= page.Messages[1].CreatedAt {
		t.Errorf("staff see seen_at %q, want the citizen's reading before the reply at %s", page.SeenAt, page.Messages[1].CreatedAt)
	}
}
