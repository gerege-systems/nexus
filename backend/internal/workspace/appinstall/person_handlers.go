/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The HTTP side of a person's own App Store — /api/v1/person/apps*.
 *
 * Every route here sits in the ordinary authenticated group (see
 * service.go): no RequireWorkspace, no RequireAdmin. Installing a
 * person-surface app is a decision about the caller's own account, held by no
 * organisation, so the only gate is being signed in at all — the same reach
 * /profile has.
 */

package appinstall

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// personInstallReason reads the optional {"reason": "..."} a write may carry.
// A body that is absent or will not parse is not an error here — unlike the
// console's step-up flows, a reason is a courtesy this screen records rather
// than a precondition it enforces.
func personInstallReason(w http.ResponseWriter, r *http.Request) string {
	var body struct {
		Reason string `json:"reason"`
	}
	_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&body)
	return body.Reason
}

func (h *Handlers) HandleListPersonApps(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	apps, err := h.installer.ListForPerson(r.Context(), claims.UserID, r.URL.Query().Get("scope") == "global")
	if err != nil {
		slog.Error("could not list a person's apps", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "failed to load your apps")
		return
	}
	if apps == nil {
		apps = []PersonApp{}
	}
	httpx.JSON(w, http.StatusOK, apps)
}

// personAppFailure maps this store's sentinels to the status a browser gets;
// everything else is logged and answered as an opaque failure, the same rule
// HandleInstallApp follows for the organisation's store.
func personAppFailure(w http.ResponseWriter, err error, doing string) {
	switch {
	case errors.Is(err, ErrNotPersonApp):
		httpx.Error(w, http.StatusNotFound, "app not found, or has no personal store")
	case errors.Is(err, ErrNotRunnable):
		httpx.Error(w, http.StatusBadRequest, "this deployment cannot run that app")
	case errors.Is(err, ErrNotInstalled):
		httpx.Error(w, http.StatusNotFound, "you have not installed that app")
	case errors.Is(err, ErrAppClosedToPerson):
		httpx.Error(w, http.StatusForbidden, errClosedToPersonMessage)
	case errors.Is(err, ErrCoreApp):
		httpx.Error(w, http.StatusConflict, ErrCoreApp.Error())
	default:
		slog.Error(doing, "error", err)
		httpx.Error(w, http.StatusInternalServerError, doing+"; the failure has been logged")
	}
}

func (h *Handlers) HandleInstallPersonApp(w http.ResponseWriter, r *http.Request) {
	slug, claims, ok := slugActor(w, r)
	if !ok {
		return
	}
	if err := h.installer.InstallForPerson(r.Context(), claims.UserID, slug, personInstallReason(w, r)); err != nil {
		personAppFailure(w, err, "could not install this app")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "installed", "app": slug})
}

func (h *Handlers) HandleUpgradePersonApp(w http.ResponseWriter, r *http.Request) {
	slug, claims, ok := slugActor(w, r)
	if !ok {
		return
	}
	from, to, err := h.installer.UpgradeForPerson(r.Context(), claims.UserID, slug, personInstallReason(w, r))
	switch {
	case errors.Is(err, ErrAlreadyCurrent):
		httpx.JSON(w, http.StatusConflict, map[string]string{
			"error": "this app is already on the latest version", "installed_version": from, "latest_version": to,
		})
		return
	case err != nil:
		personAppFailure(w, err, "could not upgrade this app")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "upgraded", "app": slug, "from": from, "to": to})
}

// HandleEnablePersonApp and HandleDisablePersonApp switch one of this user's
// own installed apps on or off, without forgetting it.
func (h *Handlers) HandleEnablePersonApp(w http.ResponseWriter, r *http.Request) {
	h.personSetEnabled(true)(w, r)
}

func (h *Handlers) HandleDisablePersonApp(w http.ResponseWriter, r *http.Request) {
	h.personSetEnabled(false)(w, r)
}

func (h *Handlers) personSetEnabled(enabled bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		slug, claims, ok := slugActor(w, r)
		if !ok {
			return
		}
		if err := h.installer.SetEnabledForPerson(r.Context(), claims.UserID, slug, enabled, personInstallReason(w, r)); err != nil {
			doing := "could not disable this app"
			if enabled {
				doing = "could not enable this app"
			}
			personAppFailure(w, err, doing)
			return
		}
		status := "disabled"
		if enabled {
			status = "enabled"
		}
		httpx.JSON(w, http.StatusOK, map[string]string{"status": status, "app": slug})
	}
}

func (h *Handlers) HandleUninstallPersonApp(w http.ResponseWriter, r *http.Request) {
	slug, claims, ok := slugActor(w, r)
	if !ok {
		return
	}
	if err := h.installer.UninstallForPerson(r.Context(), claims.UserID, slug, personInstallReason(w, r)); err != nil {
		personAppFailure(w, err, "could not uninstall this app")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "uninstalled", "app": slug})
}

// personHistoryEntry is one line of a person's own dealings with one app —
// the audit trail this store writes, read back.
type personHistoryEntry struct {
	At      time.Time      `json:"at"`
	Action  string         `json:"action"`
	Details map[string]any `json:"details,omitempty"`
}

// HandlePersonAppHistory answers with this user's own person.app.* audit
// rows for one app — what they installed, upgraded, enabled, disabled or
// removed, and when.
//
// The rows are the caller's own NULL-tenant ones: person.app.* actions are
// always recorded with audit.NoTenant (see person_store.go), and migration
// 00111's person_isolation policy is what lets the author read them back.
func (h *Handlers) HandlePersonAppHistory(w http.ResponseWriter, r *http.Request) {
	slug, claims, ok := slugActor(w, r)
	if !ok {
		return
	}
	app, err := h.installer.personApp(slug)
	if err != nil {
		personAppFailure(w, err, "could not read this app's history")
		return
	}

	rows, err := h.db.Query(r.Context(),
		`SELECT action, details, created_at
		   FROM workspace.audit_events
		  WHERE tenant_id IS NULL AND user_id = $1 AND action LIKE 'person.app.%' AND resource = $2
		  ORDER BY created_at DESC LIMIT $3`, claims.UserID, app.ID, maxHistoryLines+1)
	if err != nil {
		slog.Error("could not read a person's app history", "error", err, "app_id", app.ID)
		httpx.Error(w, http.StatusInternalServerError, "failed to read the app's history")
		return
	}
	entries, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (personHistoryEntry, error) {
		var entry personHistoryEntry
		var raw []byte
		err := row.Scan(&entry.Action, &raw, &entry.At)
		_ = json.Unmarshal(raw, &entry.Details)
		return entry, err
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "failed to read the app's history")
		return
	}

	// Capped like the organisation's timeline (store_history.go): read one past
	// the cap, so a cut list is known to be cut and says so.
	httpx.JSON(w, http.StatusOK, map[string]any{
		"app_id": app.ID, "slug": app.Slug,
		"entries":   entries[:min(len(entries), maxHistoryLines)],
		"truncated": len(entries) > maxHistoryLines,
	})
}
