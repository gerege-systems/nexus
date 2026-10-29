/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package packagerunner

import (
	"context"
	"os"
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
