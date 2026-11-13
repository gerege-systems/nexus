/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package accounts

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	kerneleid "github.com/gerege-systems/nexus/backend/internal/platform/eid"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// An organisation's member invitation at the e-ID sign-in (preregister.go):
// the code under test runs on testutil.AppPool's platform path, as the API's
// sign-in does; the fixtures are written by the owner under the organisation
// the invitation really belongs to.

type invitationWorld struct {
	owner   *pgxpool.Pool
	server  *Accounts
	orgID   string
	roleID  string
	adminID string
}

func newInvitationWorld(t *testing.T, mode string) *invitationWorld {
	t.Helper()
	owner := testutil.DB(t)
	app := testutil.AppPool(t)
	store := settings.NewStore(owner)
	settings.UseStore(store)
	t.Cleanup(func() { settings.UseStore(nil) })
	setMode(t, owner, store, mode)
	t.Setenv("EID_RP_SECRET", "test-linking-key")

	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	w := &invitationWorld{owner: owner, server: New(app, auth.New(auth.Deps{DB: app}))}
	if err := owner.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"invite-"+suffix).Scan(&w.orgID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = owner.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, w.orgID) })
	if err := owner.QueryRow(ctx, `INSERT INTO workspace.roles (tenant_id, code, name) VALUES ($1, 'clerk', 'Clerk') RETURNING id::text`,
		w.orgID).Scan(&w.roleID); err != nil {
		t.Fatal(err)
	}
	if err := owner.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Admin') RETURNING id::text`,
		"invite-admin-"+suffix+"@example.mn").Scan(&w.adminID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = owner.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, w.adminID) })
	return w
}

// invite files an invitation as the organisation's administrator would have,
// expiring in the given time (negative: already expired).
func (w *invitationWorld) invite(t *testing.T, reg string, expiresIn time.Duration) string {
	t.Helper()
	var id string
	if err := w.owner.QueryRow(context.Background(), `
		INSERT INTO workspace.member_invitations (tenant_id, reg_number, name, role_id, invited_by, expires_at)
		VALUES ($1, $2, 'Дорж Бат', $3, $4, now() + make_interval(secs => $5::double precision)) RETURNING id::text`,
		w.orgID, reg, w.roleID, w.adminID, expiresIn.Seconds()).Scan(&id); err != nil {
		t.Fatal(err)
	}
	return id
}

func (w *invitationWorld) identity(reg string) *kerneleid.EIDIdentity {
	return &kerneleid.EIDIdentity{CivilID: fmt.Sprintf("ИНВ%d", time.Now().UnixNano()), RegNumber: reg, FirstName: "Бат", LastName: "Дорж"}
}

// forget deletes the account e-ID sign-in opened for identity, if any.
func (w *invitationWorld) forget(t *testing.T, identity *kerneleid.EIDIdentity) {
	t.Cleanup(func() {
		_, _ = w.owner.Exec(context.Background(), `
			DELETE FROM registry.users WHERE id IN (
			    SELECT user_id FROM registry.user_eid_identities WHERE person_etsi = $1)`,
			kerneleid.PersonEtsi(identity.CivilID))
	})
}

// member reports whether userID is an active member of the organisation, and
// whether they hold the invited role.
func (w *invitationWorld) member(t *testing.T, userID string) (active, clerk bool) {
	t.Helper()
	if err := w.owner.QueryRow(context.Background(), `
		SELECT COALESCE(bool_or(m.active), false),
		       COALESCE(bool_or(mr.role_id = $3::uuid), false)
		  FROM workspace.memberships m
		  LEFT JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		 WHERE m.tenant_id = $1 AND m.user_id = $2::uuid`, w.orgID, userID, w.roleID).Scan(&active, &clerk); err != nil {
		t.Fatal(err)
	}
	return active, clerk
}

// On a private platform, a person the organisation invited signs in with e-ID
// for the first time: the account opens, the membership is active with the
// invited role, the invitation is spent and the organisation's trail says so.
func TestAnInvitationLetsAPersonIntoAPrivatePlatform(t *testing.T) {
	w := newInvitationWorld(t, settings.AccessPrivate)
	ctx := context.Background()
	reg := testRegNumber()
	invitationID := w.invite(t, reg, 14*24*time.Hour)
	// e-ID may report the letters as their Latin lookalikes; the invitation
	// is filed folded (access.foldRegNumber).
	identity := w.identity(strings.ReplaceAll(reg, "А", "A"))
	w.forget(t, identity)

	userID, _, err := w.server.ResolveOrProvisionEIDUser(ctx, identity)
	if err != nil {
		t.Fatalf("an invited person was refused on a private platform: %v", err)
	}
	if active, clerk := w.member(t, userID); !active || !clerk {
		t.Fatalf("membership active %v, invited role %v; want both", active, clerk)
	}
	var acceptedBy string
	if err := w.owner.QueryRow(ctx, `SELECT COALESCE(user_id::text, '') FROM workspace.member_invitations WHERE id = $1 AND accepted_at IS NOT NULL`,
		invitationID).Scan(&acceptedBy); err != nil || acceptedBy != userID {
		t.Fatalf("the invitation was not marked accepted by %s: %q, %v", userID, acceptedBy, err)
	}
	var audited bool
	if err := w.owner.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM workspace.audit_events
		WHERE tenant_id = $1 AND user_id = $2 AND action = 'access.invitation.accept')`, w.orgID, userID).Scan(&audited); err != nil || !audited {
		t.Fatalf("the organisation's trail has no acceptance: %v", err)
	}
	var leaked bool
	if err := w.owner.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM workspace.audit_events
		WHERE tenant_id = $1 AND details::text LIKE '%' || $2::text || '%')`, w.orgID, reg[len(reg)-8:]).Scan(&leaked); err != nil || leaked {
		t.Fatalf("the register number reached the audit trail (%v)", err)
	}

	// Spent: the same identity signs in again as the same account, and a
	// second citizen carrying the number is not let in by it.
	again, _, err := w.server.ResolveOrProvisionEIDUser(ctx, identity)
	if err != nil || again != userID {
		t.Fatalf("signing in again gave %s, %v", again, err)
	}
	other := w.identity(reg)
	w.forget(t, other)
	if _, _, err := w.server.ResolveOrProvisionEIDUser(ctx, other); err == nil {
		t.Fatal("an accepted invitation let a second citizen in")
	}
}

