/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A refusal the operator can act on answers 4xx, not "that could not be
 * completed". Every one of these used to reach operator.Fail as a bare
 * errors.New and come back a 500.
 */

package operator_test

import (
	"context"
	"fmt"
	"net/http/httptest"
	"testing"
	"time"

	kflags "github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/flags"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/announce"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/assistant"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/flags"
	console "github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operators"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/people"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/support"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/tenants"
)

func TestOperatorRefusalsAreNotServerErrors(t *testing.T) {
	pool := optest.Pool(t)
	op := console.New(pool)
	ctx := context.Background()
	account, _ := optest.Account(t, pool, console.RoleSuperadmin)
	sess := optest.Session(account)
	tenantID, _ := optest.Tenant(t, pool)

	ann := announce.New(op, pool)
	ast := assistant.New(op, pool)
	flg := flags.New(op, kflags.NewStore(pool))
	ops := operators.New(op, operators.Deps{DB: pool})
	ppl := people.New(op, pool, nil)
	sup := support.New(op, support.Deps{DB: pool})
	org := tenants.New(op, tenants.Deps{DB: pool})

	if err := org.ScheduleDeletion(ctx, sess, tenantID, "first ask"); err != nil {
		t.Fatalf("first deletion: %v", err)
	}

	cases := []struct {
		name string
		want int
		err  func() error
	}{
		{"announce empty", 400, func() error { return ann.Announce(ctx, sess, announce.Announcement{}, "r") }},
		{"announce kind", 400, func() error {
			return ann.Announce(ctx, sess, announce.Announcement{Title: "x", Kind: "shout"}, "r")
		}},
		{"assistant key", 400, func() error { return ast.SavePrompt(ctx, sess, "nope", "x", true, "r") }},
		{"knowledge empty", 400, func() error { return ast.AddKnowledge(ctx, sess, assistant.Knowledge{}, "r") }},
		{"flag key", 400, func() error { return flg.SaveFlag(ctx, sess, flags.FlagInput{Reason: "r"}) }},
		{"flag rollout", 400, func() error { return flg.SaveFlag(ctx, sess, flags.FlagInput{Key: "k", Rollout: 101, Reason: "r"}) }},
		{"operator email", 400, func() error {
			_, err := ops.Create(ctx, sess, operators.NewOperator{Name: "n", Role: "superadmin"}, "r")
			return err
		}},
		{"operator role", 400, func() error {
			_, err := ops.Create(ctx, sess, operators.NewOperator{Email: "a@b.mn", Name: "n", Role: "king"}, "r")
			return err
		}},
		{"self disable", 400, func() error { return ops.SetEnabled(ctx, sess, account.ID, false, "r") }},
		{"password short", 400, func() error { return ops.ChangePassword(ctx, sess, "x", "short") }},
		{"no such operator", 404, func() error {
			return ops.SetRole(ctx, sess, "00000000-0000-0000-0000-000000000000", console.RoleSupport, "r")
		}},
		{"no such person", 404, func() error {
			_, err := ppl.Read(ctx, "00000000-0000-0000-0000-000000000000")
			return err
		}},
		{"support purpose", 400, func() error { return sup.SendCredentialLink(ctx, sess, "u", tenantID, "spam", "r") }},
		{"already scheduled", 409, func() error { return org.ScheduleDeletion(ctx, sess, tenantID, "second ask") }},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			err := c.err()
			if err == nil {
				t.Fatal("no refusal")
			}
			rec := httptest.NewRecorder()
			console.Fail(rec, err, "test")
			if rec.Code != c.want {
				t.Errorf("%v answered %d, want %d", err, rec.Code, c.want)
			}
		})
	}
}

// The setup wizard's confirm step guesses a six-digit code; five wrong guesses
// lock the enrolment, as five wrong sign-ins lock an account, so the right
// code does not then get through.
func TestConfirmingAnAuthenticatorHasAnAttemptLimit(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	account, enrolment, err := console.CreateOperator(ctx, pool, console.NewOperator{
		Email: fmt.Sprintf("confirmlimit+%d@controlplane.test", time.Now().UnixNano()),
		Name:  "Limit", Role: console.RoleSuperadmin, Password: "correct horse battery",
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM operator.operator_accounts WHERE id = $1::uuid`, account.ID)
	})
	right := optest.Code(t, enrolment.Secret, time.Now())
	wrong := "000000"
	if wrong == right {
		wrong = "111111"
	}
	for range 5 {
		if err := console.ConfirmSecondFactor(ctx, pool, account.ID, wrong); err == nil {
			t.Fatal("a wrong code confirmed")
		}
	}
	if err := console.ConfirmSecondFactor(ctx, pool, account.ID, right); err == nil {
		t.Fatal("the sixth attempt was accepted after five wrong codes")
	}
}
