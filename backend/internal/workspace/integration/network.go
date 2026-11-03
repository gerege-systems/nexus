package integration

import (
	"net/http"
	"net/netip"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/netguard"
)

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

// The guard itself lives in internal/platform/netguard, so a person's MCP
// connectors (internal/workspace/person) dial through the same one.
func allowPrivateTargets() bool                        { return netguard.AllowPrivate() }
func addressIsInternal(addr netip.Addr) bool           { return netguard.IsInternal(addr) }
func newHTTPClient(timeout time.Duration) *http.Client { return netguard.Client(timeout) }

// checkTargetHost refuses a target an administrator can be told about now,
// rather than leaving them to read it out of a delivery failure later.
//
// It is deliberately only the cases that are certain from the text itself. A
// hostname is not resolved here: the answer would be advisory — it can change
// before the first delivery — and a lookup inside a form submission is a
// timeout waiting to happen. The dialer above is what actually enforces this.
func checkTargetHost(host string) error {
	if allowPrivateTargets() {
		return nil
	}
	name := strings.ToLower(strings.Trim(strings.TrimSpace(host), "[]"))
	if name == "" {
		return invalid("the target URL is not a valid absolute URL")
	}
	if name == "localhost" || strings.HasSuffix(name, ".localhost") {
		return invalid("the target URL points at this server itself")
	}
	// A host that does not parse as an address is a name, and whether a name is
	// internal is decided when it resolves — by the dialer, not here.
	if addr, err := netip.ParseAddr(name); err == nil && addressIsInternal(addr) {
		return invalid(
			"the target URL points inside the deployment's own network (%s), which this server "+
				"will not be asked to reach on a tenant's behalf", addr)
	}
	return nil
}
