/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Partners' conversations (migration 00201): two organisations or two people
 * share one partner conversation, a person and an organisation their citizen
 * thread; it is written only while the partnership is active.
 */

package messages_test

import (
	"context"
	"net/http"
	"testing"
)

// partners records an active partnership between two tenants, as accepting one leaves it.
func (w *world) partners(a, b string) string {
	w.t.Helper()
	var id string
	if err := w.plain.QueryRow(context.Background(),
		`INSERT INTO registry.partnerships (requester_id, addressee_id, status) VALUES ($1::uuid, $2::uuid, 'active') RETURNING id::text`,
		a, b).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	return id
}

type partnerConversation struct {
	ID        string `json:"id"`
	Kind      string `json:"kind"`
	PartyName string `json:"party_name"`
	Closed    bool   `json:"closed"`
}

type sentMessage struct {
	SenderID   string `json:"sender_id"`
	SenderName string `json:"sender_name"`
	StaffName  string `json:"staff_name"`
	Body       string `json:"body"`
}

func (w *world) openPartner(user, tenant, partnership string) (int, partnerConversation) {
	w.t.Helper()
	var c partnerConversation
	code := w.do(user, tenant, http.MethodPost, "/messages/conversations", map[string]string{"kind": "partner", "partnership_id": partnership}, &c)
	return code, c
}

func (w *world) slugName(tenant string) string {
	w.t.Helper()
	var name string
	if err := w.plain.QueryRow(context.Background(), `SELECT name FROM registry.tenants WHERE id=$1::uuid`, tenant).Scan(&name); err != nil {
		w.t.Fatal(err)
	}
	return name
}

func TestTwoPartnerOrganisationsShareOneConversation(t *testing.T) {
	w := newWorld(t)
	a, b := organisation(t, w.plain), organisation(t, w.plain)
	aAdmin, bAdmin, bUser := staff(t, w.plain, a, "admin"), staff(t, w.plain, b, "admin"), staff(t, w.plain, b, "user")
	partnership := w.partners(a, b)

	code, opened := w.openPartner(aAdmin, a, partnership)
	if code != http.StatusCreated || opened.Kind != "partner" || opened.PartyName != w.slugName(b) {
		t.Fatalf("open: %d %+v, want 201 and a partner conversation named for b", code, opened)
	}
	if code, again := w.openPartner(bAdmin, b, partnership); code != http.StatusOK || again.ID != opened.ID || again.PartyName != w.slugName(a) {
		t.Fatalf("b opening: %d %+v, want the same conversation named for a", code, again)
	}
	if code := w.send(aAdmin, a, opened.ID, "Сайн байна уу"); code != http.StatusCreated {
		t.Fatalf("send: %d", code)
	}

	// b reads it as a's: the organisation's name, the typist small, no account id.
	var page struct {
		Messages []sentMessage `json:"messages"`
	}
	if code := w.do(bAdmin, b, http.MethodGet, "/messages/conversations/"+opened.ID+"/messages", nil, &page); code != http.StatusOK || len(page.Messages) != 1 {
		t.Fatalf("b reads: %d %+v", code, page)
	}
	if m := page.Messages[0]; m.SenderName != w.slugName(a) || m.SenderID != "" || m.StaffName == "" {
		t.Errorf("b sees %+v, want a's name, no sender id, the typist as staff_name", m)
	}
	if n := w.rings(bAdmin, b, opened.ID); n != 1 {
		t.Errorf("b's admin rung %d times in b, want 1", n)
	}
	// A member who may not answer for b neither reads it nor is rung.
	if code := w.do(bUser, b, http.MethodGet, "/messages/conversations/"+opened.ID+"/messages", nil, nil); code != http.StatusNotFound {
		t.Errorf("b's plain member reading: %d, want 404", code)
	}
}

