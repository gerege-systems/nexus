/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Where the two planes become one process.
 *
 * internal/workspace acts for one organisation and internal/console acts for the
 * deployment; neither imports the other, and neither owns the router. This
 * does: it builds what they share, hands the same values to both, mounts them
 * side by side, and answers the three routes that belong to the process rather
 * than to either plane.
 *
 * That the console is a route table on this router rather than a second binary
 * is the arrangement docs/OPERATIONS.md describes and this file implements.
 * It is also the one place a deployment could decide to mount only one of them,
 * which is what makes that a configuration question rather than a fork.
 */

package server

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	chimiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5/pgxpool"

	core "github.com/gerege-systems/nexus/backend/internal/console"
	"github.com/gerege-systems/nexus/backend/internal/console/setup"
	"github.com/gerege-systems/nexus/backend/internal/platform/cache"
	appcatalog "github.com/gerege-systems/nexus/backend/internal/platform/catalog"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/corerelease"
	"github.com/gerege-systems/nexus/backend/internal/platform/credentials"
	"github.com/gerege-systems/nexus/backend/internal/platform/flags"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/live"
	"github.com/gerege-systems/nexus/backend/internal/platform/resilience"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
	workspace "github.com/gerege-systems/nexus/backend/internal/server/app"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ai"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/files"
	"github.com/gerege-systems/nexus/backend/internal/workspace/integration"
	"github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/internal/workspace/pushtokens"
	"github.com/gerege-systems/nexus/backend/internal/workspace/reporting"
	"github.com/gerege-systems/nexus/backend/internal/workspace/signing"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// The two caches the bus carries that belong to neither plane on its own. The
// names are this seam's arrangement, which is why they are declared where the
// stores are handed out rather than where they are read.
const (
	settingsCacheName    = "settings"
	flagsCacheName       = "flags"
	credentialsCacheName = "credentials"
)

// server is the assembled process: both planes and the router they share.
type server struct {
	router      *chi.Mux
	workspace   *workspace.Service
	platform    *core.Service
	settings    *settings.Store
	flags       *flags.Store
	credentials *credentials.Store
	// setup is the first-run wizard. It belongs to neither plane: it runs
	// before there is an organisation for the tenant plane to act for, and it
	// is not the console — a deployment with no console at all still has to be
	// able to open its first organisation.
	setup *setup.Service
	// person is the citizen's own tree; here for its mail sweep.
	person *person.Store
	// db is here for the push sweep, which reads the bell's rows and the
	// tenant plane's tokens and so belongs to neither.
	db *pgxpool.Pool
	// ready is what /ready requires beyond a database ping: see readiness.go.
	ready *readiness
	// warnings is the console's configuration-warnings list: see warnings.go.
	warnings *deploymentWarnings
}

// warnAboutLoginRole adds the guard's verdict on the database login role to
// the console's configuration warnings. Called by Run before the listener
// starts and before the background jobs, like requireReadiness.
func (s *server) warnAboutLoginRole(guard loginRoleGuard) {
	s.warnings.guard = guard
}

// requireReadiness makes /ready, and every route but the infrastructure ones,
// wait for tenant isolation and for a schema at least as new as this release.
// Called by Run before the listener starts.
func (s *server) requireReadiness(guard isolationGuard, schema *schemaGate) {
	s.ready.guard = guard
	s.ready.schema = schema
}

