/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package observability

import (
	"context"
	"fmt"
	"math"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
)

// The monitoring app's charts (frontends/modern/src/app/(admin)/monitoring) draw these, over time.
//
// Names cross the wire, never PromQL: the browser picks from this list and the
// query behind each name is the same one the health screen reads as a single
// number, so a line on a chart and the figure on the front page cannot mean two
// different things. A series that splits by a label (one line per external
// system) names that label in `by`.
type seriesSpec struct {
	query string
	by    string
}

var seriesQueries = map[string]seriesSpec{
	"rps":                  {query: rpsQuery},
	"error_rate":           {query: errorRateQuery},
	"p95":                  {query: p95Query},
	"requests_by_status":   {query: `sum by (http_response_status_code) (rate(http_server_request_duration_seconds_count{}[5m]))`, by: "http_response_status_code"},
	"external_error_rate":  {query: `sum by (system) (rate(external_request_duration_seconds_count{status="error"}[15m])) / clamp_min(sum by (system) (rate(external_request_duration_seconds_count{}[15m])), 0.001)`, by: "system"},
	"external_p95":         {query: `histogram_quantile(0.95, sum by (system, le) (rate(external_request_duration_seconds_bucket{}[15m])))`, by: "system"},
	"cpu":                  {query: `100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)`},
	"memory":               {query: `100 - (node_memory_MemAvailable_bytes{} / node_memory_MemTotal_bytes{} * 100)`},
	"disk":                 {query: `100 - (min(node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}) / min(node_filesystem_size_bytes{fstype!~"tmpfs|overlay"}) * 100)`},
	"postgres_connections": {query: `sum(pg_stat_activity_count{}) / clamp_min(max(pg_settings_max_connections{}), 1) * 100`},
}

// The windows a chart may ask for, each with the step that keeps a line at a
// few hundred points at most — enough to read, little enough to send.
var seriesRanges = map[string]struct{ span, step time.Duration }{
	"15m": {15 * time.Minute, 15 * time.Second},
	"1h":  {time.Hour, time.Minute},
	"6h":  {6 * time.Hour, 2 * time.Minute},
	"24h": {24 * time.Hour, 5 * time.Minute},
	"7d":  {7 * 24 * time.Hour, 30 * time.Minute},
}

// maxSeriesNames bounds one request: a dashboard asks for its handful at once.
const maxSeriesNames = 12

// Point is one sample: unix seconds and the value.
type Point [2]float64

// Line is one line on a chart. Label is the value of the spec's `by` label
// (an external system's name, a status code), empty for a single-line series.
type Line struct {
	Label  string  `json:"label"`
	Points []Point `json:"points"`
}

// Series is one named series over the window. Measured is false when
// Prometheus had nothing for it — no exporter, no traffic — which the chart
// says rather than drawing a flat zero.
type Series struct {
	Name     string `json:"name"`
	Measured bool   `json:"measured"`
	Lines    []Line `json:"lines"`
	Error    string `json:"error,omitempty"`
}

// SeriesAnswer is what GET /metrics/series returns.
type SeriesAnswer struct {
	Monitoring bool     `json:"monitoring"`
	Range      string   `json:"range"`
	Step       int64    `json:"step"`
	Series     []Series `json:"series"`
}

var errUnknownSeries = fmt.Errorf("unknown series or range")

// ReadSeries reads the named series over the window ending now. A name or range
// outside the lists is refused as a whole — the caller made a mistake — while a
// series Prometheus could not answer degrades alone, as the health screen does.
func ReadSeries(ctx context.Context, names []string, window string, now time.Time) (SeriesAnswer, error) {
	span, ok := seriesRanges[window]
	if !ok || len(names) == 0 || len(names) > maxSeriesNames {
		return SeriesAnswer{}, errUnknownSeries
	}
	for _, name := range names {
		if _, ok := seriesQueries[name]; !ok {
			return SeriesAnswer{}, errUnknownSeries
		}
	}
	answer := SeriesAnswer{Monitoring: prometheusURL() != "", Range: window, Step: int64(span.step / time.Second), Series: make([]Series, 0, len(names))}
	end := now.Truncate(span.step)
	start := end.Add(-span.span)
	for _, name := range names {
		series := Series{Name: name, Lines: []Line{}}
		if answer.Monitoring {
			lines, err := rangeQuery(ctx, seriesQueries[name], start, end, span.step)
			if err != nil {
				series.Error = "could not read"
			} else {
				series.Lines, series.Measured = lines, len(lines) > 0
			}
		}
		answer.Series = append(answer.Series, series)
	}
	return answer, nil
}

// rangeQuery is instantSample over a window: every series in the matrix, NaN
// and ±Inf dropped (a gap on the chart, not a zero).
func rangeQuery(ctx context.Context, spec seriesSpec, start, end time.Time, step time.Duration) ([]Line, error) {
	var payload struct {
		Status string `json:"status"`
		Data   struct {
			Result []struct {
				Metric map[string]string `json:"metric"`
				Values [][]any           `json:"values"`
			} `json:"result"`
		} `json:"data"`
	}
	scoped, err := scopeQuery(spec.query)
	if err != nil {
		return nil, err
	}
	query := url.Values{
		"query": {scoped},
		"start": {strconv.FormatInt(start.Unix(), 10)},
		"end":   {strconv.FormatInt(end.Unix(), 10)},
		"step":  {strconv.FormatInt(int64(step/time.Second), 10)},
	}
	if err := getJSON(ctx, prometheusURL()+"/api/v1/query_range?"+query.Encode(), &payload); err != nil {
		return nil, err
	}
	if payload.Status != "success" {
		return nil, fmt.Errorf("prometheus answered %q", payload.Status)
	}
	lines := make([]Line, 0, len(payload.Data.Result))
	for _, result := range payload.Data.Result {
		line := Line{Label: result.Metric[spec.by], Points: make([]Point, 0, len(result.Values))}
		for _, pair := range result.Values {
			if len(pair) < 2 {
				continue
			}
			at, okAt := pair[0].(float64)
			text, okText := pair[1].(string)
			if !okAt || !okText {
				continue
			}
			value, err := strconv.ParseFloat(text, 64)
			if err != nil || math.IsNaN(value) || math.IsInf(value, 0) {
				continue
			}
			line.Points = append(line.Points, Point{at, value})
		}
		if len(line.Points) > 0 {
			lines = append(lines, line)
		}
	}
	sort.Slice(lines, func(i, j int) bool { return lines[i].Label < lines[j].Label })
	return lines, nil
}

// splitNames reads ?names=a,b,c.
func splitNames(raw string) []string {
	var names []string
	for _, name := range strings.Split(raw, ",") {
		if name = strings.TrimSpace(name); name != "" {
			names = append(names, name)
		}
	}
	return names
}
