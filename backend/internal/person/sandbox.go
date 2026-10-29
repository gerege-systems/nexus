/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A person's sandbox organisation.
 *
 * A developer with no legal entity has nowhere to run a console: the home
 * (kind 'personal') gives its owner the `user` role and nothing more (00092),
 * and an organisation is opened only by somebody eID lists as its
 * administrator (found.go). So every person may open one organisation of their
 * own that is marked a sandbox — a real tenant, so the console, roles, team and
 * row-level isolation work unchanged — which never has a legal name, register
 * or tax number (migration 00164 refuses them) and which a module asks about
 * with nexus.WorkspaceIsSandbox before it allows anything live. The writing is
 * registry.found_sandbox; it arrives with the distribution's sandbox apps
 * (host.Options.DefaultSandboxApps) installed.
 */

package person

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// SandboxApps installs the distribution's sandbox apps that the sandbox has
// never had. Handed in by pkg/host, like Representations: the installer is the
// workspace plane's.
type SandboxApps func(ctx context.Context, tenantID, userID string) error

// WithSandboxApps wires the installer. Without it a sandbox opens empty.
func (s *Store) WithSandboxApps(fn SandboxApps) { s.sandboxApps = fn }

// Sandbox is a person's sandbox organisation, as their profile shows it.
type Sandbox struct {
	WorkspaceID   string `json:"workspace_id"`
	WorkspaceName string `json:"workspace_name"`
	Slug          string `json:"slug"`
	// DeletionScheduledAt is set once its founder has asked for it to go
	// (POST /me/organisations/{id}/deletion); until it is purged it is still
	// theirs, and still the one sandbox they may have.
	DeletionScheduledAt *time.Time `json:"deletion_scheduled_at,omitempty"`
}

// ErrNoSandbox is a person who has not opened one.
var ErrNoSandbox = errors.New("you have no sandbox organisation")

// maxSandboxName caps the name a person gives: it is shown beside every
// organisation in the switcher, followed by « · Sandbox».
const maxSandboxName = 80

// MySandbox returns the person's sandbox, or ErrNoSandbox.
//
// registry.tenants is readable across by every session (00106), so this is an
// ordinary read; founded_by is the person's own id.
func (s *Store) MySandbox(ctx context.Context, userID string) (Sandbox, error) {
	var sb Sandbox
	err := s.db.QueryRow(ctx,
		`SELECT id::text, name, slug, deletion_scheduled_at FROM registry.tenants
		  WHERE founded_by = $1::uuid AND sandbox`, userID).
		Scan(&sb.WorkspaceID, &sb.WorkspaceName, &sb.Slug, &sb.DeletionScheduledAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Sandbox{}, ErrNoSandbox
	}
	if err != nil {
		return Sandbox{}, fmt.Errorf("read the sandbox: %w", err)
	}
	return sb, nil
}

// OpenSandbox opens the person's sandbox, or returns the one they have;
// created says which. name is optional — the person's own name otherwise.
//
// The sandbox apps are installed on every call, not only the first: an install
// that failed (a catalogue mid-refresh, a module's migration) is put right the
// next time the person presses the button, and the sandbox itself is never
// lost to it.
func (s *Store) OpenSandbox(ctx context.Context, userID, name string) (sb Sandbox, created bool, err error) {
	name = strings.Join(strings.Fields(name), " ")
	if utf8.RuneCountInString(name) > maxSandboxName {
		name = string([]rune(name)[:maxSandboxName])
	}
	var id string
	if err := s.db.QueryRow(ctx,
		`SELECT id::text, created FROM registry.found_sandbox($1::uuid, $2)`, userID, name).
		Scan(&id, &created); err != nil {
		return Sandbox{}, false, fmt.Errorf("open the sandbox: %w", err)
	}
	if s.sandboxApps != nil {
		if err := s.sandboxApps(ctx, id, userID); err != nil {
			slog.Error("person: could not install the sandbox apps", "error", err, "user_id", userID, "tenant_id", id)
		}
	}
	sb, err = s.MySandbox(ctx, userID)
	return sb, created, err
}

// HandleSandbox answers the person's sandbox, or 404 no_sandbox.
func (s *Store) HandleSandbox(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	sb, err := s.MySandbox(r.Context(), claims.UserID)
	switch {
	case err == nil:
		httpx.JSON(w, http.StatusOK, sb)
	case errors.Is(err, ErrNoSandbox):
		httpx.ErrorCode(w, http.StatusNotFound, "no_sandbox", err.Error())
	default:
		slog.Error("person: could not read the sandbox", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "could not read your sandbox")
	}
}

// HandleOpenSandbox opens the person's sandbox: 201 when this call opened it,
// 200 with the one they already have. Any signed-in person — eID is not
// asked, because nothing a sandbox can do needs to know who is behind it.
func (s *Store) HandleOpenSandbox(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if claims.Impersonated {
		httpx.Error(w, http.StatusForbidden, "an operator acting as this person may not open organisations for them")
		return
	}
	var body struct {
		Name string `json:"name"`
	}
	// The body is optional: an empty one is "use my name".
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&body); err != nil && !errors.Is(err, io.EOF) {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	sb, created, err := s.OpenSandbox(r.Context(), claims.UserID, body.Name)
	if err != nil {
		slog.Error("person: could not open a sandbox", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "could not open your sandbox")
		return
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	httpx.JSON(w, status, sb)
}
