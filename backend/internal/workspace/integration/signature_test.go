/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package integration

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"
)

// mac is the reference a subscriber would compute.
func mac(secret string, parts ...[]byte) string {
	h := hmac.New(sha256.New, []byte(secret))
	for _, part := range parts {
		h.Write(part)
	}
	return hex.EncodeToString(h.Sum(nil))
}

func TestADeliveryIsSignedWithAndWithoutItsTimestamp(t *testing.T) {
	for _, tc := range []struct {
		name   string
		secret string
		body   string
		at     time.Time
	}{
		{"an event", "signing-secret", `{"event_type":"document.signed"}`, time.Unix(1_800_000_000, 0)},
		{"an empty body", "signing-secret", ``, time.Unix(1_800_000_001, 0)},
		{"sub-second time is dropped", "another-secret", `{"a":1}`, time.Unix(1_800_000_002, 999_000_000)},
	} {
		t.Run(tc.name, func(t *testing.T) {
			header := http.Header{}
			signDelivery(header, tc.secret, []byte(tc.body), tc.at)

			// The header existing subscribers verify covers the body alone,
			// exactly as before.
			if got, want := header.Get(signatureHeader), mac(tc.secret, []byte(tc.body)); got != want {
				t.Fatalf("%s = %q, want %q", signatureHeader, got, want)
			}
			stamp := strconv.FormatInt(tc.at.Unix(), 10)
			if got := header.Get(timestampHeader); got != stamp {
				t.Fatalf("%s = %q, want %q", timestampHeader, got, stamp)
			}
			want := "v1=" + mac(tc.secret, []byte(stamp), []byte("."), []byte(tc.body))
			if got := header.Get(signatureV1Header); got != want {
				t.Fatalf("%s = %q, want %q", signatureV1Header, got, want)
			}
		})
	}
}

// The same body sent at another moment carries another v1 signature, which is
// what lets a subscriber tell a fresh delivery from an old one.
func TestTheTimestampedSignatureChangesWithTheTimestamp(t *testing.T) {
	body := []byte(`{"event_type":"document.signed"}`)
	first, second := http.Header{}, http.Header{}
	signDelivery(first, "signing-secret", body, time.Unix(1_800_000_000, 0))
	signDelivery(second, "signing-secret", body, time.Unix(1_800_000_600, 0))

	if first.Get(signatureHeader) != second.Get(signatureHeader) {
		t.Fatal("the body-only signature changed with the time")
	}
	if first.Get(signatureV1Header) == second.Get(signatureV1Header) {
		t.Fatal("the timestamped signature did not change with the time")
	}
}

func TestAnAttemptCarriesTheSignatureHeadersOnlyWithASecret(t *testing.T) {
	type request struct {
		header http.Header
		body   []byte
	}
	requests := make(chan request, 2)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		requests <- request{header: r.Header.Clone(), body: body}
		w.WriteHeader(http.StatusOK)
	}))
	defer server.Close()

	m := &Manager{httpClient: server.Client()}
	payload := EventPayload{EventType: "document.signed"}
	body := []byte(`{"event_type":"document.signed"}`)

	before := time.Now().Unix()
	if _, failure := m.attemptDelivery(context.Background(),
		dispatchTarget{id: "t", url: server.URL, secret: "signing-secret"}, payload, body); failure != "" {
		t.Fatalf("delivery: %s", failure)
	}
	after := time.Now().Unix()
	signed := <-requests
	got, received := signed.header, signed.body

	if got.Get("X-ERP-Event") != "document.signed" {
		t.Fatalf("event header: %q", got.Get("X-ERP-Event"))
	}
	if want := mac("signing-secret", received); got.Get(signatureHeader) != want {
		t.Fatalf("%s = %q, want %q", signatureHeader, got.Get(signatureHeader), want)
	}
	stamp := got.Get(timestampHeader)
	if sent, err := strconv.ParseInt(stamp, 10, 64); err != nil || sent < before || sent > after {
		t.Fatalf("%s = %q, want a Unix second between %d and %d", timestampHeader, stamp, before, after)
	}
	if want := "v1=" + mac("signing-secret", []byte(stamp+"."), received); got.Get(signatureV1Header) != want {
		t.Fatalf("%s = %q, want %q", signatureV1Header, got.Get(signatureV1Header), want)
	}

	// A subscriber without a secret is sent no signature at all.
	if _, failure := m.attemptDelivery(context.Background(),
		dispatchTarget{id: "t", url: server.URL}, payload, body); failure != "" {
		t.Fatalf("delivery without a secret: %s", failure)
	}
	got = (<-requests).header
	for _, name := range []string{signatureHeader, timestampHeader, signatureV1Header} {
		if got.Get(name) != "" {
			t.Fatalf("%s was sent to a subscriber without a secret: %q", name, got.Get(name))
		}
	}
}
