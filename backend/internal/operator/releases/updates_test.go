/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package releases

import (
	"context"
	"crypto/ed25519"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/corerelease"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

const syncRepo = "gerege-systems/example-distribution"

// fakeGitHub answers the four reads a core update needs. prBody, status and
// checks are what the pending pull request's head reports.
type fakeGitHub struct {
	pulls    string
	prBody   string
	status   string
	checks   string
	reads    atomic.Int32
	dispatch []byte
	server   *httptest.Server
}

func newFakeGitHub(t *testing.T) *fakeGitHub {
	t.Helper()
	fake := &fakeGitHub{
		pulls: `[
		  {"number": 7, "created_at": "2026-09-20T00:00:00Z",
		   "head": {"ref": "core-sync/aaaaaaaaaaaa", "sha": "old", "repo": {"full_name": "` + syncRepo + `"}}},
		  {"number": 9, "created_at": "2026-09-24T00:00:00Z",
		   "head": {"ref": "core-sync/bbbbbbbbbbbb", "sha": "head9", "repo": {"full_name": "` + syncRepo + `"}}},
		  {"number": 11, "created_at": "2026-09-25T00:00:00Z",
		   "head": {"ref": "core-sync/cccccccccccc", "sha": "fork", "repo": {"full_name": "someone/fork"}}},
		  {"number": 12, "created_at": "2026-09-25T00:00:00Z",
		   "head": {"ref": "feature/x", "sha": "other", "repo": {"full_name": "` + syncRepo + `"}}}
		]`,
		prBody: "Some prose.\n\n```core-commits\n1a2b3c4d fix(eid): bind the identity\n5e6f7a8b9c feat: the updates screen\nnot a commit line\n```\n\n```\ndeadbeef outside the block\n```",
		status: `{"state": "success", "total_count": 1}`,
		checks: `{"check_runs": [{"status": "completed", "conclusion": "success"}, {"status": "completed", "conclusion": "skipped"}]}`,
	}
	fake.server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer sync-token" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		prefix := "/repos/" + syncRepo
		switch {
		case r.Method == http.MethodGet && r.URL.Path == prefix+"/pulls":
			fake.reads.Add(1)
			_, _ = io.WriteString(w, fake.pulls)
		case r.Method == http.MethodGet && r.URL.Path == prefix+"/pulls/9":
			body, _ := json.Marshal(fake.prBody)
			_, _ = io.WriteString(w, `{"number": 9, "html_url": "https://github.com/`+syncRepo+`/pull/9",
			  "title": "core: nexus-gerege-private@bbbbbbbb", "created_at": "2026-09-24T00:00:00Z",
			  "mergeable_state": "clean", "body": `+string(body)+`,
			  "head": {"ref": "core-sync/bbbbbbbbbbbb", "sha": "head9", "repo": {"full_name": "`+syncRepo+`"}}}`)
		case r.Method == http.MethodGet && r.URL.Path == prefix+"/commits/head9/status":
			_, _ = io.WriteString(w, fake.status)
		case r.Method == http.MethodGet && r.URL.Path == prefix+"/commits/head9/check-runs":
			_, _ = io.WriteString(w, fake.checks)
		case r.Method == http.MethodPost && r.URL.Path == prefix+"/actions/workflows/core-sync.yml/dispatches":
			fake.dispatch, _ = io.ReadAll(r.Body)
			w.WriteHeader(http.StatusNoContent)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(fake.server.Close)
	return fake
}

func configureSync(t *testing.T, fake *fakeGitHub) *Service {
	t.Helper()
	t.Setenv("CORE_SYNC_REPOSITORY", syncRepo)
	t.Setenv("GITHUB_SYNC_TOKEN", "sync-token")
	t.Setenv("CORE_SYNC_WORKFLOW", "")
	t.Setenv("CORE_SNAPSHOT_FILE", filepath.Join(t.TempDir(), "absent"))
	service := New(nil)
	service.githubAPI = fake.server.URL
	return service
}

// With no repository or token the screen says so, names what is missing, and
// asks GitHub nothing.
func TestCoreUpdatesUnconfiguredSaysWhatIsMissing(t *testing.T) {
	t.Setenv("CORE_SYNC_REPOSITORY", "")
	t.Setenv("GITHUB_SYNC_TOKEN", "")
	t.Setenv("CORE_SNAPSHOT_FILE", filepath.Join(t.TempDir(), "absent"))

	got := New(nil).CoreUpdates(context.Background())
	if got.Configured || got.Pending != nil {
		t.Fatalf("unconfigured deployment answered %+v", got)
	}
	if strings.Join(got.Missing, ",") != "CORE_SYNC_REPOSITORY,GITHUB_SYNC_TOKEN" {
		t.Fatalf("missing = %v", got.Missing)
	}
	if _, err := New(nil).ApplyCoreUpdate(context.Background(), operator.Session{}, 9, "why"); !errors.Is(err, ErrUpdatesNotConfigured) {
		t.Fatalf("apply on an unconfigured deployment: %v", err)
	}
}

// The pending update is the newest core-sync pull request of the repository
// itself — not a fork's branch of the same name, not any other branch — with
// its commits read from the block and its CI rolled up.
func TestCoreUpdatesFindsThePendingPullRequest(t *testing.T) {
	fake := newFakeGitHub(t)
	service := configureSync(t, fake)

	got := service.CoreUpdates(context.Background())
	if !got.Configured || got.GitHubError != "" || got.Pending == nil {
		t.Fatalf("answer = %+v", got)
	}
	p := got.Pending
	if p.Number != 9 || p.TargetSHA != "bbbbbbbbbbbb" || p.HeadSHA != "head9" || p.CI != CISuccess || p.MergeableState != "clean" {
		t.Fatalf("pending = %+v", p)
	}
	want := []Commit{{"1a2b3c4d", "fix(eid): bind the identity"}, {"5e6f7a8b9c", "feat: the updates screen"}}
	if len(p.Commits) != len(want) || p.Commits[0] != want[0] || p.Commits[1] != want[1] {
		t.Fatalf("commits = %+v", p.Commits)
	}

	// A second read inside the minute is the cache, not GitHub.
	service.CoreUpdates(context.Background())
	if n := fake.reads.Load(); n != 1 {
		t.Fatalf("GitHub was listed %d times for two reads", n)
	}
}

func TestCoreUpdatesWithNoPullRequestIsCurrent(t *testing.T) {
	fake := newFakeGitHub(t)
	fake.pulls = `[]`
	got := configureSync(t, fake).CoreUpdates(context.Background())
	if got.Pending != nil || got.GitHubError != "" {
		t.Fatalf("answer = %+v", got)
	}
}

// A token GitHub refuses is a word on the screen, and the error body never
// reaches the answer.
func TestCoreUpdatesReportsARefusedTokenAsAWord(t *testing.T) {
	fake := newFakeGitHub(t)
	service := configureSync(t, fake)
	t.Setenv("GITHUB_SYNC_TOKEN", "wrong")

	got := service.CoreUpdates(context.Background())
	if got.GitHubError != "unauthorized" || got.Pending != nil {
		t.Fatalf("answer = %+v", got)
	}
}

func TestParseCoreCommits(t *testing.T) {
	if got := parseCoreCommits("no block here\n1a2b3c4d not inside"); len(got) != 0 {
		t.Fatalf("commits outside a block were read: %+v", got)
	}
	long := strings.Repeat("я", 300)
	got := parseCoreCommits("```core-commits\r\nABCDEF1 " + long + "\r\n```")
	if len(got) != 1 || got[0].SHA != "abcdef1" || len([]rune(got[0].Subject)) != maxSubject {
		t.Fatalf("commits = %+v", got)
	}
}

func TestRollupCI(t *testing.T) {
	done := func(conclusion string) [2]string { return [2]string{"completed", conclusion} }
	cases := []struct {
		name  string
		state string
		count int
		runs  [][2]string
		want  string
	}{
		{"nothing reported yet", "pending", 0, nil, CIPending},
		{"all green", "success", 2, [][2]string{done("success"), done("neutral")}, CISuccess},
		{"checks only", "pending", 0, [][2]string{done("success")}, CISuccess},
		{"a check still running", "success", 1, [][2]string{done("success"), {"in_progress", ""}}, CIPending},
		{"a failed check", "success", 1, [][2]string{done("failure"), {"queued", ""}}, CIFailure},
		{"a cancelled check", "pending", 0, [][2]string{done("cancelled")}, CIFailure},
		{"a failed status", "error", 1, [][2]string{done("success")}, CIFailure},
		{"a pending status", "pending", 1, [][2]string{done("success")}, CIPending},
	}
	for _, c := range cases {
		if got := rollupCI(c.state, c.count, c.runs); got != c.want {
			t.Errorf("%s: %s, want %s", c.name, got, c.want)
		}
	}
}

// The button is refused for anything but the current pull request, and for it
// while its CI has not passed — read fresh, not from the cache.
func TestApplyingRefusesTheWrongPullRequestAndRedCI(t *testing.T) {
	fake := newFakeGitHub(t)
	service := configureSync(t, fake)
	sess := operator.Session{Operator: operator.Operator{ID: "1"}}

	if _, err := service.ApplyCoreUpdate(context.Background(), sess, 7, "take it"); !errors.Is(err, ErrNotThePendingUpdate) {
		t.Fatalf("superseded pull request: %v", err)
	}
	if _, err := service.ApplyCoreUpdate(context.Background(), sess, 11, "take it"); !errors.Is(err, ErrNotThePendingUpdate) {
		t.Fatalf("a fork's pull request: %v", err)
	}

	service.CoreUpdates(context.Background()) // green, and cached
	fake.checks = `{"check_runs": [{"status": "completed", "conclusion": "failure"}]}`
	if _, err := service.ApplyCoreUpdate(context.Background(), sess, 9, "take it"); !errors.Is(err, ErrUpdateNotGreen) {
		t.Fatalf("red CI: %v", err)
	}
	fake.checks = `{"check_runs": [{"status": "in_progress"}]}`
	if _, err := service.ApplyCoreUpdate(context.Background(), sess, 9, "take it"); !errors.Is(err, ErrUpdateNotGreen) {
		t.Fatalf("running CI: %v", err)
	}
	if fake.dispatch != nil {
		t.Fatal("a refused apply dispatched the workflow")
	}
}

// What the workflow receives: main, and the pull request to merge.
func TestDispatchSendsTheMergeInput(t *testing.T) {
	fake := newFakeGitHub(t)
	service := configureSync(t, fake)

	if err := dispatchWorkflow(context.Background(), service.github, service.githubAPI, "sync-token",
		syncRepo, "core-sync.yml", "main", map[string]string{"merge_pr": "9"}); err != nil {
		t.Fatal(err)
	}
	var sent struct {
		Ref    string            `json:"ref"`
		Inputs map[string]string `json:"inputs"`
	}
	if err := json.Unmarshal(fake.dispatch, &sent); err != nil {
		t.Fatalf("dispatch body %q: %v", fake.dispatch, err)
	}
	if sent.Ref != "main" || len(sent.Inputs) != 1 || sent.Inputs["merge_pr"] != "9" {
		t.Fatalf("dispatched %s", fake.dispatch)
	}

	// The deployment's dispatch carries no inputs at all: a workflow that
	// declares none refuses a dispatch that sends some.
	if err := dispatchWorkflow(context.Background(), service.github, service.githubAPI, "sync-token",
		syncRepo, "core-sync.yml", "main", nil); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(fake.dispatch), "inputs") {
		t.Fatalf("dispatched %s", fake.dispatch)
	}
}

func TestReadRunningParsesTheSnapshot(t *testing.T) {
	path := filepath.Join(t.TempDir(), "CORE_SNAPSHOT")
	if err := os.WriteFile(path, []byte("ref: 915694ef1cc25dc10545b62e415d35fd12c97bfb\ndate: 2026-09-24T10:00:00+08:00\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	got := readRunning(path)
	if got.CoreSHA != "915694ef1cc25dc10545b62e415d35fd12c97bfb" || got.CoreDate == nil || got.CoreDate.UTC().Hour() != 2 {
		t.Fatalf("running = %+v", got)
	}
	if got := readRunning(filepath.Join(t.TempDir(), "absent")); got.CoreSHA != "" || got.Platform == "" {
		t.Fatalf("running without a snapshot = %+v", got)
	}
}

// registryListing points corerelease.Default at a registry that lists
// versions, signed as the App Store signs them, for the length of the test.
func registryListing(t *testing.T, versions ...string) {
	t.Helper()
	public, private, _ := ed25519.GenerateKey(nil)
	list := make([]map[string]any, 0, len(versions))
	for _, v := range versions {
		list = append(list, map[string]any{"version": v, "tag": "backend/v" + v, "commit": "abcdef1",
			"released_at": "2026-10-26T09:00:00Z", "kind": "feature", "summary": map[string]string{"mn": "x", "en": "x"}})
	}
	releases, _ := json.Marshal(list)
	generatedAt := "2026-10-26T09:00:00Z"
	signature := ed25519.Sign(private, append([]byte(generatedAt+"\n"), releases...))
	doc, _ := json.Marshal(map[string]any{"generated_at": generatedAt, "key_id": "test",
		"releases": json.RawMessage(releases), "signature": base64.StdEncoding.EncodeToString(signature)})
	registry := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write(doc) }))
	t.Cleanup(registry.Close)

	previous := corerelease.Default
	corerelease.Default = corerelease.New(registry.URL, public, time.Hour)
	t.Cleanup(func() { corerelease.Default = previous })
	if err := corerelease.Default.Refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
}

