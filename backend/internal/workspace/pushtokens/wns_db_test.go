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

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// The sweep end to end on Windows: a channel registers through the handler
// (00243 lets 'WNS' in), a notification reaches it once as a toast in the
// person's language, and a channel WNS calls gone is removed.
func TestWNSDelivery(t *testing.T) {
	pool, tenantID, userID := pushFixture(t)
	ctx := context.Background()
	t.Setenv("PUSH_TOKEN_ENCRYPTION_KEY", base64.StdEncoding.EncodeToString(make([]byte, 32)))
	client, fake := testWNS(t)
	fake.set(func(f *fakeWNS) { f.answers["gone-"+userID] = http.StatusGone })
	d := &Delivery{db: pool, wns: client}

	h := New(pool)
	register := func(token string) int {
		t.Helper()
		r := httptest.NewRequest(http.MethodPost, "/api/v1/push-tokens",
			strings.NewReader(`{"provider":"wns","token":"`+token+`","app_id":"GeregeSystems.Nexus_8wekyb3d8bbwe"}`))
		claims := auth.UserClaims{UserID: userID, WorkspaceID: tenantID}
		r = r.WithContext(auth.WithUserContext(nexus.WithWorkspaceID(r.Context(), tenantID), claims))
		w := httptest.NewRecorder()
		h.HandleRegisterPushToken(w, r)
		return w.Code
	}
	tokens := func() int {
		t.Helper()
		var n int
		if err := pool.QueryRow(ctx, `SELECT count(*) FROM workspace.push_tokens WHERE user_id = $1::uuid AND provider = 'WNS'`,
			userID).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if code := register(channel("live-" + userID)); code != http.StatusNoContent {
		t.Fatalf("a WNS channel registered with %d", code)
	}
	if code := register(channel("gone-" + userID)); code != http.StatusNoContent {
		t.Fatalf("a WNS channel registered with %d", code)
	}
	if code := register("https://attacker.example/?token=" + userID); code != http.StatusBadRequest || tokens() != 2 {
		t.Fatalf("another host: %d, %d channels", code, tokens())
	}

	if _, err := pool.Exec(ctx, `UPDATE registry.users SET locale = 'en' WHERE id = $1::uuid`, userID); err != nil {
		t.Fatal(err)
	}
	key := fmt.Sprintf("wns-%d", time.Now().UnixNano())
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
	sweep()
	var state string
	if err := pool.QueryRow(ctx, `SELECT push_state FROM registry.notifications WHERE id = $1::uuid`, id).Scan(&state); err != nil {
		t.Fatal(err)
	}
	if state != "sent" {
		t.Fatalf("push_state = %q, want sent", state)
	}
	if tokens() != 1 {
		t.Errorf("%d channels left, want the live one", tokens())
	}
	var mine []wnsSend
	for _, s := range fake.sends() {
		if strings.Contains(s.uri, userID) {
			mine = append(mine, s)
		}
	}
	if len(mine) != 2 {
		t.Fatalf("WNS saw %d posts, want one per channel", len(mine))
	}
	want := `<toast launch="action=open;id=` + id + `;link=%2Fapps%2Fnotes"><visual><binding template="ToastGeneric">` +
		`<text>A note was shared</text><text>The plan</text></binding></visual></toast>`
	if mine[0].body != want {
		t.Errorf("toast = %s\nwant    %s", mine[0].body, want)
	}

	// Sent once: the next sweep leaves it.
	n := len(fake.sends())
	sweep()
	if len(fake.sends()) != n {
		t.Error("a sent notification was pushed again")
	}
}
