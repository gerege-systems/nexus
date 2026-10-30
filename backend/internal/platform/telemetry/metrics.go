/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The inbound HTTP metric, by the OpenTelemetry HTTP semantic conventions.
 */

package telemetry

import (
	"context"
	"net/http"
	"strconv"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
	"github.com/prometheus/client_golang/prometheus/promhttp"
	"go.opentelemetry.io/otel/trace"
)

// Every metric in this package is a client_golang collector on the default
// registry, which is what MetricsHandler serves next to client_golang's own
// `go_*` and `process_*` collectors.
//
// The names and labels are the ones the OpenTelemetry Prometheus exporter used
// to produce from the semantic-convention instruments — `http.server.request.duration`
// in seconds became `http_server_request_duration_seconds`, a counter `logins`
// became `logins_total` — written out here directly. Every alert rule,
// dashboard panel and console query reads these names; metrics_test.go pins
// them.

// httpServerDuration is the one metric a server has to have.
//
// There is deliberately no separate request *counter*. The histogram's `_count`
// series is the request count — same numbers, one instrument, and it is what
// the conventions say.
var httpServerDuration = promauto.NewHistogramVec(prometheus.HistogramOpts{
	Name: "http_server_request_duration_seconds",
	Help: "Duration of inbound HTTP requests",
	// The boundaries the HTTP semantic conventions recommend.
	Buckets: []float64{0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1, 2.5, 5, 7.5, 10},
}, []string{"http_request_method", "http_route", "http_response_status_code"})

// knownMethods is what may become an `http_request_method` label.
//
// Anything else is folded into `_OTHER`, which is what the conventions ask for
// and closes a hole: net/http accepts any token as a method, so a client could
// otherwise mint an unbounded number of time series by sending requests with
// invented verbs.
var knownMethods = map[string]bool{
	http.MethodGet: true, http.MethodHead: true, http.MethodPost: true,
	http.MethodPut: true, http.MethodPatch: true, http.MethodDelete: true,
	http.MethodConnect: true, http.MethodOptions: true, http.MethodTrace: true,
}

func requestMethod(method string) string {
	if knownMethods[method] {
		return method
	}
	return "_OTHER"
}

// routePattern is what a request is named by in metrics, logs and span names.
//
// Only routed patterns, never r.URL.Path: a path can carry a single-use token,
// and every 404 for a random URL would mint a new time series — unbounded
// cardinality that an unauthenticated client could drive.
func routePattern(r *http.Request) string {
	if rctx := chi.RouteContext(r.Context()); rctx != nil && rctx.RoutePattern() != "" {
		return rctx.RoutePattern()
	}
	return "unmatched"
}

// observe records into a histogram, attaching the trace as an exemplar when the
// context is inside a sampled span. That is how the slow point on a latency
// graph becomes a link to the trace that made it slow; the Grafana datasource
// looks for the `trace_id` exemplar label.
func observe(ctx context.Context, h prometheus.Observer, seconds float64) {
	if span := trace.SpanContextFromContext(ctx); span.IsSampled() {
		h.(prometheus.ExemplarObserver).ObserveWithExemplar(seconds, prometheus.Labels{
			"trace_id": span.TraceID().String(),
			"span_id":  span.SpanID().String(),
		})
		return
	}
	h.Observe(seconds)
}

// MetricsMiddleware records one observation per request.
func MetricsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		ww := middleware.NewWrapResponseWriter(w, r.ProtoMajor)

		next.ServeHTTP(ww, r)

		status := ww.Status()
		if status == 0 {
			status = http.StatusOK
		}
		observe(r.Context(), httpServerDuration.WithLabelValues(
			requestMethod(r.Method), routePattern(r), strconv.Itoa(status),
		), time.Since(start).Seconds())
	})
}

// MetricsHandler serves the exposition.
//
// OpenMetrics is enabled because exemplars are only ever sent in that format.
// Prometheus asks for it when started with `--enable-feature=exemplar-storage`
// and gets the ordinary text format otherwise; nothing breaks either way.
func MetricsHandler() http.Handler {
	return promhttp.HandlerFor(prometheus.DefaultGatherer, promhttp.HandlerOpts{
		EnableOpenMetrics: true,
	})
}