// newServer builds what the planes share, then each plane, then the router.
//
// The order is the dependency order and not a preference: the stores exist
// before either plane is given one, the tenant plane exists before the console
// can borrow the installer and the mail rail from it, and the router exists
// last because mounting is the only thing left to do.
func newServer(db *pgxpool.Pool, catalogPath string, bus *cache.Bus, extra ...workspace.ExtraModules) (*server, error) {
	// What the console edits and the request path reads. One copy, handed to
	// both planes: a second would mean a setting changed in the console is felt
	// by half the process.
	settingsStore := settings.NewStore(db)
	flagsStore := flags.NewStore(db)
	// The keys, sealed. A third store rather than a third kind of setting: see
	// internal/platform/credentials for why the line between them is drawn in
	// code rather than in a comment.
	credentialStore := credentials.NewStore(db)

	tenantPlane, err := workspace.New(workspace.Deps{
		DB: db, Bus: bus, Settings: settingsStore, Flags: flagsStore,
		CatalogPath: catalogPath, Modules: extra,
	})
	if err != nil {
		return nil, err
	}

	// The console's configuration warnings: the tenant plane's, and the login
	// role's once Run has probed it (warnAboutLoginRole).
	warnings := &deploymentWarnings{base: tenantPlane.ConfigurationWarnings}

	// The console borrows two of the tenant plane's own services: the
	// installer, so a new organisation's apps are installed by the same code
	// path the store uses, and the mail rail, so its first administrator can be
	// invited. It borrows them through this struct rather than by importing the
	// plane — nothing else of it is reachable from the console.
	platformPlane := core.New(db, core.ConsoleDeps{
		Installer: tenantPlane, Mail: tenantPlane.Mail(),
		TenantChanged:   tenantPlane.ForgetTenant,
		AppsChanged:     tenantPlane.ForgetGates,
		CoreAppsChanged: tenantPlane.CoreAppsChanged,
		Settings:        settingsStore, Flags: flagsStore, Credentials: credentialStore,
		Warnings: warnings.list, CatalogStatus: tenantPlane.CatalogStatus,
		SyncCatalog:       tenantPlane.SyncCatalog,
		PlatformVersion:   config.PlatformVersion,
		EID:               consoleEID(tenantPlane.EID(), tenantPlane.ProvisionEIDPersonForOperator),
		PreRegisterPerson: preRegisterPerson(tenantPlane),
		Catalog:           tenantPlane.Catalog().ListApps,
		OrganisationApps:  organisationApps(tenantPlane),
		Redis:             bus.Client(),
	})

	// The process-wide stores the scattered consumers read: the idle timeout in
	// auth, the catalogue's interval, the copilot's model, and every
	// flags.Enabled in every module. Installed before the first request rather
	// than lazily, so no request is served with "no store, use the environment"
	// while a value sits in the database.
	settings.UseStore(settingsStore)
	flags.UseStore(flagsStore)
	credentials.UseStore(credentialStore)

	// A first read, so the platform starts with what the console last decided
	// rather than with the defaults for the first thirty seconds. A failure is
	// not fatal — the environment and the defaults are still there — but it is
	// worth saying, because a deployment that logs this every start has a
	// database the settings never load from.
	settingsCtx, cancelSettings := context.WithTimeout(context.Background(), 10*time.Second)
	if err := settingsStore.Load(settingsCtx); err != nil {
		slog.Warn("could not read the platform settings at startup", "error", err)
	}
	if err := flagsStore.Load(settingsCtx); err != nil {
		slog.Warn("could not read the feature flags at startup", "error", err)
	}
	if err := credentialStore.Load(settingsCtx); err != nil {
		slog.Warn("could not read the platform credentials at startup", "error", err)
	}
	cancelSettings()

	// The bus has to know the caches before a message can arrive for one, and a
	// message can arrive as soon as the subscriber connects.
	bus.Register(settingsCacheName, settingsStore)
	bus.Register(flagsCacheName, flagsStore)
	bus.Register(credentialsCacheName, credentialStore)
	settingsStore.OnChange(func() { bus.Invalidate(settingsCacheName, "") })
	flagsStore.OnChange(func() { bus.Invalidate(flagsCacheName, "") })
	credentialStore.OnChange(func() { bus.Invalidate(credentialsCacheName, "") })

	// The person's own tree. Built here because it is nobody's subpackage: see
	// the note beside its Routes call below.
	personPlane := person.New(db)
	// The rail a module publishes a citizen's request onto. Provided rather
	// than passed: a module that never touches a citizen should not have to
	// know this exists, and one that does asks for it by type.
	nexus.Provide[nexus.PersonFeed](person.AsPersonFeed(personPlane))
	nexus.Provide[nexus.Organisations](person.AsOrganisations(personPlane))
	// And the one a module tells a person something on: the bell, and a mail
	// when the deployment has a relay. Same reasoning as the feed above.
	nexus.Provide[nexus.Notifier](person.AsNotifier(personPlane))
	// Who a citizen may act for, from e-ID: the proof a representative opens
	// their own organisation with (internal/workspace/person/found.go).
	// What a person's sandbox organisation arrives with
	// (Options.DefaultSandboxApps, internal/workspace/person/sandbox.go).
	personPlane.WithSandboxApps(tenantPlane.EnsureSandboxApps)
	// The assistant uses the skills of the person asking (internal/workspace/person/skills.go).
	ai.UseSkills(func(ctx context.Context, userID string) []ai.SkillCard {
		cards := personPlane.AssistantSkills(ctx, userID)
		out := make([]ai.SkillCard, len(cards))
		for i, c := range cards {
			out[i] = ai.SkillCard(c)
		}
		return out
	})
	// …and the tools of the services they connected (person/connectors.go).
	ai.UseConnectors(func(ctx context.Context, userID string) []ai.ConnectorTool {
		tools := personPlane.AssistantConnectors(ctx, userID)
		out := make([]ai.ConnectorTool, len(tools))
		for i, t := range tools {
			out[i] = ai.ConnectorTool(t)
		}
		return out
	})
	personPlane.WithRepresentations(func(ctx context.Context, personEtsi string) ([]person.Representation, error) {
		found, err := tenantPlane.Representations(ctx, personEtsi)
		reps := make([]person.Representation, 0, len(found))
		for _, rep := range found {
			register := rep.OrgRegister
			if register == "" {
				register = rep.OrgEtsi
			}
			reps = append(reps, person.Representation{
				Register: register, Name: rep.OrgName, Role: rep.Role, RoleLabel: rep.RoleLabel,
				RightType: rep.RightType, Source: rep.Source,
				ValidFrom: rep.ValidFrom, ValidTo: rep.ValidTo,
			})
		}
		return reps, err
	})

	// Filled in by Run before the listener starts; empty, it requires nothing,
	// which is what a test building a server directly wants.
	ready := &readiness{}

	// The wizard's system check reads the same schema gate /ready does, once
	// Run has filled it in, and the bus's Redis connection.
	setupWizard := setup.New(db, setup.Probes{
		Schema: func(ctx context.Context) error {
			if ready.schema == nil {
				return nil
			}
			return ready.schema.ready(ctx, db)
		},
		Redis: func(ctx context.Context) error {
			client := bus.Client()
			if client == nil {
				return setup.ErrNotConfigured
			}
			return client.Ping(ctx).Err()
		},
	})

	return &server{
		router:      newRouter(db, tenantPlane, platformPlane, personPlane, setupWizard, ready),
		ready:       ready,
		warnings:    warnings,
		workspace:   tenantPlane,
		platform:    platformPlane,
		settings:    settingsStore,
		flags:       flagsStore,
		credentials: credentialStore,
		setup:       setupWizard,
		person:      personPlane,
		db:          db,
	}, nil
}

