/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ai

import (
	"context"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/platform/llm/gemini"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

type source struct{ tools []nexus.AssistantTool }

func (s source) AssistantTools() []nexus.AssistantTool { return s.tools }

// grants is a permission store whose every caller holds the same codes.
type grants map[string]bool

func (g grants) GetUserPermissions(context.Context, string, string) (map[string]bool, error) {
	return g, nil
}

// installedHere answers that tenant-1 has the apps named, and only those.
func installedHere(apps ...string) func(context.Context, string) (map[string]bool, error) {
	return func(_ context.Context, tenantID string) (map[string]bool, error) {
		out := map[string]bool{}
		for _, app := range apps {
			out[app] = tenantID == "tenant-1"
		}
		return out, nil
	}
}

// asMember is a request from user-1, a member (an administrator when admin) of tenant-1.
func asMember(admin bool) context.Context {
	return nexus.WithUser(context.Background(), nexus.UserClaims{UserID: "user-1", WorkspaceID: "tenant-1", IsAdmin: admin})
}

// With no app lending data, the copilot can search the platform's docs and
// knowledge and nothing else.
//
// It used to declare erp_summary and search_products whatever was installed,
// and answer them with SQL over commerce's tables. Those tables are still
// created by db/migrations, so the query succeeded and returned zeros — and the
// model reported "0 products, 0 customers" as a count it had taken.
func TestWithNoSourceTheAssistantOffersOnlyPlatformKnowledge(t *testing.T) {
	var service CopilotService
	declared := names(toolDeclarations(service.callerTools(asMember(true), "tenant-1")))
	if len(declared) != 2 || declared[0] != platformDocs || declared[1] != searchKnowledge {
		t.Errorf("a deployment with no assistant source declares %v; want only %q and %q", declared, platformDocs, searchKnowledge)
	}
	for _, gone := range []string{"erp_summary", "search_products"} {
		for _, name := range declared {
			if name == gone {
				t.Errorf("%s is still declared by the platform; it belongs to commerce", gone)
			}
		}
	}
}

// And the prompt says so, because code alone cannot stop the model filling the
// gap from the shape of the question.
func TestWithNoSourceThePromptForbidsInventingNumbers(t *testing.T) {
	var service CopilotService
	prompt := service.systemPrompt(context.Background(), "tenant-1", "en")
	for _, phrase := range []string{"no app lending you organisation data", "never answer it with zero"} {
		if !strings.Contains(prompt, phrase) {
			t.Errorf("the system prompt does not say %q:\n%s", phrase, prompt)
		}
	}
}

// An app's tool reaches the model, and the platform never learns its name.
func TestAProvidedToolIsDeclaredAndCalled(t *testing.T) {
	const appID = "io.example.commerce"
	t.Cleanup(func() { nexus.ProvideAssistant(appID, nil) })

	called := ""
	nexus.ProvideAssistant(appID, source{tools: []nexus.AssistantTool{{
		Name:        "erp_summary",
		Description: "Totals for this organisation.",
		Call: func(_ context.Context, tenantID string, _ map[string]any) (map[string]any, error) {
			called = tenantID
			return map[string]any{"products": 12}, nil
		},
	}}})

	service := CopilotService{appsOf: installedHere(appID)}
	ctx := asMember(false)
	declared := names(toolDeclarations(service.callerTools(ctx, "tenant-1")))
	if len(declared) != 3 {
		t.Fatalf("declared %v; want the platform's docs and knowledge plus the app's tool", declared)
	}

	result := service.executeTool(ctx, "tenant-1", gemini.FunctionCall{Name: "erp_summary"})
	if result["products"] != 12 {
		t.Errorf("the tool's answer did not come back: %v", result)
	}
	if called != "tenant-1" {
		t.Errorf("the tool was called for %q, want tenant-1", called)
	}

	// The prompt stops warning once there is something to look up.
	if strings.Contains(service.systemPrompt(ctx, "tenant-1", "en"), "never answer it with zero") {
		t.Error("the no-data warning is still in the prompt after a source registered")
	}
}

// An app's tool is offered and callable only in an organisation that has the
// app, and a tool that names a permission only to a caller who holds it — the
// model naming a tool it was not offered is refused, and the tool never runs.
func TestAnAppsToolsFollowTheAppAndThePermission(t *testing.T) {
	const appID = "io.example.ledger"
	t.Cleanup(func() { nexus.ProvideAssistant(appID, nil) })
	ran := map[string]int{}
	tool := func(name, permission string) nexus.AssistantTool {
		return nexus.AssistantTool{Name: name, Permission: permission,
			Call: func(context.Context, string, map[string]any) (map[string]any, error) {
				ran[name]++
				return map[string]any{"ok": true}, nil
			}}
	}
	nexus.ProvideAssistant(appID, source{tools: []nexus.AssistantTool{tool("ledger_totals", ""), tool("ledger_salaries", "ledger.salaries")}})

	offered := func(service *CopilotService, ctx context.Context, tenantID string) []string {
		var out []string
		for _, d := range toolDeclarations(service.callerTools(ctx, tenantID)) {
			if d.Name != platformDocs && d.Name != searchKnowledge {
				out = append(out, d.Name)
			}
		}
		return out
	}
	calls := func(service *CopilotService, ctx context.Context, tenantID, name string) bool {
		before := ran[name]
		result := service.executeTool(ctx, tenantID, gemini.FunctionCall{Name: name})
		if (ran[name] > before) != (result["error"] == nil) {
			t.Errorf("%s answered %v but ran %d times", name, result, ran[name]-before)
		}
		return ran[name] > before
	}

	// Not installed (or not enabled) here: nothing offered, nothing callable.
	elsewhere := &CopilotService{appsOf: installedHere("io.example.other"), permissions: grants{"ledger.salaries": true}}
	if got := offered(elsewhere, asMember(true), "tenant-1"); len(got) != 0 {
		t.Errorf("an app this organisation does not have lent %v", got)
	}
	for _, name := range []string{"ledger_totals", "ledger_salaries"} {
		if calls(elsewhere, asMember(true), "tenant-1", name) {
			t.Errorf("%s ran for an organisation without the app", name)
		}
	}

	// Installed, and the caller lacks the permission: only the tool that names none.
	member := &CopilotService{appsOf: installedHere(appID), permissions: grants{}}
	if got := offered(member, asMember(false), "tenant-1"); len(got) != 1 || got[0] != "ledger_totals" {
		t.Errorf("a member without ledger.salaries was offered %v; want only ledger_totals", got)
	}
	if calls(member, asMember(false), "tenant-1", "ledger_salaries") {
		t.Error("a tool needing a permission the caller lacks ran")
	}
	if !calls(member, asMember(false), "tenant-1", "ledger_totals") {
		t.Error("a tool needing no permission did not run for a member")
	}
	// No store to ask: a tool that names a permission is not offered either.
	if got := offered(&CopilotService{appsOf: installedHere(appID)}, asMember(false), "tenant-1"); len(got) != 1 {
		t.Errorf("with no permission store a member was offered %v", got)
	}
	// Nobody signed in: nothing.
	if got := offered(member, context.Background(), "tenant-1"); len(got) != 0 {
		t.Errorf("a request with no caller was offered %v", got)
	}

	// The permission held, or the organisation's administrator: both.
	holder := &CopilotService{appsOf: installedHere(appID), permissions: grants{"ledger.salaries": true}}
	if got := offered(holder, asMember(false), "tenant-1"); len(got) != 2 {
		t.Errorf("a holder of ledger.salaries was offered %v", got)
	}
	if !calls(holder, asMember(false), "tenant-1", "ledger_salaries") {
		t.Error("a tool did not run for a caller who holds its permission")
	}
	if got := offered(member, asMember(true), "tenant-1"); len(got) != 2 {
		t.Errorf("the administrator was offered %v", got)
	}
}

// A tool that fails answers a refusal, not a number. The model states whatever
// it is handed as fact, so an empty result would become "you have none".
func TestAFailingToolIsNotAnEmptyAnswer(t *testing.T) {
	const appID = "io.example.broken"
	t.Cleanup(func() { nexus.ProvideAssistant(appID, nil) })
	nexus.ProvideAssistant(appID, source{tools: []nexus.AssistantTool{{
		Name: "erp_summary",
		Call: func(context.Context, string, map[string]any) (map[string]any, error) {
			return nil, context.DeadlineExceeded
		},
	}}})

	service := CopilotService{appsOf: installedHere(appID)}
	result := service.executeTool(asMember(false), "tenant-1", gemini.FunctionCall{Name: "erp_summary"})
	if result["error"] == nil || result["error"] == "tool not allowed" {
		t.Errorf("a failing tool answered %v rather than its own error", result)
	}
}

// A name nothing declared is refused rather than guessed at.
func TestAnUnknownToolIsRefused(t *testing.T) {
	var service CopilotService
	result := service.executeTool(context.Background(), "tenant-1", gemini.FunctionCall{Name: "search_products"})
	if result["error"] != "tool not allowed" {
		t.Errorf("an undeclared tool answered %v", result)
	}
}

func names(declarations []gemini.FunctionDeclaration) []string {
	out := make([]string, 0, len(declarations))
	for _, d := range declarations {
		out = append(out, d.Name)
	}
	return out
}
