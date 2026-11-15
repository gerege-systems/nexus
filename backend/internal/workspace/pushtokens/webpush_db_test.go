/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package pushtokens

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

// decrypt is the browser's side of RFC 8291: what the service worker is handed.
func decrypt(t *testing.T, body []byte, ua *ecdh.PrivateKey, authSecret []byte) []byte {
	t.Helper()
	salt, rs, idlen := body[:16], binary.BigEndian.Uint32(body[16:20]), int(body[20])
	asPublic, sealed := body[21:21+idlen], body[21+idlen:]
	if rs != 4096 {
		t.Fatalf("record size %d", rs)
	}
	as, err := ecdh.P256().NewPublicKey(asPublic)
	if err != nil {
		t.Fatal(err)
	}
	secret, _ := ua.ECDH(as)
	keyInfo := append(append([]byte("WebPush: info\x00"), ua.PublicKey().Bytes()...), asPublic...)
	ikm, _ := hkdf.Key(sha256.New, secret, authSecret, string(keyInfo), 32)
	cek, _ := hkdf.Key(sha256.New, ikm, salt, "Content-Encoding: aes128gcm\x00", 16)
	nonce, _ := hkdf.Key(sha256.New, ikm, salt, "Content-Encoding: nonce\x00", 12)
	block, _ := aes.NewCipher(cek)
	gcm, _ := cipher.NewGCM(block)
	plain, err := gcm.Open(nil, nonce, sealed, nil)
	if err != nil || plain[len(plain)-1] != 0x02 {
		t.Fatalf("not one last record: %v", err)
	}
	return plain[:len(plain)-1]
}

// The sweep end to end in the browser: a notification reaches the person's browser encrypted to its key
// and signed for its push service, in their language, once; a browser the push service no longer knows
// loses its subscription.
func TestWebPushDelivery(t *testing.T) {
	pool, _, userID := pushFixture(t)
	ctx := context.Background()
	t.Setenv("WEB_PUSH_VAPID_PRIVATE_KEY", "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")
	t.Setenv("WEB_PUSH_SUBJECT", "mailto:push@example.mn")
	web, err := webPushFromEnv()
	if err != nil {
		t.Fatal(err)
	}

	var mu sync.Mutex
	got := map[string][]*http.Request{}
	bodies := map[string][][]byte{}
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		mu.Lock()
		got[r.URL.Path] = append(got[r.URL.Path], r)
		bodies[r.URL.Path] = append(bodies[r.URL.Path], b)
		mu.Unlock()
		if strings.HasPrefix(r.URL.Path, "/gone") {
			w.WriteHeader(http.StatusGone)
			return
		}
		w.WriteHeader(http.StatusCreated)
	}))
	t.Cleanup(srv.Close)
	web.http = srv.Client()
	d := &Delivery{db: pool, web: web}

	browser, _ := ecdh.P256().GenerateKey(rand.Reader)
	authSecret := make([]byte, 16)
	_, _ = rand.Read(authSecret)
	subscribe := func(path string) {
		t.Helper()
		tx, err := pool.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		if _, err := tx.Exec(ctx, `SELECT set_config('app.current_user', $1, true)`, userID); err != nil {
			t.Fatal(err)
		}
		if _, err := tx.Exec(ctx, `SELECT registry.subscribe_web_push($1, $2, $3)`,
			srv.URL+path, b64.EncodeToString(browser.PublicKey().Bytes()), b64.EncodeToString(authSecret)); err != nil {
			t.Fatal(err)
		}
		if err := tx.Commit(ctx); err != nil {
			t.Fatal(err)
		}
	}
	stamp := time.Now().UnixNano()
	subscribe(fmt.Sprintf("/ok-%d", stamp))
	subscribe(fmt.Sprintf("/gone-%d", stamp))
	if _, err := pool.Exec(ctx, `UPDATE registry.users SET locale = 'en' WHERE id = $1::uuid`, userID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `SELECT registry.notify($1::uuid, 'io.example.notes', $2, 'notes.note.shared',
		'{"mn":"Тэмдэглэл хуваалцлаа","en":"A note was shared"}', '{"mn":"Төлөвлөгөө","en":"The plan"}', '/apps/notes')`,
		userID, fmt.Sprintf("web-%d", stamp)); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 20; i++ {
		if n, err := d.SendPending(ctx); err != nil {
			t.Fatal(err)
		} else if n == 0 {
			break
		}
	}

	mu.Lock()
	defer mu.Unlock()
	ok := fmt.Sprintf("/ok-%d", stamp)
	if len(got[ok]) != 1 {
		t.Fatalf("the browser got %d pushes", len(got[ok]))
	}
	r := got[ok][0]
	if r.Header.Get("Content-Encoding") != "aes128gcm" || r.Header.Get("TTL") == "" || !strings.HasPrefix(r.Header.Get("Authorization"), "vapid t=") {
		t.Fatalf("headers %v", r.Header)
	}
	var msg map[string]string
	if err := json.Unmarshal(decrypt(t, bodies[ok][0], browser, authSecret), &msg); err != nil {
		t.Fatal(err)
	}
	if msg["title"] != "A note was shared" || msg["body"] != "The plan" || msg["link"] != "/apps/notes" {
		t.Fatalf("the browser read %v", msg)
	}
	var left int
	_ = pool.QueryRow(ctx, `SELECT count(*) FROM registry.web_push_subscriptions WHERE user_id = $1::uuid`, userID).Scan(&left)
	if left != 1 {
		t.Fatalf("%d subscriptions left; the gone one stays", left)
	}
}
