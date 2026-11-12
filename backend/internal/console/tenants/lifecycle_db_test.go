package tenants

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
)

// CP-2's promises, asked of a real database: an organisation cannot be deleted
// by one person, cannot be deleted today, and comes back with one button until
// the grace period runs out. Impersonation leaves a trail on both sides. A
// limit that is hard refuses.

func TestSuspendEndsTheSessionsAndResumeRestores(t *testing.T) {
	pool := optest.Pool(t)
	service := &Service{op: operator.New(pool), db: pool}
	account, _ := optest.Account(t, pool, operator.RoleOperator)
	sess := optest.Session(account)
	tenantID, _ := optest.Tenant(t, pool)
	userID, _ := optest.Person(t, pool, tenantID)

	ctx := context.Background()
	if _, err := pool.Exec(ctx,
		`INSERT INTO workspace.sessions (token_hash, user_id, tenant_id, expires_at)
		 VALUES (repeat('a', 64), $1::uuid, $2::uuid, NOW() + INTERVAL '1 hour')`,
		userID, tenantID); err != nil {
		t.Fatalf("give the person a session: %v", err)
	}

	if err := service.Suspend(ctx, sess, tenantID, "unpaid invoices"); err != nil {
		t.Fatalf("suspend: %v", err)
	}

	var suspended bool
	var reason string
	if err := pool.QueryRow(ctx,
		`SELECT suspended_at IS NOT NULL, suspension_reason FROM registry.tenants WHERE id = $1::uuid`,
		tenantID).Scan(&suspended, &reason); err != nil {
		t.Fatalf("read the organisation: %v", err)
	}
	if !suspended || reason != "unpaid invoices" {
		t.Fatalf("the organisation was not suspended with its reason: %v %q", suspended, reason)
	}

	// The people already signed in are stopped now, not when their sessions
	// would have expired.
	var live int
	if err := pool.QueryRow(ctx,
		`SELECT count(*) FROM workspace.sessions
		  WHERE tenant_id = $1::uuid AND revoked_at IS NULL AND expires_at > NOW()`,
		tenantID).Scan(&live); err != nil {
		t.Fatalf("count the sessions: %v", err)
	}
	if live != 0 {
		t.Fatalf("%d sessions survived the suspension", live)
	}

	if err := service.Resume(ctx, sess, tenantID, "paid"); err != nil {
		t.Fatalf("resume: %v", err)
	}
	if err := pool.QueryRow(ctx,
		`SELECT suspended_at IS NOT NULL FROM registry.tenants WHERE id = $1::uuid`, tenantID).
		Scan(&suspended); err != nil {
		t.Fatalf("read the organisation: %v", err)
	}
	if suspended {
		t.Fatal("the organisation is still suspended after being resumed")
	}
	// Resuming an organisation that is running is a mistake worth naming
	// rather than a silent no-op.
	if err := service.Resume(ctx, sess, tenantID, "again"); !errors.Is(err, ErrNotSuspended) {
		t.Fatalf("resuming a running organisation answered %v", err)
	}
}

