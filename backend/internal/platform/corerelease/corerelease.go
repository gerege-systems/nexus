/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package corerelease watches the App Store registry for newer releases of
// this core, so a distribution learns there is one without anybody telling it.
//
// The registry records every backend/vX.Y.Z tag (its store_core_releases,
// written by this repository's release workflow) and serves the list signed
// with the catalogue's key at {APP_CATALOG_URL}/core. This package polls it on
// the catalogue's interval with an ETag, verifies the signature against
// APPSTORE_PUBLIC_KEY, and keeps the list in memory. Nothing here applies an
// update: a distribution takes a new core in a pull request and a deploy
// (internal/console/releases), and this only says one is waiting.
//
// Without APP_CATALOG_URL and APPSTORE_PUBLIC_KEY it does nothing, and an
// unreachable or unverifiable registry only leaves the last good list in place.
package corerelease

import (
	"context"
	"crypto/ed25519"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"sort"
	"sync"
	"time"

	"github.com/Masterminds/semver/v3"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
)

// Release is one core version as the registry lists it.
type Release struct {
	Version    string            `json:"version"`
	Tag        string            `json:"tag"`
	Commit     string            `json:"commit"`
	ReleasedAt time.Time         `json:"released_at"`
	Kind       string            `json:"kind"`
	Summary    map[string]string `json:"summary"`
	WebImage   string            `json:"web_image,omitempty"`
}

// document is the signed answer: a signature over generated_at, a newline, and
// exactly the bytes of the releases list.
type document struct {
	GeneratedAt string          `json:"generated_at"`
	KeyID       string          `json:"key_id"`
	Releases    json.RawMessage `json:"releases"`
	Signature   string          `json:"signature"`
}

// Watcher holds the newest verified list.
type Watcher struct {
	url      string
	key      ed25519.PublicKey
	interval time.Duration
	client   *http.Client

	mu       sync.RWMutex
	etag     string
	releases []Release
	checked  time.Time
}

// New watches {baseURL}/core. A nil key or an empty URL gives a watcher that
// never fetches.
func New(baseURL string, key ed25519.PublicKey, interval time.Duration) *Watcher {
	if interval < time.Minute {
		interval = time.Hour
	}
	return &Watcher{url: baseURL, key: key, interval: interval, client: &http.Client{Timeout: 15 * time.Second}}
}

// Configured reports whether there is a registry to ask.
func (w *Watcher) Configured() bool {
	return w != nil && w.url != "" && len(w.key) == ed25519.PublicKeySize
}

// Start refreshes now and then on the interval, until ctx is done.
func (w *Watcher) Start(ctx context.Context) {
	if !w.Configured() {
		return
	}
	async.Every(ctx, "core-release-watch", w.interval, func(ctx context.Context) error {
		err := w.Refresh(ctx)
		if err != nil && !errors.Is(err, context.Canceled) {
			slog.Warn("core releases: could not refresh from the registry; keeping the last list", "error", err)
		}
		return err
	}, async.RunFirst())
}

// Refresh asks the registry once. A 304 or a failure keeps what is held.
func (w *Watcher) Refresh(ctx context.Context) error {
	return telemetry.ObserveExternal(ctx, telemetry.SystemRegistry, "core_releases", w.refresh)
}

func (w *Watcher) refresh(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, w.url+"/core", nil)
	if err != nil {
		return err
	}
	w.mu.RLock()
	if w.etag != "" {
		req.Header.Set("If-None-Match", w.etag)
	}
	w.mu.RUnlock()
	res, err := w.client.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode == http.StatusNotModified {
		w.mu.Lock()
		w.checked = time.Now().UTC()
		w.mu.Unlock()
		return nil
	}
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("registry answered %d", res.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return err
	}
	releases, err := Verify(body, w.key)
	if err != nil {
		return err
	}
	w.mu.Lock()
	w.etag, w.releases, w.checked = res.Header.Get("ETag"), releases, time.Now().UTC()
	w.mu.Unlock()
	return nil
}

// Verify checks a signed document against the registry's key and returns its
// releases, newest version first. Anything that does not verify is refused.
func Verify(body []byte, key ed25519.PublicKey) ([]Release, error) {
	var doc document
	if err := json.Unmarshal(body, &doc); err != nil {
		return nil, fmt.Errorf("malformed core releases document: %w", err)
	}
	signature, err := base64.StdEncoding.DecodeString(doc.Signature)
	if err != nil {
		return nil, errors.New("core releases signature is not base64")
	}
	message := append([]byte(doc.GeneratedAt+"\n"), doc.Releases...)
	if !ed25519.Verify(key, message, signature) {
		return nil, errors.New("core releases signature does not verify")
	}
	var releases []Release
	if err := json.Unmarshal(doc.Releases, &releases); err != nil {
		return nil, fmt.Errorf("malformed core releases: %w", err)
	}
	valid := releases[:0]
	for _, r := range releases {
		if _, err := semver.StrictNewVersion(r.Version); err == nil {
			valid = append(valid, r)
		}
	}
	sort.SliceStable(valid, func(i, j int) bool {
		return semver.MustParse(valid[i].Version).GreaterThan(semver.MustParse(valid[j].Version))
	})
	return valid, nil
}

// Newer lists the releases above running, newest first: what a distribution on
// that version has not taken yet. Empty when it is current, when running is
// not a version, or before the first successful read.
func (w *Watcher) Newer(running string) []Release {
	if w == nil {
		return nil
	}
	current, err := semver.NewVersion(running)
	if err != nil {
		return nil
	}
	w.mu.RLock()
	defer w.mu.RUnlock()
	var newer []Release
	for _, r := range w.releases {
		if semver.MustParse(r.Version).GreaterThan(current) {
			newer = append(newer, r)
		}
	}
	return newer
}

// Checked is when the registry last answered.
func (w *Watcher) Checked() time.Time {
	if w == nil {
		return time.Time{}
	}
	w.mu.RLock()
	defer w.mu.RUnlock()
	return w.checked
}

// Default is the process's watcher, set once at boot (pkg/host) and read by
// /health and the console's updates screen.
// ponytail: one package-level watcher, since one process watches one registry;
// pass it explicitly if a second ever appears.
var Default *Watcher
