package telemetry_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/telemetry"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/prometheus/client_golang/prometheus"
	dto "github.com/prometheus/client_model/go"
)

// The names, types and label names that the alert rules, Grafana dashboards,
// docs and the operator console query. A rename here blanks them with nothing
// else failing.
func TestReferencedMetricsAreExported(t *testing.T) {
	telemetry.MetricsMiddleware(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {})).
		ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
	telemetry.RecordLogin(telemetry.LoginPassword, true)
	telemetry.RecordControlPlaneLogin("success")
	telemetry.RecordDocumentSigned("EID", true)
	telemetry.RecordAIRequest("chat")
	telemetry.RecordLoadShed()
	_ = telemetry.ObserveExternal(context.Background(), telemetry.SystemEID, "unit_test",
		func(context.Context) error { return nil })
	pool, err := pgxpool.New(context.Background(), "postgres://u:p@127.0.0.1:1/db")
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	telemetry.RegisterPoolCollector(pool)

	want := map[string]struct {
		typ    dto.MetricType
		labels []string
	}{
		"http_server_request_duration_seconds":   {dto.MetricType_HISTOGRAM, []string{"http_request_method", "http_response_status_code", "http_route"}},
		"external_request_duration_seconds":      {dto.MetricType_HISTOGRAM, []string{"operation", "status", "system"}},
		"logins_total":                           {dto.MetricType_COUNTER, []string{"method", "result"}},
		"cp_login_attempts_total":                {dto.MetricType_COUNTER, []string{"result"}},
		"documents_signed_total":                 {dto.MetricType_COUNTER, []string{"rail", "result"}},
		"ai_requests_total":                      {dto.MetricType_COUNTER, []string{"kind"}},
		"resilience_load_shed_total":             {dto.MetricType_COUNTER, nil},
		"resilience_in_flight_requests":          {dto.MetricType_GAUGE, nil},
		"pgxpool_acquired_conns":                 {dto.MetricType_GAUGE, nil},
		"pgxpool_idle_conns":                     {dto.MetricType_GAUGE, nil},
		"pgxpool_total_conns":                    {dto.MetricType_GAUGE, nil},
		"pgxpool_max_conns":                      {dto.MetricType_GAUGE, nil},
		"pgxpool_empty_acquire_total":            {dto.MetricType_COUNTER, nil},
		"pgxpool_acquire_duration_seconds_total": {dto.MetricType_COUNTER, nil},
		"go_goroutines":                          {dto.MetricType_GAUGE, nil},
		"process_start_time_seconds":             {dto.MetricType_GAUGE, nil},
	}

	families, err := prometheus.DefaultGatherer.Gather()
	if err != nil {
		t.Fatal(err)
	}
	for _, family := range families {
		w, ok := want[family.GetName()]
		if !ok {
			continue
		}
		delete(want, family.GetName())
		if family.GetType() != w.typ {
			t.Errorf("%s is a %v, want %v", family.GetName(), family.GetType(), w.typ)
		}
		var got []string
		for _, pair := range family.GetMetric()[0].GetLabel() {
			got = append(got, pair.GetName())
		}
		if !slices.Equal(got, w.labels) {
			t.Errorf("%s has labels %v, want %v", family.GetName(), got, w.labels)
		}
	}
	for name := range want {
		t.Errorf("%s is not exported", name)
	}
}

func TestMetricsHandler(t *testing.T) {
	rec := httptest.NewRecorder()
	telemetry.MetricsHandler().ServeHTTP(rec, httptest.NewRequest("GET", "/metrics", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK for /metrics, got %d", rec.Code)
	}
}
