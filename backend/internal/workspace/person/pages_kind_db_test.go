/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Үр дүн's filters read what a page is from the bodiless list: a markdown
 * table makes it a table, anything else a document.
 */

package person_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

func TestAPageSaysWhetherItIsATable(t *testing.T) {
	pool := openPool(t)
	_, userID := seedPerson(t, pool)
	store := person.New(pool)
	r := chi.NewRouter()
	r.Get("/pages", store.HandlePages)
	r.Post("/pages", store.HandlePages)
	do := func(method, body string) string {
		req := httptest.NewRequest(method, "/pages", strings.NewReader(body))
		req = req.WithContext(nexus.WithPersonScope(nexus.WithUser(context.Background(), nexus.UserClaims{UserID: userID})))
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		return rec.Body.String()
	}
	do(http.MethodPost, `{"title":"Ангилал","body":"| Хүсэлт | Төрөл |\n|---|---|\n| 1 | Нэгдэх |"}`)
	do(http.MethodPost, `{"title":"Тойм","body":"Энэ сарын тойм."}`)
	var list struct {
		Items []person.Page `json:"items"`
	}
	if err := json.Unmarshal([]byte(do(http.MethodGet, "")), &list); err != nil {
		t.Fatal(err)
	}
	kinds := map[string]string{}
	for _, p := range list.Items {
		kinds[p.Title] = p.Kind
	}
	if kinds["Ангилал"] != "table" || kinds["Тойм"] != "doc" {
		t.Fatalf("kinds: %v", kinds)
	}
}
