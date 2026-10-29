package pushtokens

import (
	"context"
	"encoding/base64"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/secrethash"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// The sweep end to end: a notification written the way a module writes one
// reaches the person's phone once, in their language; a phone that is gone
// loses its token; a person with no phone, or whose account is being deleted,
// is marked and not tried again; yesterday's news is not sent.
func TestPushDelivery(t *testing.T) {
	pool, tenantID, userID := pushFixture(t)
	ctx := context.Background()
	key := make([]byte, 32)
	t.Setenv("PUSH_TOKEN_ENCRYPTION_KEY", base64.StdEncoding.EncodeToString(key))
	client, production, _ := testAPNs(t)
	production.answers["gone-"+userID] = struct {
		status int
		reason string
	}{410, "Unregistered"}
	d := &Delivery{db: pool, apns: client}

	register := func(user, token string) {
		t.Helper()
		sealed, err := encryptPushToken(token)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `SELECT workspace.register_push_token($1, $2, 'APNS', $3, $4, 'mn.gerege.app')`,
			tenantID, user, secrethash.Hex(token), sealed); err != nil {
			t.Fatal(err)
		}
	}
	notify := func(user, key string) string {
		t.Helper()
		if _, err := pool.Exec(ctx, `SELECT registry.notify($1::uuid, 'mn.gerege.bank', $2, 'bank.transfer.received',
			'{"mn":"Мөнгө орлоо","en":"Money received"}', '{"mn":"50,000₮","en":"50,000₮"}', '/apps/bank')`,
			user, key); err != nil {
			t.Fatal(err)
		}
		var id string
		if err := pool.QueryRow(ctx, `SELECT id::text FROM registry.notifications WHERE user_id = $1::uuid AND key = $2`,
			user, key).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	state := func(id string) string {
		t.Helper()
		var s string
		if err := pool.QueryRow(ctx, `SELECT push_state FROM registry.notifications WHERE id = $1::uuid`, id).Scan(&s); err != nil {
			t.Fatal(err)
		}
		return s
	}
	tokens := func(user string) int {
		t.Helper()
		var n int
		_ = pool.QueryRow(ctx, `SELECT count(*) FROM workspace.push_tokens WHERE user_id = $1::uuid`, user).Scan(&n)
		return n
	}
	// The sweep claims the whole database's pending rows; a test asserts only
	// on its own.
	sweep := func() {
		t.Helper()
		for i := 0; i < 20; i++ {
			n, err := d.SendPending(ctx)
			if err != nil {
				t.Fatal(err)
			}
			var left int
			_ = pool.QueryRow(ctx, `SELECT count(*) FROM registry.notifications
			                         WHERE push_state = 'pending' AND created_at > NOW() - interval '1 hour'`).Scan(&left)
			if left == 0 && n == 0 {
				return
			}
		}
	}

	if _, err := pool.Exec(ctx, `UPDATE registry.users SET locale = 'en' WHERE id = $1::uuid`, userID); err != nil {
		t.Fatal(err)
	}
	register(userID, "phone-"+userID)
	register(userID, "gone-"+userID)
	first := notify(userID, fmt.Sprintf("evt-%d", time.Now().UnixNano()))
	stale := notify(userID, fmt.Sprintf("old-%d", time.Now().UnixNano()))
	if _, err := pool.Exec(ctx, `UPDATE registry.notifications SET created_at = NOW() - interval '2 hours' WHERE id = $1::uuid`, stale); err != nil {
		t.Fatal(err)
	}
	before := production.count()
	sweep()
	if got := state(first); got != "sent" {
		t.Fatalf("push_state = %q, want sent", got)
	}
	if got := state(stale); got != "pending" {
		t.Errorf("a two-hour-old notification was swept: %q", got)
	}
	if tokens(userID) != 1 {
		t.Errorf("the Unregistered token is still held (%d tokens)", tokens(userID))
	}
	var mine []map[string]any
	production.mu.Lock()
	for _, body := range production.received[before:] {
		if body["kind"] == "bank.transfer.received" {
			mine = append(mine, body)
		}
	}
	production.mu.Unlock()
	if len(mine) < 2 {
		t.Fatalf("APNs saw %d pushes, want one per token", len(mine))
	}
	alert := mine[0]["aps"].(map[string]any)["alert"].(map[string]any)
	if alert["title"] != "Money received" || mine[0]["link"] != "/apps/bank" {
		t.Errorf("payload = %v", mine[0])
	}

	// Sent once: the next sweep leaves it.
	n := production.count()
	sweep()
	if production.count() != n {
		t.Error("a sent notification was pushed again")
	}

	// No phone: 'none'.
	var lonely string
	if err := pool.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Lonely') RETURNING id::text`,
		fmt.Sprintf("pushlonely-%d@example.mn", time.Now().UnixNano())).Scan(&lonely); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1::uuid`, lonely)
	})
	quiet := notify(lonely, "evt-lonely")
	sweep()
	if got := state(quiet); got != "none" {
		t.Errorf("no phone: push_state = %q, want none", got)
	}

	// Leaving: signed out everywhere, so silent.
	if _, err := pool.Exec(ctx, `UPDATE registry.users SET deletion_scheduled_at = NOW() + interval '30 days' WHERE id = $1::uuid`, userID); err != nil {
		t.Fatal(err)
	}
	n = production.count()
	leaving := notify(userID, fmt.Sprintf("bye-%d", time.Now().UnixNano()))
	sweep()
	if got := state(leaving); got != "none" || production.count() != n {
		t.Errorf("an account being deleted got a push: %q, %d sent", got, production.count()-n)
	}
}

// Signing out removes the caller's own token, and only theirs.
func TestPushRemoval(t *testing.T) {
	pool, tenantID, userID := pushFixture(t)
	ctx := context.Background()
	key := make([]byte, 32)
	t.Setenv("PUSH_TOKEN_ENCRYPTION_KEY", base64.StdEncoding.EncodeToString(key))
	token := "remove-me-" + userID
	sealed, _ := encryptPushToken(token)
	if _, err := pool.Exec(ctx, `SELECT workspace.register_push_token($1, $2, 'APNS', $3, $4, 'mn.gerege.app')`,
		tenantID, userID, secrethash.Hex(token), sealed); err != nil {
		t.Fatal(err)
	}
	remove := func(claims auth.UserClaims, body string) int {
		r := httptest.NewRequest(http.MethodDelete, "/api/v1/push-tokens", strings.NewReader(body))
		ctx := nexus.WithWorkspaceID(r.Context(), claims.WorkspaceID)
		r = r.WithContext(auth.WithUserContext(ctx, claims))
		w := httptest.NewRecorder()
		New(pool).HandleRemovePushToken(w, r)
		return w.Code
	}
	held := func() int {
		var n int
		_ = pool.QueryRow(ctx, `SELECT count(*) FROM workspace.push_tokens WHERE token_hash = $1`, secrethash.Hex(token)).Scan(&n)
		return n
	}
	stranger := auth.UserClaims{UserID: "00000000-0000-0000-0000-000000000001", WorkspaceID: tenantID}
	if code := remove(stranger, `{"token":"`+token+`"}`); code != http.StatusNoContent || held() != 1 {
		t.Fatalf("somebody else's sign-out: %d, held %d", code, held())
	}
	if code := remove(auth.UserClaims{UserID: userID, WorkspaceID: tenantID}, `{"token":"x"}`); code != http.StatusBadRequest {
		t.Fatalf("a short token: %d", code)
	}
	owner := auth.UserClaims{UserID: userID, WorkspaceID: tenantID}
	if code := remove(owner, `{"token":"`+token+`"}`); code != http.StatusNoContent || held() != 0 {
		t.Fatalf("the owner's sign-out: %d, held %d", code, held())
	}
	if !audited(t, pool, tenantID, "push_token.removed") {
		t.Error("no audit row")
	}
}
