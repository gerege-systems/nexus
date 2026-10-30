/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package releases

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

func gitHubErrorCode(err error) string {
	switch {
	case errors.Is(err, errForgeUnauthorized):
		return "unauthorized"
	case errors.Is(err, errForgeNotFound):
		return "not_found"
	default:
		return "unavailable"
	}
}

// pendingUpdate is the newest open pull request from a core-sync branch of
// the repository itself, with its CI rolled up. Nil when there is none.
func (s *Service) pendingUpdate(ctx context.Context, cfg syncConfig) (*PendingUpdate, error) {
	if cfg.provider == providerGitLab {
		return s.gitlabPending(ctx, cfg)
	}
	type ref struct {
		Ref  string `json:"ref"`
		SHA  string `json:"sha"`
		Repo *struct {
			FullName string `json:"full_name"`
		} `json:"repo"`
	}
	type pull struct {
		Number         int       `json:"number"`
		HTMLURL        string    `json:"html_url"`
		Title          string    `json:"title"`
		Body           string    `json:"body"`
		CreatedAt      time.Time `json:"created_at"`
		MergeableState string    `json:"mergeable_state"`
		Head           ref       `json:"head"`
		Base           ref       `json:"base"`
	}

	var open []pull
	if err := s.githubGet(ctx, cfg.token,
		fmt.Sprintf("/repos/%s/pulls?state=open&sort=created&direction=desc&per_page=50", cfg.repository),
		&open); err != nil {
		return nil, err
	}
	var found *pull
	for i := range open {
		candidate := &open[i]
		// A fork can name a branch core-sync/anything. Only the repository's
		// own branches are the workflow's.
		if strings.HasPrefix(candidate.Head.Ref, syncBranchPrefix) &&
			candidate.Head.Repo != nil && strings.EqualFold(candidate.Head.Repo.FullName, cfg.repository) &&
			(found == nil || candidate.CreatedAt.After(found.CreatedAt)) {
			found = candidate
		}
	}
	if found == nil {
		return nil, nil
	}

	// The list leaves mergeable_state out; the pull request itself has it.
	var detail pull
	if err := s.githubGet(ctx, cfg.token,
		fmt.Sprintf("/repos/%s/pulls/%d", cfg.repository, found.Number), &detail); err != nil {
		return nil, err
	}
	ci, err := s.ciState(ctx, cfg, detail.Head.SHA)
	if err != nil {
		return nil, err
	}
	return &PendingUpdate{
		Number:         detail.Number,
		URL:            detail.HTMLURL,
		Title:          detail.Title,
		Branch:         detail.Head.Ref,
		HeadSHA:        detail.Head.SHA,
		TargetSHA:      strings.TrimPrefix(detail.Head.Ref, syncBranchPrefix),
		CreatedAt:      detail.CreatedAt,
		CI:             ci,
		MergeableState: detail.MergeableState,
		Commits:        parseCoreCommits(detail.Body),
	}, nil
}

// ciState rolls the head commit's legacy statuses and check runs into one
// word. Any failure is failure; anything unfinished — or nothing reported at
// all, which is CI that has not started yet — is pending.
func (s *Service) ciState(ctx context.Context, cfg syncConfig, sha string) (string, error) {
	var combined struct {
		State      string `json:"state"`
		TotalCount int    `json:"total_count"`
	}
	if err := s.githubGet(ctx, cfg.token,
		fmt.Sprintf("/repos/%s/commits/%s/status", cfg.repository, sha), &combined); err != nil {
		return "", err
	}
	var checks struct {
		CheckRuns []struct {
			Status     string `json:"status"`
			Conclusion string `json:"conclusion"`
		} `json:"check_runs"`
	}
	if err := s.githubGet(ctx, cfg.token,
		fmt.Sprintf("/repos/%s/commits/%s/check-runs?per_page=100", cfg.repository, sha), &checks); err != nil {
		return "", err
	}

	runs := make([][2]string, 0, len(checks.CheckRuns))
	for _, run := range checks.CheckRuns {
		runs = append(runs, [2]string{run.Status, run.Conclusion})
	}
	return rollupCI(combined.State, combined.TotalCount, runs), nil
}

// rollupCI is ciState's decision, apart from the HTTP. runs are
// (status, conclusion) pairs.
func rollupCI(statusState string, statusCount int, runs [][2]string) string {
	if statusCount == 0 && len(runs) == 0 {
		return CIPending
	}
	pending := false
	if statusCount > 0 {
		switch statusState {
		case "success":
		case "pending":
			pending = true
		default: // failure, error
			return CIFailure
		}
	}
	for _, run := range runs {
		if run[0] != "completed" {
			pending = true
			continue
		}
		switch run[1] {
		case "success", "neutral", "skipped":
		default: // failure, cancelled, timed_out, action_required, stale, startup_failure
			return CIFailure
		}
	}
	if pending {
		return CIPending
	}
	return CISuccess
}

// githubGet reads one JSON document from GitHub's API.
func (s *Service) githubGet(ctx context.Context, token, path string, into any) error {
	return s.forgeGet(ctx, ErrGitHubUnavailable, s.githubAPI+path, map[string]string{
		"Authorization":        "Bearer " + token,
		"Accept":               "application/vnd.github+json",
		"X-GitHub-Api-Version": "2022-11-28",
	}, into)
}

// forgeGet reads one JSON document from GitHub's or GitLab's API, failing
// with unavailable — the forge's own sentinel, whose text is what the operator
// is shown. The response body of a refusal is never read into an error: on
// these endpoints it can name the token, and the status says everything the
// caller acts on.
func (s *Service) forgeGet(ctx context.Context, unavailable error, address string, headers map[string]string, into any) error {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()

	request, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return err
	}
	for name, value := range headers {
		request.Header.Set(name, value)
	}

	response, err := s.github.Do(request)
	if err != nil {
		return fmt.Errorf("%w: %w", unavailable, err)
	}
	defer func() { _ = response.Body.Close() }()

	switch response.StatusCode {
	case http.StatusOK:
	case http.StatusUnauthorized, http.StatusForbidden:
		return fmt.Errorf("%w: %w", unavailable, errForgeUnauthorized)
	case http.StatusNotFound:
		return fmt.Errorf("%w: %w", unavailable, errForgeNotFound)
	default:
		return fmt.Errorf("%w: %d", unavailable, response.StatusCode)
	}
	if err := json.NewDecoder(io.LimitReader(response.Body, 4<<20)).Decode(into); err != nil {
		return fmt.Errorf("%w: decode: %w", unavailable, err)
	}
	return nil
}
