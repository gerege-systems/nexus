/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package releases

// Core updates: which snapshot of this core a distribution is running, and
// whether a newer one is waiting to be merged.
//
// A distribution (eidmongolia.mn is one) carries this repository as `core/`,
// pinned by `core/SNAPSHOT`, and its own `.github/workflows/core-sync.yml`
// opens a pull request `core: nexus-gerege-private@<sha8>` on a branch
// `core-sync/<sha12>` whenever the core moves. This screen reads that pull
// request and, when an operator decides to take it, asks the same workflow to
// merge it. The console never merges anything itself: the workflow holds the
// write token, the branch protection still decides, and the console's token
// can only read and dispatch.
//
// The contract with the distribution is three things, written down in
// docs/OPERATIONS.md as well:
//
//   - The image carries a copy of core/SNAPSHOT at CORE_SNAPSHOT_FILE. Its
//     `ref: <sha>` line is what is running; an optional `date: <RFC 3339>`
//     line is when that commit was made.
//   - The pull request body carries the commits it brings in a fenced block:
//
//     ```core-commits
//     1a2b3c4d The subject line of the commit
//     5e6f7a8b Another one
//     ```
//
//     One commit per line, an abbreviated or full hash, one space, the
//     subject. Anything else in the body is ignored.
//   - The workflow accepts a `merge_pr` input on workflow_dispatch and merges
//     that pull request (after checking, on its side, that it is its own
//     core-sync branch).
//
// Off unless CORE_SYNC_REPOSITORY and GITHUB_SYNC_TOKEN are both set: the
// screen then says which names are missing rather than failing.
//
// The same contract holds for a distribution kept on GitLab
// (CORE_SYNC_PROVIDER=gitlab): merge requests instead of pull requests, the
// head pipeline instead of statuses and check runs, and a pipeline trigger
// with MERGE_MR=<iid> instead of the workflow dispatch. updates_gitlab.go.

