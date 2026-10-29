/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The two things the console hands out — a mailed code and an impersonation
 * handover — redeemed here.
 *
 * They were beside the suspension tests while both were methods on one struct.
 * They are about credential_grants and operator_impersonations rather than
 * about suspension, and they travel with access_recovery.go.
 */

package access

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/memo"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/secrethash"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/emailverify"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/ssoprovider"
)

func recoveryServer(t *testing.T) (*Handlers, *pgxpool.Pool) {
	t.Helper()
	dsn := os.Getenv("AUTH_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set AUTH_TEST_DATABASE_URL to a migrated test database to run the recovery tests")
	}
	pool, err := pgxpool.New(context.Background(), dsn)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(pool.Close)
	sessions := auth.NewSessionStore(pool, time.Hour)
	// Redeeming either link makes a session, and making one asks whether the
	// organisation is closed first.
	authn := auth.New(auth.Deps{
		DB: pool, Sessions: sessions, Suspended: memo.New[bool](auth.SuspendedTTL),
	})
	return New(pool, nil, authn), pool
}

// tenantWithMember creates an organisation, somebody in it, and a live session.
func tenantWithMember(t *testing.T, pool *pgxpool.Pool) (tenantID, userID, token string) {
	t.Helper()
	ctx := context.Background()
	slug := fmt.Sprintf("recov-%d", time.Now().UnixNano())

	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`, slug).Scan(&tenantID); err != nil {
		t.Fatalf("create the organisation: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1::uuid`, tenantID)
	})

	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Member') RETURNING id::text`,
		slug+"@identity.invalid").Scan(&userID); err != nil {
		t.Fatalf("create the person: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1::uuid`, userID) })

	if _, err := pool.Exec(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)`, tenantID, userID); err != nil {
		t.Fatalf("add the membership: %v", err)
	}

	token, err := auth.NewSessionToken()
	if err != nil {
		t.Fatalf("mint a token: %v", err)
	}
	if _, err := pool.Exec(ctx,
		`INSERT INTO workspace.sessions (token_hash, user_id, tenant_id, expires_at)
		 VALUES ($1, $2::uuid, $3::uuid, NOW() + INTERVAL '1 hour')`,
		auth.HashSessionToken(token), userID, tenantID); err != nil {
		t.Fatalf("create the session: %v", err)
	}
	return tenantID, userID, token
}

// The invitation and reset code: the person's e-mail, the mailed code and a
// password. The right code works once and the account's sessions go with the
// password change; a wrong one leaves the grant live; an address with no grant
// reads exactly like a spent code.
func TestACredentialCodeWorksOnceAndEndsTheSessions(t *testing.T) {
	server, pool := recoveryServer(t)
	tenantID, userID, token := tenantWithMember(t, pool)
	ctx := context.Background()

	var email, verificationID, grantID string
	if err := pool.QueryRow(ctx, `SELECT email FROM registry.users WHERE id = $1::uuid`, userID).Scan(&email); err != nil {
		t.Fatalf("read the address: %v", err)
	}
	if err := pool.QueryRow(ctx,
		`INSERT INTO workspace.email_verifications (tenant_id, email, token_hash, expires_at, provider_request_id)
		 VALUES ($1::uuid, $2, $3, NOW() + INTERVAL '10 minutes', 'req_test') RETURNING id::text`,
		tenantID, email, secrethash.Hex(email)).Scan(&verificationID); err != nil {
		t.Fatalf("record the verification: %v", err)
	}
	grantToken, err := auth.NewSessionToken()
	if err != nil {
		t.Fatalf("mint a grant: %v", err)
	}
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.credential_grants (user_id, purpose, token_hash, expires_at, verification_id)
		 VALUES ($1::uuid, 'invite', $2, NOW() + INTERVAL '1 hour', $3::uuid) RETURNING id::text`,
		userID, secrethash.Hex(grantToken), verificationID).Scan(&grantID); err != nil {
		t.Fatalf("issue the grant: %v", err)
	}

	// The fake stands in for emailverify.Service.Check: 123456 is right, and
	// only for this grant's verification.
	var checked []string
	server.UseCodeChecker(func(_ context.Context, id, code string) error {
		checked = append(checked, id)
		if id == verificationID && code == "123456" {
			return nil
		}
		return emailverify.ErrWrongCode
	})

	redeem := func(email, code string) *httptest.ResponseRecorder {
		body, _ := json.Marshal(map[string]string{"email": email, "code": code, "password": "a good long password"})
		request := httptest.NewRequest(http.MethodPost, "/api/v1/auth/credential/redeem-code",
			strings.NewReader(string(body)))
		recorder := httptest.NewRecorder()
		server.HandleCredentialRedeemCode(recorder, request)
		return recorder
	}
	grantLive := func() bool {
		var live bool
		if err := pool.QueryRow(ctx,
			`SELECT redeemed_at IS NULL FROM registry.credential_grants WHERE id = $1::uuid`, grantID).Scan(&live); err != nil {
			t.Fatalf("read the grant: %v", err)
		}
		return live
	}

	// A wrong code is the person's mistake: 400, and the grant is still there
	// to be redeemed with the right one.
	if recorder := redeem(email, "000000"); recorder.Code != http.StatusBadRequest {
		t.Fatalf("a wrong code answered %d: %s", recorder.Code, recorder.Body.String())
	}
	if !grantLive() {
		t.Fatal("a wrong code spent the grant")
	}

	// The right code, with the address typed differently, sets the password.
	if recorder := redeem(strings.ToUpper(email), "123456"); recorder.Code != http.StatusOK {
		t.Fatalf("redeeming answered %d: %s", recorder.Code, recorder.Body.String())
	}
	if len(checked) != 2 || checked[1] != verificationID {
		t.Fatalf("the checker was asked about %v, want this grant's verification twice", checked)
	}
	if grantLive() {
		t.Fatal("the grant is still live after it was redeemed")
	}
	var passwordHash string
	var passwordSet bool
	if err := pool.QueryRow(ctx,
		`SELECT password_hash, password_set_at IS NOT NULL FROM registry.users WHERE id = $1::uuid`,
		userID).Scan(&passwordHash, &passwordSet); err != nil {
		t.Fatalf("read the account: %v", err)
	}
	if passwordHash == "x" || !passwordSet {
		t.Fatal("the password was not set")
	}
	// The session the account already had is gone: a password given to
	// somebody who was locked out is usually a password somebody else knew.
	if _, err := server.authn.Sessions().Resolve(ctx, token); err == nil {
		t.Fatal("a session survived the password being set")
	}

	// And the grant is spent: the same code again is refused without asking.
	if recorder := redeem(email, "123456"); recorder.Code != http.StatusGone {
		t.Fatalf("reusing the code answered %d, want 410", recorder.Code)
	}
	// An address with no grant reads exactly like a spent code.
	spent := redeem(email, "123456").Body.String()
	unknown := redeem("nobody-"+email, "123456")
	if unknown.Code != http.StatusGone || unknown.Body.String() != spent {
		t.Fatalf("an unknown address answered %d %q, want 410 %q", unknown.Code, unknown.Body.String(), spent)
	}
	if len(checked) != 2 {
		t.Fatalf("the checker was asked %d times, want no check without a live grant", len(checked))
	}
}

