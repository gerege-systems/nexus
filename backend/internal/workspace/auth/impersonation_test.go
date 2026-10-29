/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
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