import (
	"bufio"
	"cmp"
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/config"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/corerelease"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

const (
	// syncBranchPrefix is how the distribution's workflow names its branches.
	syncBranchPrefix = "core-sync/"
	// updatesTTL is how long one read of GitHub answers the screen. Four calls
	// per read against a limit of five thousand an hour is nothing, but a
	// screen left open with a refresh button is a loop somebody will press.
	updatesTTL = 60 * time.Second
	// maxCommits bounds the list a pull request body can make this process
	// hold; a sync that brings more is shown as its first maxCommits.
	maxCommits = 200
	// maxSubject bounds one subject line, in runes.
	maxSubject = 200
)

// CI states, rolled up from the statuses and check runs of the head commit.
const (
	CISuccess = "success"
	CIPending = "pending"
	CIFailure = "failure"
)

// Updates is what GET /updates answers.
type Updates struct {
	// Provider is where the distribution lives: github or gitlab. The screen
	// words its links by it; everything else in the answer is the same.
	Provider string `json:"provider"`
	// Configured is false when an env the provider needs is missing; Missing
	// names which.
	Configured bool     `json:"configured"`
	Missing    []string `json:"missing,omitempty"`
	Repository string   `json:"repository,omitempty"`
	Running    Running  `json:"running"`
	// Pending is the newest open core-sync pull request, nil when there is
	// none — the core is current.
	Pending *PendingUpdate `json:"pending"`
	// GitHubError is set when the provider could not be read — GitHub or,
	// despite the name, GitLab; the name is kept for the screens already
	// reading it: "unauthorized" (the
	// token is wrong, expired or lacks a scope), "not_found" (the repository
	// name is wrong or the token cannot see it) or "unavailable". Pending is
	// then nil and means nothing.
	GitHubError string    `json:"github_error,omitempty"`
	CheckedAt   time.Time `json:"checked_at"`
	// Newer is the core releases the App Store registry lists above this
	// binary's version, newest first (kernel/corerelease): what is waiting
	// whether or not a core-sync pull request has been opened for it yet.
	Newer []corerelease.Release `json:"newer"`
	// RegistryCheckedAt is when the registry last answered; zero when no
	// registry is configured or it has not answered yet.
	RegistryCheckedAt *time.Time `json:"registry_checked_at,omitempty"`
}

// Running is what this binary was built from.
type Running struct {
	// CoreSHA is the `ref:` of the snapshot file, empty when the image has
	// none (a deployment of this repository itself, or a distribution that
	// has not started baking it in).
	CoreSHA string `json:"core_sha"`
	// CoreDate is the snapshot's optional `date:` line.
	CoreDate *time.Time `json:"core_date"`
	Platform string     `json:"platform"`
	Release  string     `json:"release"`
}

// PendingUpdate is one core-sync pull request.
type PendingUpdate struct {
	Number    int       `json:"number"`
	URL       string    `json:"url"`
	Title     string    `json:"title"`
	Branch    string    `json:"branch"`
	HeadSHA   string    `json:"head_sha"`
	TargetSHA string    `json:"target_sha"`
	CreatedAt time.Time `json:"created_at"`
	// CI is success, pending or failure.
	CI string `json:"ci"`
	// MergeableState is GitHub's own word (clean, blocked, behind, dirty,
	// unstable, unknown…), passed through for the operator to read.
	MergeableState string   `json:"mergeable_state"`
	Commits        []Commit `json:"commits"`

	// targetBranch is the branch a GitLab merge request goes into, which is
	// where its merge pipeline is triggered. Not in the answer.
	targetBranch string
}

// Commit is one line of the pull request's core-commits block.
type Commit struct {
	SHA     string `json:"sha"`
	Subject string `json:"subject"`
}

var (
	// ErrUpdatesNotConfigured is a deployment with no sync repository or token.
	ErrUpdatesNotConfigured = errors.New("this deployment has no core-sync repository or token")
	// ErrNotThePendingUpdate is an apply for a pull request that is not the
	// current core-sync one — closed, superseded, or never one.
	ErrNotThePendingUpdate = errors.New("that pull request is not the pending core update")
	// ErrUpdateNotGreen is an apply before the pull request's CI has passed.
	ErrUpdateNotGreen = errors.New("the core update's CI has not passed")
	// ErrNothingToPrepare is a prepare with no newer core in the App Store, or
	// with a core-sync pull request already open for one.
	ErrNothingToPrepare = errors.New("there is no newer core to prepare, or its pull request is already open")
	// ErrPrepareUnsupported is a prepare on a distribution kept on GitLab, whose
	// pipeline only merges.
	ErrPrepareUnsupported = errors.New("preparing a core update is not supported on GitLab")
	// ErrGitHubUnavailable is GitHub failing to answer a read.
	ErrGitHubUnavailable = errors.New("GitHub could not be read")
	// ErrGitLabUnavailable is the same for a distribution kept on GitLab.
	ErrGitLabUnavailable = errors.New("GitLab could not be read")

	// Wrapped under either forge's sentinel, so the text still names the forge.
	errForgeUnauthorized = errors.New("unauthorized")
	errForgeNotFound     = errors.New("not found")
)

// Providers, the values of CORE_SYNC_PROVIDER.
const (
	providerGitHub = "github"
	providerGitLab = "gitlab"
)

// syncConfig is the environment, read per request like the deploy's.
// For GitLab, token is the read token and triggerToken the one that starts
// the merge pipeline; workflow is unused.
type syncConfig struct {
	provider, repository, token, workflow, snapshot string
	gitlabURL, triggerToken                         string
}

func syncConfigFromEnv() (syncConfig, []string) {
	cfg := syncConfig{
		provider:   strings.ToLower(cmp.Or(strings.TrimSpace(os.Getenv("CORE_SYNC_PROVIDER")), providerGitHub)),
		repository: strings.TrimSpace(os.Getenv("CORE_SYNC_REPOSITORY")),
		workflow:   cmp.Or(strings.TrimSpace(os.Getenv("CORE_SYNC_WORKFLOW")), "core-sync.yml"),
		snapshot:   cmp.Or(strings.TrimSpace(os.Getenv("CORE_SNAPSHOT_FILE")), "/app/CORE_SNAPSHOT"),
	}
	var missing []string
	need := func(name string, into *string) {
		*into = strings.TrimSpace(os.Getenv(name))
		if *into == "" {
			missing = append(missing, name)
		}
	}
	switch cfg.provider {
	case providerGitHub:
		if cfg.repository == "" {
			missing = append(missing, "CORE_SYNC_REPOSITORY")
		}
		need("GITHUB_SYNC_TOKEN", &cfg.token)
	case providerGitLab:
		need("CORE_SYNC_GITLAB_URL", &cfg.gitlabURL)
		cfg.gitlabURL = strings.TrimRight(cfg.gitlabURL, "/")
		if cfg.repository == "" {
			missing = append(missing, "CORE_SYNC_REPOSITORY")
		}
		need("CORE_SYNC_GITLAB_TOKEN", &cfg.token)
		need("CORE_SYNC_TRIGGER_TOKEN", &cfg.triggerToken)
	default:
		// A misspelt provider is a missing one: naming it beats guessing.
		missing = append(missing, "CORE_SYNC_PROVIDER")
	}
	return cfg, missing
}

// updatesCache holds the last answer from GitHub. On the Service, not a
// package variable: one per screen, and a test gets a fresh one.
type updatesCache struct {
	mu      sync.Mutex
	at      time.Time
	pending *PendingUpdate
}

// CoreUpdates is what the screen shows. A GitHub failure is part of the
// answer rather than an error: what is running is still worth showing.
func (s *Service) CoreUpdates(ctx context.Context) Updates {
	cfg, missing := syncConfigFromEnv()
	answer := Updates{
		Provider:   cfg.provider,
		Configured: len(missing) == 0,
		Missing:    missing,
		Running:    readRunning(cfg.snapshot),
		CheckedAt:  time.Now().UTC(),
		Newer:      corerelease.Default.Newer(config.PlatformVersion),
	}
	if answer.Newer == nil {
		answer.Newer = []corerelease.Release{}
	}
	if at := corerelease.Default.Checked(); !at.IsZero() {
		answer.RegistryCheckedAt = &at
	}
	if !answer.Configured {
		return answer
	}
	answer.Repository = cfg.repository

	s.updates.mu.Lock()
	defer s.updates.mu.Unlock()
	if !s.updates.at.IsZero() && time.Since(s.updates.at) < updatesTTL {
		answer.Pending, answer.CheckedAt = s.updates.pending, s.updates.at
		return answer
	}
	pending, err := s.pendingUpdate(ctx, cfg)
	if err != nil {
		// Logged in full, answered as a word: a GitHub error body can name
		// the token, and its status is all the operator needs.
		slog.Warn("control plane: could not read the core updates", "repository", cfg.repository, "error", err)
		answer.GitHubError = gitHubErrorCode(err)
		return answer
	}
	s.updates.at, s.updates.pending = answer.CheckedAt, pending
	answer.Pending = pending
	return answer
}

// ApplyCoreUpdate asks the distribution's workflow to merge the pending pull
// request. Refused unless prNumber is the current one and its CI has passed;
// both are read again from GitHub here, never from the cache — the screen may
// be a minute old and the button is the one place that must not be.
func (s *Service) ApplyCoreUpdate(ctx context.Context, sess operator.Session, prNumber int, reason string) (string, error) {
	cfg, missing := syncConfigFromEnv()
	if len(missing) > 0 {
		return "", ErrUpdatesNotConfigured
	}
	pending, err := s.pendingUpdate(ctx, cfg)
	if err != nil {
		return "", err
	}
	if pending == nil || pending.Number != prNumber {
		return "", ErrNotThePendingUpdate
	}
	if pending.CI != CISuccess {
		return "", ErrUpdateNotGreen
	}

	after := map[string]any{
		"pr": pending.Number, "head_sha": pending.HeadSHA,
		"target_sha": pending.TargetSHA, "workflow": cfg.workflow,
	}
	link := fmt.Sprintf("https://github.com/%s/actions/workflows/%s", cfg.repository, cfg.workflow)
	if cfg.provider == providerGitLab {
		after = map[string]any{
			"provider": providerGitLab, "mr": pending.Number, "head_sha": pending.HeadSHA,
			"target_sha": pending.TargetSHA, "ref": pending.targetBranch,
		}
	}
	err = s.op.Attempt(ctx, sess, operator.Change{
		Action:     "core.sync.apply",
		TargetType: "platform",
		TargetID:   cfg.repository,
		Reason:     reason,
		After:      after,
	}, func(ctx context.Context) error {
		if cfg.provider == providerGitLab {
			var err error
			link, err = s.triggerMerge(ctx, cfg, pending)
			return err
		}
		return dispatchWorkflow(ctx, s.github, s.githubAPI, cfg.token, cfg.repository, cfg.workflow, "main",
			map[string]string{"merge_pr": strconv.Itoa(pending.Number)})
	})
	if err != nil {
		return "", err
	}

	// The next read should see the merge, not a minute-old pull request.
	s.updates.mu.Lock()
	s.updates.at = time.Time{}
	s.updates.mu.Unlock()

	slog.Warn("control plane: a core update was applied",
		"operator_id", sess.ID, "pr", pending.Number, "repository", cfg.repository)
	return link, nil
}

// PrepareCoreUpdate asks the distribution's workflow to open the core-sync
// pull request for the newest core. Nothing does that on a timer: a
// distribution takes a new core when an operator presses for it, and then
// again to merge once its CI has passed (ApplyCoreUpdate).
func (s *Service) PrepareCoreUpdate(ctx context.Context, sess operator.Session, reason string) (string, error) {
	cfg, missing := syncConfigFromEnv()
	if len(missing) > 0 {
		return "", ErrUpdatesNotConfigured
	}
	if cfg.provider == providerGitLab {
		return "", ErrPrepareUnsupported
	}
	newer := corerelease.Default.Newer(config.PlatformVersion)
	if len(newer) == 0 {
		return "", ErrNothingToPrepare
	}
	pending, err := s.pendingUpdate(ctx, cfg)
	if err != nil {
		return "", err
	}
	if pending != nil {
		return "", ErrNothingToPrepare
	}
	link := fmt.Sprintf("https://github.com/%s/actions/workflows/%s", cfg.repository, cfg.workflow)
	err = s.op.Attempt(ctx, sess, operator.Change{
		Action:     "core.sync.prepare",
		TargetType: "platform",
		TargetID:   cfg.repository,
		Reason:     reason,
		After:      map[string]any{"version": newer[0].Version, "workflow": cfg.workflow},
	}, func(ctx context.Context) error {
		return dispatchWorkflow(ctx, s.github, s.githubAPI, cfg.token, cfg.repository, cfg.workflow, "main", nil)
	})
	if err != nil {
		return "", err
	}
	slog.Warn("control plane: a core update was prepared",
		"operator_id", sess.ID, "version", newer[0].Version, "repository", cfg.repository)
	return link, nil
}

// coreCommitLine is `<hash> <subject>`: seven to forty hex digits, a space,
// and whatever follows.
var coreCommitLine = regexp.MustCompile(`^([0-9a-fA-F]{7,40})\s+(.+)$`)

// hexSHA is a commit hash, abbreviated or full.
var hexSHA = regexp.MustCompile(`^[0-9a-fA-F]{7,40}$`)

// parseCoreCommits reads the ```core-commits block of a pull request body.
// No block is an empty list, not an error: a pull request opened before the
// workflow wrote one still shows, just without its commits.
func parseCoreCommits(body string) []Commit {
	commits := []Commit{}
	inside := false
	scanner := bufio.NewScanner(strings.NewReader(body))
	scanner.Buffer(make([]byte, 0, 4096), 1<<20)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if !inside {
			inside = line == "```core-commits"
			continue
		}
		if strings.HasPrefix(line, "```") {
			break
		}
		match := coreCommitLine.FindStringSubmatch(line)
		if match == nil {
			continue
		}
		subject := []rune(strings.TrimSpace(match[2]))
		if len(subject) > maxSubject {
			subject = append(subject[:maxSubject-1], '…')
		}
		commits = append(commits, Commit{SHA: strings.ToLower(match[1]), Subject: string(subject)})
		if len(commits) == maxCommits {
			break
		}
	}
	return commits
}

