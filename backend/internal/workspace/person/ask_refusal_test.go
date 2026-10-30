/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"
)

// A refusal from request_to_join is answered in fixed words, and nothing a
// database error says — a schema name, a constraint — reaches the person.
func TestAskRefusalsNeverEchoTheDatabase(t *testing.T) {
	raise := func(code, msg string) error {
		return fmt.Errorf("ask %q to let this person in: %w", "acme", &pgconn.PgError{Code: code, Message: msg})
	}
	cases := []struct {
		err     error
		status  int
		known   bool
		message string
	}{
		{raise("P0002", "request_to_join: no organisation with slug acme"), http.StatusNotFound, true, "no organisation answers to that name"},
		{raise("55000", "request_to_join: acme is not accepting members"), http.StatusConflict, true, "this organisation is not accepting members"},
		{raise("23505", "request_to_join: already a member of acme"), http.StatusConflict, true, "you are already a member of this organisation"},
		{fmt.Errorf("x: %w", &pgconn.PgError{Code: "23505", ConstraintName: "join_requests_pending_key"}), http.StatusConflict, true, "you have already asked this organisation"},
		// The function's words under a code it does not raise them with are
		// not its refusal.
		{raise("P0001", "request_to_join: no organisation with slug acme"), http.StatusInternalServerError, false, ""},
		{fmt.Errorf("x: %w", &pgconn.PgError{Code: "42501", Message: "permission denied for table registry.tenants"}), http.StatusInternalServerError, false, ""},
		{errors.New("connection reset"), http.StatusInternalServerError, false, ""},
	}
	for _, c := range cases {
		status, message, known := askRefusal(c.err)
		if status != c.status || known != c.known {
			t.Errorf("%v: got (%d, known=%v), want (%d, known=%v)", c.err, status, known, c.status, c.known)
		}
		if c.message != "" && message != c.message {
			t.Errorf("%v: message %q, want %q", c.err, message, c.message)
		}
		for _, leak := range []string{"request_to_join", "registry.", "acme", "_key", "permission denied"} {
			if strings.Contains(message, leak) {
				t.Errorf("%v: message %q leaks %q", c.err, message, leak)
			}
		}
	}
}
