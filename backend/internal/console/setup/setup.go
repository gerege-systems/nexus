/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package setup is the first-run wizard. It runs in the operator console, on
// the console's host, and sets up the console and nothing else; everything after — e-ID, the access mode and sign-in methods,
// the first admin of the built-in developer organisation, opening the site — is done from the console itself.
//
//  1. System check   — the database, its schema, Redis, the encryption key,
//     the public origin and the console's address, each as ok / warning /
//     blocking (GET /checks).
//  2. Operator account — the console's first superadmin: name, address,
//     password.
//  3. Authenticator  — the console holds every operator to a second factor, so
//     the account is enrolled here: POST /enrol hands the browser a fresh
//     secret, and POST /complete writes the account only once a code from it
//     is right, already confirmed (operator.CreateFirstOperator).
//
// The door has two locks. The steps answer only while the deployment has
// neither an operator nor an organisation besides the built-in developer one
// (migration 00195), and 404s from the moment it has either; the last step
// takes a lock and refuses a second operator, so of two people completing it
// at once only the first gets one.
//
// And every step asks for the setup token (TokenHeader): a random secret this
// process makes at boot when the deployment is fresh (Arm), says once in its
// log, and forgets when the wizard completes. Reaching the console first is
// not enough any more; reading the server's log is what tells the person
// standing the deployment up from whoever got there first. A process that
// booted on a deployment that was already set up, or could not tell, has no
// token, and its wizard stays shut until it is restarted. Each replica makes
// its own, so set a deployment up with one replica (or cmd/operator-bootstrap).
package setup

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/tenants"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Probes are the checks the wizard cannot make from the database pool alone.
// Either may be nil, which reports the check as not run.
type Probes struct {
	// Schema answers nil when the database's migrations are at or ahead of
	// this release.
	Schema func(ctx context.Context) error
	// Redis answers nil when the shared cache answers a ping. ErrNotConfigured
	// says there is none, which is allowed on a single replica.
	Redis func(ctx context.Context) error
}

// ErrNotConfigured is a probe for something this deployment does not have.
var ErrNotConfigured = errors.New("not configured")

// Service is the wizard.
type Service struct {
	db     *pgxpool.Pool
	probes Probes
	// signedIn says whether a request on the public site carries a live
	// session. Nil is nobody. See DiscloseConsoleTo.
	signedIn func(*http.Request) bool

	mu sync.Mutex
	// token is the setup token while the wizard is armed; empty before Arm,
	// on a deployment that was already set up, and once setup completes.
	token string
}

// TokenHeader carries the setup token on every step of the wizard.
const TokenHeader = "X-Setup-Token" // #nosec G101 -- the name of a header, not a credential.

// New builds the wizard. It performs no I/O and arms nothing: see Arm.
func New(db *pgxpool.Pool, probes Probes) *Service {
	return &Service{db: db, probes: probes}
}

// Arm opens the wizard when the deployment is fresh: it makes the setup token
// and says it in the log. It is a no-op on a deployment that is not fresh,
// which makes it safe on every boot, and leaves the wizard shut when it
// cannot tell.
func (s *Service) Arm(ctx context.Context) {
	fresh, err := s.fresh(ctx)
	if err != nil {
		slog.Warn("could not tell whether this deployment has been set up; the setup wizard stays closed until the next start", "error", err)
		return
	}
	if !fresh {
		return
	}
	token := rand.Text()
	s.arm(token)
	// The one secret this package logs, deliberately, here and only once per
	// boot: the log is what tells the person standing the deployment up from
	// whoever reached the console first. It stops working when the wizard
	// completes (disarm) or the process restarts.
	slog.Warn("this deployment has no operator and no organisation, so nobody can sign in yet; "+
		"the setup wizard asks for the setup token below — finish it now, or run the operator-bootstrap command. "+
		"The token is printed only this once and stops working when setup completes",
		"setup_url", ConsoleURL(),
		"setup_token", token,
		"command", `docker exec -it <backend container> /app/operator-bootstrap -email you@example.mn -name "Your Name"`)
}