func TestAPartnerConversationClosesWithThePartnership(t *testing.T) {
	w := newWorld(t)
	a, b := organisation(t, w.plain), organisation(t, w.plain)
	aAdmin := staff(t, w.plain, a, "admin")
	partnership := w.partners(a, b)
	_, opened := w.openPartner(aAdmin, a, partnership)
	if _, err := w.plain.Exec(context.Background(), `UPDATE registry.partnerships SET status='ended' WHERE id=$1::uuid`, partnership); err != nil {
		t.Fatal(err)
	}
	if code := w.send(aAdmin, a, opened.ID, "байна уу"); code != http.StatusForbidden {
		t.Errorf("writing after the end: %d, want 403", code)
	}
	var list struct {
		Conversations []partnerConversation `json:"conversations"`
	}
	w.do(aAdmin, a, http.MethodGet, "/messages/conversations", nil, &list)
	if len(list.Conversations) != 1 || !list.Conversations[0].Closed {
		t.Errorf("a's list after the end: %+v, want the conversation, closed", list.Conversations)
	}
	if code, _ := w.openPartner(aAdmin, a, partnership); code != http.StatusNotFound {
		t.Errorf("opening an ended partnership: %d, want 404", code)
	}
}

func TestAPartnerOrganisationOpensThePersonsThread(t *testing.T) {
	w := newWorld(t)
	org, citizen := organisation(t, w.plain), person(t, w.plain)
	home := w.home(citizen)
	admin := staff(t, w.plain, org, "admin")
	partnership := w.partners(org, home)

	code, opened := w.openPartner(admin, org, partnership)
	if code != http.StatusCreated || opened.Kind != "org" {
		t.Fatalf("the organisation opening: %d %+v, want 201 and their citizen thread", code, opened)
	}
	if code := w.send(admin, org, opened.ID, "Танд мэдэгдэл байна"); code != http.StatusCreated {
		t.Fatalf("send: %d", code)
	}
	// The citizen's own way in is the same thread.
	if code, theirs := w.openOrg(citizen, home, org); code != http.StatusOK || theirs.ID != opened.ID {
		t.Errorf("the citizen opening: %d %s, want 200 and %s", code, theirs.ID, opened.ID)
	}
	if n := w.rings(citizen, home, opened.ID); n != 1 {
		t.Errorf("the citizen rung %d times, want 1", n)
	}
}

func TestTwoPartnerPeopleShareOneConversation(t *testing.T) {
	w := newWorld(t)
	one, two := person(t, w.plain), person(t, w.plain)
	oneHome, twoHome := w.home(one), w.home(two)
	partnership := w.partners(oneHome, twoHome)
	_, opened := w.openPartner(one, oneHome, partnership)
	if opened.Kind != "partner" {
		t.Fatalf("open: %+v", opened)
	}
	if code := w.send(one, oneHome, opened.ID, "Сайн уу"); code != http.StatusCreated {
		t.Fatalf("send: %d", code)
	}
	var page struct {
		Messages []sentMessage `json:"messages"`
	}
	w.do(two, twoHome, http.MethodGet, "/messages/conversations/"+opened.ID+"/messages", nil, &page)
	if len(page.Messages) != 1 || page.Messages[0].SenderName != w.slugName(oneHome) || page.Messages[0].StaffName != "" {
		t.Errorf("two reads %+v, want one's name and no staff name", page.Messages)
	}
	// A stranger with no partnership opens nothing.
	stranger := person(t, w.plain)
	strangerHome := w.home(stranger)
	if code, _ := w.openPartner(stranger, strangerHome, partnership); code != http.StatusNotFound {
		t.Errorf("a stranger opening: %d, want 404", code)
	}
}

