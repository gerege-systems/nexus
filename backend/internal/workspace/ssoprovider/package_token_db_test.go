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

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
)

// The token the package proxy attaches: an id_token for the app's id, verifiable
// against this provider's keys, carrying who eID proved the person to be.
func TestAPackageTokenIsForTheAppAndNamesTheCitizen(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	claims := auth.UserClaims{UserID: f.userID, WorkspaceID: f.tenantID}

	token, err := f.provider.MintPackageToken(ctx, claims, "mn.contract.app")
	if err != nil {
		t.Fatal(err)
	}
	got, err := f.provider.verifyOwnIDToken(ctx, token)
	if err != nil {
		t.Fatalf("the token must verify against this provider's keys: %v", err)
	}
	if got["aud"] != "mn.contract.app" || got["sub"] != f.userID || got["tenant_id"] != f.tenantID {
		t.Errorf("claims = %v", got)
	}
	if _, has := got["eid_reg_number"]; has {
		t.Error("an account eID never proved carries a register number")
	}

	if _, err := f.pool.Exec(ctx, `INSERT INTO registry.user_eid_identities
		(user_id, person_etsi, reg_number, given_name, surname, claims)
		VALUES ($1::uuid, 'PNOMN-test-'||$1::text, 'уу12345678', 'Бат', 'Дорж', '{}'::jsonb)`, f.userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = f.pool.Exec(ctx, `DELETE FROM registry.user_eid_identities WHERE user_id = $1`, f.userID)
	})
	token, err = f.provider.MintPackageToken(ctx, claims, "mn.contract.app")
	if err != nil {
		t.Fatal(err)
	}
	got, _ = f.provider.verifyOwnIDToken(ctx, token)
	if got["eid_reg_number"] != "УУ12345678" || got["eid_given_name"] != "Бат" || got["eid_surname"] != "Дорж" {
		t.Errorf("eID claims = %v %v %v", got["eid_reg_number"], got["eid_given_name"], got["eid_surname"])
	}

	claims.Impersonated = true
	if _, err := f.provider.MintPackageToken(ctx, claims, "mn.contract.app"); !errors.Is(err, ErrLaunchRefused) {
		t.Errorf("impersonated: err = %v", err)
	}
}
