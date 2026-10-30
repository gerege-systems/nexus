package corerelease

import (
	"context"
	"crypto/ed25519"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

// sign builds a document the way the registry does (appstore-gerege-nexus
// modules/registry/core.go): a signature over generated_at, "\n", the list.
func sign(t *testing.T, key ed25519.PrivateKey, releases []Release) []byte {
	t.Helper()
	list, _ := json.Marshal(releases)
	generatedAt := "2026-10-26T09:00:00Z"
	signature := ed25519.Sign(key, append([]byte(generatedAt+"\n"), list...))
	doc, _ := json.Marshal(document{GeneratedAt: generatedAt, KeyID: "test", Releases: list, Signature: base64.StdEncoding.EncodeToString(signature)})
	return doc
}

func releases(versions ...string) []Release {
	out := make([]Release, 0, len(versions))
	for _, v := range versions {
		out = append(out, Release{Version: v, Tag: "backend/v" + v, Commit: "abcdef1", ReleasedAt: time.Now().UTC(), Kind: "feature", Summary: map[string]string{"mn": "x", "en": "x"}})
	}
	return out
}

// Only a document signed with the registry's key is read; one tampered with
// after signing, or signed by somebody else, is refused.
func TestOnlyASignedListIsRead(t *testing.T) {
	public, private, _ := ed25519.GenerateKey(nil)
	_, other, _ := ed25519.GenerateKey(nil)
	good := sign(t, private, releases("1.53.0", "1.9.0", "1.52.0"))
	got, err := Verify(good, public)
	if err != nil || len(got) != 3 || got[0].Version != "1.53.0" || got[2].Version != "1.9.0" {
		t.Fatalf("Verify = %+v, %v; want newest version first (1.53.0 … 1.9.0)", got, err)
	}
	if _, err := Verify(sign(t, other, releases("9.0.0")), public); err == nil {
		t.Error("a list signed with another key was read")
	}
	var doc document
	_ = json.Unmarshal(good, &doc)
	doc.Releases = json.RawMessage(`[{"version":"9.9.9"}]`)
	tampered, _ := json.Marshal(doc)
	if _, err := Verify(tampered, public); err == nil {
		t.Error("a list changed after signing was read")
	}
}

// Newer is what this binary has not taken: the versions above it, compared as
// versions; nothing before the first read, and nothing when it is current.
func TestNewerIsWhatThisVersionHasNotTaken(t *testing.T) {
	public, private, _ := ed25519.GenerateKey(nil)
	body := sign(t, private, releases("1.53.0", "1.52.0", "1.10.0", "1.9.0"))
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/core" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("ETag", `"v1"`)
		if r.Header.Get("If-None-Match") == `"v1"` {
			w.WriteHeader(http.StatusNotModified)
			return
		}
		_, _ = w.Write(body)
	}))
	defer server.Close()

	w := New(server.URL, public, time.Hour)
	if n := w.Newer("1.9.0"); len(n) != 0 {
		t.Fatalf("before any read, Newer = %v", n)
	}
	if err := w.Refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	if err := w.Refresh(context.Background()); err != nil { // a 304 keeps the list
		t.Fatal(err)
	}
	if n := w.Newer("1.9.0"); len(n) != 3 || n[0].Version != "1.53.0" || n[2].Version != "1.10.0" {
		t.Errorf("Newer(1.9.0) = %v; want 1.53.0, 1.52.0, 1.10.0", n)
	}
	if n := w.Newer("1.53.0"); len(n) != 0 {
		t.Errorf("a current binary has %d newer", len(n))
	}
	var nothing *Watcher
	if nothing.Newer("1.0.0") != nil || nothing.Configured() {
		t.Error("a nil watcher should answer nothing")
	}
}
