/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/cache/memo"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// ownSessionsRouter serves the three self-service routes on the API's own
// role, with userID already resolved — the middleware in front is not what is
// under test.
func ownSessionsRouter(t *testing.T, userID string) http.Handler {
	t.Helper()
	app := testutil.AppPool(t)
	h := auth.New(auth.Deps{
		DB:        app,
		Sessions:  auth.NewSessionStore(app, time.Hour),
		Suspended: memo.New[bool](auth.SuspendedTTL),
	})
	r := chi.NewRouter()
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			next.ServeHTTP(w, req.WithContext(auth.WithUserContext(req.Context(), auth.UserClaims{UserID: userID})))
		})
	})
	h.Routes(r)
	return r
}

func ownRequest(t *testing.T, router http.Handler, method, path, token string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(""))
	if token != "" {
		req.AddCookie(&http.Cookie{Name: auth.SessionCookieName, Value: token})
	}
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

type ownList struct {
	Sessions     []auth.OwnSession     `json:"sessions"`
	DeviceGrants []auth.OwnDeviceGrant `json:"device_grants"`
}

func readOwnList(t *testing.T, router http.Handler, token string) ownList {
	t.Helper()
	res := ownRequest(t, router, http.MethodGet, "/profile/sessions", token)
	if res.Code != http.StatusOK {
		t.Fatalf("list: %d %s", res.Code, res.Body.String())
	}
	if strings.Contains(res.Body.String(), "token_hash") {
		t.Fatalf("the list carries a digest: %s", res.Body.String())
	}
	var out ownList
	if err := json.Unmarshal(res.Body.Bytes(), &out); err != nil {
		t.Fatalf("%v: %s", err, res.Body.String())
	}
	return out
}

func sessionIDOf(t *testing.T, pool *pgxpool.Pool, token string) string {
	t.Helper()
	var id string
	if err := pool.QueryRow(context.Background(),
		`SELECT id::text FROM workspace.sessions WHERE token_hash = $1`, auth.HashSessionToken(token)).Scan(&id); err != nil {
		t.Fatal(err)
	}
	return id
}

