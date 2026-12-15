/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Booting Gerege Nexus.
 *
 * This is the whole of what it takes to start the platform: configuration,
 * tracing, the pool and the isolation guard installed on it, the invalidation
 * bus, the server, the background sweeps, the listener and a graceful stop.
 *
 * It has a public door, pkg/host, because a distribution repository — a product
 * built on this platform with its own Go modules — has to start the same
 * platform, and everything under `internal/` is closed to it by the language.
 * Without that door the SDK let somebody write a module and gave them nowhere
 * to run it, which is a fork with extra steps.
 *
 * A distribution's whole main.go is:
 *
 *	func main() {
 *	    if err := host.Run(host.Options{
 *	        Modules: func(p nexus.Platform) {
 *	            registry.New(p)
 *	            publisher.New(p)
 *	        },
 *	    }); err != nil {
 *	        os.Exit(1)
 *	    }
 *	}
 *
 * The platform's own cmd/api is the same call with no Modules, which is the
 * point: this repository's binary is built the way every distribution's is.
 */

package server

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/gerege-systems/nexus/backend/internal/platform/cache"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/platform/live"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
	workspace "github.com/gerege-systems/nexus/backend/internal/server/app"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity"
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eid"
	"github.com/gerege-systems/nexus/backend/internal/workspace/reporting"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Response deadline. /auth/eid/poll blocks for eid.PollWindow while the relying
// party waits for the citizen to approve, so this has to outlast it with room
// for the round trip. At 15s it did not: Go passed the write deadline while the
// handler was still waiting, closed the connection without a response, and
// nginx turned that into a 502 for every check the citizen did not answer
// within 15 seconds — which read as a slow, flaky sign-in.
//
// It is not only sign-in any more: /documents/{id}/sign/eid/poll waits on the same
// relying-party call for the same window, so a signature ceremony would have been
// cut off in the same way and lost the approval a citizen had just given.
var writeTimeout = eid.PollWindow + 15*time.Second

// Slowloris is held off by the header deadline rather than by writeTimeout, so
// a long poll does not have to buy a client the right to dribble out a request.
const (
	readTimeout       = 15 * time.Second
	readHeaderTimeout = 10 * time.Second
	idleTimeout       = 60 * time.Second
)

// How long a stop waits for requests already in flight. It outlasts the longest
// one a client can hold open — writeTimeout, which is sized for the e-ID long
// poll — so a rollout that stops the old release does not cut a citizen's
// approval off halfway. The compose file's stop_grace_period (60s) has to
// outlast this plus backgroundDrainTimeout, or Docker kills the process first.
var shutdownTimeout = writeTimeout + 5*time.Second

// How long a stop then waits for background work started with async.Go.
const backgroundDrainTimeout = 10 * time.Second

// How long the telemetry flushes at exit — traces, metrics, error events — may
// take between them. They used to run with context.Background(), so an OTLP
// collector that had gone away could hold the process past stop_grace_period
// and the exit became a SIGKILL, which loses exactly the telemetry being
// flushed and every deferred close after it. One deadline shared by all three,
// because it is their sum that has to fit.
const telemetryFlushTimeout = 3 * time.Second

// Where the core migrations this release was built with live in the image. The
// schema check behind /ready compares the newest of them with the core goose
// table. CORE_MIGRATIONS_DIR overrides it — deliberately not MIGRATIONS_DIR,
// which cmd/migrate reads for a distribution's own migrations and their own
// table (MIGRATIONS_TABLE); reading that here would compare a distribution's
// file versions with the core table and keep /ready at 503.
const defaultMigrationsDir = "db/migrations"

// databaseURL is DATABASE_URL, which has no default.
//
// It used to fall back to the development compose file's postgres superuser,
// so a deployment that lost the variable came up as the one role row-level
// security cannot hold, against whatever answered on localhost. Production
// already refuses to start without it (config.ValidateProduction); this makes
// every other environment say so too rather than guess. The local stacks set
// it themselves — docker-compose.yml, the Makefile, .env.example.
func databaseURL(getenv func(string) string) (string, error) {
	dsn := getenv("DATABASE_URL")
	if dsn == "" {
		return "", errors.New("DATABASE_URL is not set: point it at the API's login role, " +
			dbguard.LoginRole + " (docs/OPERATIONS.md)")
	}
	return dsn, nil
}

