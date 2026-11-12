/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Whose ceremony it is: /esign/sign/{id}, its download and its cancel answer
 * the member who started it, and nobody else in the organisation or outside.
 */

package signing

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"
)

// sessionRoutes are the three routes that reach a ceremony by its id, as
// Mount registers them.
func sessionRoutes(r *Rails) http.Handler {
	router := chi.NewRouter()
	router.Get("/sign/{id}", r.signStatusHandler)
	router.Get("/sign/{id}/download", r.signDownloadHandler)
	router.Post("/sign/{id}/cancel", r.signCancelHandler)
	return router
}

func askAs(routes http.Handler, method, path, tenantID, userID string, admin bool) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	routes.ServeHTTP(w, httptest.NewRequest(method, path, nil).WithContext(actingAs(tenantID, userID, admin)))
	return w
}

// isNotFound is the answer getSession gives for an id nobody issued.
func isNotFound(err error) bool {
	var domain *Error
	return errors.As(err, &domain) && domain.Status == http.StatusNotFound
}

func TestACeremonyAnswersOnlyTheMemberWhoStartedIt(t *testing.T) {
	s, pool := testStore(t)
	ctx := context.Background()
	org := tenant(t, pool, "owner-org")
	elsewhere := tenant(t, pool, "owner-elsewhere")
	starter, etsi := citizen(t, pool, org)
	colleague, _ := citizen(t, pool, org)
	administrator, _ := citizen(t, pool, org)
	outsider, _ := citizen(t, pool, elsewhere)
	// Members hold the right to sign and nothing more; the administrator is
	// asked as one, so the permission check is not what answers for either.
	routes := sessionRoutes(&Rails{db: pool, store: s, perms: fakePerms{PermSign: true}})

	start := func(file string) *SignSession {
		t.Helper()
		session, err := s.createSession(ctx, newSession{
			ID: ceremonyID(t), TenantID: org, FileName: file, DocumentHash: "sha256:" + file,
			SignerUserID: starter, SignerEtsi: etsi, SignerName: "Дорж Бат",
		})
		if err != nil {
			t.Fatal(err)
		}
		return session
	}
	pdf := []byte("%PDF-1.4 the signature")
	signed := start("signed.pdf")
	if _, err := s.completeSigned(ctx, org, signed.ID, sessionCompletion{SignedPDF: pdf}, "", signedDocument{}); err != nil {
		t.Fatal(err)
	}
	waiting := start("waiting.pdf")

	// What an id nobody issued is answered with; every refusal below has to
	// be indistinguishable from it.
	unknown := askAs(routes, http.MethodGet, "/sign/"+ceremonyID(t), org, starter, false)
	if unknown.Code != http.StatusNotFound {
		t.Fatalf("an unknown ceremony answered %d %s", unknown.Code, unknown.Body.String())
	}

	// The member who started it.
	if w := askAs(routes, http.MethodGet, "/sign/"+signed.ID, org, starter, false); w.Code != http.StatusOK {
		t.Errorf("the starter could not read their ceremony: %d %s", w.Code, w.Body.String())
	}
	if w := askAs(routes, http.MethodGet, "/sign/"+signed.ID+"/download", org, starter, false); w.Code != http.StatusOK || !bytes.Equal(w.Body.Bytes(), pdf) {
		t.Errorf("the starter could not download their signed document: %d, %d bytes", w.Code, w.Body.Len())
	}

	// Everybody else: a colleague, the organisation's administrator, and a
	// member of another organisation acting in their own.
	others := []struct {
		name, tenantID, userID string
		admin                  bool
	}{
		{"a colleague", org, colleague, false},
		{"the organisation's administrator", org, administrator, true},
		{"another organisation's member", elsewhere, outsider, false},
		{"another organisation's administrator", elsewhere, outsider, true},
	}
	asks := []struct{ method, path string }{
		{http.MethodGet, "/sign/" + signed.ID},
		{http.MethodGet, "/sign/" + signed.ID + "/download"},
		{http.MethodGet, "/sign/" + waiting.ID},
		{http.MethodPost, "/sign/" + waiting.ID + "/cancel"},
	}
	for _, other := range others {
		for _, ask := range asks {
			w := askAs(routes, ask.method, ask.path, other.tenantID, other.userID, other.admin)
			if w.Code != http.StatusNotFound || w.Body.String() != unknown.Body.String() {
				t.Errorf("%s: %s %s answered %d %s; want what an unknown ceremony answers",
					other.name, ask.method, ask.path, w.Code, w.Body.String())
			}
		}
	}
	// None of those cancels reached the ceremony.
	if got, err := s.getSession(ctx, org, waiting.ID); err != nil || got.State != SessionPending {
		t.Fatalf("somebody else's cancel moved the ceremony: %+v, %v", got, err)
	}

	// The starter gives it up, and it is given up.
	if w := askAs(routes, http.MethodPost, "/sign/"+waiting.ID+"/cancel", org, starter, false); w.Code != http.StatusOK {
		t.Errorf("the starter could not cancel their ceremony: %d %s", w.Code, w.Body.String())
	}
	if got, err := s.getSession(ctx, org, waiting.ID); err != nil || got.State != SessionFailed || got.FailureReason != "cancelled_by_user" {
		t.Errorf("the starter's cancel left the ceremony as %+v, %v", got, err)
	}
}

