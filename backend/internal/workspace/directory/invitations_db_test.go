/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package directory_test

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/directory"
)

// Switching somebody's membership off revokes their open invitations in that
// organisation (workspace.revoke_member_invitations_of, 00212), so that an
// invitation written before cannot bring them back; another organisation's
// invitation for the same person is not that organisation's to revoke. Run as
// the request runs (testutil.AppPool bound to the organisation) and as an
// app's job runs (the same pool on the platform path).
func TestDeactivatingAMembershipRevokesThePersonsInvitationsThere(t *testing.T) {
	ctx := context.Background()
	owner := testutil.DB(t)
	app := testutil.AppPool(t)
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	reg := fmt.Sprintf("ДИ%08d", time.Now().UnixNano()%100000000)

	var userID string
	if err := owner.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 't') RETURNING id::text`,
		"dirinvite-"+suffix+"@example.mn").Scan(&userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = owner.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, userID) })
	if _, err := owner.Exec(ctx, `INSERT INTO registry.user_eid_identities (user_id, civil_id, reg_number, person_etsi) VALUES ($1, $2, $3, $4)`,
		userID, "CIV"+suffix, reg, "PNOMN-CIV"+suffix); err != nil {
		t.Fatal(err)
	}
	orgs := make([]string, 2)
	invitations := make([]string, 2)
	for i := range orgs {
		if err := owner.QueryRow(ctx, `INSERT INTO registry.tenants (name, slug) VALUES ($1, $1) RETURNING id::text`,
			fmt.Sprintf("dirinvite-%s-%d", suffix, i)).Scan(&orgs[i]); err != nil {
			t.Fatal(err)
		}
		org := orgs[i]
		t.Cleanup(func() { _, _ = owner.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, org) })
		if err := owner.QueryRow(ctx, `INSERT INTO workspace.member_invitations (tenant_id, reg_number, name, expires_at)
			VALUES ($1, $2, 't', now() + interval '1 day') RETURNING id::text`, org, reg).Scan(&invitations[i]); err != nil {
			t.Fatal(err)
		}
	}
	var membershipID string
	if err := owner.QueryRow(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2) RETURNING id::text`,
		orgs[0], userID).Scan(&membershipID); err != nil {
		t.Fatal(err)
	}

	changed, err := directory.New(app).SetActive(testutil.TenantContext(orgs[0], userID), orgs[0], membershipID, false)
	if err != nil || !changed {
		t.Fatalf("SetActive changed=%v err=%v", changed, err)
	}
	state := func(id string) (revoked, kept bool) {
		t.Helper()
		if err := owner.QueryRow(ctx, `SELECT revoked_at IS NOT NULL, reg_number IS NOT NULL FROM workspace.member_invitations WHERE id = $1`,
			id).Scan(&revoked, &kept); err != nil {
			t.Fatal(err)
		}
		return revoked, kept
	}
	if revoked, kept := state(invitations[0]); !revoked || kept {
		t.Fatalf("the deactivating organisation's invitation: revoked %v, register number kept %v", revoked, kept)
	}
	if revoked, kept := state(invitations[1]); revoked || !kept {
		t.Fatalf("another organisation's invitation was touched: revoked %v, kept %v", revoked, kept)
	}

	// The function is the session's own organisation's only: bound to the
	// second organisation, it refuses the first one's membership.
	if _, err := app.Exec(testutil.TenantContext(orgs[1], userID),
		`SELECT workspace.revoke_member_invitations_of($1::uuid)`, membershipID); err == nil {
		t.Fatal("a session revoked invitations in another organisation")
	}

	// Off the request path — an app's job on the platform path, which holds no
	// EXECUTE on the function — the deactivation still happens and still
	// revokes, through the login role's platform_path policy.
	var second string
	if err := owner.QueryRow(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2) RETURNING id::text`,
		orgs[1], userID).Scan(&second); err != nil {
		t.Fatal(err)
	}
	changed, err = directory.New(app).SetActive(context.Background(), orgs[1], second, false)
	if err != nil || !changed {
		t.Fatalf("SetActive on the platform path changed=%v err=%v", changed, err)
	}
	if revoked, kept := state(invitations[1]); !revoked || kept {
		t.Fatalf("on the platform path the invitation: revoked %v, register number kept %v", revoked, kept)
	}
}
