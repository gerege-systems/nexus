/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ssoprovider

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
)

func TestALaunchTokenAsksForConsentThenIsAShortLivedIDTokenForTheClient(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	claims := auth.UserClaims{UserID: f.userID, WorkspaceID: f.tenantID}

	_, grant, err := f.provider.MintLaunchToken(ctx, claims, f.client.ClientID, []string{"profile"}, false)
	if !errors.Is(err, ErrConsentRequired) {
		t.Fatalf("err = %v, want consent required before anything was granted", err)
	}
	if grant.ClientName != f.client.ClientName || len(grant.Scopes) != 2 {
		t.Fatalf("grant = %+v, want the client's name and openid+profile to show", grant)
	}

	token, _, err := f.provider.MintLaunchToken(ctx, claims, f.client.ClientID, []string{"profile"}, true)
	if err != nil {
		t.Fatalf("approved launch: %v", err)
	}
	got, err := f.provider.verifyOwnIDToken(ctx, token)
	if err != nil {
		t.Fatalf("the launch token must verify against this provider's keys: %v", err)
	}
	if got["aud"] != f.client.ClientID || got["sub"] != f.userID || got["name"] != "OAuth Tester" {
		t.Errorf("claims = %v", got)
	}
	if exp := int64(got["exp"].(float64)); exp > time.Now().Add(launchTokenTTL+time.Minute).Unix() {
		t.Errorf("exp = %d, want minutes, not the hour an id_token gets", exp)
	}

	// Consent recorded: the next launch needs no approve.
	if _, _, err := f.provider.MintLaunchToken(ctx, claims, f.client.ClientID, []string{"profile"}, false); err != nil {
		t.Fatalf("second launch: %v", err)
	}
}

func TestALaunchIsRefusedForUnregisteredScopesAndImpersonation(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	claims := auth.UserClaims{UserID: f.userID, WorkspaceID: f.tenantID}

	if _, _, err := f.provider.MintLaunchToken(ctx, claims, f.client.ClientID, []string{"roles"}, true); !errors.Is(err, ErrLaunchRefused) {
		t.Errorf("unregistered scope: err = %v", err)
	}
	if _, _, err := f.provider.MintLaunchToken(ctx, claims, "app_nobody", nil, true); !errors.Is(err, ErrLaunchRefused) {
		t.Errorf("unknown client: err = %v", err)
	}
	claims.Impersonated = true
	if _, _, err := f.provider.MintLaunchToken(ctx, claims, f.client.ClientID, nil, true); !errors.Is(err, ErrLaunchRefused) {
		t.Errorf("impersonated: err = %v", err)
	}
}
