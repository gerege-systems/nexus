package catalog

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	appcatalog "github.com/gerege-systems/nexus/backend/internal/platform/catalog"
)

// A sync on a deployment with no registry is refused in words the operator can
// read and stays out of the error log; any other failure is still a logged 500
// that says nothing about its cause.
func TestASyncWithNoRegistryIsARefusalNotAServerError(t *testing.T) {
	var logged bytes.Buffer
	previous := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(&logged, &slog.HandlerOptions{Level: slog.LevelError})))
	t.Cleanup(func() { slog.SetDefault(previous) })

	answer := func(err error) (int, string) {
		recorder := httptest.NewRecorder()
		failSync(recorder, err)
		var body struct {
			Error string `json:"error"`
		}
		if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
			t.Fatalf("the answer is not the error envelope: %v (%s)", err, recorder.Body)
		}
		return recorder.Code, body.Error
	}

	// 422: the status whose message the console shows as written, where a 409
	// is replaced by its general line about a conflict.
	code, message := answer(fmt.Errorf("sync: %w", appcatalog.ErrNoRegistry))
	if code != http.StatusUnprocessableEntity || message != noRegistry {
		t.Errorf("no registry answered %d %q, want 422 with the sentence the operator reads", code, message)
	}
	if logged.Len() != 0 {
		t.Errorf("no registry was logged as an error: %s", logged.String())
	}

	code, message = answer(errors.New("dial tcp 10.0.0.1:443: connection refused"))
	if code != http.StatusInternalServerError || message != operator.GenericFailure {
		t.Errorf("another failure answered %d %q", code, message)
	}
	if logged.Len() == 0 {
		t.Error("another failure was not logged")
	}
}