// newRouter is the process's HTTP surface: what every request passes through,
// the three routes that belong to no plane, and then the planes themselves.
func newRouter(db *pgxpool.Pool, tenantPlane *workspace.Service, platformPlane *core.Service, personPlane *person.Store, wizard *setup.Service, ready *readiness) *chi.Mux {
	r := chi.NewRouter()

	// First, so everything below it — the access log, every slog line a handler
	// writes, and the X-Request-Id header the caller gets back — names the same
	// request. It is also what makes a log line joinable to a trace once
	// tracing is on.
	r.Use(chimiddleware.RequestID)
	// Before the logger, so a log line can name the trace it belongs to. It is
	// a no-op wrapper when OTEL_EXPORTER_OTLP_ENDPOINT is unset.
	r.Use(telemetry.TracingMiddleware)
	r.Use(telemetry.RequestLogger)
	// Not chi's Recoverer: that one prints a stack trace to stdout and nothing
	// else. This one logs it with the request id and the tenant, and reports it
	// to GlitchTip when SENTRY_DSN is set.
	r.Use(telemetry.RecoveryMiddleware)
	// The probes are not counted: see LoadShedder.Exempt. A container marked
	// unhealthy because long polls filled the house is restarted, and the
	// restart is the outage.
	r.Use(resilience.NewLoadShedder(1000).Exempt("/health", "/ready").Middleware)
	r.Use(telemetry.MetricsMiddleware)
	r.Use(security.HeadersMiddleware)
	// Inside another platform's frame, cookies are third-party; see
	// security/embed.go. A no-op on every host but embed.*.
	r.Use(security.EmbedCookiesMiddleware)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins: security.SafeCORSOrigins(),
		AllowedMethods: []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		// X-Setup-Token is the first-run wizard's, and it has to be here for the
		// same reason X-Tenant-ID is: a header the preflight does not name is a
		// request the browser never sends. In production the browser app and
		// the API share an origin and none of this is consulted; in
		// development they are :3000 and :8080, which is exactly where a
		// deployment is stood up for the first time. X-API-Key is the API
		// gateway's credential, for a browser client on an allowed origin.
		AllowedHeaders:   []string{"Accept", "Accept-Language", "Authorization", "Content-Type", "X-Tenant-ID", "X-Setup-Token", "X-API-Key"},
		AllowCredentials: true,
	}))
	// After CORS, so a browser can read the 413; before anything that reads a
	// body. See httpx.LimitBody for what this adds to the handlers' own caps.
	r.Use(httpx.LimitBody(requestBodyLimit))
	// Before anything that could reach the database: until tenant isolation has
	// been probed, nothing but /health, /ready and /metrics is served. After
	// CORS, so a preflight is still answered and a refusal carries the headers
	// the browser needs to read it; nothing above this touches the database.
	r.Use(ready.failClosed)
	r.Use(security.CSRFMiddleware)

	// Who is told which build this is and where the console lives: a person
	// with a live session, or an operator with one on the console's own host.
	signedIn := carriesLiveSession(ready, tenantPlane.AuthMiddleware(), platformPlane.SessionGate)

	// Infrastructure
	r.Get("/health", healthHandler(signedIn))
	r.Get("/ready", func(w http.ResponseWriter, r *http.Request) {
		if err := db.Ping(r.Context()); err != nil {
			httpx.JSON(w, http.StatusServiceUnavailable, map[string]string{"status": "error", "message": "database unreachable"})
			return
		}
		if ready.isolationPending() {
			httpx.JSON(w, http.StatusServiceUnavailable, map[string]string{"status": "error", "message": "tenant isolation is not active yet"})
			return
		}
		if err := ready.schema.ready(r.Context(), db); err != nil {
			httpx.JSON(w, http.StatusServiceUnavailable, map[string]string{"status": "error", "message": "database schema is behind this release"})
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ready"})
	})

	// Prometheus Metrics Endpoint
	r.Handle("/metrics", telemetry.MetricsHandler())

	// The operator console first, in the order it was mounted in when both
	// planes were one package. Nothing routes by declaration order here — the
	// patterns are distinct — but a golden route table is easier to read
	// against its history when the history is the only thing that changed.
	platformPlane.Routes(r)
	tenantPlane.Routes(r)
	// The person's own tree, mounted here rather than by either plane.
	//
	// internal/workspace/person answers for one subject — the human being — and neither
	// existing plane is that subject: workspace answers for an organisation
	// and operator answers for the deployment. Its rows live in the person's
	// own workspace and its queries run as the workspace role, so it is not a
	// third database boundary; it is a third *domain*, and the personal side is
	// the one with room to grow. Keeping it out of internal/workspace now is
	// cheaper than taking it out later, when it is four packages deep in a tree
	// named for organisations.
	//
	// internal/planes_test.go holds the rule that makes that separation real: a
	// plane may not import another. This is the file allowed to name them all,
	// which is why the session middleware is handed across here.
	personPlane.Routes(r, personGate(tenantPlane.AuthMiddleware()))
	// What an AI assistant sends the person, over MCP; its tokens are the
	// workspace plane's authorization server's, handed across like the gate.
	personPlane.MCPRoutes(r, tenantPlane.Connector())
	// Last, and unconditionally: the wizard answers 404 to everything until it
	// is armed, so mounting it on a deployment that was set up years ago costs
	// one route table entry and nothing else.
	wizard.DiscloseConsoleTo(signedIn)
	wizard.Routes(r, platformPlane.HostGate)

	return r
}

