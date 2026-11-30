/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package internal_test

import (
	"go/ast"
	"go/token"
	"path"
	"sort"
	"strings"
	"testing"
)

// The environment is read in the packages named here, and nowhere new.
//
// There is no single typed view of this deployment's configuration: os.Getenv
// is called from some forty packages, most of them per request, and a variable
// whose name is mistyped reads as unset without a word. Gathering those reads
// into one place is a change to every one of them; this is the step before it.
// The packages that read the environment today are listed, each with what it
// reads, and a read anywhere else fails here — so the scatter can shrink and
// cannot grow. A package that needs a value takes it as a parameter from one
// that is already listed (internal/server assembles the process), or asks
// internal/platform/config, settings or credentials for it.
//
// What this sees is a call to os.Getenv or os.LookupEnv in non-test code. A
// variable it reads should also have a line in .env.example at the repository
// root.

// envReaders are the directories, from the module root, whose non-test code
// may read the environment, each with what it reads there.
//
// An entry that no longer matches a read fails the test too: remove it, and
// the package stays closed.
var envReaders = map[string]string{
	// The binaries' own entry points.
	"cmd/oidc-signing-key":   "a one-shot tool: DATABASE_URL",
	"cmd/operator-bootstrap": "a one-shot tool: DATABASE_URL",
	"cmd/package-runner":     "a separate process with its own environment: PACKAGE_*, DOCKER_SOCKET, DATABASE_URL, APP_CATALOG_PATH",
	"cmd/publish-catalog":    "a command-line tool: the registry address and APPSTORE_PUBLISH_TOKEN",

	// The process is assembled here; this is where a value should be read and handed on.
	"internal/server":               "PORT, DATABASE_URL, the DB_* pool sizes and timeouts (request and job pool), REDIS_URL, ENVIRONMENT, the catalogue path and the migrations directory",
	"internal/server/packagerunner": "a package's own settings, PKG_<SLUG>_<NAME>, when the runner was given no other source",

	// The floor's configuration packages: the places a read belongs.
	"internal/platform/config":      "the deployment's shape: ENVIRONMENT, origins, the e-ID provider and trust store, mock switches",
	"internal/platform/settings":    "a console setting's environment fallback (Spec.Env)",
	"internal/platform/credentials": "a console credential's environment fallback (Spec.Env), and PUBLIC_ORIGIN for the callback it describes",

	// Floor packages that read their own switches.
	"internal/platform/catalog":    "the registry: APP_CATALOG_*, CATALOG_*, APPSTORE_PUBLIC_KEY",
	"internal/platform/geregecore": "GEREGE_API_URL",
	"internal/platform/hsm":        "the eSign HSM: ESIGN_*",
	"internal/platform/llm":        "the deployment's own model server: AI_LOCAL_*",
	"internal/platform/mailrail":   "PUBLIC_ORIGIN, for the links in outgoing mail",
	"internal/platform/netguard":   "INTEGRATION_ALLOW_PRIVATE_TARGETS",
	"internal/platform/security":   "ALLOWED_ORIGINS, TRUSTED_PROXY_CIDRS, the encryption key and the one it replaced",
	"internal/platform/sms":        "GEREGE_API_URL",
	"internal/platform/telemetry":  "SENTRY_DSN, RELEASE_VERSION and the OTEL_* exporter settings",

	// The operator console.
	"internal/console/dwh":           "GEMINI_API_BASE",
	"internal/console/launch":        "PUBLIC_ORIGIN and GOOGLE_LOGIN_CLIENT_ID, for the launch checklist",
	"internal/console/observability": "RELEASE_VERSION / IMAGE_TAG, for the build it reports",
	"internal/console/operator":      "CONTROL_PLANE_HOST and the console's address allow-list",
	"internal/console/releases":      "the deploy and core-sync workflows: GITHUB_*, CORE_SYNC_*, CORE_SNAPSHOT_FILE",
	"internal/console/setup":         "PUBLIC_ORIGIN",

	// Workspace features.
	"internal/workspace/accounts":             "the e-ID account key and EID_RP_SECRET",
	"internal/workspace/ai":                   "GEMINI_API_BASE and GEMINI_VOICE",
	"internal/workspace/appinstall":           "PACKAGES_ENABLED",
	"internal/workspace/auth":                 "SESSION_IDLE_TIMEOUT and ALLOWED_ORIGINS",
	"internal/workspace/emailverify":          "EMAIL_VERIFY_BASE_URL",
	"internal/workspace/files":                "FILES_MAX_MB",
	"internal/workspace/messages":             "the messenger's own TURN hosts and file relay: MESSAGES_ICE_REGIONS, MESSAGES_TURN_SECRET, MESSAGES_RELAY_*",
	"internal/workspace/monitor":              "where the users' Grafana is: MONITOR_GRAFANA_URL, MONITOR_GRAFANA_INTERNAL_URL, MONITOR_OAUTH_SECRET, MONITOR_GRAFANA_ADMIN_PASSWORD",
	"internal/workspace/identity":             "EID_APP_CALLBACKS, EMBED_HOSTS and PUBLIC_ORIGIN",
	"internal/workspace/identity/eid":         "the e-ID sign-in rail: EID_*",
	"internal/workspace/identity/eidmongolia": "the e-ID signing rail: EID_SIGN_*, EID_RP_NAME",
	"internal/workspace/integration":          "INTEGRATION_OAUTH_ORIGIN and PUBLIC_ORIGIN, for the OAuth callback",
	"internal/workspace/person":               "MCP_HOST, the Telegram channel's TELEGRAM_* and the origins",
	"internal/workspace/pushtokens":           "APNS_* and PUSH_TOKEN_ENCRYPTION_KEY",
	"internal/workspace/signing":              "the eSign HSM: ESIGN_*",
	"internal/workspace/ssoclient":            "the upstream providers: SSO_CLIENT_*, GOOGLE_LOGIN_*, SSO_ISSUER",
	"internal/workspace/ssoprovider":          "this deployment as a provider: SSO_DEFAULT_CLIENT_*, DEVELOPER_CONSOLE_*, OAUTH_REDIRECT_HOSTS",

	// Test support that is not a _test.go file.
	"internal/testutil": "TEST_DATABASE_URL and TEST_DATABASE_REQUIRED",
	"pkg/nexustest":     "TEST_DATABASE_URL",

	// The SDK: an app's or a distribution's process reads its own environment.
	"pkg/appsdk":            "an app process: NEXUS_ISSUER, NEXUS_JWKS_URL, DATABASE_URL, PORT",
	"pkg/appsdk/modulehost": "an app process: PORT and DATABASE_URL",
	"pkg/migrate":           "the migrate tool: DATABASE_URL, MIGRATIONS_DIR, MIGRATIONS_TABLE",
	"pkg/nexus":             "PLATFORM_TIMEZONE and the e-ID client certificate file",
}