// The list is the caller's own open sessions with the current one marked;
// another person's session answers 404 and survives; ending the current one
// clears the cookie.
func TestAPersonListsAndEndsTheirOwnSessions(t *testing.T) {
	pool := testutil.DB(t)
	ctx := context.Background()
	userID, tenantID := seedMember(t, pool)
	otherID := seedPerson(t, pool)
	store := auth.NewSessionStore(pool, time.Hour)

	current, _, err := store.Create(ctx, userID, tenantID, "eid", "this-browser", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	elsewhere, _, err := store.Create(ctx, userID, "", "password", "that-laptop", "10.0.0.2")
	if err != nil {
		t.Fatal(err)
	}
	ended, _, err := store.Create(ctx, userID, "", "password", "gone", "10.0.0.3")
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Revoke(ctx, ended); err != nil {
		t.Fatal(err)
	}
	someoneElses, _, err := store.Create(ctx, otherID, "", "password", "theirs", "10.0.0.4")
	if err != nil {
		t.Fatal(err)
	}

	router := ownSessionsRouter(t, userID)
	list := readOwnList(t, router, current)
	if len(list.Sessions) != 2 {
		t.Fatalf("sessions = %+v, want the two open ones", list.Sessions)
	}
	currentID, elsewhereID := sessionIDOf(t, pool, current), sessionIDOf(t, pool, elsewhere)
	for _, s := range list.Sessions {
		switch s.ID {
		case currentID:
			if !s.Current || s.TenantName == "" || s.UserAgent != "this-browser" {
				t.Errorf("the current session reads %+v", s)
			}
		case elsewhereID:
			if s.Current || s.TenantName != "" || s.IPAddress != "10.0.0.2" {
				t.Errorf("the other session reads %+v", s)
			}
		default:
			t.Errorf("a session that is not open, or not theirs, is listed: %+v", s)
		}
	}

	// Somebody else's session, an unknown id and one that is not a uuid: 404.
	for _, id := range []string{sessionIDOf(t, pool, someoneElses), "00000000-0000-0000-0000-000000000000", "not-a-uuid"} {
		if res := ownRequest(t, router, http.MethodPost, "/profile/sessions/"+id+"/revoke", current); res.Code != http.StatusNotFound {
			t.Fatalf("revoking %s answered %d, want 404", id, res.Code)
		}
	}
	if claims, err := store.Resolve(ctx, someoneElses); err != nil || claims.UserID != otherID {
		t.Fatalf("another person's session did not survive: %v", err)
	}

	res := ownRequest(t, router, http.MethodPost, "/profile/sessions/"+elsewhereID+"/revoke", current)
	if res.Code != http.StatusOK || strings.Contains(res.Body.String(), `"current":true`) || len(res.Result().Cookies()) != 0 {
		t.Fatalf("revoking another of their sessions: %d %s", res.Code, res.Body.String())
	}
	if _, err := store.Resolve(ctx, elsewhere); err == nil {
		t.Fatal("the revoked session still resolves")
	}
	if res := ownRequest(t, router, http.MethodPost, "/profile/sessions/"+elsewhereID+"/revoke", current); res.Code != http.StatusNotFound {
		t.Fatalf("revoking it twice answered %d, want 404", res.Code)
	}

	res = ownRequest(t, router, http.MethodPost, "/profile/sessions/"+currentID+"/revoke", current)
	if res.Code != http.StatusOK || !strings.Contains(res.Body.String(), `"current":true`) {
		t.Fatalf("revoking the current session: %d %s", res.Code, res.Body.String())
	}
	cleared := false
	for _, c := range res.Result().Cookies() {
		if c.Name == auth.SessionCookieName && c.MaxAge < 0 {
			cleared = true
		}
	}
	if !cleared {
		t.Fatal("ending the current session left its cookie")
	}
	if _, err := store.Resolve(ctx, current); err == nil {
		t.Fatal("the current session still resolves after it was ended")
	}
}

// A device is listed by its live grant, never by a token or its digest;
// revoking it ends the whole family, and somebody else's answers 404.
func TestAPersonSignsOneOfTheirDevicesOut(t *testing.T) {
	pool := testutil.DB(t)
	ctx := context.Background()
	userID := seedPerson(t, pool)
	otherID := seedPerson(t, pool)
	store := auth.NewSessionStore(pool, time.Hour)
	token, _, err := store.Create(ctx, userID, "", "eid-app", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}

	issuer := secondFactorHandlers(pool)
	signedIn := auth.WithUserContext(ctx, auth.UserClaims{UserID: userID})
	res := call(t, issuer.HandleDeviceGrantIssue, signedIn, token, `{"device_name":"Test iPhone"}`)
	if res.Code != http.StatusCreated {
		t.Fatalf("issue: %d %s", res.Code, res.Body.String())
	}
	first := decodeGrant(t, res.Body.Bytes()).RefreshToken
	// One exchange, so the family holds a spent grant and its live successor.
	refreshed := call(t, issuer.HandleDeviceGrantRefresh, ctx, "", `{"refresh_token":"`+first+`"}`)
	if refreshed.Code != http.StatusOK {
		t.Fatalf("refresh: %d %s", refreshed.Code, refreshed.Body.String())
	}
	successor := decodeGrant(t, refreshed.Body.Bytes()).RefreshToken

	// Somebody else's device, for the 404.
	var theirs string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.device_grants (family_id, user_id, token_hash, device_name, auth_method, family_started_at, expires_at)
		 VALUES (gen_random_uuid(), $1::uuid, encode(sha256(gen_random_uuid()::text::bytea), 'hex'),
		         'Their phone', 'eid-app', NOW(), NOW() + interval '1 day')
		 RETURNING id::text`, otherID).Scan(&theirs); err != nil {
		t.Fatal(err)
	}

	router := ownSessionsRouter(t, userID)
	list := readOwnList(t, router, token)
	if len(list.DeviceGrants) != 1 || list.DeviceGrants[0].DeviceName != "Test iPhone" {
		t.Fatalf("devices = %+v, want the one live grant", list.DeviceGrants)
	}
	if body := ownRequest(t, router, http.MethodGet, "/profile/sessions", token).Body.String(); strings.Contains(body, first) || strings.Contains(body, successor) {
		t.Fatal("the list carries a refresh token")
	}

	for _, id := range []string{theirs, "not-a-uuid"} {
		if res := ownRequest(t, router, http.MethodPost, "/profile/device-grants/"+id+"/revoke", token); res.Code != http.StatusNotFound {
			t.Fatalf("revoking %s answered %d, want 404", id, res.Code)
		}
	}
	var theirsRevoked bool
	if err := pool.QueryRow(ctx, `SELECT revoked_at IS NOT NULL FROM registry.device_grants WHERE id = $1`, theirs).Scan(&theirsRevoked); err != nil || theirsRevoked {
		t.Fatalf("another person's device was signed out (%v)", err)
	}

	if res := ownRequest(t, router, http.MethodPost, "/profile/device-grants/"+list.DeviceGrants[0].ID+"/revoke", token); res.Code != http.StatusNoContent {
		t.Fatalf("revoke: %d %s", res.Code, res.Body.String())
	}
	var live int
	if err := pool.QueryRow(ctx,
		`SELECT count(*) FROM registry.device_grants WHERE user_id = $1 AND revoked_at IS NULL`, userID).Scan(&live); err != nil || live != 0 {
		t.Fatalf("%d grants of the family are still live (%v)", live, err)
	}
	if again := call(t, issuer.HandleDeviceGrantRefresh, ctx, "", `{"refresh_token":"`+successor+`"}`); again.Code != http.StatusUnauthorized {
		t.Fatalf("the revoked device still refreshes: %d", again.Code)
	}
	if left := readOwnList(t, router, token); len(left.DeviceGrants) != 0 {
		t.Fatalf("a revoked device is still listed: %+v", left.DeviceGrants)
	}
}
