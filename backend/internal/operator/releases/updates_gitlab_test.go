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
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

const (
	gitlabRepo        = "products/example/example-distribution"
	gitlabProjectPath = "/api/v4/projects/products%2Fexample%2Fexample-distribution"
)

// fakeGitLab answers the three reads a core update needs and the trigger.
// pipeline is the pending merge request's head pipeline status, "" for none.
type fakeGitLab struct {
	mrs         string
	description string
	pipeline    string
	reads       atomic.Int32
	listQuery   url.Values
	trigger     url.Values
	triggered   int
	server      *httptest.Server
}

func newFakeGitLab(t *testing.T) *fakeGitLab {
	t.Helper()
	fake := &fakeGitLab{
		mrs: `[
		  {"iid": 7, "created_at": "2026-09-20T00:00:00Z", "source_branch": "core-sync/aaaaaaaaaaaa",
		   "target_branch": "main", "source_project_id": 2351, "target_project_id": 2351},
		  {"iid": 9, "created_at": "2026-09-24T00:00:00Z", "source_branch": "core-sync/bbbbbbbbbbbb",
		   "target_branch": "main", "source_project_id": 2351, "target_project_id": 2351},
		  {"iid": 11, "created_at": "2026-09-25T00:00:00Z", "source_branch": "core-sync/cccccccccccc",
		   "target_branch": "main", "source_project_id": 4000, "target_project_id": 2351},
		  {"iid": 12, "created_at": "2026-09-25T00:00:00Z", "source_branch": "feature/x",
		   "target_branch": "main", "source_project_id": 2351, "target_project_id": 2351},
		  {"iid": 13, "created_at": "2026-09-25T00:00:00Z", "source_branch": "core-sync/dddddddddddd",
		   "target_branch": "release", "source_project_id": 2351, "target_project_id": 2351}
		]`,
		description: "Some prose.\n\n```core-commits\n1a2b3c4d fix(eid): bind the identity\n5e6f7a8b9c feat: the updates screen\n```",
		pipeline:    "success",
	}
	fake.server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.EscapedPath()
		if r.Method == http.MethodPost && path == gitlabProjectPath+"/trigger/pipeline" {
			if r.Header.Get("PRIVATE-TOKEN") != "" {
				t.Error("the trigger carried the read token")
			}
			_ = r.ParseForm()
			fake.trigger = r.PostForm
			if r.PostForm.Get("token") != "trigger-token" {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			fake.triggered++
			w.WriteHeader(http.StatusCreated)
			_, _ = io.WriteString(w, `{"id": 501, "web_url": "`+fake.server.URL+`/`+gitlabRepo+`/-/pipelines/501"}`)
			return
		}
		if r.Header.Get("PRIVATE-TOKEN") != "read-token" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		switch {
		case r.Method == http.MethodGet && path == gitlabProjectPath:
			_, _ = io.WriteString(w, `{"id": 2351, "default_branch": "main"}`)
		case r.Method == http.MethodGet && path == gitlabProjectPath+"/merge_requests":
			fake.reads.Add(1)
			fake.listQuery = r.URL.Query()
			_, _ = io.WriteString(w, fake.mrs)
		case r.Method == http.MethodGet && path == gitlabProjectPath+"/merge_requests/9":
			description, _ := json.Marshal(fake.description)
			pipeline := `null`
			if fake.pipeline != "" {
				pipeline = `{"id": 500, "status": "` + fake.pipeline + `"}`
			}
			_, _ = io.WriteString(w, `{"iid": 9, "web_url": "https://gitlab.example/`+gitlabRepo+`/-/merge_requests/9",
			  "title": "core: nexus-gerege-private@bbbbbbbb", "created_at": "2026-09-24T00:00:00Z",
			  "source_branch": "core-sync/bbbbbbbbbbbb", "target_branch": "main",
			  "source_project_id": 2351, "target_project_id": 2351, "sha": "head9",
			  "detailed_merge_status": "mergeable", "description": `+string(description)+`,
			  "head_pipeline": `+pipeline+`}`)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(fake.server.Close)
	return fake
}

func configureGitLab(t *testing.T, fake *fakeGitLab) *Service {
	t.Helper()
	t.Setenv("CORE_SYNC_PROVIDER", "gitlab")
	t.Setenv("CORE_SYNC_GITLAB_URL", fake.server.URL+"/")
	t.Setenv("CORE_SYNC_REPOSITORY", gitlabRepo)
	t.Setenv("CORE_SYNC_GITLAB_TOKEN", "read-token")
	t.Setenv("CORE_SYNC_TRIGGER_TOKEN", "trigger-token")
	t.Setenv("GITHUB_SYNC_TOKEN", "")
	t.Setenv("CORE_SNAPSHOT_FILE", filepath.Join(t.TempDir(), "absent"))
	return New(nil)
}

// GitLab needs its address, the project, the read token and the trigger
// token; the screen names each one missing — and not GitHub's token.
func TestGitLabUpdatesUnconfiguredSaysWhatIsMissing(t *testing.T) {
	t.Setenv("CORE_SYNC_PROVIDER", "gitlab")
	for _, name := range []string{"CORE_SYNC_GITLAB_URL", "CORE_SYNC_REPOSITORY", "CORE_SYNC_GITLAB_TOKEN", "CORE_SYNC_TRIGGER_TOKEN", "GITHUB_SYNC_TOKEN"} {
		t.Setenv(name, "")
	}
	t.Setenv("CORE_SNAPSHOT_FILE", filepath.Join(t.TempDir(), "absent"))

	got := New(nil).CoreUpdates(context.Background())
	if got.Configured || got.Provider != "gitlab" || got.Pending != nil {
		t.Fatalf("unconfigured deployment answered %+v", got)
	}
	if strings.Join(got.Missing, ",") != "CORE_SYNC_GITLAB_URL,CORE_SYNC_REPOSITORY,CORE_SYNC_GITLAB_TOKEN,CORE_SYNC_TRIGGER_TOKEN" {
		t.Fatalf("missing = %v", got.Missing)
	}
	if _, err := New(nil).ApplyCoreUpdate(context.Background(), operator.Session{}, 9, "why"); !errors.Is(err, ErrUpdatesNotConfigured) {
		t.Fatalf("apply on an unconfigured deployment: %v", err)
	}

	t.Setenv("CORE_SYNC_PROVIDER", "bitbucket")
	if got := New(nil).CoreUpdates(context.Background()); got.Configured || strings.Join(got.Missing, ",") != "CORE_SYNC_PROVIDER" {
		t.Fatalf("an unknown provider answered %+v", got)
	}
}

// The pending update is the newest core-sync merge request of the project
// itself into its default branch — not a fork's, not another branch's, not
// one into another target — with its commits and its head pipeline.
func TestGitLabUpdatesFindsThePendingMergeRequest(t *testing.T) {
	fake := newFakeGitLab(t)
	service := configureGitLab(t, fake)

	got := service.CoreUpdates(context.Background())
	if !got.Configured || got.Provider != "gitlab" || got.GitHubError != "" || got.Pending == nil {
		t.Fatalf("answer = %+v", got)
	}
	p := got.Pending
	if p.Number != 9 || p.TargetSHA != "bbbbbbbbbbbb" || p.HeadSHA != "head9" || p.CI != CISuccess ||
		p.MergeableState != "mergeable" || !strings.HasSuffix(p.URL, "/-/merge_requests/9") {
		t.Fatalf("pending = %+v", p)
	}
	want := []Commit{{"1a2b3c4d", "fix(eid): bind the identity"}, {"5e6f7a8b9c", "feat: the updates screen"}}
	if len(p.Commits) != len(want) || p.Commits[0] != want[0] || p.Commits[1] != want[1] {
		t.Fatalf("commits = %+v", p.Commits)
	}
	if fake.listQuery.Get("state") != "opened" || fake.listQuery.Get("target_branch") != "main" {
		t.Fatalf("listed with %v", fake.listQuery)
	}

	service.CoreUpdates(context.Background())
	if n := fake.reads.Load(); n != 1 {
		t.Fatalf("GitLab was listed %d times for two reads", n)
	}
}

func TestGitLabUpdatesWithNoMergeRequestIsCurrent(t *testing.T) {
	fake := newFakeGitLab(t)
	fake.mrs = `[]`
	got := configureGitLab(t, fake).CoreUpdates(context.Background())
	if got.Pending != nil || got.GitHubError != "" {
		t.Fatalf("answer = %+v", got)
	}
}

func TestGitLabUpdatesReportsARefusedTokenAsAWord(t *testing.T) {
	fake := newFakeGitLab(t)
	service := configureGitLab(t, fake)
	t.Setenv("CORE_SYNC_GITLAB_TOKEN", "wrong")

	got := service.CoreUpdates(context.Background())
	if got.GitHubError != "unauthorized" || got.Pending != nil {
		t.Fatalf("answer = %+v", got)
	}
}

func TestPipelineCI(t *testing.T) {
	cases := map[string]string{
		"success": CISuccess, "failed": CIFailure, "canceled": CIFailure,
		"": CIPending, "running": CIPending, "pending": CIPending, "created": CIPending,
		"manual": CIPending, "skipped": CIPending, "waiting_for_resource": CIPending,
	}
	for status, want := range cases {
		if got := pipelineCI(status); got != want {
			t.Errorf("%q: %s, want %s", status, got, want)
		}
	}
}

func TestGitLabProjectID(t *testing.T) {
	if got := gitlabProject("2351"); got != "2351" {
		t.Fatalf("numeric id = %s", got)
	}
	if got := gitlabProject(gitlabRepo); got != "products%2Fexample%2Fexample-distribution" {
		t.Fatalf("path = %s", got)
	}
}

// Refused for anything but the current merge request, and for it while its
// pipeline has not passed or has none — read fresh, not from the cache.
func TestGitLabApplyingRefusesTheWrongMergeRequestAndRedCI(t *testing.T) {
	fake := newFakeGitLab(t)
	service := configureGitLab(t, fake)
	sess := operator.Session{Operator: operator.Operator{ID: "1"}}

	for _, iid := range []int{7, 11, 12, 13} {
		if _, err := service.ApplyCoreUpdate(context.Background(), sess, iid, "take it"); !errors.Is(err, ErrNotThePendingUpdate) {
			t.Fatalf("merge request !%d: %v", iid, err)
		}
	}

	service.CoreUpdates(context.Background()) // green, and cached
	for _, status := range []string{"failed", "running", ""} {
		fake.pipeline = status
		if _, err := service.ApplyCoreUpdate(context.Background(), sess, 9, "take it"); !errors.Is(err, ErrUpdateNotGreen) {
			t.Fatalf("pipeline %q: %v", status, err)
		}
	}
	if fake.triggered != 0 || fake.trigger != nil {
		t.Fatal("a refused apply triggered the pipeline")
	}
}

// What the pipeline receives: the trigger token, the target branch, and the
// merge request to merge — and the answer is the pipeline's page.
func TestGitLabTriggerSendsTheMergeVariable(t *testing.T) {
	fake := newFakeGitLab(t)
	service := configureGitLab(t, fake)
	cfg, missing := syncConfigFromEnv()
	if len(missing) > 0 {
		t.Fatal(missing)
	}
	pending, err := service.pendingUpdate(context.Background(), cfg)
	if err != nil || pending == nil {
		t.Fatalf("pending = %+v, %v", pending, err)
	}

	link, err := service.triggerMerge(context.Background(), cfg, pending)
	if err != nil {
		t.Fatal(err)
	}
	if fake.trigger.Get("token") != "trigger-token" || fake.trigger.Get("ref") != "main" ||
		fake.trigger.Get("variables[MERGE_MR]") != "9" || len(fake.trigger) != 3 {
		t.Fatalf("triggered with %v", fake.trigger)
	}
	if link != fake.server.URL+"/"+gitlabRepo+"/-/pipelines/501" {
		t.Fatalf("link = %s", link)
	}

	// A refused trigger is the sentinel, with no body in it.
	cfg.triggerToken = "wrong"
	if _, err := service.triggerMerge(context.Background(), cfg, pending); !errors.Is(err, ErrPipelineRefused) {
		t.Fatalf("wrong trigger token: %v", err)
	}
}
