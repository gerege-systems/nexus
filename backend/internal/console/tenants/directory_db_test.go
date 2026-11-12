/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/jackc/pgx/v5/pgxpool"
)

// The first administrator is chosen from the people this platform has watched
// prove who they are, so the list is exactly those people: an account with no
// e-ID identity is not on it, however ordinary it looks.
func TestOnlyVerifiedPeopleCanBeChosen(t *testing.T) {
	pool := optest.Pool(t)
	service := New(operator.New(pool), Deps{DB: pool})
	tenantID, _ := optest.Tenant(t, pool)
	verified := verifiedUser(t, pool, tenantID)
	plain, _ := optest.Person(t, pool, tenantID)
	ctx := context.Background()

	people, err := service.VerifiedPeople(ctx, "")
	if err != nil {
		t.Fatalf("list the verified people: %v", err)
	}
	listed := map[string]VerifiedPerson{}
	for _, person := range people {
		listed[person.UserID] = person
	}
	if _, ok := listed[verified]; !ok {
		t.Fatal("somebody who signed in with e-ID is not on the list")
	}
	if _, ok := listed[plain]; ok {
		t.Fatal("somebody who has never used e-ID is on the list")
	}
	if listed[verified].Organisations < 1 {
		t.Error("the list does not say how many organisations the person is already in")
	}
}

// Creating an organisation with a chosen administrator makes them its
// administrator without inviting them: they already have an account and a way
// back into it.
func TestAChosenAdministratorIsNotInvited(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	fakeRegister(t)
	service := New(op, Deps{DB: pool})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	home, _ := optest.Tenant(t, pool)
	chosen := verifiedUser(t, pool, home)
	ctx := context.Background()

	created, err := service.CreateTenant(ctx, optest.Session(account), NewTenant{
		RegistrationNumber: newRegister(), AdminUserID: chosen,
		Reason: "prove the chosen administrator",
	})
	if err != nil {
		t.Fatalf("create the organisation: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, created.ID)
	})

	if !created.AdminExisted || created.Invited {
		t.Fatalf("the answer reads %+v; a chosen administrator is not invited", created)
	}

	var isAdmin bool
	if err := pool.QueryRow(ctx, `
		SELECT EXISTS (
		  SELECT 1 FROM workspace.memberships m
		    JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		    JOIN workspace.roles r ON r.id = mr.role_id
		   WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid AND r.code = 'admin')`,
		created.ID, chosen).Scan(&isAdmin); err != nil {
		t.Fatalf("read the membership: %v", err)
	}
	if !isAdmin {
		t.Error("the chosen person did not become the organisation's administrator")
	}
}

// An id for somebody who never signed in with e-ID is refused rather than
// quietly treated as an ordinary account: choosing from the verified list is
// the whole point of choosing.
func TestAnUnverifiedAdministratorIsRefused(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	fakeRegister(t)
	service := New(op, Deps{DB: pool})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	home, _ := optest.Tenant(t, pool)
	plain, _ := optest.Person(t, pool, home)

	_, err := service.CreateTenant(context.Background(), optest.Session(account), NewTenant{
		RegistrationNumber: newRegister(), AdminUserID: plain, Reason: "prove the guard",
	})
	if err == nil {
		t.Fatal("an account with no e-ID identity was accepted as the first administrator")
	}
}

// verifiedUser makes a person who has signed in with e-ID.
func verifiedUser(t *testing.T, pool *pgxpool.Pool, tenantID string) string {
	t.Helper()
	userID, _ := optest.Person(t, pool, tenantID)
	if _, err := pool.Exec(context.Background(), `
		INSERT INTO registry.user_eid_identities (user_id, civil_id, reg_number, person_etsi, given_name, surname)
		VALUES ($1::uuid, $2, $2, $2, 'Test', 'Person')`,
		userID, fmt.Sprintf("EID%d", time.Now().UnixNano())); err != nil {
		t.Fatalf("link an e-ID identity: %v", err)
	}
	return userID
}

