/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package server

import (
	"crypto/sha256"
	"crypto/subtle"
	"net/http"
)

// metricsGate puts /metrics behind a bearer token.
//
// The exposition is not a stranger's business: it lists every route, how each
// one answers and how fast, how sign-ins turn out, whether the database login
// is privileged, and which build and runtime this is. Prometheus sends the
// token as `Authorization: Bearer <token>` (scrape_configs.authorization).
//
// With a token set, a request without exactly that header is answered with the
// router's own 404 — a missing and a wrong token look the same, and both look
// like a path that does not exist. With no token, production answers 404 to
// everybody (a deployment that forgot the variable serves nothing rather than
// everything) and development and test stay open, so a local Prometheus and the
// telemetry tests need nothing.
//
// The comparison is between digests, so it is constant-time in the length of
// the token as well as its contents.
func metricsGate(token string, production bool, next http.Handler) http.Handler {
	if token == "" && !production {
		return next
	}
	want := sha256.Sum256([]byte("Bearer " + token))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got := sha256.Sum256([]byte(r.Header.Get("Authorization")))
		if token == "" || subtle.ConstantTimeCompare(got[:], want[:]) != 1 {
			http.NotFound(w, r)
			return
		}
		next.ServeHTTP(w, r)
	})
}
