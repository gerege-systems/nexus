package nexus

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

// A console app's route asks for a capability of its own: none signed in is
// 401, a role without it 403, a role with it passes.
func TestRequireConsoleCapability(t *testing.T) {
	gate := RequireConsoleCapability("support.act")(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	}))
	call := func(op *ConsoleOperator) int {
		req := httptest.NewRequest(http.MethodPost, "/answer", nil)
		if op != nil {
			req = req.WithContext(WithConsoleOperator(req.Context(), *op))
		}
		rec := httptest.NewRecorder()
		gate.ServeHTTP(rec, req)
		return rec.Code
	}
	support := NewConsoleOperator("op-1", "s@example.test", "S", "support", func(c string) bool { return c == "support.act" })
	auditor := NewConsoleOperator("op-2", "a@example.test", "A", "auditor", func(string) bool { return false })
	if got := call(nil); got != http.StatusUnauthorized {
		t.Fatalf("no operator: %d, want 401", got)
	}
	if got := call(&auditor); got != http.StatusForbidden {
		t.Fatalf("an auditor: %d, want 403", got)
	}
	if got := call(&support); got != http.StatusNoContent {
		t.Fatalf("support: %d, want it through", got)
	}
	if (ConsoleOperator{}).May("support.act") {
		t.Fatal("an operator nobody built may do something")
	}
}
