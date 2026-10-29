package launch

import (
	"context"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
)

func item(t *testing.T, items []Item, id string) Item {
	t.Helper()
	for _, it := range items {
		if it.ID == id {
			return it
		}
	}
	t.Fatalf("no %q step in %+v", id, items)
	return Item{}
}

// The first organisation counts once somebody active holds its admin role.
func TestAnOrganisationCountsOnceItHasAnAdmin(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	service := New(operator.New(pool), pool)
	// Other tests leave organisations behind; this one needs to start from none
	// administered, so it reads the step before and after its own admin only
	// when the database holds no administered organisation yet.
	before, err := service.Items(ctx)
	if err != nil {
		t.Fatalf("items: %v", err)
	}
	if item(t, before, "organisation").Done {
		t.Skip("the test database already holds an administered organisation")
	}

	tenantID, _ := optest.Tenant(t, pool)
	userID, _ := optest.Person(t, pool, tenantID)
	items, _ := service.Items(ctx)
	if org := item(t, items, "organisation"); org.Done || org.Detail != "no_admin" {
		t.Fatalf("an organisation with no admin should be no_admin: %+v", org)
	}

	// A new organisation is seeded with its roles; admin is one of them.
	var roleID string
	if err := pool.QueryRow(ctx,
		`SELECT id::text FROM workspace.roles WHERE tenant_id = $1::uuid AND code = 'admin'`,
		tenantID).Scan(&roleID); err != nil {
		t.Fatalf("find the admin role: %v", err)
	}
	if _, err := pool.Exec(ctx,
		`INSERT INTO workspace.membership_roles (membership_id, role_id)
		 SELECT id, $2::uuid FROM workspace.memberships WHERE tenant_id = $1::uuid AND user_id = $3::uuid`,
		tenantID, roleID, userID); err != nil {
		t.Fatalf("make the person admin: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM workspace.roles WHERE id = $1::uuid`, roleID)
	})

	items, _ = service.Items(ctx)
	if org := item(t, items, "organisation"); !org.Done {
		t.Fatalf("an organisation with an active admin should be done: %+v", org)
	}
}