// Somebody added to an organisation gets the least the platform offers, and
// gets it from the schema rather than from this screen: 00008's trigger grants
// `user` to every new membership.
func TestAnAddedPersonGetsTheSmallestRole(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	service := New(op, Deps{DB: pool})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	sess := optest.Session(account)
	home, _ := optest.Tenant(t, pool)
	target, _ := optest.Tenant(t, pool)
	person := verifiedUser(t, pool, home)
	ctx := context.Background()

	if err := service.AddMember(ctx, sess, target, person, "prove the smallest role", nil); err != nil {
		t.Fatalf("add the person: %v", err)
	}

	var roles []string
	rows, err := pool.Query(ctx, `
		SELECT r.code FROM workspace.memberships m
		  JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		  JOIN workspace.roles r ON r.id = mr.role_id
		 WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid`, target, person)
	if err != nil {
		t.Fatalf("read the roles: %v", err)
	}
	defer rows.Close()
	for rows.Next() {
		var code string
		if err := rows.Scan(&code); err != nil {
			t.Fatalf("read a role: %v", err)
		}
		roles = append(roles, code)
	}
	if len(roles) != 1 || roles[0] != "user" {
		t.Fatalf("the person was given %v, want exactly the user role", roles)
	}

	// Twice is refused rather than silently doing nothing: an operator who
	// clicks again is asking a question, and "already there" is the answer.
	if err := service.AddMember(ctx, sess, target, person, "again", nil); err == nil {
		t.Error("the same person was added twice")
	}
}

// The operator may add roles on top of `user`, but only this organisation's own,
// and a code it does not have refuses the whole change rather than adding the
// person with less than was asked for.
func TestAnAddedPersonGetsTheChosenRoles(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	service := New(op, Deps{DB: pool})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	sess := optest.Session(account)
	home, _ := optest.Tenant(t, pool)
	target, _ := optest.Tenant(t, pool)
	ctx := context.Background()

	stranger := verifiedUser(t, pool, home)
	if err := service.AddMember(ctx, sess, target, stranger, "no such role", []string{"manager", "no_such_role"}); !errors.Is(err, ErrUnknownRole) {
		t.Fatalf("an unknown role: got %v, want ErrUnknownRole", err)
	}
	var kept int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM workspace.memberships WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
		target, stranger).Scan(&kept); err != nil {
		t.Fatalf("read the membership: %v", err)
	}
	if kept != 0 {
		t.Fatal("a refused change still added the person")
	}

	person := verifiedUser(t, pool, home)
	if err := service.AddMember(ctx, sess, target, person, "prove the chosen roles", []string{"admin", "user", "admin"}); err != nil {
		t.Fatalf("add the person: %v", err)
	}
	var roles []string
	if err := pool.QueryRow(ctx, `
		SELECT array_agg(r.code ORDER BY r.code) FROM workspace.memberships m
		  JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		  JOIN workspace.roles r ON r.id = mr.role_id
		 WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid`, target, person).Scan(&roles); err != nil {
		t.Fatalf("read the roles: %v", err)
	}
	if len(roles) != 2 || roles[0] != "admin" || roles[1] != "user" {
		t.Fatalf("the person was given %v, want [admin user]", roles)
	}

	// A role the organisation switched off is not one the console can hand out.
	if _, err := pool.Exec(ctx, `UPDATE workspace.roles SET active = false WHERE tenant_id = $1::uuid AND code = 'manager'`, target); err != nil {
		t.Fatalf("switch the role off: %v", err)
	}
	if err := service.AddMember(ctx, sess, target, verifiedUser(t, pool, home), "inactive role", []string{"manager"}); !errors.Is(err, ErrUnknownRole) {
		t.Fatalf("an inactive role: got %v, want ErrUnknownRole", err)
	}
}

