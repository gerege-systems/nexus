/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// coturn checks the password as base64(HMAC-SHA1(static-auth-secret, username)); the
// expected value is from Python's hmac, not from this code.
func TestTURNCredentialIsCoturnsRESTFormat(t *testing.T) {
	user, pass := turnCredential("north", "u1", time.Unix(1700000600, 0).Add(-iceTTL))
	if user != "1700000600:u1" || pass != "eSEsqNxC3BW8yxqhH1b3LX79KhU=" {
		t.Fatalf("got %q %q", user, pass)
	}
}

func signedIn(method, target, body string) *http.Request {
	r := httptest.NewRequest(method, target, strings.NewReader(body))
	return r.WithContext(auth.WithUserContext(r.Context(), auth.UserClaims{UserID: "u1"}))
}

func TestICEListsOnlyConfiguredRegions(t *testing.T) {
	s := &Store{}
	t.Setenv("MESSAGES_ICE_REGIONS", "ub=turn-ub.example.net, fra=turn-fra.example.net:5349,broken,bad=turn.example.net:x")
	t.Setenv("MESSAGES_TURN_SECRET", "")
	w := httptest.NewRecorder()
	s.handleICE(w, signedIn("GET", "/messages/ice", ""))
	if !strings.Contains(w.Body.String(), `"regions":[]`) {
		t.Fatalf("no secret must mean no servers, got %s", w.Body)
	}

	t.Setenv("MESSAGES_TURN_SECRET", "north")
	w = httptest.NewRecorder()
	s.handleICE(w, signedIn("GET", "/messages/ice", ""))
	var got struct{ Regions []iceServers }
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil || len(got.Regions) != 2 {
		t.Fatalf("want 2 regions, got %s", w.Body)
	}
	if r := got.Regions[1]; r.Region != "fra" || r.URLs[3] != "turns:turn-fra.example.net:5349?transport=tcp" ||
		!strings.HasSuffix(r.Username, ":u1") {
		t.Fatalf("fra: %+v", r)
	}
	if u := got.Regions[0].URLs[3]; u != "turns:turn-ub.example.net:443?transport=tcp" {
		t.Fatalf("ub: %s", u)
	}
}

func TestICEReportTakesOnlyKnownLabels(t *testing.T) {
	s := &Store{}
	t.Setenv("MESSAGES_TURN_SECRET", "north")
	t.Setenv("MESSAGES_ICE_REGIONS", "ub=turn-ub.example.net,fra=turn-fra.example.net")
	for body, want := range map[string]int{
		`{"regions":[{"region":"ub","best":"srflx","rtt_ms":40}],"nat":"open"}`:                                                 http.StatusNoContent,
		`{"regions":[{"region":"ub","best":"none","rtt_ms":0},{"region":"fra","best":"relay","rtt_ms":300}],"nat":"symmetric"}`: http.StatusNoContent,
		`{"regions":[{"region":"xx","best":"srflx","rtt_ms":40}],"nat":"open"}`:                                                 http.StatusBadRequest,
		`{"regions":[{"region":"ub","best":"prflx","rtt_ms":40}],"nat":"open"}`:                                                 http.StatusBadRequest,
		`{"regions":[{"region":"ub","best":"relay","rtt_ms":-1}],"nat":"open"}`:                                                 http.StatusBadRequest,
		`{"regions":[{"region":"ub","best":"srflx","rtt_ms":40}],"nat":"cone"}`:                                                 http.StatusBadRequest,
		`{"regions":[],"nat":"open"}`: http.StatusBadRequest,
	} {
		w := httptest.NewRecorder()
		s.handleICEReport(w, signedIn("POST", "/messages/ice/report", body))
		if w.Code != want {
			t.Errorf("%s: %d, want %d", body, w.Code, want)
		}
	}
}
