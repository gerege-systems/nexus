/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Work»'s pages and API keys (work_tools.go) against a database: a page is
 * read without a session only by its link and only while its person shares
 * it, and a key is shown once and kept as its hash.
 */

package person_test

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
)

func TestAPageIsReadByItsLinkOnlyWhileItIsShared(t *testing.T) {
	pool := openPool(t)
	_, userID := seedPerson(t, pool)
	router := workRouter(person.New(pool))

	page := workAnswer[person.Page](t, workDo(t, router, http.MethodPost, "/api/v1/me/pages", userID,
		`{"title":"Тойм","body":"Энэ сарын тойм."}`), http.StatusCreated)
	if page.Visibility != "private" || len(page.ShareToken) < 16 || len(page.ShareToken) > 64 {
		t.Fatalf("a new page: %+v", page)
	}
	link := sharedPagePath + page.ShareToken
	share := func(visibility string) {
		t.Helper()
		got := workAnswer[person.Page](t, workDo(t, router, http.MethodPatch, "/api/v1/me/pages/"+page.ID, userID,
			`{"visibility":"`+visibility+`"}`), http.StatusOK)
		if got.Visibility != visibility || got.ShareToken != page.ShareToken {
			t.Fatalf("made %s: %+v", visibility, got)
		}
	}
	// notShared is the answer a link nobody has gets, to the byte: a private
	// page's link must not be told apart from one that was never made.
	notShared := func(what, path string) {
		t.Helper()
		rec := workDo(t, router, http.MethodGet, path, "", "")
		if rec.Code != http.StatusNotFound || strings.TrimSpace(rec.Body.String()) != notFoundBody {
			t.Fatalf("%s answered %d %s", what, rec.Code, rec.Body)
		}
	}

	notShared("a private page's link", link)

	share("link")
	rec := workDo(t, router, http.MethodGet, link, "", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("a shared page: %d %s", rec.Code, rec.Body)
	}
	// Its title, its text and when it changed — not whose it is, nor its id.
	var shared map[string]json.RawMessage
	if err := json.Unmarshal(rec.Body.Bytes(), &shared); err != nil {
		t.Fatal(err)
	}
	if len(shared) != 3 || string(shared["title"]) != `"Тойм"` || string(shared["body"]) != `"Энэ сарын тойм."` || shared["updated_at"] == nil {
		t.Fatalf("a shared page says: %s", rec.Body)
	}
	if strings.Contains(rec.Body.String(), userID) || strings.Contains(rec.Body.String(), page.ID) {
		t.Fatalf("a shared page names its person or its id: %s", rec.Body)
	}

	notShared("a link nobody made", sharedPagePath+strings.Repeat("a", len(page.ShareToken)))
	notShared("the page's id used as its link", sharedPagePath+page.ID)
	notShared("the link in another case", sharedPagePath+swapCase(page.ShareToken))

	share("private")
	notShared("a page made private again", link)

	share("link")
	if rec := workDo(t, router, http.MethodDelete, "/api/v1/me/pages/"+page.ID, userID, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("delete: %d %s", rec.Code, rec.Body)
	}
	notShared("a deleted page's link", link)
}

// swapCase is s with the case of every letter changed: a different string
// that a comparison blind to case would still match.
func swapCase(s string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case r >= 'a' && r <= 'z':
			return r - 'a' + 'A'
		case r >= 'A' && r <= 'Z':
			return r - 'A' + 'a'
		}
		return r
	}, s)
}

func TestAnAPIKeyIsShownOnceAndKeptAsItsHash(t *testing.T) {
	pool := openPool(t)
	_, userID := seedPerson(t, pool)
	_, other := seedPerson(t, pool)
	router := workRouter(person.New(pool))
	keys := func(who string) (string, []person.APIKey) {
		t.Helper()
		rec := workDo(t, router, http.MethodGet, "/api/v1/me/api-keys", who, "")
		return rec.Body.String(), workAnswer[struct {
			Items []person.APIKey `json:"items"`
		}](t, rec, http.StatusOK).Items
	}

	for _, refused := range []string{
		`not json`,
		`{"name":"","scope":"read"}`,
		`{"name":"Скрипт","scope":"admin"}`,
		`{"name":"Скрипт"}`,
	} {
		if rec := workDo(t, router, http.MethodPost, "/api/v1/me/api-keys", userID, refused); rec.Code != http.StatusBadRequest {
			t.Fatalf("%s answered %d %s", refused, rec.Code, rec.Body)
		}
	}

	made := workAnswer[person.APIKey](t, workDo(t, router, http.MethodPost, "/api/v1/me/api-keys", userID,
		`{"name":"Скрипт","scope":"read"}`), http.StatusCreated)
	if !strings.HasPrefix(made.Key, "nx_") || len(made.Key) < 40 || made.Prefix != made.Key[:10] || made.Scope != "read" {
		t.Fatalf("a new key's scope, prefix or shape is wrong (the key itself is not printed)")
	}

	// The table keeps a hash, and nothing the key could be read back from.
	var hash string
	if err := pool.QueryRow(context.Background(),
		`SELECT key_hash FROM registry.person_api_keys WHERE id = $1`, made.ID).Scan(&hash); err != nil {
		t.Fatal(err)
	}
	if hash == "" || strings.Contains(hash, made.Key) || strings.Contains(hash, strings.TrimPrefix(made.Key, "nx_")) {
		t.Fatal("the key is kept as it is, not as its hash")
	}

	// The list never shows it again.
	body, list := keys(userID)
	if len(list) != 1 || list[0].ID != made.ID || list[0].Name != "Скрипт" || list[0].Prefix != made.Prefix || list[0].Key != "" || list[0].LastUsedAt != nil {
		t.Fatalf("the person's keys are not the one that was made: %d of them", len(list))
	}
	if strings.Contains(body, made.Key) || strings.Contains(body, hash) {
		t.Fatal("the list of keys holds the key or its hash")
	}

	// It is its person's: another sees none and revokes none.
	if body, list := keys(other); len(list) != 0 || !strings.Contains(body, `"items":[]`) {
		t.Fatalf("another person lists %d keys", len(list))
	}
	if rec := workDo(t, router, http.MethodDelete, "/api/v1/me/api-keys/"+made.ID, other, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("another person's revoke answered %d", rec.Code)
	}
	if _, list := keys(userID); len(list) != 1 {
		t.Fatal("another person revoked the key")
	}

	if rec := workDo(t, router, http.MethodDelete, "/api/v1/me/api-keys/"+made.ID, userID, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("revoke answered %d", rec.Code)
	}
	if _, list := keys(userID); len(list) != 0 {
		t.Fatal("a revoked key is still listed")
	}
}
