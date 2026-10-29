package access

import (
	"context"
	"testing"
)

// A deactivated membership grants nothing: the session middleware refuses
// such a person already, and every other caller of the store (the module
// platform, the gate) has to get the same answer from it.
func TestADeactivatedMembershipHoldsNoPermissions(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	userID, orgID, requestID := asker(t, pool)
	if err := handlersFor(pool).Decide(ctx, orgID, requestID, userID, true); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx,
		`UPDATE workspace.memberships SET active = false WHERE tenant_id = $1::uuid AND user_id = $2::uuid`, orgID, userID); err != nil {
		t.Fatal(err)
	}
	InvalidateTenant(orgID)
	held, err := NewSQLPermissionStore(pool).GetUserPermissions(ctx, orgID, userID)
	if err != nil {
		t.Fatal(err)
	}
	if len(held) != 0 {
		t.Errorf("a deactivated member still holds %v", held)
	}
}