func TestTheEnvironmentIsReadOnlyWhereListed(t *testing.T) {
	reads := map[string]int{}
	first := map[string]token.Position{}
	total := 0
	inspectNonTestCode(t, func(key string, node ast.Node, at token.Position) {
		call, ok := node.(*ast.CallExpr)
		if !ok {
			return
		}
		fn, ok := call.Fun.(*ast.SelectorExpr)
		if !ok || (fn.Sel.Name != "Getenv" && fn.Sel.Name != "LookupEnv") {
			return
		}
		if pkg, ok := fn.X.(*ast.Ident); !ok || pkg.Name != "os" {
			return
		}
		file, _, _ := strings.Cut(key, ": ")
		dir := path.Dir(file)
		if reads[dir] == 0 {
			first[dir] = at
		}
		reads[dir]++
		total++
	})

	dirs := make([]string, 0, len(reads))
	for dir := range reads {
		dirs = append(dirs, dir)
	}
	sort.Strings(dirs)
	for _, dir := range dirs {
		if _, ok := envReaders[dir]; ok {
			continue
		}
		t.Errorf("%s reads the environment (%d call(s), the first at %s:%d), and is not a package that does.\n"+
			"Take the value as a parameter from a package that already reads it, or read it through "+
			"internal/platform/config, settings or credentials. If this package really must read it, "+
			"add it to envReaders with what it reads — and give the variable a line in .env.example.",
			dir, reads[dir], first[dir].Filename, first[dir].Line)
	}
	for dir := range envReaders {
		if reads[dir] == 0 {
			t.Errorf("envReaders names %q, which no longer reads the environment; delete the entry", dir)
		}
	}
	t.Logf("%d environment reads in %d packages", total, len(reads))
}
