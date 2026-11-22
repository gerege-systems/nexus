/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package platform is the plane that acts for the whole deployment.
//
// One organisation is never what a request here is about. An operator suspends
// a tenant, reads the audit trail of every tenant, changes a setting every
// tenant is served under, counts what all of them used — work done on behalf of
// the deployment rather than on anybody's behalf inside it. The other plane,
// internal/workspace, is the opposite of that, and neither imports the other.
//
// The distinction the design rests on (docs/OPERATIONS.md) is the one
// every multi-tenant platform eventually draws: the data plane is where
// organisations do their work, the control plane is where the platform is
// operated. They share a binary here, because a second Go process would double
// the deployment and the monitoring for a console two people use — but they
// share nothing else:
//
//	tenant user   → users / sessions      → gerege_nexus_tenant, one organisation
//	operator      → operator_accounts /
//	                operator_sessions     → gerege_nexus_operator, read-only
//
// Separate accounts, separate sessions, separate cookie, separate database
// role, separate audit table. A tenant administrator's account being taken does
// not reach anything in this plane, and an operator's account being taken
// reaches only what migration 00049 named — which is a list of SELECTs.
//
// Three rules hold everywhere in here, and each has a home:
//
//   - The console answers on one hostname only. operator.HostGate, and nginx in
//     front of it with an address allowlist.
//   - Every write is audited, in the same transaction as the write.
//     operator.Do, and operator.RequireAudit above it — a write whose audit row
//     did not land does not reach the caller as a success.
//   - Nothing runs as the login role. Every query is made with a context marked
//     by dbguard.AsOperator, which is operator.Scoped. The one exception is the
//     organisation export (tenants/export.go), which steps off it by name with
//     dbguard.OnPlatformPath behind CapTenantDelete and a second factor.
//
// This file is the plane's composition root: it builds the screens, each of
// which is its own package, and mounts them under one route table. The screens
// stand on internal/console/operator and never on each other's routes.
package console

import (
	"context"
	"net/http"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/announce"
	"github.com/gerege-systems/nexus/backend/internal/console/apps"
	"github.com/gerege-systems/nexus/backend/internal/console/assistant"
	"github.com/gerege-systems/nexus/backend/internal/console/audit"
	"github.com/gerege-systems/nexus/backend/internal/console/backups"
	"github.com/gerege-systems/nexus/backend/internal/console/catalog"
	"github.com/gerege-systems/nexus/backend/internal/console/dwh"
	platformflags "github.com/gerege-systems/nexus/backend/internal/console/flags"
	"github.com/gerege-systems/nexus/backend/internal/console/launch"
	"github.com/gerege-systems/nexus/backend/internal/console/metering"
	"github.com/gerege-systems/nexus/backend/internal/console/observability"
	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operators"
	"github.com/gerege-systems/nexus/backend/internal/console/people"
	"github.com/gerege-systems/nexus/backend/internal/console/releases"
	"github.com/gerege-systems/nexus/backend/internal/console/rpapplications"
	platformsettings "github.com/gerege-systems/nexus/backend/internal/console/settings"
	"github.com/gerege-systems/nexus/backend/internal/console/support"
	"github.com/gerege-systems/nexus/backend/internal/console/tenants"
	"github.com/gerege-systems/nexus/backend/internal/platform/credentials"
	"github.com/gerege-systems/nexus/backend/internal/platform/flags"
	"github.com/gerege-systems/nexus/backend/internal/platform/mailrail"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
	pkgcatalog "github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
	"golang.org/x/time/rate"
)

