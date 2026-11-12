package operator

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

// reached is a handler that answers 200 and records that it ran, so a test can
// tell "the gate refused" from "the gate let it through and the handler said
// no".
func reached(hit *bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		*hit = true
		w.WriteHeader(http.StatusOK)
	})
}

func TestHostGateAnswersOnTheConsolesHostnameOnly(t *testing.T) {
	// The hostname is the subject here; the address list (closed in production
	// when it is empty) has address_test.go.
	t.Setenv("ENVIRONMENT", "test")
	service := &Console{host: "cp.open.gerege.mn"}

	cases := []struct {
		name   string
		host   string
		status int
	}{
		{"the console's hostname", "cp.open.gerege.mn", http.StatusOK},
		{"with a port", "cp.open.gerege.mn:443", http.StatusOK},
		{"in capitals", "CP.Open.Gerege.MN", http.StatusOK},
		// The one that matters. The console and the platform are the same
		// process listening on the same socket, so without this gate every
		// /api/platform/v1 route would be served to anybody who found it on the public
		// hostname.
		{"the platform's hostname", "open.gerege.mn", http.StatusNotFound},
		{"a look-alike", "cp.open.gerege.mn.attacker.example", http.StatusNotFound},
		{"nothing at all", "", http.StatusNotFound},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			var hit bool
			request := httptest.NewRequest(http.MethodGet, "/api/platform/v1/tenants", nil)
			request.Host = c.host
			recorder := httptest.NewRecorder()

			service.HostGate(reached(&hit)).ServeHTTP(recorder, request)

			if recorder.Code != c.status {
				t.Fatalf("host %q answered %d, want %d", c.host, recorder.Code, c.status)
			}
			if hit != (c.status == http.StatusOK) {
				t.Fatalf("host %q reached the handler: %v", c.host, hit)
			}
		})
	}
}

// A deployment that never set CONTROL_PLANE_HOST has no console. The
// alternative reading of an unset value — "any hostname will do" — would put
// the console on the hostname every tenant already uses, which is the one place
// it must never be.
//
// Production is also what a deployment is when ENVIRONMENT is unset or names
// something unrecognised: forgetting the variable must not open the console.
func TestHostGateIsClosedInProductionWithoutAHostname(t *testing.T) {
	for _, environment := range []string{"production", "", "prod"} {
		t.Setenv("ENVIRONMENT", environment)
		service := &Console{host: ""}

		var hit bool
		request := httptest.NewRequest(http.MethodGet, "/api/platform/v1/tenants", nil)
		request.Host = "open.gerege.mn"
		recorder := httptest.NewRecorder()

		service.HostGate(reached(&hit)).ServeHTTP(recorder, request)

		if recorder.Code != http.StatusNotFound || hit {
			t.Fatalf("ENVIRONMENT=%q: an unconfigured production deployment served the console: %d", environment, recorder.Code)
		}
		if service.Enabled() {
			t.Fatalf("ENVIRONMENT=%q: Enabled reported a console that cannot be reached", environment)
		}
	}
}

func TestHostGateIsOpenInDevelopmentWithoutAHostname(t *testing.T) {
	t.Setenv("ENVIRONMENT", "development")
	service := &Console{host: ""}

	var hit bool
	request := httptest.NewRequest(http.MethodGet, "/api/platform/v1/tenants", nil)
	request.Host = "localhost:3000"
	recorder := httptest.NewRecorder()

	service.HostGate(reached(&hit)).ServeHTTP(recorder, request)

	if !hit {
		t.Fatalf("the console is unreachable on a development machine: %d", recorder.Code)
	}
}

func TestRequireCapabilityFollowsTheRoleTable(t *testing.T) {
	service := &Console{}
	guarded := service.RequireCapability(CapOperatorRead)

	cases := []struct {
		role   Role
		status int
	}{
		{RoleSuperadmin, http.StatusOK},
		{RoleOperator, http.StatusOK},
		{RoleAuditor, http.StatusOK},
		{RoleSupport, http.StatusForbidden},
		// A role nobody defined holds nothing. The failure mode being guarded
		// against is a `switch` with a default that lets an unknown value
		// through as though it were the most privileged one.
		{Role("root"), http.StatusForbidden},
	}

	for _, c := range cases {
		var hit bool
		request := httptest.NewRequest(http.MethodGet, "/api/platform/v1/operators", nil)
		request = request.WithContext(context.WithValue(request.Context(), sessionKey{},
			Session{Operator: Operator{ID: "1", Role: c.role}}))
		recorder := httptest.NewRecorder()

		guarded(reached(&hit)).ServeHTTP(recorder, request)

		if recorder.Code != c.status {
			t.Errorf("role %q answered %d, want %d", c.role, recorder.Code, c.status)
		}
	}
}

