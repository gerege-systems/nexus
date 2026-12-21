package observability

import (
	"fmt"
	"regexp"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
)

// allQueries is every PromQL this package sends.
func allQueries() map[string]string {
	queries := map[string]string{
		"rps":           rpsQuery,
		"error_rate":    errorRateQuery,
		"p95":           p95Query,
		"external_rate": fmt.Sprintf(externalErrorRateQuery, "eid", "eid"),
		"external_p95":  fmt.Sprintf(externalP95Query, "eid"),
	}
	for name, spec := range seriesQueries {
		queries["series:"+name] = spec.query
	}
	for _, gauge := range infraGauges {
		queries["gauge:"+gauge.name] = gauge.query
	}
	return queries
}

// metricName matches the identifiers these queries use for metrics; functions
// and keywords (sum, rate, by, le, …) never carry these prefixes.
var metricName = regexp.MustCompile(`\b(?:http_server|external_request|node|pg|redis)_[a-zA-Z0-9_:]*`)

// TestEveryMetricHasBraces is the rule the injection relies on: a metric
// written without braces would escape the selector and read every deployment.
func TestEveryMetricHasBraces(t *testing.T) {
	for name, query := range allQueries() {
		for _, loc := range metricName.FindAllStringIndex(query, -1) {
			if loc[1] >= len(query) || query[loc[1]] != '{' {
				t.Errorf("%s: %q is not followed by {", name, query[loc[0]:loc[1]])
			}
		}
	}
}

func TestInjectSelectorsScopesEveryMetric(t *testing.T) {
	for name, query := range allQueries() {
		scoped, err := injectSelectors(query, `job="geregeapp"`, `instance="10.131.0.20"`)
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		for _, loc := range metricName.FindAllStringIndex(scoped, -1) {
			metric := scoped[loc[0]:loc[1]]
			rest := scoped[loc[1]:]
			want := `{job="geregeapp"`
			if strings.HasPrefix(metric, "node_") || strings.HasPrefix(metric, "pg_") || strings.HasPrefix(metric, "redis_") {
				want = `{instance="10.131.0.20"`
			}
			if !strings.HasPrefix(rest, want) {
				t.Errorf("%s: %s is not scoped: %s", name, metric, scoped)
			}
		}
	}
}

func TestInjectSelectorsShapes(t *testing.T) {
	cases := []struct{ in, app, host, want string }{
		{`sum(rate(http_server_request_duration_seconds_count{}[5m]))`, `job="a"`, "",
			`sum(rate(http_server_request_duration_seconds_count{job="a"}[5m]))`},
		{`x_total{code=~"5.."}`, `job="a",env!="dev"`, "",
			`x_total{job="a",env!="dev",code=~"5.."}`},
		{`node_load1{} / http_server_x{}`, `job="a"`, `instance="h"`,
			`node_load1{instance="h"} / http_server_x{job="a"}`},
		// A brace inside a quoted value is not a matcher list.
		{`x_total{path="/a{b}"}`, `job="a"`, "", `x_total{job="a",path="/a{b}"}`},
		// Empty selectors: unchanged.
		{`x_total{}`, "", "", `x_total{}`},
	}
	for _, c := range cases {
		got, err := injectSelectors(c.in, c.app, c.host)
		if err != nil {
			t.Fatalf("%s: %v", c.in, err)
		}
		if got != c.want {
			t.Errorf("injectSelectors(%s)\n got %s\nwant %s", c.in, got, c.want)
		}
	}
	if _, err := injectSelectors(`{job="x"}`, `job="a"`, ""); err == nil {
		t.Error("a nameless matcher list was accepted")
	}
}

func TestSelectorFailsClosed(t *testing.T) {
	t.Setenv("PROMETHEUS_SELECTOR", `job="a"} or vector(1) #`)
	if _, err := scopeQuery(rpsQuery); err == nil {
		t.Fatal("an invalid PROMETHEUS_SELECTOR let an unscoped query through")
	}
	t.Setenv("PROMETHEUS_SELECTOR", `job="geregeapp"`)
	t.Setenv("PROMETHEUS_HOST_SELECTOR", "")
	got, err := scopeQuery(`node_load1{}`)
	if err != nil || got != `node_load1{job="geregeapp"}` {
		t.Fatalf("host selector should fall back to the app one: %q, %v", got, err)
	}
	if settings.LabelMatchers(`job="a",x=~"b,c"`) != nil {
		t.Error("a comma inside a quoted value was split")
	}
}