// ConsoleDeps are the tenant plane's own services the console borrows: the
// installer, so a new organisation's apps are installed by the same code path
// the store uses, and the mail rail, so its first administrator can be invited.
//
// All may be nil: a deployment with no mail configured still runs a console, it
// just cannot invite anybody, and it says so on the screen rather than in the
// log.
type ConsoleDeps struct {
	Installer tenants.Installer
	Mail      mailrail.Sender
	// Settings and Flags are what the console edits. Held as the deployment's
	// own stores rather than rebuilt here, so a change the console makes is
	// felt by the running platform rather than by a second copy of it.
	Settings *settings.Store
	Flags    *flags.Store
	// Credentials are the keys this deployment reaches other systems with,
	// sealed. Held here for the same reason as the two above: a key set in the
	// console has to be the key the running platform presents.
	Credentials *credentials.Store
	// TenantChanged is called after the console changes an organisation's
	// lifecycle, so the other plane can drop what it has cached about it — on
	// every replica, through the invalidation bus, rather than after each of
	// them has waited out its own copy.
	//
	// A callback rather than the console reaching into those caches: this plane
	// must not know that they exist, and the other must not have to expose
	// them.
	TenantChanged func(tenantID string)
	// AppsChanged is called after the console changes who an app is open to,
	// which can touch any organisation's cached gate.
	AppsChanged func()
	// CoreAppsChanged is called after the console changes which apps are core,
	// so they are installed everywhere now rather than at the next sweep.
	CoreAppsChanged func()
	// Warnings are the deployment's own complaints about its configuration. A
	// callback for the same reason: the answer lives in the other plane.
	Warnings func() []string
	// CatalogStatus is when the app catalogue was last fetched, whether it
	// worked, and why not. The other plane holds it in memory; this one shows
	// it.
	CatalogStatus func() (at time.Time, ok bool, detail string)
	// SyncCatalog triggers a manual refresh of the app catalogue.
	SyncCatalog func(ctx context.Context) (changed bool, err error)
	// PlatformVersion is the semver this binary claims, stamped at build time.
	PlatformVersion string

	// EID is the console's port to e-ID: a QR sign-in for operators
	// who linked one, and the link itself. Nil leaves those routes answering
	// 404 (operator/eid.go).
	EID operator.EIDGateway

	// PreRegisterPerson files a person by register number on the workspace
	// plane, so the console can name an organisation's first admin before the
	// site opens (people.Create). Nil: the console cannot create people.
	PreRegisterPerson func(ctx context.Context, regNumber, name, email string) (userID string, existed bool, err error)

	// Catalog is the deployment's app catalogue, the same one the
	// organisation's store reads, for the console's own App Store.
	Catalog func(context.Context) ([]pkgcatalog.CatalogApp, error)

	// OrganisationApps is what an organisation could have on this deployment
	// — the organisation store's list — for the apps the console allows one.
	OrganisationApps func(locale string) []tenants.CatalogApp

	// Redis is where the sign-in budgets are counted across replicas, the
	// connection the invalidation bus already holds. Nil leaves each process
	// with its own budget, which is what the console had before.
	Redis *redis.Client
}

// Service is this plane: the screens, and the one route table they are mounted
// under.
type Service struct {
	db    *pgxpool.Pool
	op    *operator.Console
	redis *redis.Client

	tenants       *tenants.Service
	support       *support.Service
	audit         *audit.Service
	settings      *platformsettings.Service
	launch        *launch.Service
	flags         *platformflags.Service
	announce      *announce.Service
	assistant     *assistant.Service
	operators     *operators.Service
	people        *people.Service
	observability *observability.Service
	backup        *backups.Service
	releases      *releases.Service
	metering      *metering.Service
	dwh           *dwh.Service
	catalog       *catalog.Service
	apps          *apps.Service
	rp            *rpapplications.Service
}

// New builds the plane. It performs no I/O: a deployment without the migrations
// still constructs, and its routes refuse at the door.
//
// The order is the dependency order rather than a preference: the core first,
// then the screens that only need it, then the four that borrow another screen's
// answer — the tenant detail page shows an audit trail, creating an organisation
// invites its first administrator, the usage chart is drawn against a quota, and
// the front page reads what was last backed up.
func New(db *pgxpool.Pool, deps ConsoleDeps) *Service {
	op := operator.New(db)
	if deps.EID != nil {
		op.UseEID(deps.EID)
	}

	auditScreen := audit.New(op, db)
	supportScreen := support.New(op, support.Deps{DB: db, Mail: deps.Mail})
	backupScreen := backups.New(op, db)
	tenantScreen := tenants.New(op, tenants.Deps{
		DB: db, Installer: deps.Installer, Support: supportScreen, Audit: auditScreen,
		TenantChanged: deps.TenantChanged, OrganisationApps: deps.OrganisationApps,
	})
	launchScreen := launch.New(op, db)
	observabilityScreen := observability.New(op, observability.Deps{
		DB: db, Backup: backupScreen, Warnings: deps.Warnings,
		CatalogStatus: deps.CatalogStatus, PlatformVersion: deps.PlatformVersion,
	})

	return &Service{
		db: db, op: op, redis: deps.Redis,
		tenants: tenantScreen,
		support: supportScreen,
		audit:   auditScreen,
		settings: platformsettings.New(op, platformsettings.Deps{
			DB: db, Settings: deps.Settings, Flags: deps.Flags, Warnings: deps.Warnings,
			Credentials: deps.Credentials, LaunchReady: launchScreen.Ready,
		}),
		launch:        launchScreen,
		flags:         platformflags.New(op, deps.Flags),
		announce:      announce.New(op, db),
		assistant:     assistant.New(op, db),
		operators:     operators.New(op, operators.Deps{DB: db, Redis: deps.Redis}),
		people:        people.New(op, db, deps.PreRegisterPerson),
		observability: observabilityScreen,
		backup:        backupScreen,
		releases:      releases.New(op),
		metering:      metering.NewScreen(op, metering.Deps{DB: db, Tenants: tenantScreen}),
		dwh:           dwh.New(op, db),
		rp:            rpapplications.New(op, db),
		catalog: catalog.New(op, catalog.Deps{
			Observability: observabilityScreen, SyncCatalog: deps.SyncCatalog, DB: db, Catalog: deps.Catalog,
			AppsChanged: deps.AppsChanged, CoreAppsChanged: deps.CoreAppsChanged,
		}),
		apps: apps.New(op, apps.Deps{DB: db, Catalog: deps.Catalog, Audit: func(ctx context.Context, id string) ([]operator.AuditEntry, error) {
			return auditScreen.ListAudit(ctx, "", "console_app", id)
		}}),
	}
}

