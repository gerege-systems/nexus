/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package server

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

// /metrics answers the scraper that holds METRICS_TOKEN and nobody else; with
// no token it is shut in production and open in development.
func TestMetricsAnswersOnlyTheBearerOfItsToken(t *testing.T) {
	exposition := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte("# metrics\n"))
	})
	cases := []struct {
		name          string
		token         string
		production    bool
		authorization string
		want          int
	}{
		{"production, no token configured", "", true, "", http.StatusNotFound},
		{"production, no token configured, a guess sent", "", true, "Bearer ", http.StatusNotFound},
		{"production, no token sent", "s3cret", true, "", http.StatusNotFound},
		{"production, wrong token", "s3cret", true, "Bearer wrong", http.StatusNotFound},
		{"production, token without the scheme", "s3cret", true, "s3cret", http.StatusNotFound},
		{"production, right token", "s3cret", true, "Bearer s3cret", http.StatusOK},
		{"development, no token configured", "", false, "", http.StatusOK},
		{"development, token configured, none sent", "s3cret", false, "", http.StatusNotFound},
		{"development, token configured, right token", "s3cret", false, "Bearer s3cret", http.StatusOK},
	}
	var refused string
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/metrics", nil)
			if c.authorization != "" {
				req.Header.Set("Authorization", c.authorization)
			}
			rec := httptest.NewRecorder()
			metricsGate(c.token, c.production, exposition).ServeHTTP(rec, req)
			if rec.Code != c.want {
				t.Fatalf("/metrics answered %d, want %d", rec.Code, c.want)
			}
			if rec.Code == http.StatusNotFound {
				// Every refusal is one answer: a missing and a wrong token
				// cannot be told apart, nor from a path that does not exist.
				if refused == "" {
					refused = rec.Body.String()
				} else if rec.Body.String() != refused {
					t.Errorf("refusal body %q differs from an earlier one, %q", rec.Body.String(), refused)
				}
				if rec.Body.String() == "# metrics\n" {
					t.Error("a refusal carried the exposition")
				}
			}
		})
	}

	// The same answer as a path the router does not know.
	rec := httptest.NewRecorder()
	http.NotFoundHandler().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/nowhere", nil))
	if refused != rec.Body.String() {
		t.Errorf("refusal body %q differs from an unknown path's, %q", refused, rec.Body.String())
	}
}
