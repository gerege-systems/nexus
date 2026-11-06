package ai

import (
	"context"
	"testing"
)

// A workspace that connected Token Hub is answered through its own key; one without, through
// the platform's provider.
func TestTheAssistantUsesTheWorkspacesTokenHub(t *testing.T) {
	keys := map[string]string{"with": "sk-workspace"}
	UseTenantAIKey(func(_ context.Context, tenantID string) string { return keys[tenantID] })
	t.Cleanup(func() { UseTenantAIKey(nil) })
	s := NewCopilotService(nil)
	ctx := context.Background()

	hub := s.clientFor(ctx, "with")
	if hub == s.chatClient() || s.hubKey != "sk-workspace" {
		t.Fatal("a workspace with Token Hub was not given its own client")
	}
	if s.clientFor(ctx, "with") != hub {
		t.Fatal("the same key built a second client")
	}
	if s.clientFor(ctx, "without") != s.chatClient() {
		t.Fatal("a workspace without Token Hub did not get the platform's client")
	}
}
