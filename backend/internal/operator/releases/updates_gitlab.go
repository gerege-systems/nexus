/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package releases

// Core updates for a distribution kept on GitLab (CORE_SYNC_PROVIDER=gitlab).
//
// The contract is updates.go's, in GitLab's words: the distribution's
// pipeline opens a merge request from `core-sync/<sha12>` into the default
// branch with the same ```core-commits block in its description, and merges
// it when a pipeline is triggered with MERGE_MR=<iid> (its own core-merge
// job, which checks on its side that the iid is its own core-sync branch).
//
// Two tokens, never mixed: CORE_SYNC_GITLAB_TOKEN reads (a project access
// token, Reporter, read_api), and CORE_SYNC_TRIGGER_TOKEN is a pipeline
// trigger token used for nothing but the apply. Neither can merge; the
// pipeline's own job does, under the branch protection.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// ErrPipelineRefused is GitLab saying no to the merge pipeline's trigger.
var ErrPipelineRefused = errors.New("GitLab refused to start the pipeline")

// numericID is a project named by its id rather than its path.
var numericID = regexp.MustCompile(`^[0-9]+$`)

// gitlabProject is CORE_SYNC_REPOSITORY as the API's :id — a numeric id as
// is, a path with every slash escaped (products%2Fgerege-line%2F…).
func gitlabProject(repository string) string {
	if numericID.MatchString(repository) {
		return repository
	}
	return strings.ReplaceAll(url.PathEscape(repository), "/", "%2F")
}

// gitlabPending is pendingUpdate for GitLab: the newest open merge request
// from a core-sync branch of the project itself into its default branch,
// with its head pipeline as the CI. Nil when there is none.
func (s *Service) gitlabPending(ctx context.Context, cfg syncConfig) (*PendingUpdate, error) {
	project := "/projects/" + gitlabProject(cfg.repository)

	var meta struct {
		DefaultBranch string `json:"default_branch"`
	}
	if err := s.gitlabGet(ctx, cfg, project, &meta); err != nil {
		return nil, err
	}
	if meta.DefaultBranch == "" {
		// An empty project has no default branch, and nothing to merge into.
		return nil, nil
	}

	type mergeRequest struct {
		IID                 int       `json:"iid"`
		WebURL              string    `json:"web_url"`
		Title               string    `json:"title"`
		Description         string    `json:"description"`
		CreatedAt           time.Time `json:"created_at"`
		SourceBranch        string    `json:"source_branch"`
		TargetBranch        string    `json:"target_branch"`
		SourceProjectID     int       `json:"source_project_id"`
		TargetProjectID     int       `json:"target_project_id"`
		SHA                 string    `json:"sha"`
		DetailedMergeStatus string    `json:"detailed_merge_status"`
		HeadPipeline        *struct {
			Status string `json:"status"`
		} `json:"head_pipeline"`
	}

	var open []mergeRequest
	if err := s.gitlabGet(ctx, cfg, project+"/merge_requests?state=opened&target_branch="+
		url.QueryEscape(meta.DefaultBranch)+"&order_by=created_at&sort=desc&per_page=50", &open); err != nil {
		return nil, err
	}
	var found *mergeRequest
	for i := range open {
		candidate := &open[i]
		// A fork's merge request comes from another project and can name its
		// branch core-sync/anything. Only the project's own are the pipeline's.
		if strings.HasPrefix(candidate.SourceBranch, syncBranchPrefix) &&
			candidate.SourceProjectID != 0 && candidate.SourceProjectID == candidate.TargetProjectID &&
			candidate.TargetBranch == meta.DefaultBranch &&
			(found == nil || candidate.CreatedAt.After(found.CreatedAt)) {
			found = candidate
		}
	}
	if found == nil {
		return nil, nil
	}

	// The list leaves head_pipeline out; the merge request itself has it.
	var detail mergeRequest
	if err := s.gitlabGet(ctx, cfg, fmt.Sprintf("%s/merge_requests/%d", project, found.IID), &detail); err != nil {
		return nil, err
	}
	pipeline := ""
	if detail.HeadPipeline != nil {
		pipeline = detail.HeadPipeline.Status
	}
	return &PendingUpdate{
		Number:         detail.IID,
		URL:            detail.WebURL,
		Title:          detail.Title,
		Branch:         detail.SourceBranch,
		HeadSHA:        detail.SHA,
		TargetSHA:      strings.TrimPrefix(detail.SourceBranch, syncBranchPrefix),
		CreatedAt:      detail.CreatedAt,
		CI:             pipelineCI(pipeline),
		MergeableState: detail.DetailedMergeStatus,
		Commits:        parseCoreCommits(detail.Description),
		targetBranch:   detail.TargetBranch,
	}, nil
}

// pipelineCI is a head pipeline's status as the screen's word. No pipeline
// yet, and every state still on its way (created, waiting_for_resource,
// preparing, pending, running, manual, scheduled, skipped…), is pending: only
// a pipeline that passed may be merged.
func pipelineCI(status string) string {
	switch status {
	case "success":
		return CISuccess
	case "failed", "canceled":
		return CIFailure
	default:
		return CIPending
	}
}

// triggerMerge starts the distribution's merge pipeline for the pending merge
// request and answers the pipeline's page. The trigger token goes in the form,
// as GitLab's trigger endpoint wants it, and nowhere else.
func (s *Service) triggerMerge(ctx context.Context, cfg syncConfig, pending *PendingUpdate) (string, error) {
	form := url.Values{
		"token":               {cfg.triggerToken},
		"ref":                 {pending.targetBranch},
		"variables[MERGE_MR]": {strconv.Itoa(pending.Number)},
	}
	address := cfg.gitlabURL + "/api/v4/projects/" + gitlabProject(cfg.repository) + "/trigger/pipeline"

	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()

	request, err := http.NewRequestWithContext(ctx, http.MethodPost, address, strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	request.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	response, err := s.github.Do(request)
	if err != nil {
		// The transport's error quotes the URL, not the form: no token in it.
		return "", fmt.Errorf("%w: %w", ErrPipelineRefused, err)
	}
	defer func() { _ = response.Body.Close() }()

	// 201 is a created pipeline. Anything else is reported by its status
	// alone: the body can echo what was sent.
	if response.StatusCode != http.StatusCreated {
		return "", fmt.Errorf("%w: %d", ErrPipelineRefused, response.StatusCode)
	}
	var created struct {
		WebURL string `json:"web_url"`
	}
	_ = json.NewDecoder(io.LimitReader(response.Body, 1<<20)).Decode(&created)
	// The link goes to an operator's browser: only one on this GitLab. The
	// pipeline has started either way; failing the answer would say it had not.
	if !strings.HasPrefix(created.WebURL, cfg.gitlabURL+"/") {
		return pending.URL, nil
	}
	return created.WebURL, nil
}

// gitlabGet reads one JSON document from GitLab's API, as githubGet does from
// GitHub's.
func (s *Service) gitlabGet(ctx context.Context, cfg syncConfig, path string, into any) error {
	return s.forgeGet(ctx, ErrGitLabUnavailable, cfg.gitlabURL+"/api/v4"+path, map[string]string{
		"PRIVATE-TOKEN": cfg.token,
		"Accept":        "application/json",
	}, into)
}