// Options is what a distribution varies. Everything else is read from the
// environment, because a deployment configures a platform the same way whoever
// built it does.
type Options struct {
	// Modules registers the caller's own app modules. It is handed the same
	// nexus.Platform the built-in modules get, after the pool exists and before
	// any route is mounted — a module that registers later would not be served.
	Modules func(nexus.Platform)

	// DefaultApps are installed for every organisation without anybody asking.
	//
	// A distribution's decision, not the platform's. The list used to be a
	// package variable in internal/workspace/appinstall naming this
	// repository's own apps; when the first of them moved out
	// (client-gerege-nexus, 2026-08-23) the behaviour moved with it and had
	// nowhere to be declared — a deployment could carry an app that every
	// tenant should have and no way to say so.
	//
	// A default app must be one this binary carries: the catalogue check at
	// startup refuses an id with no module behind it, which is what turns a
	// stale catalogue into a failure to start rather than a store full of
	// installs that fail on a foreign key.
	//
	// Empty is an ordinary answer. A deployment where every app is chosen is a
	// deployment that installs nothing by default.
	DefaultApps []string

	// DefaultPersonApps are person-surface apps installed for every person
	// without anybody asking, beside the core's own. A person who removes one
	// keeps it removed.
	DefaultPersonApps []string

	// DefaultSandboxApps are installed in every person's sandbox organisation
	// (POST /api/v1/me/sandbox) when it is opened — the apps somebody without
	// a legal entity comes to try, in test mode. Each must be an organisation
	// app this binary carries: startup refuses an id with no module behind it
	// or no workspace surface, because the install runs while the person waits
	// and an id nothing can serve would fail every sandbox. Empty opens an
	// empty sandbox, which the store can then fill like any organisation's.
	DefaultSandboxApps []string

	// CoreApps are the platform's core apps: local apps (docs/APPS.md) every
	// organisation and every person's home has without asking, and no
	// administrator may switch off or remove. Installed by the same sweeps as
	// DefaultApps and DefaultPersonApps, past the console's allowed list.
	CoreApps []string

	// SignInButtons are the distribution's own sign-in buttons. Named, they
	// replace every one of the core's — Google, Apple, Facebook, X, GitHub and
	// the SSO_PEERS buttons — and the routes behind them; the distribution
	// runs each provider's flow and finishes it through nexus.SignIns()
	// (pkg/nexus/signin.go). Empty keeps the core's.
	SignInButtons []nexus.SignInButton

	// EmbedHosts is where the platforms that may open this one inside their
	// own app are read (identity/embed.go), as EMBED_HOSTS's JSON. A
	// distribution that keeps them in its database — set in its console, not
	// in the host's .env — hands a function reading them; nil reads the
	// variable. Asked at every embedded sign-in: a changed answer is taken at
	// once, with no restart.
	EmbedHosts func() string
	// Version is this product's own version — the distribution's, not the
	// core's (config.PlatformVersion). /health answers it as "version" to a
	// signed-in caller and the shell's footer shows it; left empty, the footer
	// shows the name alone.
	Version string
}