// arm sets the token the wizard asks for; empty shuts it.
func (s *Service) arm(token string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.token = token
}

// disarm forgets the token: no later request opens the wizard on this process.
func (s *Service) disarm() { s.arm("") }

// tokenMatches compares got with the armed token in constant time. Unarmed,
// nothing matches.
func (s *Service) tokenMatches(got string) bool {
	s.mu.Lock()
	want := s.token
	s.mu.Unlock()
	return want != "" && subtle.ConstantTimeCompare([]byte(got), []byte(want)) == 1
}

// fresh reports whether the deployment has neither an operator nor an
// organisation: the only state the wizard answers in.
func (s *Service) fresh(ctx context.Context) (bool, error) {
	empty, err := tenants.Unprovisioned(ctx, s.db)
	if err != nil || !empty {
		return false, err
	}
	return operator.None(ctx, s.db)
}

// DiscloseConsoleTo names who the public status tells where the console is,
// once the deployment is set up: somebody signed in, as the composition root
// decides it (the wizard's own plane cannot ask the workspace's sessions).
// Call it before Routes.
func (s *Service) DiscloseConsoleTo(signedIn func(*http.Request) bool) { s.signedIn = signedIn }

// Routes mounts the wizard, on the console: /api/platform/v1/setup behind
// consoleHost, the console's own host gate, so the first operator is made where
// every later one signs in. /api/v1/setup/status stays on the public site, which
// asks it whether to send a visitor to the console or show that it is closed.
//
// Every path is public in the sense the route policy means — no session can
// exist yet — and the steps answer only while there is no operator and no
// organisation. See internal/server/route_policy_test.go.
func (s *Service) Routes(r chi.Router, consoleHost func(http.Handler) http.Handler) {
	r.Get("/api/v1/setup/status", s.handleStatus(false))
	r.Route("/api/platform/v1/setup", func(r chi.Router) {
		r.Use(consoleHost)
		r.Get("/status", s.handleStatus(true))
		r.Group(func(r chi.Router) {
			r.Use(s.requireFresh)
			r.Use(s.requireToken)
			r.Get("/checks", s.handleChecks)
			r.Post("/enrol", s.handleEnrol)
			r.Post("/complete", s.handleComplete)
		})
	})
}