// healthHandler is /health: "ok" to anybody — a probe reads the status code and
// nothing else — and the build to somebody signed in.
//
// The versions used to be in every answer. They are what a rollout is checked
// by and what the shell's footer shows, and neither of those is a stranger: a
// version number handed to anybody who asks is a list of what this deployment
// has not been patched for yet.
func healthHandler(signedIn func(*http.Request) bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		// The answer depends on who asks, so nothing between here and them
		// may keep it for the next caller.
		w.Header().Set("Cache-Control", "no-store")
		answer := map[string]string{"status": "ok"}
		if signedIn(r) {
			answer["platform_version"] = config.PlatformVersion
			if config.ProductVersion != "" {
				answer["version"] = config.ProductVersion
			}
		}
		_ = json.NewEncoder(w).Encode(answer)
	}
}

// carriesLiveSession reports whether a request would pass one of the gates —
// each a session middleware — without serving anything through it.
//
// A request with no credential at all is answered without asking: that is
// every probe, and /health has to answer while the database is away. So is
// one that arrives before tenant isolation has been probed, when nothing but
// the infrastructure routes may reach the database (readiness.failClosed).
func carriesLiveSession(ready *readiness, gates ...func(http.Handler) http.Handler) func(*http.Request) bool {
	return func(r *http.Request) bool {
		if r.Header.Get("Cookie") == "" && r.Header.Get("Authorization") == "" {
			return false
		}
		if ready.isolationPending() {
			return false
		}
		for _, gate := range gates {
			passed := false
			gate(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { passed = true })).
				ServeHTTP(discardResponse{header: http.Header{}}, r)
			if passed {
				return true
			}
		}
		return false
	}
}

// discardResponse receives a gate's refusal when only its verdict is wanted.
type discardResponse struct{ header http.Header }

