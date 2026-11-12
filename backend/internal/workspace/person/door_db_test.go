/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The public join door (GET /api/v1/join/{slug}) as a stranger meets it: an
 * open door says whose it is, and every other name — one nobody holds, and one
 * whose door is shut — gets one and the same answer.
 */

package person_test

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
)

func TestAShutDoorAnswersAsANameNobodyHolds(t *testing.T) {
	pool := openPool(t)
	router := chi.NewRouter()
	person.New(pool).Routes(router, func(next http.Handler) http.Handler { return next })
	door := func(slug string) (int, string) {
		t.Helper()
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/join/"+slug, nil))
		return rec.Code, rec.Body.String()
	}

	// The page the QR opens still works: an open door names its organisation.
	_, open := openOrganisation(t, pool)
	if status, body := door(open); status != http.StatusOK ||
		!strings.Contains(body, `"accepting":true`) || !strings.Contains(body, `"name":"`+open+`"`) {
		t.Fatalf("an open door answered %d %s", status, body)
	}

	unknownStatus, unknownBody := door("no-door-" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12])
	if unknownStatus != http.StatusNotFound {
		t.Fatalf("a name nobody holds answered %d %s, want 404", unknownStatus, unknownBody)
	}

	for name, set := range map[string]string{
		"closed by its administrator": "join_policy = 'closed'",
		"suspended":                   "suspended_at = now()",
		"being deleted":               "deletion_scheduled_at = now()",
	} {
		id, slug := openOrganisation(t, pool)
		setTenant(t, pool, id, set)
		status, body := door(slug)
		if status != unknownStatus || body != unknownBody {
			t.Errorf("an organisation %s answered %d %s; a name nobody holds answers %d %s — the two must not differ",
				name, status, body, unknownStatus, unknownBody)
		}
		// The fixture's name is its slug, so this is the name not leaking.
		if strings.Contains(body, slug) {
			t.Errorf("an organisation %s is named in its refusal: %s", name, body)
		}
	}
}