// The same rule read as production reads it: under the tenant role, on a
// connection bound to the acting organisation. The organisation's policy shows
// a colleague's ceremony to every member, so the rule is the store's own; the
// policy is what answers for another organisation, whatever the statement names.
func TestACeremonyIsReadByWhoStartedItUnderTheTenantRole(t *testing.T) {
	s, pool := testStore(t)
	guarded := guardedStore(t)
	ctx := context.Background()
	org := tenant(t, pool, "owner-role-org")
	elsewhere := tenant(t, pool, "owner-role-elsewhere")
	starter, etsi := citizen(t, pool, org)
	colleague, _ := citizen(t, pool, org)
	outsider, _ := citizen(t, pool, elsewhere)

	session, err := s.createSession(ctx, newSession{
		ID: ceremonyID(t), TenantID: org, FileName: "contract.pdf", DocumentHash: "sha256:contract",
		SignerUserID: starter, SignerEtsi: etsi, SignerName: "Дорж Бат",
	})
	if err != nil {
		t.Fatal(err)
	}
	pdf := []byte("%PDF-1.4 the signature")
	if _, err := s.completeSigned(ctx, org, session.ID, sessionCompletion{SignedPDF: pdf}, "", signedDocument{}); err != nil {
		t.Fatal(err)
	}

	got, err := guarded.startedSession(actingAs(org, starter, false), org, session.ID, starter)
	if err != nil || got.ID != session.ID || got.State != SessionCompleted {
		t.Fatalf("the starter read %+v, %v", got, err)
	}
	if signed, name, err := guarded.sessionSignedPDF(actingAs(org, starter, false), org, session.ID, starter); err != nil || !bytes.Equal(signed, pdf) || name != "contract.pdf" {
		t.Fatalf("the starter downloaded %d bytes of %q, %v", len(signed), name, err)
	}

	refused := []struct {
		name             string
		acting           context.Context
		tenantID, userID string
	}{
		{"a colleague", actingAs(org, colleague, false), org, colleague},
		{"the organisation's administrator", actingAs(org, colleague, true), org, colleague},
		{"a caller with no user", actingAs(org, colleague, false), org, ""},
		{"another organisation, naming its own", actingAs(elsewhere, outsider, true), elsewhere, outsider},
		{"another organisation, naming this one", actingAs(elsewhere, outsider, true), org, outsider},
		{"another organisation, naming this one and its starter", actingAs(elsewhere, outsider, true), org, starter},
	}
	for _, c := range refused {
		if _, err := guarded.startedSession(c.acting, c.tenantID, session.ID, c.userID); !isNotFound(err) {
			t.Errorf("%s read the ceremony: %v", c.name, err)
		}
		if _, _, err := guarded.sessionSignedPDF(c.acting, c.tenantID, session.ID, c.userID); !isNotFound(err) {
			t.Errorf("%s downloaded the signed document: %v", c.name, err)
		}
	}
}