// The other half of the sweep: when the day does come, it goes.
func TestTheSweepDeletesWhenTheGracePeriodHasEnded(t *testing.T) {
	pool := optest.Pool(t)
	var told []string
	service := &Service{op: operator.New(pool), db: pool, tenantChanged: func(id string) { told = append(told, id) }}
	tenantID, _ := optest.Tenant(t, pool)
	ctx := context.Background()

	if _, err := pool.Exec(ctx,
		`UPDATE registry.tenants SET deletion_scheduled_at = NOW() - INTERVAL '1 minute' WHERE id = $1::uuid`,
		tenantID); err != nil {
		t.Fatalf("backdate the deletion: %v", err)
	}

	service.SweepDeletions(ctx)

	var alive bool
	if err := pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE id = $1::uuid)`, tenantID).
		Scan(&alive); err != nil {
		t.Fatalf("look for the organisation: %v", err)
	}
	if alive {
		t.Fatal("an organisation whose grace period ended is still there")
	}
	// Every replica must drop what it cached about it.
	if !slices.Contains(told, tenantID) {
		t.Error("the sweep deleted an organisation without invalidating its caches")
	}
}

// Impersonation writes to both trails before anybody has gone anywhere, and
// refuses an organisation that is closed.
func TestImpersonationRecordsBothSides(t *testing.T) {
	pool := optest.Pool(t)
	service := &Service{op: operator.New(pool), db: pool}
	account, _ := optest.Account(t, pool, operator.RoleSupport)
	sess := optest.Session(account)
	tenantID, _ := optest.Tenant(t, pool)
	userID, _ := optest.Person(t, pool, tenantID)
	ctx := context.Background()

	link, err := service.op.BeginImpersonation(ctx, sess, tenantID, userID, "customer reported a missing invoice")
	if err != nil {
		t.Fatalf("begin the impersonation: %v", err)
	}
	if link == "" {
		t.Fatal("no handover link was produced")
	}
	// The token rides in the fragment: a fragment is never sent to a server,
	// so no proxy's access log and no Referer holds the handover.
	if !strings.Contains(link, "/impersonate#token=") || strings.Contains(link, "?") {
		t.Fatalf("the handover link is %q, want the token in the fragment and no query", link)
	}

	// The operator's trail.
	if got := optest.AuditCount(t, pool, account.ID, "user.impersonate"); got != 1 {
		t.Fatalf("the operator audit has %d rows, want 1", got)
	}
	// And the organisation's own — which is the half that makes this
	// answerable by them rather than by us.
	var theirs int
	if err := pool.QueryRow(ctx,
		`SELECT count(*) FROM workspace.audit_events
		  WHERE tenant_id = $1::uuid AND action = 'security.impersonation.requested'`,
		tenantID).Scan(&theirs); err != nil {
		t.Fatalf("read the organisation's trail: %v", err)
	}
	if theirs != 1 {
		t.Fatalf("the organisation's trail has %d rows, want 1", theirs)
	}

	// A person who does not work there cannot be borrowed.
	otherTenant, _ := optest.Tenant(t, pool)
	if _, err := service.op.BeginImpersonation(ctx, sess, otherTenant, userID, "fishing"); !errors.Is(err, operator.ErrNotAMember) {
		t.Fatalf("impersonating a non-member answered %v", err)
	}

	// And a suspended organisation is not a way in.
	if err := service.Suspend(ctx, optest.Session(account), tenantID, "suspended"); err != nil {
		t.Fatalf("suspend: %v", err)
	}
	if _, err := service.op.BeginImpersonation(ctx, sess, tenantID, userID, "still fishing"); !errors.Is(err, operator.ErrTenantSuspended) {
		t.Fatalf("impersonating into a suspended organisation answered %v", err)
	}
}

func TestQuotaIsStoredAndCounted(t *testing.T) {
	pool := optest.Pool(t)
	service := &Service{op: operator.New(pool), db: pool}
	account, _ := optest.Account(t, pool, operator.RoleOperator)
	tenantID, _ := optest.Tenant(t, pool)
	optest.Person(t, pool, tenantID)
	ctx := context.Background()

	limit := 1
	if err := service.SetQuota(ctx, optest.Session(account), tenantID, Quota{
		MaxUsers: &limit, Enforcement: EnforcementHard,
	}, "trial account"); err != nil {
		t.Fatalf("set the limits: %v", err)
	}

	quota, err := service.GetQuota(ctx, tenantID)
	if err != nil {
		t.Fatalf("read the limits: %v", err)
	}
	if quota.MaxUsers == nil || *quota.MaxUsers != 1 {
		t.Fatalf("the user limit came back as %v", quota.MaxUsers)
	}
	if quota.Users != 1 {
		t.Fatalf("the organisation has %d people, want 1", quota.Users)
	}
	// A limit nobody set stays nil rather than becoming zero — the difference
	// between "no limit" and "nobody may join".
	if quota.MaxStorageMB != nil {
		t.Fatalf("an unset storage limit came back as %v", *quota.MaxStorageMB)
	}
	if quota.Enforcement != EnforcementHard {
		t.Fatalf("enforcement is %q", quota.Enforcement)
	}
	if err := service.SetQuota(ctx, optest.Session(account), tenantID,
		Quota{Enforcement: "whenever"}, "typo"); !errors.Is(err, ErrUnknownEnforcement) {
		t.Fatalf("an unknown enforcement mode answered %v", err)
	}
}

// The developer organisation (migration 00195) is built in: the console refuses
// to suspend or delete it, and the database refuses whatever gets past that.
func TestTheRootTenantIsNeverSuspendedOrDeleted(t *testing.T) {
	pool := optest.Pool(t)
	service := &Service{op: operator.New(pool), db: pool}
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	sess := optest.Session(account)
	ctx := context.Background()

	var rootID string
	if err := pool.QueryRow(ctx, `SELECT id::text FROM registry.tenants WHERE root`).Scan(&rootID); err != nil {
		t.Fatalf("the root tenant: %v", err)
	}
	if err := service.Suspend(ctx, sess, rootID, "x"); !errors.Is(err, ErrRootTenant) {
		t.Errorf("suspend: %v, want ErrRootTenant", err)
	}
	if err := service.ScheduleDeletion(ctx, sess, rootID, "x"); !errors.Is(err, ErrRootTenant) {
		t.Errorf("schedule deletion: %v, want ErrRootTenant", err)
	}
	for _, statement := range []string{
		`UPDATE registry.tenants SET suspended_at = NOW() WHERE id = $1::uuid`,
		`UPDATE registry.tenants SET root = FALSE WHERE id = $1::uuid`,
		`DELETE FROM registry.tenants WHERE id = $1::uuid`,
	} {
		if _, err := pool.Exec(ctx, statement, rootID); err == nil {
			t.Errorf("the database allowed %q", statement)
		}
	}
}

// The developer organisation's first admin: needed while it has none, granted once, and the
// grant repeated changes nothing.
func TestTheRootTenantsFirstAdmin(t *testing.T) {
	pool := optest.Pool(t)
	service := &Service{op: operator.New(pool), db: pool}
	ctx := context.Background()

	var rootID string
	if err := pool.QueryRow(ctx, `SELECT id::text FROM registry.tenants WHERE root`).Scan(&rootID); err != nil {
		t.Fatalf("the root tenant: %v", err)
	}
	userID, _ := optest.Person(t, pool, rootID)
	// optest.Person makes them a member; this test starts from a root without an admin.
	if _, err := pool.Exec(ctx,
		`DELETE FROM workspace.membership_roles mr USING workspace.memberships m, workspace.roles r
		  WHERE mr.membership_id = m.id AND mr.role_id = r.id AND m.tenant_id = $1::uuid AND r.code = 'admin'`, rootID); err != nil {
		t.Fatalf("clear the admins: %v", err)
	}
	if needed, err := service.rootAdminNeeded(ctx); err != nil || !needed {
		t.Fatalf("needed = %v, %v before any admin", needed, err)
	}
	for range 2 {
		if err := GrantRootAdmin(ctx, pool, userID); err != nil {
			t.Fatalf("grant: %v", err)
		}
	}
	if needed, err := service.rootAdminNeeded(ctx); err != nil || needed {
		t.Fatalf("needed = %v, %v after the grant", needed, err)
	}
	var grants int
	if err := pool.QueryRow(ctx,
		`SELECT count(*) FROM workspace.membership_roles mr
		   JOIN workspace.memberships m ON m.id = mr.membership_id
		   JOIN workspace.roles r ON r.id = mr.role_id
		  WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid AND r.code = 'admin'`, rootID, userID).Scan(&grants); err != nil || grants != 1 {
		t.Fatalf("admin grants = %d, %v; want 1", grants, err)
	}
}