// loginRate is what one address may spend on sign-in attempts: a burst of five,
// then one every twelve seconds. The console has a handful of accounts and no
// public sign-up, so a budget this tight costs a real operator nothing and
// makes an address that is guessing wait.
var loginRate = rate.Every(12e9)

// loginPerMinute is loginRate as the deployment-wide ceiling counts it.
const loginPerMinute = 5

// eidPollRate is the QR door's poll budget: a burst of ten, then one every two
// seconds. e-ID holds each check open for up to 25s, so a screen waiting on a
// phone spends a fraction of it.
var eidPollRate = rate.Every(2e9)

// eidPollPerMinute is eidPollRate as the deployment-wide ceiling counts it.
const eidPollPerMinute = 30

// eidQRRate is the v3 QR code's redraw budget: a waiting screen asks once a
// second, and a refused redraw only keeps the previous code up a little longer.
var eidQRRate = rate.Every(100e6)

// eidQRPerMinute is eidQRRate as the deployment-wide ceiling counts it.
const eidQRPerMinute = 600

// Routes mounts the console at its own prefix.
//
// Mounted unconditionally, and closed by its own first middleware rather than
// by leaving the routes off: a route table that changes shape with the
// environment is one where "is the console reachable" has a different answer in
// production from the one the tests exercise.
func (s *Service) Routes(r chi.Router) {
	r.Route("/api/platform/v1", s.console)
	// Console apps' own pages, which the console frames (nexus.ConsolePageServer):
	// the same doors as the API — the console's hostname, a signed-in
	// operator, the app's gate. Left out when no app serves any.
	pages := chi.NewRouter()
	pages.Use(s.op.HostGate, s.op.RequireAudit, s.op.RequireOperator)
	s.apps.MountPages(pages)
	if len(pages.Routes()) > 0 {
		r.Mount("/r/cp", pages)
	}
}

// HostGate is the console's host and address gate, for the first-run wizard,
// which is mounted beside the console rather than in it (internal/console/setup).
func (s *Service) HostGate(next http.Handler) http.Handler { return s.op.HostGate(next) }

// SessionGate passes a request that carries a live operator session on the
// console's own host, and refuses every other. For the two public answers that
// say more to somebody signed in (/health, /api/v1/setup/status); the console's
// own routes are gated in console, below.
func (s *Service) SessionGate(next http.Handler) http.Handler {
	return s.op.HostGate(s.op.RequireOperator(next))
}

