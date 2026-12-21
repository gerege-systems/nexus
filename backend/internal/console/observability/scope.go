package observability

import (
	"fmt"
	"os"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
)

// Scoping the console's queries.
//
// The queries in this package aggregate without naming a job: `sum(rate(
// http_server_request_duration_seconds_count{}[5m]))` is this deployment's
// traffic only while this deployment is all its Prometheus scrapes. On a
// Prometheus shared with other deployments (core-prod's obs, 2026-12-21) the
// same query adds their traffic to ours, and the console would show it as its
// own. PROMETHEUS_SELECTOR names our series (`job="geregeapp"`) and is added to
// every metric selector; PROMETHEUS_HOST_SELECTOR does the same for the host
// and datastore exporters, which other jobs scrape. Empty is today's behaviour.
//
// The rule the injection relies on, held by the tests: every metric in every
// query is written with braces, `name{}` when it has no matchers of its own, so
// each `{` outside a quoted value opens exactly one metric's matcher list.

// hostMetricPrefixes are the exporters that report the machine and the
// datastores rather than this backend.
var hostMetricPrefixes = []string{"node_", "pg_", "redis_"}

// selectors answers the two matcher lists, or why the console must not ask.
func selectors() (app, host string, err error) {
	app, err = selector(settings.PrometheusSelector)
	if err != nil {
		return "", "", err
	}
	host, err = selector(settings.PrometheusHostSelector)
	if err != nil {
		return "", "", err
	}
	if host == "" {
		host = app
	}
	return app, host, nil
}

// selector fails closed: a value that was set but does not validate is not
// "no scoping" — settings.Get falls back to the empty default for it, and an
// unscoped query on a shared Prometheus is exactly what the setting exists to
// prevent.
func selector(key string) (string, error) {
	value := strings.TrimSpace(settings.Get(key))
	if value != "" {
		return value, nil
	}
	if spec, ok := settings.Lookup(key); ok && spec.Env != "" {
		if raw := strings.TrimSpace(os.Getenv(spec.Env)); raw != "" {
			return "", fmt.Errorf("%s is set but is not a list of label matchers: %w", spec.Env, settings.LabelMatchers(raw))
		}
	}
	return "", nil
}

// scopeQuery adds the configured selectors to every metric selector in query.
func scopeQuery(query string) (string, error) {
	app, host, err := selectors()
	if err != nil {
		return "", err
	}
	return injectSelectors(query, app, host)
}

// injectSelectors is scopeQuery without the settings, for the tests.
func injectSelectors(query, app, host string) (string, error) {
	if app == "" && host == "" {
		return query, nil
	}
	var out strings.Builder
	quoted, escaped := false, false
	for i := 0; i < len(query); i++ {
		c := query[i]
		out.WriteByte(c)
		switch {
		case escaped:
			escaped = false
			continue
		case quoted && c == '\\':
			escaped = true
			continue
		case c == '"':
			quoted = !quoted
			continue
		case quoted || c != '{':
			continue
		}
		name := metricBefore(query, i)
		if name == "" {
			return "", fmt.Errorf("a matcher list with no metric name at offset %d", i)
		}
		sel := app
		for _, prefix := range hostMetricPrefixes {
			if strings.HasPrefix(name, prefix) {
				sel = host
			}
		}
		if sel == "" {
			continue
		}
		out.WriteString(sel)
		if i+1 < len(query) && query[i+1] != '}' {
			out.WriteByte(',')
		}
	}
	return out.String(), nil
}

// metricBefore is the identifier that ends where the brace at i begins.
func metricBefore(query string, i int) string {
	end := i
	for i > 0 && isMetricChar(query[i-1]) {
		i--
	}
	return query[i:end]
}

func isMetricChar(c byte) bool {
	return c == '_' || c == ':' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
}
