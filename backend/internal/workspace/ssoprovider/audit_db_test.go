/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ssoprovider

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// The provider hands a person's identity to other systems; who let which
// client in, which grants were withdrawn and which clients changed belong in
// the audit trail, not only in the process log.
func TestTheProviderWritesItsAuditTrail(t *testing.T) {
	f := newFixture(t)
	audit.UseDatabase(f.pool)
	t.Cleanup(func() { audit.UseDatabase(nil) })
	ctx := auth.WithUserContext(context.Background(), auth.UserClaims{UserID: f.userID, WorkspaceID: f.tenantID})

	// A consent, given at a launch.
	claims := auth.UserClaims{UserID: f.userID, WorkspaceID: f.tenantID}
	if _, _, err := f.provider.MintLaunchToken(ctx, claims, f.client.ClientID, []string{"profile"}, true); err != nil {
		t.Fatalf("launch: %v", err)
	}
	// A token revoked by its client.
	refresh := f.refreshTokenFor(t)
	req := httptest.NewRequest(http.MethodPost, "/oauth2/revoke", strings.NewReader(url.Values{
		"token": {refresh}, "client_id": {f.client.ClientID}, "client_secret": {f.secret},
	}.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	f.provider.HandleRevoke(httptest.NewRecorder(), req)

	// The registry an app manages clients through.
	registry := AsClientRegistry(f.provider)
	created, err := registry.CreateClient(ctx, f.tenantID, nexus.SSOClient{
		ClientID: "app_audit_" + NewIdentifier(8), ClientName: "Audited", ClientType: clientTypeConfidential,
		RedirectURIs: []string{"https://client.test/callback"}, GrantTypes: SupportedGrantTypes,
		Scopes: []string{"openid"},
	}, "sec_"+NewIdentifier(32), f.userID)
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	created.ClientName = "Audited, renamed"
	if _, err := registry.UpdateClient(ctx, f.tenantID, created); err != nil {
		t.Fatalf("update: %v", err)
	}
	if err := registry.RotateClientSecret(ctx, f.tenantID, created.ClientID, "sec_"+NewIdentifier(32)); err != nil {
		t.Fatalf("rotate: %v", err)
	}
	if _, err := registry.RevokeClientTokens(ctx, f.tenantID, created.ClientID); err != nil {
		t.Fatalf("revoke tokens: %v", err)
	}
	if err := registry.WithdrawConsent(ctx, f.tenantID, f.client.ClientID, f.userID); err != nil {
		t.Fatalf("withdraw: %v", err)
	}
	if err := registry.DeleteClient(ctx, f.tenantID, created.ClientID); err != nil {
		t.Fatalf("delete: %v", err)
	}

	rows, err := f.pool.Query(context.Background(),
		`SELECT action FROM workspace.audit_events WHERE tenant_id = $1::uuid AND action LIKE 'oauth2.%'`, f.tenantID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var actions []string
	for rows.Next() {
		var action string
		if err := rows.Scan(&action); err != nil {
			t.Fatal(err)
		}
		actions = append(actions, action)
	}
	for _, want := range []string{
		"oauth2.consent_granted", "oauth2.token_revoked", "oauth2.client_created", "oauth2.client_updated",
		"oauth2.client_secret_rotated", "oauth2.client_tokens_revoked", "oauth2.consent_withdrawn", "oauth2.client_deleted",
	} {
		if !slices.Contains(actions, want) {
			t.Errorf("no %s in the audit trail: %v", want, actions)
		}
	}
}
