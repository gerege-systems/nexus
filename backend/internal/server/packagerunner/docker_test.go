/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package packagerunner

import (
	"context"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Against the real Engine: PACKAGE_RUNNER_DOCKER_IMAGE names a small image by
// digest (repository@sha256:…), DOCKER_SOCKET the socket if not the default.
func TestDockerPullsStartsAndRemoves(t *testing.T) {
	image := os.Getenv("PACKAGE_RUNNER_DOCKER_IMAGE")
	if image == "" {
		t.Skip("PACKAGE_RUNNER_DOCKER_IMAGE is not set")
	}
	socket := os.Getenv("DOCKER_SOCKET")
	if socket == "" {
		socket = "/var/run/docker.sock"
	}
	ctx := context.Background()
	d := NewDocker(socket, "", "")
	const name = "nexus-pkg-runner-test"
	_ = d.Remove(ctx, name)
	if err := d.Pull(ctx, image); err != nil {
		t.Fatal(err)
	}
	if err := d.Pull(ctx, "ghcr.io/gerege-systems/does-not-exist@sha256:0000000000000000000000000000000000000000000000000000000000000000"); err == nil {
		t.Error("pulling an image that does not exist reported success")
	}
	if err := d.Start(ctx, Container{Name: name, Image: image, Network: "bridge", Env: []string{"A=b"}}); err != nil {
		t.Fatal(err)
	}
	if err := d.Remove(ctx, name); err != nil {
		t.Fatal(err)
	}
	if err := d.Remove(ctx, name); err != nil {
		t.Errorf("removing what is already gone: %v", err)
	}
}

// A digest the daemon already holds is not pulled again; one it lacks is.
func TestDockerPullSkipsADigestTheDaemonHolds(t *testing.T) {
	// A short path: a unix socket's is limited (104 bytes on macOS), which t.TempDir exceeds.
	dir, err := os.MkdirTemp("/tmp", "pr")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(dir) })
	socket := filepath.Join(dir, "d.sock")
	listener, err := net.Listen("unix", socket)
	if err != nil {
		t.Fatal(err)
	}
	const held = "ghcr.io/gerege-systems/x@sha256:1111111111111111111111111111111111111111111111111111111111111111"
	pulls := 0
	server := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/images/"+held+"/json":
			_, _ = w.Write([]byte("{}"))
		case r.Method == http.MethodPost && r.URL.Path == "/images/create":
			pulls++
			_, _ = w.Write([]byte(`{"status":"done"}`))
		default:
			http.NotFound(w, r)
		}
	})}
	go func() { _ = server.Serve(listener) }()
	t.Cleanup(func() { _ = server.Close() })

	d := NewDocker(socket, "", "")
	if err := d.Pull(context.Background(), held); err != nil || pulls != 0 {
		t.Fatalf("held digest: err=%v pulls=%d, want no pull", err, pulls)
	}
	if err := d.Pull(context.Background(), "ghcr.io/gerege-systems/x@sha256:"+strings.Repeat("2", 64)); err != nil || pulls != 1 {
		t.Fatalf("missing digest: err=%v pulls=%d, want one pull", err, pulls)
	}
}
