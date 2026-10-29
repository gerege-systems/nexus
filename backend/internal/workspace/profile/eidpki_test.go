/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package profile

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// A CA 401 once reached the app as this platform's 401 and signed the citizen
// out. Only a record passes through; a refusal becomes ours, and the CA's body
// never leaves.
func TestEIDPersonAnswerDoesNotRelayTheCAsRefusal(t *testing.T) {
	const caBody = `{"error":"invalid relying-party token rp-7f3a","trace":"at ca.internal:8443"}`
	cases := []struct {
		name     string
		upstream int
		body     string
		want     int
		wantErr  string
	}{
		{"record", http.StatusOK, `{"certificates":[]}`, http.StatusOK, ""},
		{"no record", http.StatusNotFound, caBody, http.StatusNotFound, "eid_not_found"},
		{"credential rejected", http.StatusUnauthorized, caBody, http.StatusBadGateway, "eid_unreachable"},
		{"not granted PKI_READ", http.StatusForbidden, caBody, http.StatusBadGateway, "eid_forbidden"},
		{"bad request", http.StatusBadRequest, caBody, http.StatusBadGateway, "eid_unreachable"},
		{"CA down", http.StatusServiceUnavailable, caBody, http.StatusBadGateway, "eid_unreachable"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			writeEIDPersonAnswer(w, []byte(tc.body), tc.upstream, "user-1")
			if w.Code != tc.want {
				t.Fatalf("status = %d, want %d", w.Code, tc.want)
			}
			if tc.wantErr == "" {
				if w.Body.String() != tc.body {
					t.Fatalf("record body = %q, want it unchanged", w.Body.String())
				}
				return
			}
			if strings.Contains(w.Body.String(), "rp-7f3a") || strings.Contains(w.Body.String(), "ca.internal") {
				t.Fatalf("the CA's body leaked: %s", w.Body.String())
			}
			var got struct {
				Error string `json:"error"`
			}
			if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil || got.Error != tc.wantErr {
				t.Fatalf("body = %s, want error %q", w.Body.String(), tc.wantErr)
			}
		})
	}
}
