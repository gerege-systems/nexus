/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operator

import (
	"context"
	"fmt"
	"math/rand/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/cache"
	"github.com/go-chi/chi/v5"
)

// startEID asks one console to begin a QR sign-in from addr. With no eID
// configured the door answers 404, so a 429 is the limiter's answer.
func startEID(router http.Handler, addr string) int {
	req := httptest.NewRequest(http.MethodPost, "/api/platform/v1/session/eid/start", nil)
	req.RemoteAddr = addr + ":1234"
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec.Code
}

func consoleRouter(deps ConsoleDeps) http.Handler {
	router := chi.NewRouter()
	New(nil, deps).Routes(router)
	return router
}

// Without Redis the sign-in budget is the per-process one it has always been:
// a burst of five, then a refusal.
func TestConsoleSignInBudgetWithoutRedisIsPerProcess(t *testing.T) {
	t.Setenv("ENVIRONMENT", "development")
	t.Setenv("CONTROL_PLANE_HOST", "")

	router := consoleRouter(ConsoleDeps{})
	for i := range 5 {
		if code := startEID(router, "192.0.2.10"); code == http.StatusTooManyRequests {
			t.Fatalf("request %d of the burst was refused", i+1)
		}
	}
	if code := startEID(router, "192.0.2.10"); code != http.StatusTooManyRequests {
		t.Fatalf("status = %d after the burst, want %d", code, http.StatusTooManyRequests)
	}
}

// Blue and green are two consoles in front of one Redis: an address that
// spends its sign-in budget across both has spent it once.
func TestConsoleSignInBudgetIsSharedAcrossReplicas(t *testing.T) {
	url := os.Getenv("TEST_REDIS_URL")
	if url == "" {
		t.Skip("TEST_REDIS_URL is not set")
	}
	client := cache.Dial(url)
	if client == nil {
		t.Fatal("Dial returned no client")
	}
	if err := client.Ping(context.Background()).Err(); err != nil {
		t.Skipf("Redis is not answering: %v", err)
	}
	t.Cleanup(func() { _ = client.Close() })
	t.Setenv("ENVIRONMENT", "development")
	t.Setenv("CONTROL_PLANE_HOST", "")

	blue := consoleRouter(ConsoleDeps{Redis: client})
	green := consoleRouter(ConsoleDeps{Redis: client})
	// An address of its own, so an earlier run's counter is not this one's.
	addr := fmt.Sprintf("198.51.%d.%d", rand.IntN(256), rand.IntN(254)+1)

	// Three on one, two on the other: five in total, and neither replica's
	// own bucket is empty.
	for i := range 3 {
		if code := startEID(blue, addr); code == http.StatusTooManyRequests {
			t.Fatalf("blue refused request %d", i+1)
		}
	}
	for i := range 2 {
		if code := startEID(green, addr); code == http.StatusTooManyRequests {
			t.Fatalf("green refused request %d; the budget was not shared", i+1)
		}
	}
	if code := startEID(green, addr); code != http.StatusTooManyRequests {
		t.Fatalf("status = %d on the sixth attempt, want %d", code, http.StatusTooManyRequests)
	}
}