// Without an invitation the private platform refuses, and the refusal tells
// the person what to do; a revoked or an expired invitation is no invitation.
func TestAPrivatePlatformRefusesWithoutAnOpenInvitation(t *testing.T) {
	w := newInvitationWorld(t, settings.AccessPrivate)
	ctx := context.Background()

	refused := func(t *testing.T, identity *kerneleid.EIDIdentity) {
		t.Helper()
		w.forget(t, identity)
		_, _, err := w.server.ResolveOrProvisionEIDUser(ctx, identity)
		var visible auth.SignInError
		if !errors.As(err, &visible) {
			t.Fatalf("not refused with a reason the person reads: %v", err)
		}
		if visible.Error() != auth.ProvisioningClosedMessage || !strings.Contains(visible.Error(), "урилга") {
			t.Fatalf("the refusal does not say to ask for an invitation: %q", visible.Error())
		}
		var accounts int
		if err := w.owner.QueryRow(ctx, `SELECT count(*) FROM registry.user_eid_identities WHERE person_etsi = $1`,
			kerneleid.PersonEtsi(identity.CivilID)).Scan(&accounts); err != nil || accounts != 0 {
			t.Fatalf("an account was opened (%d, %v)", accounts, err)
		}
	}

	t.Run("none", func(t *testing.T) { refused(t, w.identity(testRegNumber())) })
	t.Run("revoked", func(t *testing.T) {
		reg := testRegNumber()
		id := w.invite(t, reg, 14*24*time.Hour)
		if _, err := w.owner.Exec(ctx, `UPDATE workspace.member_invitations SET revoked_at = now() WHERE id = $1`, id); err != nil {
			t.Fatal(err)
		}
		refused(t, w.identity(reg))
	})
	t.Run("expired", func(t *testing.T) {
		reg := testRegNumber()
		w.invite(t, reg, -time.Minute)
		refused(t, w.identity(reg))
	})
}

// A person who already has an account becomes a member at their next sign-in:
// nothing is added at the moment of inviting, so the administrator learns
// nothing about whether the number is somebody's here.
func TestAnInvitationForAnExistingAccountJoinsAtTheNextSignIn(t *testing.T) {
	w := newInvitationWorld(t, settings.AccessPrivate)
	ctx := context.Background()
	reg := testRegNumber()
	identity := w.identity(reg)
	w.forget(t, identity)

	// The account, opened by an operator's pre-registration before the
	// invitation exists, so the private platform let it in for that reason.
	userID, err := w.server.ProvisionForOperator(ctx, identity)
	if err != nil {
		t.Fatalf("provision: %v", err)
	}
	if active, _ := w.member(t, userID); active {
		t.Fatal("a member before being invited")
	}
	w.invite(t, reg, 14*24*time.Hour)
	if active, _ := w.member(t, userID); active {
		t.Fatal("inviting added the membership before the person signed in")
	}
	if signedIn, _, err := w.server.ResolveOrProvisionEIDUser(ctx, identity); err != nil || signedIn != userID {
		t.Fatalf("the next sign-in gave %s, %v", signedIn, err)
	}
	if active, clerk := w.member(t, userID); !active || !clerk {
		t.Fatalf("after the next sign-in: membership active %v, role %v", active, clerk)
	}
}

// Public mode is unchanged: a stranger is still provisioned, into no
// organisation; an invitation there only pre-fills the membership.
func TestAPublicPlatformStillProvisionsAndAnInvitationAddsTheMembership(t *testing.T) {
	w := newInvitationWorld(t, settings.AccessPublic)
	ctx := context.Background()

	stranger := w.identity(testRegNumber())
	w.forget(t, stranger)
	strangerID, _, err := w.server.ResolveOrProvisionEIDUser(ctx, stranger)
	if err != nil {
		t.Fatalf("a public platform refused a stranger: %v", err)
	}
	if active, _ := w.member(t, strangerID); active {
		t.Fatal("a stranger became a member of an organisation that did not invite them")
	}

	reg := testRegNumber()
	w.invite(t, reg, 14*24*time.Hour)
	invited := w.identity(reg)
	w.forget(t, invited)
	invitedID, _, err := w.server.ResolveOrProvisionEIDUser(ctx, invited)
	if err != nil {
		t.Fatalf("sign-in: %v", err)
	}
	if active, clerk := w.member(t, invitedID); !active || !clerk {
		t.Fatalf("membership active %v, role %v; want both", active, clerk)
	}
}
