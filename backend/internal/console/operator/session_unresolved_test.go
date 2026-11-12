package operator

import (
	"bytes"
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// What RequireOperator answers when the session does not resolve.
//
// An invalid session is refused and its cookie cleared, as before. A lookup
// that failed is neither: it used to be answered 401 with the cookie cleared,
// so a slow database signed the operator out in the middle of an incident —
// the one moment they need the console.

func closedPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	pool, err := pgxpool.New(context.Background(), "postgres://u:p@127.0.0.1:1/db")
	if err != nil {
		t.Fatal(err)
	}
	// Closed, so no connection is attempted and every query fails as the
	// pool's own failure rather than as "no such row".
	pool.Close()
	return pool
}

func TestRequireOperatorRefusesAnInvalidSessionAndClearsTheCookie(t *testing.T) {
	service := &Console{sessions: NewSessionStore(closedPool(t))}

	// An empty token is ErrSessionInvalid before the database is asked.
	var hit bool
	request := httptest.NewRequest(http.MethodGet, "/api/platform/v1/tenants", nil)
	request.AddCookie(&http.Cookie{Name: SessionCookieName, Value: ""})
	recorder := httptest.NewRecorder()

	service.RequireOperator(reached(&hit)).ServeHTTP(recorder, request)

	if recorder.Code != http.StatusUnauthorized || hit {
		t.Fatalf("an invalid session answered %d, reached the handler: %v", recorder.Code, hit)
	}
	if got := strings.TrimSpace(recorder.Body.String()); got != `{"error":"unauthorized"}` {
		t.Fatalf("the 401 body changed: %s", got)
	}
	if cookies := recorder.Result().Cookies(); len(cookies) != 1 || cookies[0].Name != SessionCookieName || cookies[0].MaxAge >= 0 {
		t.Fatalf("an invalid session's cookie was not cleared: %v", cookies)
	}
}

func TestRequireOperatorAnswers503WhenTheSessionCannotBeLookedUp(t *testing.T) {
	var logged bytes.Buffer
	previous := slog.Default()
	slog.SetDefault(slog.New(slog.NewJSONHandler(&logged, nil)))
	t.Cleanup(func() { slog.SetDefault(previous) })

	service := &Console{sessions: NewSessionStore(closedPool(t))}

	var hit bool
	request := httptest.NewRequest(http.MethodGet, "/api/platform/v1/tenants", nil)
	request.AddCookie(&http.Cookie{Name: SessionCookieName, Value: "not-a-real-token"})
	recorder := httptest.NewRecorder()

	service.RequireOperator(reached(&hit)).ServeHTTP(recorder, request)

	if recorder.Code != http.StatusServiceUnavailable || hit {
		t.Fatalf("a failed lookup answered %d, reached the handler: %v; want 503 and not reached", recorder.Code, hit)
	}
	if len(recorder.Result().Cookies()) != 0 {
		t.Fatal("the cookie was cleared; the session may be perfectly good")
	}
	if strings.Count(logged.String(), "could not resolve the operator session") != 1 {
		t.Fatalf("want the cause logged once: %s", &logged)
	}
	if strings.Contains(logged.String(), "not-a-real-token") {
		t.Fatalf("the session token was logged: %s", &logged)
	}
}
