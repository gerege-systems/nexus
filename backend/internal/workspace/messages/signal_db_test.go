/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages_test

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/live"
	"github.com/gerege-systems/nexus/backend/internal/workspace/messages"
)

// A party reaches another party by the peer name the messages carry, never someone outside the
// conversation; the citizen learns a peer name for the staff member, not their account.
func TestASignalReachesOnlyAnotherParty(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	manager, outsider := staff(t, w.plain, org, "manager"), person(t, w.plain)
	_, c := w.openOrg(citizen, home, org)
	if code := w.send(manager, org, c.ID, "Файл явуулъя"); code != http.StatusCreated {
		t.Fatalf("staff reply: %d", code)
	}
	var page struct {
		Messages []struct {
			SenderID   *string `json:"sender_id"`
			SenderPeer string  `json:"sender_peer"`
		} `json:"messages"`
	}
	if code := w.do(citizen, home, http.MethodGet, "/messages/conversations/"+c.ID+"/messages", nil, &page); code != http.StatusOK || len(page.Messages) != 1 {
		t.Fatalf("citizen reads: %d", code)
	}
	peer := page.Messages[0].SenderPeer
	if page.Messages[0].SenderID != nil || peer != messages.PeerOf(c.ID, manager) {
		t.Fatalf("the citizen reads sender_id %v, sender_peer %q", page.Messages[0].SenderID, peer)
	}

	conn, err := w.plain.Acquire(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	if _, err := conn.Exec(context.Background(), "LISTEN "+live.SignalChannel); err != nil {
		t.Fatal(err)
	}

	offer := map[string]any{"to": peer, "data": map[string]any{"type": "offer", "sdp": "v=0"}}
	if code := w.do(citizen, home, http.MethodPost, "/messages/conversations/"+c.ID+"/signal", offer, nil); code != http.StatusNoContent {
		t.Fatalf("citizen signals the staff member: %d", code)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	n, err := conn.Conn().WaitForNotification(ctx)
	if err != nil {
		t.Fatalf("no notification: %v", err)
	}
	var got struct {
		User         string `json:"u"`
		Conversation string `json:"c"`
		From         string `json:"f"`
		Data         struct {
			Type string `json:"type"`
		} `json:"d"`
	}
	if err := json.Unmarshal([]byte(n.Payload), &got); err != nil {
		t.Fatal(err)
	}
	if got.User != manager || got.Conversation != c.ID || got.From != messages.PeerOf(c.ID, citizen) || got.Data.Type != "offer" {
		t.Errorf("payload %s", n.Payload)
	}

	for name, tc := range map[string]struct {
		user, tenant, to string
		want             int
	}{
		"to someone not in it": {citizen, home, messages.PeerOf(c.ID, outsider), http.StatusNotFound},
		"to themselves":        {citizen, home, messages.PeerOf(c.ID, citizen), http.StatusNotFound},
		"from outside":         {outsider, w.home(outsider), peer, http.StatusNotFound},
		"to an account id":     {citizen, home, manager, http.StatusBadRequest},
	} {
		body := map[string]any{"to": tc.to, "data": map[string]any{"type": "offer"}}
		if code := w.do(tc.user, tc.tenant, http.MethodPost, "/messages/conversations/"+c.ID+"/signal", body, nil); code != tc.want {
			t.Errorf("%s: %d, want %d", name, code, tc.want)
		}
	}
	if code := w.do(citizen, home, http.MethodPost, "/messages/conversations/"+c.ID+"/signal",
		map[string]any{"to": peer, "data": "not an object"}, nil); code != http.StatusBadRequest {
		t.Errorf("data that is not an object: %d", code)
	}
}

// «бичиж байна…» goes to the conversation's other parties, not to the writer, and not from outside.
func TestTypingReachesTheOtherParties(t *testing.T) {
	w := newWorld(t)
	org, citizen, outsider := organisation(t, w.plain), person(t, w.plain), person(t, w.plain)
	home, away := w.home(citizen), w.home(outsider)
	manager := staff(t, w.plain, org, "manager")
	_, c := w.openOrg(citizen, home, org)
	conn, err := w.plain.Acquire(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	if _, err := conn.Exec(context.Background(), "LISTEN "+live.SignalChannel); err != nil {
		t.Fatal(err)
	}
	if code := w.do(citizen, home, http.MethodPost, "/messages/conversations/"+c.ID+"/typing", nil, nil); code != http.StatusNoContent {
		t.Fatalf("typing: %d", code)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	n, err := conn.Conn().WaitForNotification(ctx)
	if err != nil {
		t.Fatalf("no notification: %v", err)
	}
	var got struct{ E, U, C, F string }
	if err := json.Unmarshal([]byte(n.Payload), &got); err != nil || got.E != "typing" || got.U != manager || got.C != c.ID ||
		got.F != messages.PeerOf(c.ID, citizen) {
		t.Errorf("payload %s", n.Payload)
	}
	if code := w.do(outsider, away, http.MethodPost, "/messages/conversations/"+c.ID+"/typing", nil, nil); code != http.StatusNotFound {
		t.Errorf("an outsider types: %d, want 404", code)
	}
}