// requireFresh is the door: a deployment that has an operator or an
// organisation has no wizard, and answers 404 rather than describing itself to
// whoever asks.
func (s *Service) requireFresh(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fresh, err := s.fresh(r.Context())
		if err != nil {
			httpx.Error(w, http.StatusServiceUnavailable, "the database is not reachable")
			return
		}
		if !fresh {
			httpx.Error(w, http.StatusNotFound, "not found")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// requireToken is the second lock: every step asks for the setup token. It
// runs after requireFresh, so a set-up deployment answers 404 whatever is
// sent; the system check's versions and addresses are behind it too.
func (s *Service) requireToken(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.tokenMatches(r.Header.Get(TokenHeader)) {
			httpx.ErrorCode(w, http.StatusForbidden, "setup_token", "the setup token is missing or not right; the server's start-up log has it")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// handleStatus is what the browser asks before it renders anything.
//
// It answers on a set-up deployment too, because the sign-in screen has to
// know whether to send somebody to the wizard, and the public site whether it
// is open yet. Neither is more than anybody learns by trying to sign in.
//
// Where the console lives is more than that, so it is not in every answer. It
// is told on the console's own host (onConsoleHost: the caller is already
// there), on a fresh deployment (the wizard is on the console, and the first
// visitor has to be sent to it), and to somebody signed in. A stranger asking
// a set-up deployment's public site is told the two flags and nothing else.
func (s *Service) handleStatus(onConsoleHost bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		fresh, err := s.fresh(r.Context())
		if err != nil {
			httpx.Error(w, http.StatusServiceUnavailable, "the database is not reachable")
			return
		}
		answer := map[string]any{"required": fresh, "launched": settings.Bool(settings.Launched)}
		if onConsoleHost || fresh || (s.signedIn != nil && s.signedIn(r)) {
			answer["console_url"] = ConsoleURL()
		}
		httpx.JSON(w, http.StatusOK, answer)
	}
}

// Check is one line of the system-check step.
type Check struct {
	ID string `json:"id"`
	// Status is ok, warning (the deployment works, but should not stay like
	// this) or blocking (the wizard will not continue).
	Status string `json:"status"`
	// Detail is a value worth showing (a version, an address) or the reason it
	// failed, in English for the log; the screen words each status itself.
	Detail string `json:"detail,omitempty"`
}

const (
	statusOK       = "ok"
	statusWarning  = "warning"
	statusBlocking = "blocking"
)

// handleChecks is step 1. It answers only before the first organisation, so
// versions and addresses stop being shown the moment there is anything here.
func (s *Service) handleChecks(w http.ResponseWriter, r *http.Request) {
	checks := s.runChecks(r.Context())
	ready := true
	for _, c := range checks {
		if c.Status == statusBlocking {
			ready = false
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"checks": checks, "ready": ready})
}

func (s *Service) runChecks(ctx context.Context) []Check {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	production := config.IsProduction()
	var checks []Check

	database := Check{ID: "database", Status: statusOK}
	var version string
	if err := s.db.QueryRow(ctx, `SELECT current_setting('server_version')`).Scan(&version); err != nil {
		database.Status, database.Detail = statusBlocking, err.Error()
	} else {
		database.Detail = "PostgreSQL " + version
	}
	checks = append(checks, database)

	schema := Check{ID: "schema", Status: statusOK}
	if s.probes.Schema == nil {
		schema.Status, schema.Detail = statusWarning, "not checked"
	} else if err := s.probes.Schema(ctx); err != nil {
		schema.Status, schema.Detail = statusBlocking, err.Error()
	}
	checks = append(checks, schema)

	cache := Check{ID: "redis", Status: statusOK}
	switch err := probe(ctx, s.probes.Redis); {
	case errors.Is(err, ErrNotConfigured):
		// One replica runs without it; more than one does not stay consistent.
		cache.Status, cache.Detail = statusWarning, "not configured"
	case err != nil:
		cache.Status, cache.Detail = statusWarning, err.Error()
	}
	checks = append(checks, cache)

	// The TOTP secrets, the e-ID session secrets and the console's credentials
	// are sealed with it; production refuses to store them in the clear.
	encryption := Check{ID: "encryption", Status: statusOK}
	if !security.EncryptionConfigured() {
		encryption.Status = statusWarning
		if production {
			encryption.Status = statusBlocking
		}
		encryption.Detail = security.EncryptionKeyEnv + " is not set"
	}
	checks = append(checks, encryption)

	origin := Check{ID: "origin", Status: statusOK, Detail: strings.TrimRight(os.Getenv("PUBLIC_ORIGIN"), "/")}
	if origin.Detail == "" {
		origin.Status = statusWarning
		if production {
			origin.Status = statusBlocking
		}
		origin.Detail = "PUBLIC_ORIGIN is not set"
	}
	checks = append(checks, origin)

	// The wizard ends at the console, so a console nobody can reach is a
	// wizard that ends nowhere: production refuses one with no hostname
	// (layout.tsx, HostGate) and one with no address list (address.go).
	console := Check{ID: "console", Status: statusOK, Detail: operator.ConfiguredHost()}
	switch {
	case console.Detail == "":
		console.Status, console.Detail = statusWarning, "CONTROL_PLANE_HOST is not set"
	case !operator.AddressesConfigured():
		console.Status, console.Detail = statusWarning, operator.AllowedCIDRsEnv+" is not set"
	}
	if console.Status != statusOK && production {
		console.Status = statusBlocking
	}
	checks = append(checks, console)

	return checks
}

func probe(ctx context.Context, fn func(context.Context) error) error {
	if fn == nil {
		return ErrNotConfigured
	}
	return fn(ctx)
}

// Account is steps 2 and 3: the console's first operator and the code that
// proves the authenticator holds Secret.
type Account struct {
	Name            string `json:"name"`
	Email           string `json:"email"`
	Password        string `json:"password"`
	ConfirmPassword string `json:"confirm_password"`
	Secret          string `json:"secret"`
	Code            string `json:"code"`
}

// handleEnrol is step 3's first half: a fresh secret for the authenticator.
// Nothing is stored; the browser sends it back with the code to /complete.
func (s *Service) handleEnrol(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email string `json:"email"`
	}
	if err := httpx.DecodeLimited(r, &in, 1<<12); err != nil || !strings.Contains(in.Email, "@") {
		httpx.Error(w, http.StatusBadRequest, "an e-mail address is required")
		return
	}
	secret, uri, err := operator.NewTOTPSecret(strings.ToLower(strings.TrimSpace(in.Email)))
	if err != nil {
		refuse(w, err, "make an authenticator secret")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"secret": secret, "uri": uri})
}

func (s *Service) handleComplete(w http.ResponseWriter, r *http.Request) {
	var in Account
	if err := httpx.DecodeLimited(r, &in, 1<<14); err != nil {
		httpx.Error(w, http.StatusBadRequest, "the request could not be read")
		return
	}
	if in.Password != in.ConfirmPassword {
		httpx.Error(w, http.StatusBadRequest, "the two passwords are not the same")
		return
	}
	// The check the screen showed is asked again here: a step 1 that was
	// blocking cannot be skipped by posting straight to the last step.
	for _, c := range s.runChecks(r.Context()) {
		if c.Status == statusBlocking {
			httpx.Error(w, http.StatusConflict, "the system check has not passed: "+c.ID)
			return
		}
	}

	account, err := operator.CreateFirstOperator(r.Context(), s.db, operator.NewOperator{
		Email:    in.Email,
		Name:     in.Name,
		Role:     operator.RoleSuperadmin,
		Password: in.Password,
	}, in.Secret, strings.TrimSpace(in.Code))
	if errors.Is(err, operator.ErrNotFirst) {
		httpx.Error(w, http.StatusConflict, "this deployment already has an operator")
		return
	}
	if err != nil {
		refuse(w, err, "create the first operator")
		return
	}

	s.disarm()
	slog.Info("the console's first operator was created from the wizard", "operator_id", account.ID)
	httpx.JSON(w, http.StatusCreated, map[string]any{"console_url": ConsoleURL()})
}

// ConsoleURL is where the wizard sends its operator: the console's own host,
// in the public origin's scheme, or this host's /cp where there is none
// (development).
func ConsoleURL() string {
	host := operator.ConfiguredHost()
	if host == "" {
		return "/cp"
	}
	scheme := "https"
	if strings.HasPrefix(os.Getenv("PUBLIC_ORIGIN"), "http://") {
		scheme = "http"
	}
	return scheme + "://" + host + "/cp"
}

// refuse answers a failure from the operator package.
//
// It returns two kinds of error through one value: refusals built with
// operator.Invalid ("the password must be at least 12 characters"), which are
// written to be read by the person at the wizard; and everything else, whose
// text is the database, the network or a library describing itself. The type
// tells them apart, so the first go back with their own status and sentence
// and the rest are logged and answered with a fixed one. It was once the
// shape — "a refusal wraps nothing" — and a bare error from underneath wraps
// nothing either.
func refuse(w http.ResponseWriter, err error, doing string) {
	var refused *operator.Refused
	if errors.As(err, &refused) {
		httpx.Error(w, refused.Status, refused.Msg)
		return
	}
	slog.Error("setup: could not "+doing, "error", err)
	httpx.Error(w, http.StatusInternalServerError, "that could not be completed; the server log has the reason")
}
