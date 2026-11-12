/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth_test

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// An operator acting as somebody cannot change who that somebody is. The
// guard is one middleware on every such route; this pins what it answers.
func TestRefuseImpersonatedAnswersForbiddenToAnOperatorsSession(t *testing.T) {
	cases := []struct {
		name   string
		claims *auth.UserClaims
		want   int
	}{
		{"impersonated", &auth.UserClaims{UserID: "u", WorkspaceID: "t", Impersonated: true, ImpersonatedBy: "op"}, http.StatusForbidden},
		{"the person themselves", &auth.UserClaims{UserID: "u", WorkspaceID: "t"}, http.StatusNoContent},
		// No claims is the authentication middleware's business, not this one's.
		{"no claims", nil, http.StatusNoContent},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			reached := false
			h := auth.RefuseImpersonated(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				reached = true
				w.WriteHeader(http.StatusNoContent)
			}))
			req := httptest.NewRequest(http.MethodPost, "/", nil)
			if tc.claims != nil {
				req = req.WithContext(auth.WithUserContext(req.Context(), *tc.claims))
			}
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)
			if rec.Code != tc.want {
				t.Fatalf("status=%d want=%d", rec.Code, tc.want)
			}
			if reached != (tc.want != http.StatusForbidden) {
				t.Fatalf("handler reached=%v for status %d", reached, tc.want)
			}
		})
	}
}

// On a tree that is the person's own, the same refusal covers every write and
// leaves the reads alone: an operator may look at what the person sees.
func TestRefuseImpersonatedWritesRefusesEverythingButReads(t *testing.T) {
	operator := &auth.UserClaims{UserID: "u", WorkspaceID: "t", Impersonated: true, ImpersonatedBy: "op"}
	person := &auth.UserClaims{UserID: "u", WorkspaceID: "t"}
	cases := []struct {
		name   string
		method string
		claims *auth.UserClaims
		want   int
	}{
		{"an operator reads", http.MethodGet, operator, http.StatusNoContent},
		{"an operator asks for the headers", http.MethodHead, operator, http.StatusNoContent},
		{"an operator posts", http.MethodPost, operator, http.StatusForbidden},
		{"an operator puts", http.MethodPut, operator, http.StatusForbidden},
		{"an operator patches", http.MethodPatch, operator, http.StatusForbidden},
		{"an operator deletes", http.MethodDelete, operator, http.StatusForbidden},
		{"the person themselves posts", http.MethodPost, person, http.StatusNoContent},
		{"the person themselves deletes", http.MethodDelete, person, http.StatusNoContent},
		// No claims is the authentication middleware's business, not this one's.
		{"no claims", http.MethodPost, nil, http.StatusNoContent},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			reached := false
			h := auth.RefuseImpersonatedWrites(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				reached = true
				w.WriteHeader(http.StatusNoContent)
			}))
			req := httptest.NewRequest(tc.method, "/", nil)
			if tc.claims != nil {
				req = req.WithContext(auth.WithUserContext(req.Context(), *tc.claims))
			}
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)
			if rec.Code != tc.want {
				t.Fatalf("status=%d want=%d", rec.Code, tc.want)
			}
			if reached != (tc.want != http.StatusForbidden) {
				t.Fatalf("handler reached=%v for status %d", reached, tc.want)
			}
			// One refusal, whichever of the two gives it.
			if tc.want == http.StatusForbidden && !strings.Contains(rec.Body.String(), auth.ErrImpersonated.Error()) {
				t.Fatalf("body %q does not carry %q", rec.Body.String(), auth.ErrImpersonated.Error())
			}
		})
	}
}
