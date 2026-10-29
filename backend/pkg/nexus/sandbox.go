/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package nexus

import (
	"context"
)

// ------------------------------------------------------------------ sandbox

// SandboxWorkspaces answers whether an organisation is a person's sandbox.
//
// A sandbox (POST /api/v1/me/sandbox) is an ordinary organisation — a console,
// roles, members, row-level isolation, all unchanged — opened by one person
// with no legal entity behind it, so that they can try a distribution's apps
// in test mode. The platform keeps it from ever looking like a company: it has
// no legal name, register or tax number, and never will. What it cannot decide
// is what that means inside an app. A payments module lets a sandbox do
// everything in test mode and refuses everything live; that rule is the
// module's, and this is the fact it is written against.
//
// Published as a capability rather than read from registry.tenants, because the
// column is the platform's and a module's own SQL against it would be a second
// definition of "sandbox" the next migration does not know to keep.
type SandboxWorkspaces func(ctx context.Context, workspaceID string) (bool, error)

// WorkspaceIsSandbox reports whether workspaceID is a person's sandbox
// organisation. It answers an error — never "no" — when the platform cannot
// tell: a live-only action allowed because the question could not be asked is
// the mistake this exists to prevent.
func WorkspaceIsSandbox(ctx context.Context, workspaceID string) (bool, error) {
	sandbox, err := Capability[SandboxWorkspaces]()
	if err != nil {
		return false, err
	}
	return sandbox(ctx, workspaceID)
}
