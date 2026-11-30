/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages

import (
	"bytes"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"
)

// The signature as an S3 server checks it: with TEST_RELAY_* naming a real bucket (Garage in Docker
// will do), a presigned PUT stores, GET reads it back, a GET signed with another secret is refused,
// and DELETE removes it.
func TestAPresignedLinkWorksAgainstARealBucket(t *testing.T) {
	endpoint := os.Getenv("TEST_RELAY_ENDPOINT")
	if endpoint == "" {
		t.Skip("set TEST_RELAY_ENDPOINT, TEST_RELAY_BUCKET, TEST_RELAY_KEY_ID, TEST_RELAY_SECRET")
	}
	u, _ := url.Parse(endpoint)
	r := &relayStore{endpoint: u, bucket: os.Getenv("TEST_RELAY_BUCKET"), region: "garage",
		keyID: os.Getenv("TEST_RELAY_KEY_ID"), secret: os.Getenv("TEST_RELAY_SECRET")}
	object := "c0ffee00-0000-4000-8000-000000000000/" + strings.ToLower(time.Now().Format("150405.000"))
	do := func(method, link string, body []byte) (int, []byte) {
		req, _ := http.NewRequest(method, link, bytes.NewReader(body))
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		out, _ := io.ReadAll(res.Body)
		return res.StatusCode, out
	}
	payload := []byte("шифрлэгдсэн chunk-ууд")
	if code, body := do(http.MethodPut, r.presign(http.MethodPut, object, time.Minute, time.Now()), payload); code != http.StatusOK {
		t.Fatalf("PUT %d %s", code, body)
	}
	if code, body := do(http.MethodGet, r.presign(http.MethodGet, object, time.Minute, time.Now()), nil); code != http.StatusOK || !bytes.Equal(body, payload) {
		t.Fatalf("GET %d %q", code, body)
	}
	forged := *r
	forged.secret = "not-the-secret"
	if code, _ := do(http.MethodGet, forged.presign(http.MethodGet, object, time.Minute, time.Now()), nil); code != http.StatusForbidden {
		t.Errorf("a link signed with another secret: %d, want 403", code)
	}
	if code, _ := do(http.MethodGet, r.presign(http.MethodGet, object, time.Second, time.Now().Add(-time.Hour)), nil); code != http.StatusForbidden && code != http.StatusBadRequest {
		t.Errorf("an expired link: %d, want it refused", code)
	}
	r.remove(t.Context(), object)
	if code, _ := do(http.MethodGet, r.presign(http.MethodGet, object, time.Minute, time.Now()), nil); code != http.StatusNotFound {
		t.Errorf("after remove: %d, want 404", code)
	}
}
