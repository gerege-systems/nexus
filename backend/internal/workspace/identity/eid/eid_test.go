package eid_test

import (
	"context"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/identity/eid"
)

func TestEIDAppSessionFlow(t *testing.T) {
	t.Setenv("EID_MOCK_MODE", "true")
	service := eid.NewEIDService()
	now := time.Date(2026, 9, 13, 12, 0, 0, 0, time.UTC)
	service.SetClock(func() time.Time { return now })
	started, err := service.StartByNationalID(context.Background(), "AA90010111", "")
	if err != nil || started.SessionID == "" || started.VerificationCode == "" {
		t.Fatalf("invalid start result: %#v, %v", started, err)
	}
	first, err := service.Poll(context.Background(), started.SessionID)
	if err != nil || first.State != "RUNNING" {
		t.Fatalf("expected RUNNING, got %#v, %v", first, err)
	}
	now = now.Add(1600 * time.Millisecond)
	complete, err := service.Poll(context.Background(), started.SessionID)
	if err != nil || complete.State != "COMPLETE" || complete.Identity == nil || !complete.Identity.VerifiedStatus {
		t.Fatalf("expected verified COMPLETE, got %#v, %v", complete, err)
	}
}