// readRunning reads the snapshot file and this binary's own version. A missing
// or unreadable file is an empty CoreSHA; which of the two is in the log.
func readRunning(path string) Running {
	running := Running{
		Platform: config.PlatformVersion,
		Release:  cmp.Or(os.Getenv("RELEASE_VERSION"), os.Getenv("IMAGE_TAG")),
	}
	raw, err := os.ReadFile(path) // #nosec G304 -- CORE_SNAPSHOT_FILE, set by whoever runs the process
	if err != nil {
		if !errors.Is(err, os.ErrNotExist) {
			slog.Warn("control plane: could not read the core snapshot", "path", path, "error", err)
		}
		return running
	}
	for _, line := range strings.Split(string(raw), "\n") {
		key, value, ok := strings.Cut(strings.TrimSpace(line), ":")
		if !ok {
			continue
		}
		value = strings.TrimSpace(value)
		switch strings.TrimSpace(key) {
		case "ref":
			if hexSHA.MatchString(value) {
				running.CoreSHA = strings.ToLower(value)
			}
		case "date":
			if when, err := time.Parse(time.RFC3339, value); err == nil {
				running.CoreDate = &when
			}
		}
	}
	return running
}

func (s *Service) handleUpdates(w http.ResponseWriter, r *http.Request) {
	httpx.JSON(w, http.StatusOK, s.CoreUpdates(r.Context()))
}

func (s *Service) handlePrepareUpdate(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body operator.Reasoned
	if !operator.Decode(w, r, &body) {
		return
	}
	link, err := s.PrepareCoreUpdate(r.Context(), sess, body.Reason)
	if err != nil {
		operator.Fail(w, err, "could not prepare the core update", refusals...)
		return
	}
	httpx.JSON(w, http.StatusAccepted, map[string]string{"status": "started", "url": link})
}

func (s *Service) handleApplyUpdate(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		operator.Reasoned
		PRNumber int `json:"pr_number"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	link, err := s.ApplyCoreUpdate(r.Context(), sess, body.PRNumber, body.Reason)
	if err != nil {
		operator.Fail(w, err, "could not apply the core update", refusals...)
		return
	}
	httpx.JSON(w, http.StatusAccepted, map[string]string{"status": "started", "url": link})
}
