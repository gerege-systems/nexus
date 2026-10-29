package dbguard_test

import (
	"context"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/dbguard"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// OnPlatformPath clears every marker PrepareConn binds on, not only the
// operator's. A context that kept a workspace or a person scope would be bound
// to the tenant role instead, and the one caller that needs the whole schema
// would again read a fraction of it without an error.
func TestOnPlatformPathLeavesNoBinding(t *testing.T) {
	ctx := dbguard.AsOperator(context.Background())
	ctx = nexus.WithWorkspaceID(ctx, "00000000-0000-0000-0000-000000000001")
	ctx = nexus.WithPersonScope(ctx)

	ctx = dbguard.OnPlatformPath(ctx)
	if dbguard.IsOperator(ctx) {
		t.Error("the operator marker survived")
	}
	if id, err := nexus.WorkspaceID(ctx); err == nil && id != "" {
		t.Errorf("the workspace survived: %q", id)
	}
	if nexus.IsPersonScoped(ctx) {
		t.Error("the person scope survived")
	}
}
