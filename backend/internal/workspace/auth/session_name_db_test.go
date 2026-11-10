package auth_test

import (
	"context"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// An app shows who wrote what from the claims alone, so the name rides on the
// session lookup. Under impersonation it is the person's, not the operator's.
func TestTheClaimsCarryTheCallersName(t *testing.T) {
	pool := openPool(t)
	userID, tenantID := seedMember(t, pool)
	ctx := context.Background()
	if _, err := pool.Exec(ctx, `UPDATE registry.users SET name='Болд Бат' WHERE id=$1`, userID); err != nil {
		t.Fatal(err)
	}
	store := auth.NewSessionStore(pool, 12*time.Hour)

	token, _, err := store.Create(ctx, userID, tenantID, "password", "test", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	for name, tok := range map[string]string{"own": token, "impersonated": seedImpersonation(t, pool, userID, tenantID)} {
		claims, err := store.Resolve(ctx, tok)
		if err != nil {
			t.Fatal(err)
		}
		if claims.Name != "Болд Бат" {
			t.Errorf("%s: Name=%q", name, claims.Name)
		}
	}
}

var _ = time.Hour
