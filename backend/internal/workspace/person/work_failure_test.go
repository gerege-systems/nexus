/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"bytes"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
)

// workFailure and taskFailure are the error path of some sixty call sites.
// Their refusals are the caller's and stay quiet; what is left is ours, and it
// used to be answered 500 with the cause thrown away.
func TestWorkFailureLogsOnlyWhatIsOurs(t *testing.T) {
	cause := errors.New("read the pages: timeout: context deadline exceeded")
	cases := []struct {
		name   string
		answer func(http.ResponseWriter, *http.Request)
		status int
		body   string
		logged bool
	}{
		{"not found", func(w http.ResponseWriter, r *http.Request) { workFailure(w, r, pgx.ErrNoRows, "read the page") },
			http.StatusNotFound, `{"error":"not found"}`, false},
		{"invalid", func(w http.ResponseWriter, r *http.Request) {
			workFailure(w, r, invalid("visibility is private or link"), "keep the page")
		},
			http.StatusBadRequest, `{"error":"invalid: visibility is private or link"}`, false},
		{"ours", func(w http.ResponseWriter, r *http.Request) { workFailure(w, r, cause, "read the pages") },
			http.StatusInternalServerError, `{"error":"failed to read the pages"}`, true},
		{"task not found", func(w http.ResponseWriter, r *http.Request) { taskFailure(w, r, fmt.Errorf("task: %w", pgx.ErrNoRows)) },
			http.StatusNotFound, `{"error":"not found"}`, false},
		{"task ours", func(w http.ResponseWriter, r *http.Request) { taskFailure(w, r, cause) },
			http.StatusInternalServerError, `{"error":"failed to keep the task"}`, true},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			var logged bytes.Buffer
			previous := slog.Default()
			slog.SetDefault(slog.New(slog.NewJSONHandler(&logged, nil)))
			defer slog.SetDefault(previous)

			rec := httptest.NewRecorder()
			c.answer(rec, httptest.NewRequest(http.MethodGet, "/api/v1/pages", nil))

			if rec.Code != c.status || strings.TrimSpace(rec.Body.String()) != c.body {
				t.Fatalf("answered %d %s, want %d %s", rec.Code, rec.Body, c.status, c.body)
			}
			if got := strings.Count(logged.String(), "context deadline exceeded"); c.logged && got != 1 {
				t.Fatalf("want the cause logged once, got %d: %s", got, &logged)
			}
			if !c.logged && logged.Len() != 0 {
				t.Fatalf("a refusal was logged: %s", &logged)
			}
		})
	}
}
