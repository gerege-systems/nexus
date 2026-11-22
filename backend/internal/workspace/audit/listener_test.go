package audit

import (
	"context"
	"sync"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
)

// An organisation's act recorded after the fact reaches the listener (its webhooks); an act of no
// organisation does not.
func TestRecordTellsTheListenerAnOrganisationsActs(t *testing.T) {
	var mu sync.Mutex
	var heard []AuditEvent
	OnRecord(func(_ context.Context, e AuditEvent) {
		mu.Lock()
		defer mu.Unlock()
		heard = append(heard, e)
	})
	t.Cleanup(func() { OnRecord(nil) })

	Record(context.Background(), "11111111-1111-4111-8111-111111111111", "u1", "tenant.profile_updated", "tenant_profile", map[string]any{"field": "name"})
	Record(context.Background(), NoTenant, Anonymous, "auth.login_failed", "session", nil)

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := async.Wait(ctx); err != nil {
		t.Fatal(err)
	}
	mu.Lock()
	defer mu.Unlock()
	if len(heard) != 1 || heard[0].Action != "tenant.profile_updated" || heard[0].UserID != "u1" {
		t.Fatalf("the listener should hear the organisation's act alone, heard %+v", heard)
	}
}