// The console shows a limit on one screen and must not be the way past it on
// another — when the limit is one the platform actually enforces.
func TestAHardLimitRefusesAnotherPerson(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	service := New(op, Deps{DB: pool})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	sess := optest.Session(account)
	home, _ := optest.Tenant(t, pool)
	target, _ := optest.Tenant(t, pool)
	ctx := context.Background()

	none := 0
	if err := service.SetQuota(ctx, sess, target, Quota{MaxUsers: &none, Enforcement: EnforcementHard},
		"prove the limit"); err != nil {
		t.Fatalf("set the limit: %v", err)
	}
	err := service.AddMember(ctx, sess, target, verifiedUser(t, pool, home), "past the limit", nil)
	if err == nil {
		t.Fatal("a hard limit of zero let somebody in")
	}
	// A limit is the operator's to act on, not a server fault.
	if status, ok := operator.Refusal(err, refusals...); !ok || status != 409 {
		t.Errorf("a hard limit answered %d (recognised %v), want 409", status, ok)
	}

	// Soft enforcement warns; it does not refuse.
	if err := service.SetQuota(ctx, sess, target, Quota{MaxUsers: &none, Enforcement: EnforcementSoft},
		"soften it"); err != nil {
		t.Fatalf("soften the limit: %v", err)
	}
	if err := service.AddMember(ctx, sess, target, verifiedUser(t, pool, home), "soft limit", nil); err != nil {
		t.Fatalf("a soft limit refused: %v", err)
	}
}

// Changing an existing member's roles follows the organisation's own access
// screen: the set given is the set held, unknown codes are refused, and the
// last administrator keeps admin.
func TestAMembersRolesAreReplaced(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	service := New(op, Deps{DB: pool})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	sess := optest.Session(account)
	home, _ := optest.Tenant(t, pool)
	target, _ := optest.Tenant(t, pool)
	ctx := context.Background()

	rolesOf := func(userID string) []string {
		t.Helper()
		var roles []string
		if err := pool.QueryRow(ctx, `
			SELECT COALESCE(array_agg(r.code ORDER BY r.code), '{}') FROM workspace.memberships m
			  JOIN workspace.membership_roles mr ON mr.membership_id = m.id
			  JOIN workspace.roles r ON r.id = mr.role_id
			 WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid`, target, userID).Scan(&roles); err != nil {
			t.Fatalf("read the roles: %v", err)
		}
		return roles
	}

	person := verifiedUser(t, pool, home)
	if err := service.AddMember(ctx, sess, target, person, "a member", nil); err != nil {
		t.Fatalf("add the person: %v", err)
	}
	if err := service.SetMemberRoles(ctx, sess, target, person, "promote", []string{"admin", "user"}); err != nil {
		t.Fatalf("promote: %v", err)
	}
	if got := rolesOf(person); len(got) != 2 || got[0] != "admin" || got[1] != "user" {
		t.Fatalf("after promotion the person holds %v, want [admin user]", got)
	}

	if err := service.SetMemberRoles(ctx, sess, target, person, "no such role", []string{"no_such_role"}); !errors.Is(err, ErrUnknownRole) {
		t.Fatalf("an unknown role: got %v, want ErrUnknownRole", err)
	}

	// optest.Tenant may or may not seed an administrator of its own; take
	// admin from everybody else so this person is the last one.
	if _, err := pool.Exec(ctx, `
		DELETE FROM workspace.membership_roles mr USING workspace.roles r, workspace.memberships m
		 WHERE mr.role_id = r.id AND r.code = 'admin' AND r.tenant_id = $1::uuid
		   AND mr.membership_id = m.id AND m.user_id <> $2::uuid`, target, person); err != nil {
		t.Fatalf("leave one administrator: %v", err)
	}
	if err := service.SetMemberRoles(ctx, sess, target, person, "demote the last", []string{"user"}); !errors.Is(err, ErrLastAdministrator) {
		t.Fatalf("demoting the last administrator: got %v, want ErrLastAdministrator", err)
	}

	second := verifiedUser(t, pool, home)
	if err := service.AddMember(ctx, sess, target, second, "a second", []string{"admin"}); err != nil {
		t.Fatalf("add a second administrator: %v", err)
	}
	// A second administrator who has been deactivated cannot act, so the
	// first is still the last one.
	setSecondActive := func(active bool) {
		t.Helper()
		if _, err := pool.Exec(ctx, `
			UPDATE workspace.memberships SET active = $3::boolean,
			       deactivated_at = CASE WHEN $3::boolean THEN NULL ELSE NOW() END
			 WHERE tenant_id = $1::uuid AND user_id = $2::uuid`, target, second, active); err != nil {
			t.Fatalf("switch the second administrator's membership: %v", err)
		}
	}
	setSecondActive(false)
	if err := service.SetMemberRoles(ctx, sess, target, person, "demote the last active", []string{"user"}); !errors.Is(err, ErrLastAdministrator) {
		t.Fatalf("demoting the last active administrator: got %v, want ErrLastAdministrator", err)
	}
	setSecondActive(true)
	if err := service.SetMemberRoles(ctx, sess, target, person, "demote", []string{"user"}); err != nil {
		t.Fatalf("demote with another administrator present: %v", err)
	}
	if got := rolesOf(person); len(got) != 1 || got[0] != "user" {
		t.Fatalf("after demotion the person holds %v, want [user]", got)
	}

	outsider := verifiedUser(t, pool, home)
	if err := service.SetMemberRoles(ctx, sess, target, outsider, "not a member", []string{"user"}); !errors.Is(err, operator.ErrNotAMember) {
		t.Fatalf("somebody outside: got %v, want ErrNotAMember", err)
	}
}

