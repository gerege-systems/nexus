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

// An organisation's member invitation (invitations.go): the code under test
// runs on testutil.AppPool's platform path, as the API's sign-in and the
// person's answer do; the fixtures are written by the owner under the
// organisation the invitation really belongs to.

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
	// A new organisation is seeded with the platform's roles; this one is the fixture's own.
	if err := owner.QueryRow(ctx, `INSERT INTO workspace.roles (tenant_id, code, name) VALUES ($1, $2, 'Clerk') RETURNING id::text`,
		w.orgID, "clerk_"+suffix).Scan(&w.roleID); err != nil {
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

func (w *invitationWorld) exec(t *testing.T, sql string, args ...any) {
	t.Helper()
	if _, err := w.owner.Exec(context.Background(), sql, args...); err != nil {
		t.Fatal(err)
	}
}

// full gives the organisation a hard seat quota of none, until the test ends.
func (w *invitationWorld) full(t *testing.T) {
	t.Helper()
	w.exec(t, `INSERT INTO registry.tenant_quotas (tenant_id, max_users, enforcement) VALUES ($1, 0, 'hard')
		ON CONFLICT (tenant_id) DO UPDATE SET max_users = 0, enforcement = 'hard'`, w.orgID)
	t.Cleanup(func() {
		_, _ = w.owner.Exec(context.Background(), `DELETE FROM registry.tenant_quotas WHERE tenant_id = $1`, w.orgID)
	})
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

// existing opens identity's account the way an operator's pre-registration of
// their own e-ID does, so that it exists before any invitation.
func (w *invitationWorld) existing(t *testing.T, identity *kerneleid.EIDIdentity) string {
	t.Helper()
	w.forget(t, identity)
	userID, err := w.server.ProvisionForOperator(context.Background(), identity)
	if err != nil {
		t.Fatalf("provision: %v", err)
	}
	return userID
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

// outcome is how an invitation ended and whether it still holds the register
// number: "open", "accepted", "declined" or "revoked".
func (w *invitationWorld) outcome(t *testing.T, id string) (string, bool) {
	t.Helper()
	var state string
	var kept bool
	if err := w.owner.QueryRow(context.Background(), `
		SELECT CASE WHEN accepted_at IS NOT NULL THEN 'accepted' WHEN declined_at IS NOT NULL THEN 'declined'
		            WHEN revoked_at IS NOT NULL THEN 'revoked' ELSE 'open' END, reg_number IS NOT NULL
		  FROM workspace.member_invitations WHERE id = $1`, id).Scan(&state, &kept); err != nil {
		t.Fatal(err)
	}
	return state, kept
}

func (w *invitationWorld) audited(t *testing.T, userID, action string) bool {
	t.Helper()
	var found bool
	if err := w.owner.QueryRow(context.Background(), `SELECT EXISTS (SELECT 1 FROM workspace.audit_events
		WHERE tenant_id = $1 AND user_id = $2 AND action = $3)`, w.orgID, userID, action).Scan(&found); err != nil {
		t.Fatal(err)
	}
	return found
}

func (w *invitationWorld) accounts(t *testing.T, identity *kerneleid.EIDIdentity) int {
	t.Helper()
	var n int
	if err := w.owner.QueryRow(context.Background(), `SELECT count(*) FROM registry.user_eid_identities WHERE person_etsi = $1`,
		kerneleid.PersonEtsi(identity.CivilID)).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

// On a private platform, a person the organisation invited signs in with e-ID
// for the first time: the account opens with the membership and the invited
// role, the invitation is spent, its register number is gone, and the
// organisation's trail says so.
func TestAnInvitationLetsAPersonIntoAPrivatePlatform(t *testing.T) {
	w := newInvitationWorld(t, settings.AccessPrivate)
	ctx := context.Background()
	reg := testRegNumber()
	invitationID := w.invite(t, reg, 14*24*time.Hour)
	// e-ID may report the letters as their Latin lookalikes; the invitation
	// is filed folded (kerneleid.FoldRegNumber).
	identity := w.identity(strings.ReplaceAll(reg, "А", "A"))
	w.forget(t, identity)

	userID, _, err := w.server.ResolveOrProvisionEIDUser(ctx, identity)
	if err != nil {
		t.Fatalf("an invited person was refused on a private platform: %v", err)
	}
	if active, clerk := w.member(t, userID); !active || !clerk {
		t.Fatalf("membership active %v, invited role %v; want both", active, clerk)
	}
	if state, kept := w.outcome(t, invitationID); state != "accepted" || kept {
		t.Fatalf("the invitation is %s (register number kept: %v)", state, kept)
	}
	if !w.audited(t, userID, "access.invitation.accept") {
		t.Fatal("the organisation's trail has no acceptance")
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

// A private platform opens no account it cannot open with the membership it
// was admitted for: without an open invitation, or with one the organisation
// cannot honour — revoked, expired, the organisation suspended, being deleted
// or full under a hard quota. The refusal tells the person what to do.
func TestAPrivatePlatformRefusesWithoutAnInvitationItCanHonour(t *testing.T) {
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
		if n := w.accounts(t, identity); n != 0 {
			t.Fatalf("%d accounts were opened", n)
		}
	}

	t.Run("none", func(t *testing.T) { refused(t, w.identity(testRegNumber())) })
	t.Run("revoked", func(t *testing.T) {
		reg := testRegNumber()
		w.exec(t, `UPDATE workspace.member_invitations SET revoked_at = now(), reg_number = NULL WHERE id = $1`, w.invite(t, reg, time.Hour))
		refused(t, w.identity(reg))
	})
	t.Run("expired", func(t *testing.T) {
		reg := testRegNumber()
		w.invite(t, reg, -time.Minute)
		refused(t, w.identity(reg))
	})
	t.Run("suspended", func(t *testing.T) {
		reg := testRegNumber()
		id := w.invite(t, reg, time.Hour)
		w.exec(t, `UPDATE registry.tenants SET suspended_at = now() WHERE id = $1`, w.orgID)
		defer w.exec(t, `UPDATE registry.tenants SET suspended_at = NULL WHERE id = $1`, w.orgID)
		refused(t, w.identity(reg))
		if state, _ := w.outcome(t, id); state != "open" {
			t.Fatalf("a suspended organisation's invitation is %s", state)
		}
	})
	t.Run("being deleted", func(t *testing.T) {
		reg := testRegNumber()
		w.invite(t, reg, time.Hour)
		w.exec(t, `UPDATE registry.tenants SET deletion_scheduled_at = now() + interval '30 days' WHERE id = $1`, w.orgID)
		defer w.exec(t, `UPDATE registry.tenants SET deletion_scheduled_at = NULL WHERE id = $1`, w.orgID)
		refused(t, w.identity(reg))
	})
	t.Run("full", func(t *testing.T) {
		// The invitation admits; the organisation then cannot seat the
		// person, so the account opened in the same transaction is not kept.
		reg := testRegNumber()
		id := w.invite(t, reg, time.Hour)
		w.full(t)
		refused(t, w.identity(reg))
		if state, kept := w.outcome(t, id); state != "open" || !kept {
			t.Fatalf("an invitation the full organisation could not honour is %s (kept %v)", state, kept)
		}
	})
}

// A person who already has an account is not made a member by signing in: the
// invitation is an offer. They see the organisation and the role, accept or
// decline it, and only an invitation filed under their own e-ID is theirs.
func TestAnInvitationToAnExistingAccountIsAnOffer(t *testing.T) {
	w := newInvitationWorld(t, settings.AccessPrivate)
	ctx := context.Background()
	reg := testRegNumber()
	identity := w.identity(reg)
	userID := w.existing(t, identity)
	intruderIdentity := w.identity(testRegNumber())
	intruder := w.existing(t, intruderIdentity)
	id := w.invite(t, reg, 14*24*time.Hour)

	if signedIn, _, err := w.server.ResolveOrProvisionEIDUser(ctx, identity); err != nil || signedIn != userID {
		t.Fatalf("the next sign-in gave %s, %v", signedIn, err)
	}
	if active, _ := w.member(t, userID); active {
		t.Fatal("signing in made an existing account a member without asking")
	}
	offers, err := w.server.PendingInvitations(ctx, userID)
	if err != nil || len(offers) != 1 || offers[0].ID != id || offers[0].Role != "Clerk" || !strings.HasPrefix(offers[0].Organisation, "invite-") {
		t.Fatalf("offers %+v, %v", offers, err)
	}
	if mine, err := w.server.PendingInvitations(ctx, intruder); err != nil || len(mine) != 0 {
		t.Fatalf("another person sees the offer: %+v, %v", mine, err)
	}

	if err := w.server.AnswerInvitation(ctx, intruder, id, true); !errors.Is(err, ErrNoSuchInvitation) {
		t.Fatalf("another person accepted it: %v", err)
	}
	if err := w.server.AnswerInvitation(ctx, userID, "not-a-uuid", true); !errors.Is(err, ErrNoSuchInvitation) {
		t.Fatalf("a malformed id answered %v", err)
	}
	var forgotten []string
	w.server.UseGrantInvalidation(func(tenantID string) { forgotten = append(forgotten, tenantID) })
	if err := w.server.AnswerInvitation(ctx, userID, id, true); err != nil {
		t.Fatalf("accept: %v", err)
	}
	if len(forgotten) != 1 || forgotten[0] != w.orgID {
		t.Fatalf("the organisation's cached grants were not dropped on accepting: %v", forgotten)
	}
	if active, clerk := w.member(t, userID); !active || !clerk {
		t.Fatalf("after accepting: membership active %v, role %v", active, clerk)
	}
	if state, kept := w.outcome(t, id); state != "accepted" || kept || !w.audited(t, userID, "access.invitation.accept") {
		t.Fatalf("the invitation is %s (kept %v), or the acceptance is not on the trail", state, kept)
	}
	if err := w.server.AnswerInvitation(ctx, userID, id, false); !errors.Is(err, ErrNoSuchInvitation) {
		t.Fatalf("an answered invitation answered again: %v", err)
	}

	// Declining: no membership, the number gone, the organisation told.
	other := newInvitationWorld(t, settings.AccessPrivate)
	declined := other.invite(t, reg, time.Hour)
	if err := other.server.AnswerInvitation(ctx, userID, declined, false); err != nil {
		t.Fatalf("decline: %v", err)
	}
	if active, _ := other.member(t, userID); active {
		t.Fatal("declining made the person a member")
	}
	if state, kept := other.outcome(t, declined); state != "declined" || kept || !other.audited(t, userID, "access.invitation.decline") {
		t.Fatalf("the declined invitation is %s (kept %v), or the decline is not on the trail", state, kept)
	}
}

// An organisation that switched somebody's membership off after inviting them
// does not get them back through that invitation; inviting them again (which
// renews it) does. Switching a membership off revokes that person's open
// invitations there (directory.SetActive). An account that is switched off is
// never attached, and nothing tells the organisation why.
func TestAnInvitationDoesNotUndoADeactivationOrReachADisabledAccount(t *testing.T) {
	w := newInvitationWorld(t, settings.AccessPrivate)
	ctx := context.Background()
	reg := testRegNumber()
	userID := w.existing(t, w.identity(reg))

	id := w.invite(t, reg, time.Hour)
	w.exec(t, `UPDATE workspace.member_invitations SET created_at = now() - interval '1 hour' WHERE id = $1`, id)
	w.exec(t, `INSERT INTO workspace.memberships (tenant_id, user_id, active, deactivated_at)
		VALUES ($1, $2, FALSE, now() - interval '30 minutes')`, w.orgID, userID)
	if err := w.server.AnswerInvitation(ctx, userID, id, true); !errors.Is(err, ErrInvitationNotAccepted) {
		t.Fatalf("an invitation older than the deactivation answered %v", err)
	}
	if active, _ := w.member(t, userID); active {
		t.Fatal("the invitation reactivated a membership switched off after it was written")
	}
	// Invited again: renewed, so newer than the deactivation.
	w.exec(t, `UPDATE workspace.member_invitations SET created_at = now() WHERE id = $1`, id)
	if err := w.server.AnswerInvitation(ctx, userID, id, true); err != nil {
		t.Fatalf("a renewed invitation: %v", err)
	}
	if active, _ := w.member(t, userID); !active {
		t.Fatal("a renewed invitation did not bring the person back")
	}

	disabled := testRegNumber()
	disabledID := w.existing(t, w.identity(disabled))
	offer := w.invite(t, disabled, time.Hour)
	w.exec(t, `UPDATE registry.users SET active = FALSE WHERE id = $1`, disabledID)
	if err := w.server.AnswerInvitation(ctx, disabledID, offer, true); !errors.Is(err, ErrInvitationNotAccepted) {
		t.Fatalf("a switched-off account accepted: %v", err)
	}
	if active, _ := w.member(t, disabledID); active {
		t.Fatal("a switched-off account was made a member")
	}
	if state, kept := w.outcome(t, offer); state != "open" || !kept {
		t.Fatalf("the invitation is %s (kept %v); refusing quietly leaves it as the administrator wrote it", state, kept)
	}
}

// Public mode is unchanged: a stranger is still provisioned, into no
// organisation; an invitation there only pre-fills a new person's membership.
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

	// A full organisation does not cost a public platform's newcomer the
	// account: the invitation simply stays open.
	full := testRegNumber()
	id := w.invite(t, full, time.Hour)
	w.full(t)
	newcomer := w.identity(full)
	w.forget(t, newcomer)
	if _, _, err := w.server.ResolveOrProvisionEIDUser(ctx, newcomer); err != nil {
		t.Fatalf("a full organisation cost a public newcomer the account: %v", err)
	}
	if state, kept := w.outcome(t, id); state != "open" || !kept {
		t.Fatalf("the invitation is %s (kept %v)", state, kept)
	}
}