// «Чат устгах» (migration 00223): gone for the one who deletes it, kept for the other; a new message brings it
// back with only what came after; opened again it is back, empty; a request still waiting keeps it on the list.
func TestDeletingAChatIsTheReadersOnly(t *testing.T) {
	w := newWorld(t)
	a, b := organisation(t, w.plain), organisation(t, w.plain)
	aAdmin, bAdmin := staff(t, w.plain, a, "admin"), staff(t, w.plain, b, "admin")
	partnership := w.partners(a, b)
	_, c := w.openPartner(aAdmin, a, partnership)
	w.send(aAdmin, a, c.ID, "хуучин")

	listed := func(user, tenant string) bool {
		var out struct {
			Conversations []partnerConversation `json:"conversations"`
		}
		w.do(user, tenant, http.MethodGet, "/messages/conversations", nil, &out)
		for _, x := range out.Conversations {
			if x.ID == c.ID {
				return true
			}
		}
		return false
	}
	bodies := func(user, tenant string) []string {
		var page struct {
			Messages []sentMessage `json:"messages"`
		}
		w.do(user, tenant, http.MethodGet, "/messages/conversations/"+c.ID+"/messages", nil, &page)
		var out []string
		for _, m := range page.Messages {
			out = append(out, m.Body)
		}
		return out
	}

	if code := w.do(aAdmin, a, http.MethodDelete, "/messages/conversations/"+c.ID, nil, nil); code != http.StatusNoContent {
		t.Fatalf("delete: %d", code)
	}
	if listed(aAdmin, a) || len(bodies(aAdmin, a)) != 0 {
		t.Fatal("the chat is still there for the one who deleted it")
	}
	if !listed(bAdmin, b) || len(bodies(bAdmin, b)) != 1 {
		t.Fatal("the other side lost the chat")
	}
	w.send(bAdmin, b, c.ID, "шинэ")
	if got := bodies(aAdmin, a); !listed(aAdmin, a) || len(got) != 1 || got[0] != "шинэ" {
		t.Fatalf("after a new message: listed %v, %v; want it back with only the new one", listed(aAdmin, a), got)
	}

	// Opened again on purpose: back on the list, empty.
	w.do(aAdmin, a, http.MethodDelete, "/messages/conversations/"+c.ID, nil, nil)
	if code, _ := w.openPartner(aAdmin, a, partnership); code != http.StatusOK || !listed(aAdmin, a) || len(bodies(aAdmin, a)) != 0 {
		t.Fatalf("opened again: %d, listed %v; want it back and empty", code, listed(aAdmin, a))
	}

	// A request still waiting keeps it on the list: nothing unfinished is deleted.
	if _, err := w.plain.Exec(context.Background(), `INSERT INTO registry.profile_shares (requester_id, owner_id, fields, purpose, expires_at)
		VALUES ($1::uuid, $2::uuid, '{org.bank.account}', 'Гэрээ', now() + interval '1 day')`, b, a); err != nil {
		t.Fatal(err)
	}
	w.do(aAdmin, a, http.MethodDelete, "/messages/conversations/"+c.ID, nil, nil)
	if !listed(aAdmin, a) {
		t.Fatal("a chat with a request waiting on an answer left the list")
	}

	// An app's open work between the two (conversation_keeps) keeps it too, until the app deletes the row.
	if _, err := w.plain.Exec(context.Background(), `UPDATE registry.profile_shares SET status = 'declined', decided_at = now()`); err != nil {
		t.Fatal(err)
	}
	if _, err := w.plain.Exec(context.Background(), `INSERT INTO registry.conversation_keeps (app, ref, tenant_a, tenant_b)
		VALUES ('mn.contract.contracts', 'c1', least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))`, a, b); err != nil {
		t.Fatal(err)
	}
	w.do(aAdmin, a, http.MethodDelete, "/messages/conversations/"+c.ID, nil, nil)
	if !listed(aAdmin, a) {
		t.Fatal("a chat with an app's open work left the list")
	}
	if _, err := w.plain.Exec(context.Background(), `DELETE FROM registry.conversation_keeps`); err != nil {
		t.Fatal(err)
	}
	if listed(aAdmin, a) {
		t.Fatal("the work done, the deleted chat is still listed")
	}
}