// The register number reaches the operator masked and is searched whole: the
// picker tells two namesakes apart without listing every verified citizen's
// number, and a fragment does not page through the register two characters at
// a time.
func TestAVerifiedPersonsRegisterNumberIsMaskedAndMatchedWhole(t *testing.T) {
	pool := optest.Pool(t)
	service := New(operator.New(pool), Deps{DB: pool})
	tenantID, _ := optest.Tenant(t, pool)
	verified := verifiedUser(t, pool, tenantID)
	ctx := context.Background()

	var reg string
	if err := pool.QueryRow(ctx,
		`SELECT reg_number FROM registry.user_eid_identities WHERE user_id = $1::uuid`, verified).Scan(&reg); err != nil {
		t.Fatal(err)
	}
	find := func(search string) (VerifiedPerson, bool) {
		t.Helper()
		people, err := service.VerifiedPeople(ctx, search)
		if err != nil {
			t.Fatalf("list the verified people for %q: %v", search, err)
		}
		for _, person := range people {
			if person.UserID == verified {
				return person, true
			}
		}
		return VerifiedPerson{}, false
	}

	person, ok := find(reg)
	if !ok {
		t.Fatal("the whole register number does not find its person")
	}
	if person.RegNumber == reg || !strings.Contains(person.RegNumber, "*") {
		t.Errorf("the register number reaches the operator as %q; it must be masked", person.RegNumber)
	}
	// A fragment keeps the "EID" prefix, which no name or e-mail carries, so
	// the only way it could match is through reg_number.
	if _, ok := find(reg[:len(reg)-4]); ok {
		t.Error("a fragment of the register number found its person; the search must match it whole")
	}
}

// fakeInstaller records how it was asked.
type fakeInstaller struct{ asOperator []bool }

func (f *fakeInstaller) InstallAppForTenant(ctx context.Context, _, _, _ string) error {
	f.asOperator = append(f.asOperator, dbguard.IsOperator(ctx))
	return nil
}

// Creating an organisation asks the platform to install its apps on the
// platform path, as the store would, not as the operator role; and every
// replica hears the organisation now exists.
func TestCreatingInstallsOnThePlatformPathAndInvalidates(t *testing.T) {
	pool := optest.Pool(t)
	installer := &fakeInstaller{}
	var told []string
	fakeRegister(t)
	service := New(operator.New(pool), Deps{DB: pool, Installer: installer,
		TenantChanged: func(id string) { told = append(told, id) }})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	home, _ := optest.Tenant(t, pool)
	slug := newRegister()
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE slug = $1`, slug) })

	created, err := service.CreateTenant(operator.Scoped(context.Background()), optest.Session(account), NewTenant{
		RegistrationNumber: slug, Apps: []string{"some-app"},
		AdminUserID: verifiedUser(t, pool, home), Reason: "prove the path",
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if len(installer.asOperator) != 1 || installer.asOperator[0] {
		t.Errorf("the install ran as the operator role: %v", installer.asOperator)
	}
	if !slices.Contains(told, created.ID) {
		t.Error("creating an organisation did not invalidate caches")
	}
}