// The impersonation handover: one use, a session that ends when the visit
// does, and claims that say whose it really is.
func TestAnImpersonationHandoverProducesAMarkedSession(t *testing.T) {
	server, pool := recoveryServer(t)
	tenantID, userID, _ := tenantWithMember(t, pool)
	ctx := context.Background()

	var operatorID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO operator.operator_accounts (email, name, role, password_hash)
		 VALUES ($1, 'Operator', 'support', 'x') RETURNING id::text`,
		fmt.Sprintf("imp-%d@controlplane.test", time.Now().UnixNano())).Scan(&operatorID); err != nil {
		t.Fatalf("create the operator: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM operator.operator_accounts WHERE id=$1::uuid`, operatorID)
	})

	handover, err := auth.NewSessionToken()
	if err != nil {
		t.Fatalf("mint a handover: %v", err)
	}
	if _, err := pool.Exec(ctx,
		`INSERT INTO registry.operator_impersonations
		     (operator_id, operator_email, tenant_id, user_id, reason,
		      handover_hash, handover_expires_at, ends_at)
		 VALUES ($1::uuid, 'operator@example.mn', $2::uuid, $3::uuid, 'a support call',
		         $4, NOW() + INTERVAL '1 minute', NOW() + INTERVAL '30 minutes')`,
		operatorID, tenantID, userID, secrethash.Hex(handover)); err != nil {
		t.Fatalf("record the impersonation: %v", err)
	}

	redeem := func() *httptest.ResponseRecorder {
		body, _ := json.Marshal(map[string]string{"token": handover})
		request := httptest.NewRequest(http.MethodPost, "/api/v1/auth/impersonation/redeem",
			strings.NewReader(string(body)))
		recorder := httptest.NewRecorder()
		server.HandleImpersonationRedeem(recorder, request)
		return recorder
	}

	recorder := redeem()
	if recorder.Code != http.StatusOK {
		t.Fatalf("the handover answered %d: %s", recorder.Code, recorder.Body.String())
	}

	var sessionToken string
	for _, cookie := range recorder.Result().Cookies() {
		if cookie.Name == auth.SessionCookieName {
			sessionToken = cookie.Value
		}
	}
	if sessionToken == "" {
		t.Fatal("no session cookie was set")
	}

	claims, err := server.authn.Sessions().Resolve(ctx, sessionToken)
	if err != nil {
		t.Fatalf("the borrowed session does not resolve: %v", err)
	}
	// The flag the banner is drawn from, and the mark every audit row written
	// from this session will carry.
	if !claims.Impersonated || claims.ImpersonatedBy != operatorID {
		t.Fatalf("the session does not know it is an impersonation: %+v", claims)
	}
	if claims.UserID != userID || claims.WorkspaceID != tenantID {
		t.Fatalf("the session is for the wrong person: %+v", claims)
	}

	// The organisation is told, in its own trail, that somebody came in.
	var started int
	if err := pool.QueryRow(ctx,
		`SELECT count(*) FROM workspace.audit_events
		  WHERE tenant_id = $1::uuid AND action = 'security.impersonation.started'`,
		tenantID).Scan(&started); err != nil {
		t.Fatalf("read the organisation's trail: %v", err)
	}
	if started != 1 {
		t.Fatalf("the organisation's trail has %d rows for the visit, want 1", started)
	}

	// A handover is worth one journey.
	if second := redeem(); second.Code != http.StatusGone {
		t.Fatalf("reusing the handover answered %d, want 410", second.Code)
	}
}