// Run starts the platform and blocks until it is asked to stop.
func Run(opts Options) error {
	// JSON, as before, but wrapped so that request_id and tenant_id ride along
	// on every line written while a request is being served. Without that, a
	// log line in Loki can only be found by its text, and the four lines one
	// failing request produced are scattered among everyone else's.
	telemetry.SetupLogging(slog.LevelInfo)
	if err := config.ValidateProduction(); err != nil {
		return fmt.Errorf("invalid production configuration: %w", err)
	}
	// One line when a sealing-key rotation is in progress (or its variable is
	// set to no effect); silent otherwise, and never a reason not to start.
	security.ReportSealingKeys()
	// One line when forwarding headers are believed from a range wider than
	// a proxy's own address.
	security.ReportTrustedProxies()

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	dbURL, err := databaseURL(os.Getenv)
	if err != nil {
		return err
	}

	catalogPath := resolveCatalogPath(os.Getenv("APP_CATALOG_PATH"))

	ctx := context.Background()

	// The exit's telemetry flushes, run last and under one deadline
	// (telemetryFlushTimeout). Registered first so it runs after every other
	// deferred close — the order these used to run in — and in reverse order of
	// setup, as the individual defers did.
	var flushes []telemetry.ShutdownFunc
	defer func() {
		flushCtx, cancelFlush := context.WithTimeout(context.Background(), telemetryFlushTimeout)
		defer cancelFlush()
		for i := len(flushes) - 1; i >= 0; i-- {
			_ = flushes[i](flushCtx)
		}
	}()

	// Initialize OpenTelemetry distributed tracing
	shutdownTracing, err := telemetry.SetupTracing(ctx, "gerege-nexus", os.Getenv("ENVIRONMENT"))
	if err != nil {
		slog.Error("failed to setup tracing", "error", err)
	} else {
		flushes = append(flushes, shutdownTracing)
	}

	// Panics and unhandled errors, grouped by what broke rather than scattered
	// through the log. Off without SENTRY_DSN.
	shutdownErrors, err := telemetry.SetupErrorTracking("gerege-nexus", os.Getenv("ENVIRONMENT"))
	if err != nil {
		slog.Error("failed to setup error tracking", "error", err)
	} else {
		flushes = append(flushes, shutdownErrors)
	}

	// Connect to shared-schema PostgreSQL database pool
	pool, err := poolSettingsFromEnv(os.Getenv)
	if err != nil {
		return fmt.Errorf("invalid database pool configuration: %w", err)
	}
	jobPool, err := pool.forJobs(os.Getenv)
	if err != nil {
		return fmt.Errorf("invalid database pool configuration: %w", err)
	}
	// One guard for both pools (newPoolConfig): the probe below runs on the
	// request pool and switches the binding on for the job pool with it.
	guard := &dbguard.Guard{}
	poolConfig, err := newPoolConfig(dbURL, pool, guard)
	if err != nil {
		return err
	}
	db, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		return fmt.Errorf("failed to connect to postgres pool: %w", err)
	}
	defer db.Close()

	// The background work that holds a connection for a whole run takes it
	// from here (defaultJobPoolConns), so a busy hour of jobs cannot empty the
	// pool requests are served from. Closed by its defer, which runs before
	// the request pool's and after async.Wait below has drained the jobs.
	jobsConfig, err := newPoolConfig(dbURL, jobPool, guard)
	if err != nil {
		return err
	}
	jobDB, err := pgxpool.NewWithConfig(ctx, jobsConfig)
	if err != nil {
		return fmt.Errorf("failed to connect to postgres job pool: %w", err)
	}
	defer jobDB.Close()

	// Saturation: how full the pool is, and how often a caller had to wait for
	// it. This is the half of the golden signals /metrics could not answer, and
	// it is the first thing to look at when latency rises without traffic
	// rising with it.
	telemetry.RegisterPoolCollector(db)

	// Where audit rows go. Before this the trail was stdout only — unsearchable
	// and gone with the container.
	audit.UseDatabase(db)
	// And the same recorder for anything written against the public SDK. An
	// app module cannot import internal/workspace/audit, so it calls
	// nexus.Audit; without this line those events would be logged and dropped
	// while the platform's own reached the table, which is the worst of the
	// three possible states because the trail would look complete.
	nexus.Provide[nexus.AuditSink](audit.Record)
	// Reports arrive the same way and for the same reason: a module declares
	// one against the SDK's contract, and the engine that runs it is inside the
	// platform. Registrations made before this point are buffered and delivered
	// here, so a distribution's main() may construct its modules in whatever
	// order it likes.
	nexus.Provide[nexus.ReportSink](reporting.Register)

	databaseReachable := db.Ping(ctx) == nil
	if !databaseReachable {
		slog.Warn("database unreachable on startup; continuing, /ready reports it")
	} else {
		// Before anything else touches the pool: a probe that ran alongside
		// live queries could leave a connection carrying a role nothing had
		// asked for.
		probeCtx, cancelProbe := context.WithTimeout(ctx, 10*time.Second)
		err := guard.Probe(probeCtx, db)
		cancelProbe()
		if err != nil {
			// The guard could not be switched on safely. That is a deployment
			// fault — the migrations are present but the login role cannot
			// reach the app role — and running on one layer while the schema
			// says there are two is the state worth refusing to start in.
			return fmt.Errorf("failed to enable row-level tenant isolation: %w", err)
		}
	}

	// Redis, when configured, is what makes a permission revoked on one replica
	// stop being honoured by the others, and what makes a rate limit a budget
	// for the deployment rather than one per process. Absent, both fall back to
	// what this platform has always done.
	redisClient := cache.Dial(os.Getenv("REDIS_URL"))
	if redisClient != nil {
		defer func() { _ = redisClient.Close() }()
	}
	busCtx, stopBus := context.WithCancel(context.Background())
	defer stopBus()
	bus := cache.NewBus(busCtx, redisClient)
	slog.Info("cache invalidation configured", "shared", bus.Redis())

	// Initialize Platform Server
	// Before the server is built: NewServer checks the catalogue against this
	// list and refuses to start when an id has no module behind it, which is
	// the check that catches a stale catalogue.
	config.ProductVersion = opts.Version
	workspace.SetDefaultApps(opts.DefaultApps)
	workspace.SetDefaultPersonApps(opts.DefaultPersonApps)
	workspace.SetDefaultSandboxApps(opts.DefaultSandboxApps)
	workspace.SetCoreApps(opts.CoreApps)
	identity.SetSignInButtons(opts.SignInButtons)
	identity.SetEmbedHosts(opts.EmbedHosts)

	srv, err := newServer(db, catalogPath, bus, workspace.ExtraModules(opts.Modules))
	if err != nil {
		return fmt.Errorf("failed to initialize platform server: %w", err)
	}

	// Restores the documented demo login (admin@example.com) and the two
	// organisations it belongs to. Skipped unless SEED_DEMO_DATA is set
	// explicitly, and always in production (config.SeedingEnabled).
	//
	// After the server rather than before it: seeding now installs apps for
	// those tenants, and an installation row references the apps table, which
	// NewServer is what fills from the catalogue file.
	if databaseReachable {
		seedInitialData(ctx, db, srv.workspace)
		// Says, once, how to get in — the wizard's address with its token, and
		// the command that does the same thing from a terminal. Silent on a
		// deployment that already has an organisation.
		srv.setup.Arm(ctx)
	}

	// Background jobs run until this context is cancelled during shutdown, so
	// a sweep in flight is not left holding a database connection.
	jobsCtx, stopJobs := context.WithCancel(context.Background())
	defer stopJobs()
	// Until the guard is on, /ready answers 503 and every route but the
	// infrastructure ones is refused (readiness.go). That is what stops a
	// process that started against an unreachable database from serving tenant
	// data with the row-level binding off while it waits for the retry below.
	migrationsDir := os.Getenv("CORE_MIGRATIONS_DIR")
	if migrationsDir == "" {
		migrationsDir = defaultMigrationsDir
	}
	srv.requireReadiness(guard, newSchemaGate(migrationsDir))
	// A privileged login role (superuser, BYPASSRLS, an owner of a protected
	// table) is a warning on the console's home screen, not a refusal to start.
	srv.warnAboutLoginRole(guard)
	if !guard.Enabled() {
		// The probe above had nothing to talk to, or found the policies not yet
		// installed. In the first case the process refuses every request until
		// a probe completes; in the second it serves on the application filter
		// and this switches the guard on once the migrations arrive.
		async.Go("dbguard-probe-retry", func() {
			guard.ProbeUntilEnabled(jobsCtx, db, 15*time.Second)
		})
	}
	srv.StartBackgroundJobs(jobsCtx, jobDB)

	httpSrv := &http.Server{
		Addr:              ":" + port,
		Handler:           srv.Router(),
		ReadTimeout:       readTimeout,
		ReadHeaderTimeout: readHeaderTimeout,
		WriteTimeout:      writeTimeout,
		IdleTimeout:       idleTimeout,
	}
	// Shutdown does not cancel request contexts: the live streams (GET /me/live)
	// would hold it for its whole timeout. Ending them lets it finish once the
	// ordinary requests have.
	httpSrv.RegisterOnShutdown(live.Default.Close)

	// A listener that dies takes the process with it, but through the same exit
	// as a signal does rather than through os.Exit from inside a goroutine —
	// which is what this used to do, and which skipped every deferred close on
	// the way out: the pool, the Redis client, the tracer's flush.
	listenErr := make(chan error, 1)
	async.Go("http-server", func() {
		slog.Info("starting Gerege Nexus API server", "port", port)
		if err := httpSrv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			listenErr <- err
		}
	})

	// Graceful shutdown handling
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	var runErr error
	select {
	case <-stop:
	case err := <-listenErr:
		runErr = fmt.Errorf("server listener: %w", err)
		slog.Error("the listener stopped", "error", err)
	}

	slog.Info("shutting down HTTP API server gracefully...")
	stopJobs()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()

	if err := httpSrv.Shutdown(shutdownCtx); err != nil {
		slog.Error("forced server shutdown", "error", err)
	} else {
		slog.Info("server shutdown complete cleanly")
	}

	// Then the background work the requests left behind, before the deferred
	// closes take the pool and the Redis client away from it. Bounded: a task
	// that does not stop is logged, not waited on for ever.
	stopBus()
	drainCtx, cancelDrain := context.WithTimeout(context.Background(), backgroundDrainTimeout)
	defer cancelDrain()
	if err := async.Wait(drainCtx); err != nil {
		slog.Warn("background work was still running at exit", "error", err)
	}
	return runErr
}