func (d discardResponse) Header() http.Header       { return d.header }
func (discardResponse) Write(p []byte) (int, error) { return len(p), nil }
func (discardResponse) WriteHeader(int)             {}

// personGate is what the person's own tree (/api/v1/me) sits behind: the
// session, and then the rule that an operator acting as the person may read
// that tree and change nothing in it (auth.RefuseImpersonatedWrites).
//
// Everything under /api/v1/me is the person's and nobody else's — their
// account's deletion, the organisations they founded, their channels, API
// keys, connectors, tasks. The rule is part of the gate, not of a route, so a
// route added to the tree is covered without anybody remembering to cover it;
// it is composed here because the person feature imports no other workspace
// feature (internal/workspace_layers_test.go).
func personGate(session func(http.Handler) http.Handler) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return session(auth.RefuseImpersonatedWrites(next))
	}
}

// requestBodyLimit is the body ceiling for one request (httpx.LimitBody).
//
// Everything gets httpx.DefaultMaxBody except the signing rail's writes, which
// carry a PDF and are capped by the rail itself at signing.MaxUploadBody, and
// the upload routes a module declares, which nexus.FileStore caps. The
// raise is by path rather than by route because the cap has to be decided
// before chi has routed anything; a path under the prefix that matches no route
// is a 404 whatever its size, and every route under it is behind the
// workspace's session middleware.
func requestBodyLimit(r *http.Request) int64 {
	if r.Method != http.MethodPost {
		return httpx.DefaultMaxBody
	}
	if strings.HasPrefix(r.URL.Path, "/api/v1/esign/") {
		return signing.MaxUploadBody
	}
	// A file put into a connector by hand (a signed PDF to Drive): the handler caps it itself.
	if strings.HasPrefix(r.URL.Path, "/api/v1/integrations/") && strings.HasSuffix(r.URL.Path, "/files") {
		return integration.MaxExportBody
	}
	// A module's upload routes (nexus.UploadRoutes): the file store's limit,
	// and a megabyte for the multipart envelope around the file. Its console
	// API (/api/platform/v1/apps/{id}/, behind the console gate) takes the same
	// files — an operator's library upload, an OCR of a scanned contract.
	for _, module := range nexus.List() {
		up, ok := module.(nexus.UploadRoutes)
		if !ok {
			continue
		}
		if (up.UploadPrefix() != "" && strings.HasPrefix(r.URL.Path, up.UploadPrefix())) ||
			strings.HasPrefix(r.URL.Path, "/api/platform/v1/apps/"+module.ID()+"/") {
			return files.MaxBytes() + httpx.DefaultMaxBody
		}
	}
	return httpx.DefaultMaxBody
}

// Router is the assembled handler, for the HTTP server and for the tests that
// walk the route table.
func (s *server) Router() *chi.Mux { return s.router }

// StartBackgroundJobs starts both planes' periodic work and the refresh timers
// of the stores they share. jobs is the job pool (defaultJobPoolConns): the
// tenant plane hands it to the work that pins a connection for a whole run.
func (s *server) StartBackgroundJobs(ctx context.Context, jobs *pgxpool.Pool) {
	// What the console can change without a deployment. Both refresh on their
	// own timer as well as on the bus, so a deployment without Redis is at most
	// thirty seconds behind.
	s.settings.StartRefresh(ctx)
	s.flags.StartRefresh(ctx)
	s.credentials.StartRefresh(ctx)
	// Newer cores, from the same registry and key as the catalogue
	// (kernel/corerelease); nothing when no registry is configured.
	catalogCfg := appcatalog.ConfigFromEnv("", config.PlatformVersion)
	corerelease.Default = corerelease.New(catalogCfg.URL, catalogCfg.PublicKey, catalogCfg.SyncInterval)
	corerelease.Default.Start(ctx)
	s.workspace.StartBackgroundJobs(ctx, jobs)
	s.platform.StartBackgroundJobs(ctx)
	// Notifications go out the way reports do: through the Gerege API Gateway.
	// «Work»'s schedules: a due one becomes a task (internal/workspace/person/schedules.go).
	s.person.StartSchedules(ctx)
	s.person.StartMail(ctx, func() person.Mailer {
		relay := reporting.NewDeliverer()
		if relay == nil {
			return nil
		}
		return func(ctx context.Context, to, subject, body string) error {
			return relay.Deliver(ctx, []string{to}, subject, body, "", nil)
		}
	})
	// And to the phone, when APNs is configured.
	pushtokens.StartDelivery(ctx, s.db)
	// What changed, to the pages open on it the moment it does (GET /me/live): one pinned connection.
	live.Default.Start(ctx, jobs)
}