// A reset ends what the old password was carried into, OAuth2 tokens as well
// as sessions: a relying party's refresh chain is the same authority, and
// "sign out everywhere" already ends both (auth.RevokeAllForUser).
func TestACredentialLinkAlsoEndsTheOAuthTokens(t *testing.T) {
	server, pool := recoveryServer(t)
	tenantID, userID, _ := tenantWithMember(t, pool)
	ctx := context.Background()

	oauth := ssoprovider.NewStore(pool)
	client, err := oauth.CreateClient(ctx, &ssoprovider.Client{
		WorkspaceID: tenantID, ClientID: "app_rc_" + ssoprovider.NewIdentifier(8), ClientName: "Reset test",
		ClientType: "confidential", RedirectURIs: []string{"https://client.test/cb"},
		GrantTypes: ssoprovider.SupportedGrantTypes, Scopes: []string{"openid", "offline_access"},
	}, ssoprovider.HashSecret("sec_"+ssoprovider.NewIdentifier(16)), userID)
	if err != nil {
		t.Fatalf("create client: %v", err)
	}
	token, err := oauth.SaveToken(ctx, &ssoprovider.Token{
		TokenHash: ssoprovider.HashSecret(ssoprovider.NewIdentifier(32)), TokenType: "refresh",
		ClientID: client.ClientID, TenantID: tenantID, UserID: &userID,
		Scopes: []string{"openid", "offline_access"}, ExpiresAt: time.Now().Add(24 * time.Hour),
	})
	if err != nil {
		t.Fatalf("save token: %v", err)
	}

	var email, verificationID string
	if err := pool.QueryRow(ctx, `SELECT email FROM registry.users WHERE id = $1::uuid`, userID).Scan(&email); err != nil {
		t.Fatalf("read the address: %v", err)
	}
	if err := pool.QueryRow(ctx,
		`INSERT INTO workspace.email_verifications (tenant_id, email, token_hash, expires_at, provider_request_id)
		 VALUES ($1::uuid, $2, $3, NOW() + INTERVAL '10 minutes', 'req_oauth') RETURNING id::text`,
		tenantID, email, secrethash.Hex("oauth-"+email)).Scan(&verificationID); err != nil {
		t.Fatalf("record the verification: %v", err)
	}
	grant, _ := auth.NewSessionToken()
	if _, err := pool.Exec(ctx,
		`INSERT INTO registry.credential_grants (user_id, purpose, token_hash, expires_at, verification_id)
		 VALUES ($1::uuid, 'reset', $2, NOW() + INTERVAL '1 hour', $3::uuid)`,
		userID, secrethash.Hex(grant), verificationID); err != nil {
		t.Fatalf("issue the grant: %v", err)
	}
	server.UseCodeChecker(func(context.Context, string, string) error { return nil })
	body, _ := json.Marshal(map[string]string{"email": email, "code": "123456", "password": "a good long password"})
	recorder := httptest.NewRecorder()
	server.HandleCredentialRedeemCode(recorder, httptest.NewRequest(http.MethodPost, "/api/v1/auth/credential/redeem-code",
		strings.NewReader(string(body))))
	if recorder.Code != http.StatusOK {
		t.Fatalf("redeeming answered %d: %s", recorder.Code, recorder.Body.String())
	}
	var revoked bool
	if err := pool.QueryRow(ctx,
		`SELECT revoked_at IS NOT NULL FROM workspace.oauth2_tokens WHERE id = $1`, token.ID).Scan(&revoked); err != nil {
		t.Fatal(err)
	}
	if !revoked {
		t.Error("a refresh token survived the password reset")
	}
}
