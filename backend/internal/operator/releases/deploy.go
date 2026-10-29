/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package releases

import (
	"bytes"
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// deployWorkflow is the file name in .github/workflows. Configurable, because a
// fork may have renamed it, and defaulted because most have not.
func deployWorkflow() string {
	return cmp.Or(os.Getenv("GITHUB_DEPLOY_WORKFLOW"), "deploy-dev.yml")
}

// TriggerDeploy asks GitHub to run the deployment workflow at a ref.
//
// Returns the address of the workflow's own page, because the console
// deliberately does not follow the run: watching it would mean polling
// somebody else's API for minutes, and GitHub already has a screen for it that
// shows more than this console ever should.
func (s *Service) TriggerDeploy(ctx context.Context, sess operator.Session, ref, reason string) (string, error) {
	token := strings.TrimSpace(os.Getenv("GITHUB_DEPLOY_TOKEN"))
	repository := strings.TrimSpace(os.Getenv("GITHUB_REPOSITORY"))
	if token == "" || repository == "" {
		return "", ErrDeployNotConfigured
	}
	if ref = strings.TrimSpace(ref); ref == "" {
		ref = "main"
	}

	runsURL := fmt.Sprintf("https://github.com/%s/actions/workflows/%s", repository, deployWorkflow())
	err := s.op.Attempt(ctx, sess, operator.Change{
		Action:     "deploy.trigger",
		TargetType: "platform",
		TargetID:   repository,
		Reason:     reason,
		After:      map[string]any{"ref": ref, "workflow": deployWorkflow()},
	}, func(ctx context.Context) error {
		return dispatchWorkflow(ctx, s.github, s.githubAPI, token, repository, deployWorkflow(), ref, nil)
	})
	if err != nil {
		return "", err
	}
	slog.Warn("control plane: a deployment was triggered",
		"operator_id", sess.ID, "ref", ref, "repository", repository)
	return runsURL, nil
}

// dispatchWorkflow runs a workflow at a ref, with inputs when it declares any.
// Shared by the deployment and the core update, which differ only in which
// repository, token and workflow they name.
func dispatchWorkflow(ctx context.Context, client *http.Client, api, token, repository, workflow, ref string,
	inputs map[string]string) error {
	payload := map[string]any{"ref": ref}
	if len(inputs) > 0 {
		payload["inputs"] = inputs
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	address := fmt.Sprintf("%s/repos/%s/actions/workflows/%s/dispatches", api, repository, workflow)

	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()

	request, err := http.NewRequestWithContext(ctx, http.MethodPost, address, bytes.NewReader(body))
	if err != nil {
		return err
	}
	request.Header.Set("Authorization", "Bearer "+token)
	request.Header.Set("Accept", "application/vnd.github+json")
	request.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	request.Header.Set("Content-Type", "application/json")

	response, err := client.Do(request)
	if err != nil {
		return fmt.Errorf("%w: %w", ErrDeployRefused, err)
	}
	defer func() { _ = response.Body.Close() }()

	// 204 is what a dispatch answers with. Anything else is reported without
	// the response body, which on this endpoint can name the token.
	if response.StatusCode != http.StatusNoContent {
		return fmt.Errorf("%w: %d", ErrDeployRefused, response.StatusCode)
	}
	return nil
}

var (
	// ErrDeployNotConfigured is a deployment with no token.
	ErrDeployNotConfigured = errors.New("this deployment has no GitHub token for the deploy workflow")
	// ErrDeployRefused is GitHub saying no.
	ErrDeployRefused = errors.New("GitHub refused to start the workflow")
)

func (s *Service) handleDeploy(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		operator.Reasoned
		Ref string `json:"ref"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	link, err := s.TriggerDeploy(r.Context(), sess, body.Ref, body.Reason)
	if err != nil {
		operator.Fail(w, err, "could not trigger the deployment", refusals...)
		return
	}
	httpx.JSON(w, http.StatusAccepted, map[string]string{"status": "started", "url": link})
}
