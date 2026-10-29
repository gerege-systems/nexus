/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package releases

import (
	"context"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// A deployment with no token cannot be triggered, and the refusal names the
// reason rather than failing somewhere inside GitHub's API.
func TestDeployingWithoutATokenIsRefusedBeforeAnythingHappens(t *testing.T) {
	t.Setenv("GITHUB_DEPLOY_TOKEN", "")
	t.Setenv("GITHUB_REPOSITORY", "gerege-systems/nexus-gerege-private")

	service := New(nil)
	if _, err := service.TriggerDeploy(context.Background(),
		operator.Session{Operator: operator.Operator{ID: "1"}}, "v1.2.3", "a release"); err == nil {
		t.Fatal("a deployment was triggered with no token")
	}
}
