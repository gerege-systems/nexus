/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The console's App Store, and the apps the console is made of.
 *
 * The organisation's store installs an app into one tenant (app_installations,
 * internal/workspace/appinstall). This screen installs an app into the platform:
 * a module that implements nexus.ConsoleApp gets a tile in the operator
 * console's rail and an API under /api/platform/v1/apps/{id}. The console's
 * own apps (builtin.go) are of the same shape, so the rail has one source and
 * the store shows everything an operator can reach.
 */

package apps

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/cache/memo"
	"github.com/gerege-systems/nexus/backend/internal/platform/flags"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Deps are what this screen needs of the deployment.
type Deps struct {
	DB *pgxpool.Pool
	// Catalog is the deployment's catalogue, the same one the organisation's
	// store reads. The operator plane cannot import the workspace's provider,
	// so pkg/host hands the call over.
	Catalog func(context.Context) ([]catalog.CatalogApp, error)
	// Audit reads an app's history: the operator_audit rows targeting it.
	// internal/console/service.go wires this to auditScreen.ListAudit(ctx,
	// "", "console_app", id).
	Audit func(ctx context.Context, targetID string) ([]operator.AuditEntry, error)
}

// Service is this screen.
type Service struct {
	op      *operator.Console
	db      *pgxpool.Pool
	catalog func(context.Context) ([]catalog.CatalogApp, error)
	audit   func(ctx context.Context, targetID string) ([]operator.AuditEntry, error)
	// gate remembers "installed and enabled" per app for a short while: it is
	// asked on every request a console app serves and changes when an operator
	// presses a button. Forgotten on every change made through this screen.
	gate *memo.Cache[bool]
}

// gateTTL is how stale an answer may be after a change made elsewhere — a
// second instance of the API, or a row edited by hand.
const gateTTL = 30 * time.Second

// New builds the screen. It performs no I/O.
func New(op *operator.Console, deps Deps) *Service {
	cat := deps.Catalog
	if cat == nil {
		cat = func(context.Context) ([]catalog.CatalogApp, error) { return nil, nil }
	}
	aud := deps.Audit
	if aud == nil {
		aud = func(context.Context, string) ([]operator.AuditEntry, error) { return nil, nil }
	}
	return &Service{op: op, db: deps.DB, catalog: cat, audit: aud, gate: memo.New[bool](gateTTL)}
}

// Item, Section and Tile are the rail's shapes. They live in pkg/nexus so a
// distribution can build its own console app without importing this package.
type (
	Item    = nexus.ConsoleItem
	Section = nexus.ConsoleSection
	Tile    = nexus.ConsoleTile
)

// writeRecordedKey marks a request whose write the gate has already audited.
// MountModules hands the same gate to a module twice — once closing the whole
// mount, once passed in for the module to wrap its own routes with — so that
// a module which forgets is still covered (handlers.go). Both run on every
// request; without this marker each would record its own operator.app.write
// row and one write would end up audited twice.
type writeRecordedKey struct{}

var (
	ErrBuiltin      = errors.New("that app is part of the console and cannot be changed")
	ErrNotInCatalog = errors.New("that app is not in the catalogue, or has no operator surface")
	ErrNotRunnable  = errors.New("that app is not compiled into this deployment")
	ErrNotInstalled = errors.New("that app is not installed")
)

// refusals are this screen's own answers, checked before the console's.
var refusals = []operator.Refuse{
	{Err: ErrBuiltin, Status: http.StatusBadRequest},
	{Err: ErrNotInCatalog, Status: http.StatusBadRequest},
	{Err: ErrNotRunnable, Status: http.StatusBadRequest},
	{Err: ErrNotInstalled, Status: http.StatusNotFound},
}

// Gate wraps every route a console app registers. Three questions, in the
// order they are cheapest to answer: is the module switched off platform-wide
// (the kill switch every module has), is the app installed and on, and does
// this operator's role hold the app's capability.
//
// A module cannot import the operator plane, so it has no way to satisfy
// RequireAudit itself for the writes it serves. The gate does it on the
// module's behalf: every method other than GET/HEAD/OPTIONS that clears the
// checks above is recorded as operator.app.write before it reaches the
// module, with the X-Reason header (if any) as the reason. A module must not
// — and cannot — write the operator audit trail on its own.
func (s *Service) Gate(appID, capability string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			sess, ok := operator.SessionFrom(r.Context())
			if !ok {
				httpx.Error(w, http.StatusUnauthorized, "unauthorized")
				return
			}
			if flags.Enabled(r.Context(), flags.ModuleKillSwitch(appID)) {
				httpx.Error(w, http.StatusServiceUnavailable, "this app is switched off for the moment")
				return
			}
			on, err := s.enabled(r.Context(), appID)
			if err != nil {
				slog.Error("control plane: could not check a console app", "app_id", appID, "error", err)
				httpx.Error(w, http.StatusInternalServerError, "could not check the app")
				return
			}
			if !on {
				httpx.Error(w, http.StatusForbidden, "app "+appID+" is not installed or enabled on this console")
				return
			}
			if capability != "" && !sess.Role.Can(operator.Capability(capability)) {
				httpx.Error(w, http.StatusForbidden, "your role may not use this app")
				return
			}
			// The app's own routes may ask for more than its one capability (pkg/nexus/console_operator.go).
			role := sess.Role
			r = r.WithContext(nexus.WithConsoleOperator(r.Context(), nexus.NewConsoleOperator(
				sess.ID, sess.Email, sess.Name, string(role),
				func(c string) bool { return role.Can(operator.Capability(c)) })))
			switch r.Method {
			case http.MethodGet, http.MethodHead, http.MethodOptions:
			default:
				if r.Context().Value(writeRecordedKey{}) == nil {
					if err := s.op.Record(r.Context(), sess, operator.Change{
						Action: "operator.app.write", TargetType: "console_app", TargetID: appID,
						Reason: strings.TrimSpace(r.Header.Get("X-Reason")),
						After:  map[string]any{"method": r.Method, "path": r.URL.Path},
					}, nil); err != nil {
						slog.Error("control plane: could not record a console app's write", "app_id", appID, "error", err)
						httpx.Error(w, http.StatusInternalServerError, "could not record the action")
						return
					}
					r = r.WithContext(context.WithValue(r.Context(), writeRecordedKey{}, true))
				}
			}
			next.ServeHTTP(w, r)
		})
	}
}
