// Package config centralises how the platform reads environment-driven
// runtime switches.
package config

import (
	"log/slog"
	"net/http"
	"os"
	"strings"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// MockEnabled reports whether a national-integration connector (e-ID Mongolia)
// should serve canned identities instead of calling the live gateway.
//
// The first rule was `os.Getenv(name) != "false"`, i.e. mock mode was ON by
// default. In production that turns the E-ID login endpoint into an
// unauthenticated door: any registration number returns a "verified" citizen.
// The second rule kept that default outside production, which only moved the
// door: "outside production" included a deployment whose ENVIRONMENT was never
// set, and forgetting one variable is exactly the mistake a default has to
// survive. So mock mode is now never implicit anywhere — it is on only when
// the flag says so. docker-compose.yml and .env.example ask for it for local
// development.
//
// In production no mock runs at all, flag or not: a mock signs and signs in
// citizens who never touched their phone, and a flag left on by a copied
// .env is all it would take. The flag is refused, loudly, and the live
// gateway is used.
func MockEnabled(name string) bool {
	if !EnvBool(name, false) {
		return false
	}
	if IsProduction() {
		slog.Error("mock integration mode refused in production; the live gateway is used", "flag", name)
		return false
	}
	return true
}

// EnvBool reads a yes/no switch from the environment. Only the answer that
// departs from def counts: with def false, "true", "1" or "yes" turns it on;
// with def true, "false", "0", "no" or "off" turns it off. Anything else — a
// typo included — is def, so a mistyped value never flips a switch away from
// where its default leaves it.
func EnvBool(name string, def bool) bool {
	switch strings.ToLower(strings.TrimSpace(os.Getenv(name))) {
	case "true", "1", "yes":
		return true
	case "false", "0", "no", "off":
		return false
	}
	return def
}

// IsProduction reports whether ENVIRONMENT=production, ignoring surrounding
// space and case. It is the one reading: the startup checks, HSTS and every
// Secure cookie all ask here, so "Production" cannot pass the first and miss
// the others.
func IsProduction() bool {
	return strings.EqualFold(strings.TrimSpace(os.Getenv("ENVIRONMENT")), "production")
}

// SupportedLocales and LocaleFromRequest moved to pkg/nexus.
//
// They had to: a module cannot import internal/platform/config, and a module
// that renders a menu label or a report title per locale has no other way to
// learn which locale was asked for. internal/apps/reports imported this package
// for exactly one function, which was the last reason it imported the platform
// at all.
//
// Kept as aliases so the platform's own callers did not all have to change in
// the same commit.
var SupportedLocales = nexus.SupportedLocales

// LocaleFromRequest is the language this caller asked for. See
// nexus.LocaleFromRequest.
func LocaleFromRequest(r *http.Request) string { return nexus.LocaleFromRequest(r) }

// SeedingEnabled reports whether the documented demo account should be created.
//
// It lives here rather than beside the seeder because two packages need the
// same answer: the seeder, which acts on it, and the platform, which warns when
// it disagrees with the access mode — a seeder that creates accounts on a
// platform configured to create no accounts is somebody's intent getting lost
// between two files.
//
// The account has a published password, so it is never seeded unless somebody
// asks for it in so many words — for the same reason as MockEnabled: a
// deployment that forgot ENVIRONMENT must not come up with a known login.
func SeedingEnabled() bool { return EnvBool("SEED_DEMO_DATA", false) }

// DemoRequestsEnabled turns on «Демо хүсэлт», the platform's own test service
// for the request model (internal/workspace/demo, docs/REQUESTS.md). Off unless
// asked for: it is a playground, not a service anybody runs.
func DemoRequestsEnabled() bool { return EnvBool("DEMO_REQUESTS", false) }
