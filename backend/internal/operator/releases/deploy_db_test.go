/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package releases

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
)

// deploy_test.go already asks whether a deployment with no token is refused.
// This asks the half that needs a database: that the refusal leaves no audit
// row behind, because the trail is what a review reads afterwards and a
// deployment that never happened must not appear in it.
func TestARefusedDeploymentIsNotInTheTrail(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	service := New(op)
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	sess := optest.Session(account)

	t.Setenv("GITHUB_DEPLOY_TOKEN", "")
	t.Setenv("GITHUB_REPOSITORY", "")

	if _, err := service.TriggerDeploy(context.Background(), sess, "main", "release"); !errors.Is(err, ErrDeployNotConfigured) {
		t.Fatalf("a deployment with no token answered %v", err)
	}
	if got := optest.AuditCount(t, pool, account.ID, "deploy.trigger"); got != 0 {
		t.Errorf("a refused deployment wrote %d audit rows", got)
	}
}

// The audit row is committed before GitHub is asked, so a deployment that
// started is never missing from the trail because the commit after it failed,
// and no transaction is held open across the call. A refusal is recorded
// beside the request.
func TestADeploymentIsInTheTrailBeforeGitHubIsAsked(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	service := New(op)
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	sess := optest.Session(account)
	t.Setenv("GITHUB_DEPLOY_TOKEN", "token")
	t.Setenv("GITHUB_REPOSITORY", "gerege/nexus")

	var seen int
	refuse := false
	github := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		seen = optest.AuditCount(t, pool, account.ID, "deploy.trigger")
		if refuse {
			w.WriteHeader(http.StatusUnprocessableEntity)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer github.Close()
	service.githubAPI = github.URL

	if _, err := service.TriggerDeploy(context.Background(), sess, "main", "release"); err != nil {
		t.Fatalf("deploy: %v", err)
	}
	if seen != 1 {
		t.Errorf("GitHub was asked with %d committed audit rows, want 1", seen)
	}

	refuse = true
	if _, err := service.TriggerDeploy(context.Background(), sess, "main", "release"); !errors.Is(err, ErrDeployRefused) {
		t.Fatalf("a refused deployment answered %v", err)
	}
	if got := optest.AuditCount(t, pool, account.ID, "deploy.trigger.failed"); got != 1 {
		t.Errorf("the refusal wrote %d audit rows, want 1", got)
	}
}
