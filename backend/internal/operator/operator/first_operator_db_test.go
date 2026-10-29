package operator_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
)

// The wizard's account: written confirmed only with a right code, only while
// there is no operator at all, and with the public site closed.
func TestTheFirstOperatorIsTheOnlyOne(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	email := "first+" + time.Now().Format("150405.000000") + "@controlplane.test"
	secret, _, err := operator.NewTOTPSecret(email)
	if err != nil {
		t.Fatal(err)
	}
	params := operator.NewOperator{Email: email, Name: "First", Role: operator.RoleSuperadmin, Password: "correct horse battery"}

	if _, err := operator.CreateFirstOperator(ctx, pool, params, secret, "000000"); err == nil || errors.Is(err, operator.ErrNotFirst) {
		t.Fatalf("a wrong code: got %v, want a refusal before anything is written", err)
	}

	none, err := operator.None(ctx, pool)
	if err != nil {
		t.Fatal(err)
	}
	if none {
		account, err := operator.CreateFirstOperator(ctx, pool, params, secret, optest.Code(t, secret, time.Now()))
		if errors.Is(err, operator.ErrNotFirst) {
			t.Skip("another package's test made an operator meanwhile")
		}
		if err != nil {
			t.Fatalf("the first operator: %v", err)
		}
		t.Cleanup(func() {
			_, _ = pool.Exec(ctx, `DELETE FROM operator.operator_accounts WHERE id = $1::uuid`, account.ID)
			_, _ = pool.Exec(ctx, `DELETE FROM registry.platform_settings WHERE key = 'platform.launched'`)
		})
		var launched string
		if err := pool.QueryRow(ctx, `SELECT value FROM registry.platform_settings WHERE key = 'platform.launched'`).
			Scan(&launched); err != nil || launched != "false" {
			t.Fatalf("the wizard's account left the site open: %q (%v)", launched, err)
		}
		var confirmed bool
		if err := pool.QueryRow(ctx, `SELECT totp_confirmed_at IS NOT NULL FROM operator.operator_accounts WHERE id = $1::uuid`,
			account.ID).Scan(&confirmed); err != nil || !confirmed {
			t.Fatalf("the first operator's authenticator is not confirmed (%v)", err)
		}
	} else {
		optest.Account(t, pool, operator.RoleSupport)
	}

	params.Email = "second+" + email
	if _, err := operator.CreateFirstOperator(ctx, pool, params, secret, optest.Code(t, secret, time.Now())); !errors.Is(err, operator.ErrNotFirst) {
		t.Fatalf("a second first operator: got %v, want ErrNotFirst", err)
	}
}
