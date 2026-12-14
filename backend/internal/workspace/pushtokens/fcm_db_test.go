package pushtokens

import (
	"context"
	"encoding/base64"
	"fmt"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
)

// The sweep end to end on Android: a notification reaches the person's phone
// once, in their language, with what the app routes on; a token FCM no longer
// knows is removed; an APNs token is not sent to FCM; with FCM refusing the
// service account no token is removed.
func TestFCMDelivery(t *testing.T) {
	pool, tenantID, userID := pushFixture(t)
	ctx := context.Background()
	t.Setenv("PUSH_TOKEN_ENCRYPTION_KEY", base64.StdEncoding.EncodeToString(make([]byte, 32)))
	client, fake := testFCM(t)
	fake.answers["gone-"+userID] = fcmAnswerFor{404,
		`{"error":{"code":404,"status":"NOT_FOUND","details":[{"@type":"type.googleapis.com/google.firebase.fcm.v1.FcmError","errorCode":"UNREGISTERED"}]}}`}
	d := &Delivery{db: pool, fcm: client}

	register := func(provider, token, appID string) {
		t.Helper()
		sealed, err := encryptPushToken(token)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `SELECT workspace.register_push_token($1, $2, $3, $4, $5, $6)`,
			tenantID, userID, provider, secrethash.Hex(token), sealed, appID); err != nil {
			t.Fatal(err)
		}
	}
	notify := func(key string) string {
		t.Helper()
		if _, err := pool.Exec(ctx, `SELECT registry.notify($1::uuid, 'io.example.notes', $2, 'notes.note.shared',
			'{"mn":"Тэмдэглэл хуваалцлаа","en":"A note was shared"}', '{"mn":"Төлөвлөгөө","en":"The plan"}', '/apps/notes')`,
			userID, key); err != nil {
			t.Fatal(err)
		}
		var id string
		if err := pool.QueryRow(ctx, `SELECT id::text FROM registry.notifications WHERE user_id = $1::uuid AND key = $2`,
			userID, key).Scan(&id); err != nil {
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
	tokens := func() int {
		t.Helper()
		var n int
		_ = pool.QueryRow(ctx, `SELECT count(*) FROM workspace.push_tokens WHERE user_id = $1::uuid`, userID).Scan(&n)
		return n
	}
	sweep := func() {
		t.Helper()
		for i := 0; i < 20; i++ {
			if n, err := d.SendPending(ctx); err != nil {
				t.Fatal(err)
			} else if n == 0 {
				return
			}
		}
	}
	mine := func(from int) []map[string]any {
		fake.mu.Lock()
		defer fake.mu.Unlock()
		var out []map[string]any
		for _, body := range fake.received[from:] {
			m := body["message"].(map[string]any)
			if data, _ := m["data"].(map[string]any); data["kind"] == "notes.note.shared" {
				out = append(out, m)
			}
		}
		return out
	}

	if _, err := pool.Exec(ctx, `UPDATE registry.users SET locale = 'en' WHERE id = $1::uuid`, userID); err != nil {
		t.Fatal(err)
	}
	register("FCM", "android-"+userID, "")
	register("FCM", "gone-"+userID, "")
	register("APNS", "iphone-"+userID, "mn.gerege.app")
	before := fake.count()
	first := notify(fmt.Sprintf("fcm-%d", time.Now().UnixNano()))
	sweep()
	if got := state(first); got != "sent" {
		t.Fatalf("push_state = %q, want sent", got)
	}
	if tokens() != 2 {
		t.Errorf("%d tokens left, want the live Android one and the iPhone's", tokens())
	}
	got := mine(before)
	if len(got) != 2 {
		t.Fatalf("FCM saw %d pushes, want one per Android token (none for the iPhone)", len(got))
	}
	for _, m := range got {
		if m["token"] == "iphone-"+userID {
			t.Error("an APNs token was sent to FCM")
		}
	}
	data := got[0]["data"].(map[string]any)
	if got[0]["notification"].(map[string]any)["title"] != "A note was shared" || data["link"] != "/apps/notes" ||
		data["notification_id"] != first || data["body"] != "The plan" {
		t.Errorf("message = %v", got[0])
	}

	// Sent once: the next sweep leaves it.
	n := fake.count()
	sweep()
	if fake.count() != n {
		t.Error("a sent notification was pushed again")
	}

	// Google refusing the service account: failed, and every token is kept.
	client.forget()
	fake.refuseTokens(400, `{"error":"invalid_grant"}`)
	refused := notify(fmt.Sprintf("refused-%d", time.Now().UnixNano()))
	sweep()
	if got := state(refused); got != "failed" {
		t.Errorf("refused service account: push_state = %q, want failed", got)
	}
	if tokens() != 2 {
		t.Errorf("a refused service account removed tokens: %d left", tokens())
	}
}
