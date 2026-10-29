package observability

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

// Only names from the list, and only the listed windows: PromQL never comes
// from the browser.
func TestSeriesRefusesWhatIsNotListed(t *testing.T) {
	now := time.Unix(1_700_000_000, 0)
	for _, c := range []struct {
		names  []string
		window string
	}{
		{[]string{"up"}, "1h"},
		{[]string{"rps"}, "2h"},
		{nil, "1h"},
		{[]string{"rps", `sum(rate(x[5m]))`}, "1h"},
	} {
		if _, err := ReadSeries(context.Background(), c.names, c.window, now); err == nil {
			t.Errorf("%v over %q was read", c.names, c.window)
		}
	}
}

func TestSeriesReadsAMatrixByLabelAndDropsNaN(t *testing.T) {
	var asked string
	prometheus := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/query_range" {
			t.Errorf("asked %s", r.URL.Path)
		}
		asked = r.URL.Query().Get("query")
		if r.URL.Query().Get("step") != "60" {
			t.Errorf("step %q, want 60 for 1h", r.URL.Query().Get("step"))
		}
		_, _ = w.Write([]byte(`{"status":"success","data":{"resultType":"matrix","result":[
		  {"metric":{"system":"esign"},"values":[[1699996400,"0.1"],[1699996460,"NaN"],[1699996520,"0.3"]]},
		  {"metric":{"system":"eid"},"values":[[1699996400,"0"]]}]}}`))
	}))
	defer prometheus.Close()
	t.Setenv("PROMETHEUS_URL", prometheus.URL)

	answer, err := ReadSeries(context.Background(), []string{"external_error_rate"}, "1h", time.Unix(1_700_000_000, 0))
	if err != nil {
		t.Fatal(err)
	}
	if asked != seriesQueries["external_error_rate"].query {
		t.Errorf("sent %q", asked)
	}
	got := answer.Series[0]
	if !answer.Monitoring || !got.Measured || len(got.Lines) != 2 {
		t.Fatalf("answer %+v", answer)
	}
	// Sorted by label; the NaN sample is a gap, not a zero.
	if got.Lines[0].Label != "eid" || got.Lines[1].Label != "esign" || len(got.Lines[1].Points) != 2 {
		t.Fatalf("lines %+v", got.Lines)
	}
}

// No Prometheus configured: an answer that says so, not an error.
func TestSeriesWithoutMonitoringSaysSo(t *testing.T) {
	t.Setenv("PROMETHEUS_URL", "")
	answer, err := ReadSeries(context.Background(), []string{"rps"}, "15m", time.Now())
	if err != nil || answer.Monitoring || answer.Series[0].Measured {
		t.Fatalf("answer %+v err %v", answer, err)
	}
}