// console is everything under that prefix.
//
// HostGate first, so a request that did not arrive on the console's hostname is
// refused before anything else looks at it — including the rate limiter, which
// otherwise spends its budget on the traffic that is not for it.
//
// RequireAudit next, above authentication rather than below it, so that it
// covers the sign-in route too — beginning a session is a write, and it is one
// of the writes an operator audit exists to hold.
func (s *Service) console(r chi.Router) {
	r.Use(s.op.HostGate)
	// Each budget is counted per replica and, with Redis, per deployment: blue
	// and green run side by side during a rollout, and two counters would be
	// twice the number written here. The names carry a console- prefix so they
	// never share a counter with the tenant plane's sign-in.
	limited := security.SharedRateLimitMiddleware(security.NewIPRateLimiter(loginRate, 5),
		security.NewSharedLimiter(s.redis, "console-login", loginPerMinute, time.Minute))
	stepUpLimited := security.SharedRateLimitMiddleware(security.NewIPRateLimiter(loginRate, 5),
		security.NewSharedLimiter(s.redis, "console-step-up", loginPerMinute, time.Minute))
	eidPollLimited := security.SharedRateLimitMiddleware(security.NewIPRateLimiter(eidPollRate, 10),
		security.NewSharedLimiter(s.redis, "console-eid-poll", eidPollPerMinute, time.Minute))
	eidQRLimited := security.SharedRateLimitMiddleware(security.NewIPRateLimiter(eidQRRate, 60),
		security.NewSharedLimiter(s.redis, "console-eid-qr", eidQRPerMinute, time.Minute))

	// The QR door, outside RequireAudit: an e-ID session lives at e-ID,
	// not in this database, so starting one and asking after it are not writes
	// an audit row can hold. The one answer that is a write — the finish that
	// opens an operator session — records itself (operator.session.begin).
	// Starting shares the sign-in's budget; the poll does not, because e-ID
	// holds each check open for up to 25s and the screen asks again the moment
	// one returns, which five-then-one-per-twelve-seconds would cut off
	// mid-approval. What the poll accepts is a session e-ID itself issued.
	r.Group(func(eid chi.Router) {
		eid.With(limited).Post("/session/eid/start", s.op.HandleEIDStart)
		eid.Get("/session/eid", s.op.HandleEIDAvailable)
		// A budget of its own, sized for a long poll: one screen asks about
		// every 25s, so this passes a real sign-in untouched and stops an
		// address hammering the door that opens a session.
		eid.With(eidPollLimited).Post("/session/eid", s.op.HandleEIDSignIn)
		// The v3 QR code, redrawn every second by the screen that started it.
		eid.With(eidQRLimited).Post("/session/eid/qr", s.op.HandleEIDQR)
		// The mock rail's «Dev нэвтрэх» (404 anywhere else).
		eid.With(eidQRLimited).Post("/session/eid/mock-approve", s.op.HandleEIDMockApprove)
	})

	r.Group(func(r chi.Router) {
		r.Use(s.op.RequireAudit)

		r.Group(func(anon chi.Router) {
			anon.Use(limited)
			anon.Post("/session", s.op.HandleLogin)
		})

		r.Group(func(signedIn chi.Router) {
			signedIn.Use(s.op.RequireOperator)

			signedIn.Get("/me", s.op.HandleMe)
			signedIn.Delete("/session", s.op.HandleLogout)
			// Its own budget, not the sign-in's: a wrong code is counted against
			// the account as well (failStepUp), and this bounds how fast the
			// counter can be reached from one address.
			signedIn.With(stepUpLimited).Post("/step-up", s.op.HandleStepUp)
			// Linking widens the ways into this account, so it asks for the second
			// factor the way adding an operator does.
			signedIn.With(eidPollLimited).Post("/me/eid", s.op.HandleLinkEID)
			signedIn.Delete("/me/eid", s.op.HandleUnlinkEID)

			// One group per screen, each declaring the capability its own routes
			// ask for. The order is the order they were mounted in when this was
			// one method: nothing routes by declaration order — the patterns are
			// distinct — but a golden route table is easier to read against its
			// history when the history is the only thing that changed.
			s.tenants.Routes(signedIn)
			s.support.Routes(signedIn)
			s.audit.Routes(signedIn)
			s.settings.Routes(signedIn)
			s.launch.Routes(signedIn)
			s.flags.Routes(signedIn)
			s.metering.Routes(signedIn)
			s.observability.Routes(signedIn)
			s.catalog.Routes(signedIn)
			s.backup.Routes(signedIn)
			s.releases.Routes(signedIn)
			s.announce.Routes(signedIn)
			s.assistant.Routes(signedIn)
			s.operators.Routes(signedIn)
			s.people.Routes(signedIn)
			s.dwh.Routes(signedIn)
			s.rp.Routes(signedIn)

			// The console's App Store, then the apps it has installed: every
			// compiled-in nexus.ConsoleApp gets /apps/{id}/* behind the gate.
			s.apps.Routes(signedIn)
			s.apps.MountModules(signedIn)
		})
	})
}

// StartBackgroundJobs runs this plane's periodic work: the daily meter, the
// operator session purge, and the removal of organisations whose grace period
// has ended. It returns immediately; every job runs until ctx is cancelled at
// shutdown.
func (s *Service) StartBackgroundJobs(ctx context.Context) {
	// Yesterday's usage, every night: what the console charts and what the AI
	// limit is enforced against.
	metering.NewCollector(s.db).Start(ctx)
	s.op.Sessions().StartHousekeeping(ctx)
	s.tenants.StartDeletionSweep(ctx)
	// The data warehouse (reports.*), hourly.
	s.dwh.Start(ctx)
}
