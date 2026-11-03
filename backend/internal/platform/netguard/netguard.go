/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package netguard is the outbound client for addresses somebody other than
// the operator chose — a tenant's webhook (internal/workspace/integration), a
// person's MCP connector (internal/workspace/person).
//
// Whoever can save a connector chooses an address this server then connects to,
// with this server's network position. That is the whole shape of a server-side
// request forgery: a tenant administrator — who is not the operator of the
// deployment — types http://169.254.169.254/latest/meta-data/ into a webhook
// target and the platform fetches the cloud instance's credentials for them.
// The status and the provider's own words come back through last_error and the
// delivery log, so it is not even blind.
//
// The check that matters is at dial time, not at save time. A hostname resolves
// when the connection is made, so a name that answered with a public address
// when the form was submitted can answer with 127.0.0.1 an hour later, and a
// redirect can land anywhere. Control runs after resolution, on the concrete
// address, on every attempt and on every hop — which is the only place the
// decision is about where the socket is actually going.
package netguard

import (
	"fmt"
	"net"
	"net/http"
	"net/netip"
	"os"
	"strings"
	"syscall"
	"time"
)

// allowPrivateEnv lets a deployment turn the guard off.
//
// A self-hosted installation whose subscribers genuinely live on the same
// private network is a real configuration, and refusing to serve it would push
// the operator to a worse workaround. It is off by default because the
// deployments that need it know they do.
// AllowPrivateEnv names the switch.
const AllowPrivateEnv = "INTEGRATION_ALLOW_PRIVATE_TARGETS"

// AllowPrivate reports whether the deployment turned the guard off.
func AllowPrivate() bool {
	switch strings.ToLower(strings.TrimSpace(os.Getenv(AllowPrivateEnv))) {
	case "1", "true", "yes":
		return true
	}
	return false
}

// reservedPrefixes are the ranges netip's own predicates do not name.
var reservedPrefixes = []netip.Prefix{
	netip.MustParsePrefix("100.64.0.0/10"), // carrier NAT, RFC 6598
	netip.MustParsePrefix("192.0.0.0/24"),  // IETF protocol assignments
	netip.MustParsePrefix("192.0.2.0/24"),  // documentation
	netip.MustParsePrefix("198.18.0.0/15"), // benchmarking
	netip.MustParsePrefix("240.0.0.0/4"),   // reserved
	netip.MustParsePrefix("64:ff9b::/96"),  // NAT64, a way to reach IPv4 space
}

// IsInternal reports whether an address belongs to the deployment rather
// than to the internet. An address that cannot be parsed counts as internal:
// the failure mode of this function has to be refusal.
func IsInternal(addr netip.Addr) bool {
	// ::ffff:127.0.0.1 is 127.0.0.1 wearing a hat.
	addr = addr.Unmap()
	if !addr.IsValid() {
		return true
	}
	if addr.IsLoopback() || addr.IsPrivate() || addr.IsUnspecified() ||
		addr.IsLinkLocalUnicast() || addr.IsLinkLocalMulticast() ||
		addr.IsInterfaceLocalMulticast() || addr.IsMulticast() {
		return true
	}
	for _, prefix := range reservedPrefixes {
		if prefix.Contains(addr) {
			return true
		}
	}
	return false
}

// Client builds a client that refuses the deployment's own network.
//
// The guard sits on the transport rather than on the callers, so a connector
// added later cannot forget it, and so it covers the addresses no caller ever
// sees: the second answer of a round-robin DNS name, and each hop of a
// redirect chain.
//
// One consequence to know about: the transport keeps ProxyFromEnvironment, and
// a dial through a proxy is a dial to the proxy. A deployment that reaches the
// internet through an HTTP proxy on its own network has to set
// INTEGRATION_ALLOW_PRIVATE_TARGETS, because from here that proxy is
// indistinguishable from the thing this refuses to talk to.
func Client(timeout time.Duration) *http.Client {
	dialer := &net.Dialer{
		Timeout:   10 * time.Second,
		KeepAlive: 30 * time.Second,
		Control: func(_, address string, _ syscall.RawConn) error {
			if AllowPrivate() {
				return nil
			}
			host, _, err := net.SplitHostPort(address)
			if err != nil {
				return fmt.Errorf("refused to connect to %q: it is not an address", address)
			}
			addr, err := netip.ParseAddr(host)
			if err != nil || IsInternal(addr) {
				return fmt.Errorf(
					"refused to connect to %s: it is inside the deployment's own network, "+
						"not on the internet", host)
			}
			return nil
		},
	}

	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.DialContext = dialer.DialContext
	return &http.Client{Timeout: timeout, Transport: transport}
}