// Preparing asks the workflow to open the pull request only when the App Store
// has a newer core and none is open for it yet; otherwise it dispatches nothing.
func TestPreparingNeedsANewerCoreAndNoOpenPullRequest(t *testing.T) {
	fake := newFakeGitHub(t)
	service := configureSync(t, fake)
	sess := operator.Session{Operator: operator.Operator{ID: "1"}}

	registryListing(t, "0.0.1")
	if _, err := service.PrepareCoreUpdate(context.Background(), sess, "take it"); !errors.Is(err, ErrNothingToPrepare) {
		t.Fatalf("no newer core: %v", err)
	}
	if fake.reads.Load() != 0 {
		t.Fatal("with nothing newer, GitHub was asked anyway")
	}

	registryListing(t, "999.0.0")
	if _, err := service.PrepareCoreUpdate(context.Background(), sess, "take it"); !errors.Is(err, ErrNothingToPrepare) {
		t.Fatalf("a pull request already open: %v", err)
	}
	if fake.dispatch != nil {
		t.Fatal("a refused prepare dispatched the workflow")
	}

	t.Setenv("CORE_SYNC_PROVIDER", "gitlab")
	t.Setenv("GITLAB_SYNC_TOKEN", "x")
	if _, err := service.PrepareCoreUpdate(context.Background(), sess, "take it"); err == nil {
		t.Fatal("a GitLab distribution was asked to prepare")
	}
}