// Without a session at all — a route mounted outside RequireOperator by
// mistake — the capability check refuses rather than reading a zero Session as
// a role with no name and falling through.
func TestRequireCapabilityRefusesAnUnauthenticatedRequest(t *testing.T) {
	var hit bool
	recorder := httptest.NewRecorder()
	(&Console{}).RequireCapability(CapTenantRead)(reached(&hit)).
		ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/platform/v1/tenants", nil))

	if recorder.Code != http.StatusUnauthorized || hit {
		t.Fatalf("an unauthenticated request answered %d", recorder.Code)
	}
}

// The rule from §2.5, exercised: a write that answered successfully without an
// audit row does not reach the caller as a success.
func TestRequireAuditWithholdsAnUnrecordedWrite(t *testing.T) {
	service := &Console{}

	unrecorded := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Set-Cookie", "cp_session=leaked")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"done"}`))
	})

	recorder := httptest.NewRecorder()
	service.RequireAudit(unrecorded).ServeHTTP(recorder,
		httptest.NewRequest(http.MethodPost, "/api/platform/v1/tenants/x/suspend", nil))

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("an unrecorded write answered %d, want 500", recorder.Code)
	}
	if body := recorder.Body.String(); contains(body, "done") {
		t.Fatalf("the handler's body reached the caller: %s", body)
	}
	// The buffer is discarded whole, headers included — otherwise a handler
	// that set a session cookie would have handed one out for an action the
	// caller was told had failed.
	if recorder.Header().Get("Set-Cookie") != "" {
		t.Fatal("a header from the withheld response reached the caller")
	}
}

func TestRequireAuditReleasesARecordedWrite(t *testing.T) {
	service := &Console{}

	recorded := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// What Do stamps after it commits.
		if ticket := ticketFrom(r.Context()); ticket != nil {
			ticket.recorded = true
		}
		w.Header().Set("Set-Cookie", "cp_session=fresh")
		w.WriteHeader(http.StatusCreated)
		_, _ = w.Write([]byte(`{"status":"done"}`))
	})

	recorder := httptest.NewRecorder()
	service.RequireAudit(recorded).ServeHTTP(recorder,
		httptest.NewRequest(http.MethodPost, "/api/platform/v1/session", nil))

	if recorder.Code != http.StatusCreated {
		t.Fatalf("a recorded write answered %d, want 201", recorder.Code)
	}
	if !contains(recorder.Body.String(), "done") {
		t.Fatalf("the handler's body was lost: %s", recorder.Body.String())
	}
	// Sign-in depends on this: its Set-Cookie is written into the buffer.
	if recorder.Header().Get("Set-Cookie") != "cp_session=fresh" {
		t.Fatal("the response's cookie was lost in the buffer")
	}
}

// A refusal changed nothing, so there is nothing to record and nothing to
// withhold. Without this, every 400 and 401 from a console write would be
// rewritten into a 500 and the reason the caller was refused would be lost.
func TestRequireAuditLetsRefusalsThrough(t *testing.T) {
	service := &Console{}

	refusing := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"error":"nope"}`))
	})

	recorder := httptest.NewRecorder()
	service.RequireAudit(refusing).ServeHTTP(recorder,
		httptest.NewRequest(http.MethodPost, "/api/platform/v1/session", nil))

	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("a refusal answered %d, want 401", recorder.Code)
	}
	if !contains(recorder.Body.String(), "nope") {
		t.Fatalf("the refusal's reason was lost: %s", recorder.Body.String())
	}
}

func TestRequireAuditDoesNotBufferReads(t *testing.T) {
	service := &Console{}

	var hit bool
	recorder := httptest.NewRecorder()
	service.RequireAudit(reached(&hit)).ServeHTTP(recorder,
		httptest.NewRequest(http.MethodGet, "/api/platform/v1/tenants", nil))

	if !hit || recorder.Code != http.StatusOK {
		t.Fatalf("a read was interfered with: %d", recorder.Code)
	}
}

func contains(haystack, needle string) bool {
	for i := 0; i+len(needle) <= len(haystack); i++ {
		if haystack[i:i+len(needle)] == needle {
			return true
		}
	}
	return false
}
