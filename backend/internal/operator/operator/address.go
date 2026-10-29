/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operator

import (
	"log/slog"
	"net/netip"
	"os"
	"regexp"
	"strings"
	"sync"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/config"
)

// Which addresses may reach the console, and when that question is asked at all.
//
// It used to be nginx's, and only nginx's: cp.open.gerege.mn shipped with a
// snippet that allowed a list of CIDRs and denied everybody else, so an
// attacker on the public internet never reached this process. That is a strong
// boundary and it has one property that turned out to matter more: it cannot
// see the platform's own configuration. A deployment that is **public** — one
// that provisions an account for anybody who can prove an identity — was still
// being told which offices its operators may sit in, and changing that meant a
// secret, a deploy, and an nginx reload.
//
// So the decision moved to where the configuration lives. It was first tied to
// the access mode — a public platform asked no address question at all — and
// that coupling was undone: the access mode says who may hold an *account*, and
// has nothing to say about which networks may reach the one door that can
// suspend every organisation. An attacker who could flip the mode to public, or
// a deployment that was simply public, got a console open to the internet with
// nothing in the configuration saying so. Now:
//
//	list configured                        → the address must be on it, whatever the access mode
//	no list, "open" or CONTROL_PLANE_ALLOW_ALL=true → no address restriction, by decision
//	no list, ENVIRONMENT=production        → refused (fail closed)
//	no list, anywhere else                 → open, so localhost development works
//
// What stands behind the list is what always stood behind it — an operator
// account that does not exist unless somebody made it from the host, a password,
// a confirmed second factor, and a step-up for anything that changes something.

// AllowedCIDRsEnv is where the list comes from.
const AllowedCIDRsEnv = "CONTROL_PLANE_ALLOWED_CIDRS"

// AllowAllEnv is the explicit "no address restriction" switch. Production
// without a list and without this is a console nobody can reach, which is the
// answer a forgotten variable should get.
const AllowAllEnv = "CONTROL_PLANE_ALLOW_ALL"

// openValues are the ways an operator says "no address restriction" out loud.
//
// A word rather than 0.0.0.0/0, and one that means the same as
// CONTROL_PLANE_ALLOW_ALL=true. The deploy refuses the default route on
// purpose — a mistyped prefix must not silently open the console — and a word
// that nothing else could be mistaken for is a decision rather than a typo.
var openValues = map[string]bool{"open": true, "any": true, "all": true, "none": true}

var cidrSeparator = regexp.MustCompile(`[\s,]+`)

// parseAllowedCIDRs reads the environment's list.
//
// A token that is not an address is dropped with a warning rather than failing
// the boot: the list is a restriction, and a deployment that cannot start
// because one entry has a typo is a deployment whose operators cannot fix the
// typo. The remaining entries still apply, and the warning says which did not.
func parseAllowedCIDRs(raw string) []netip.Prefix {
	raw = strings.TrimSpace(raw)
	if raw == "" || openValues[strings.ToLower(raw)] {
		return nil
	}
	var allowed []netip.Prefix
	for _, token := range cidrSeparator.Split(raw, -1) {
		if token = strings.TrimSpace(token); token == "" {
			continue
		}
		if prefix, err := netip.ParsePrefix(token); err == nil {
			allowed = append(allowed, prefix.Masked())
			continue
		}
		// A bare address is a /32 or a /128, which is how an operator writes
		// "this one machine".
		if addr, err := netip.ParseAddr(token); err == nil {
			allowed = append(allowed, netip.PrefixFrom(addr, addr.BitLen()))
			continue
		}
		slog.Warn("control plane: ignoring an address that is not a CIDR",
			"env", AllowedCIDRsEnv, "value", token)
	}
	return allowed
}

// addressAllowed reports whether this caller may reach the console.
//
// The access mode is deliberately not consulted — see the note at the top.
func (c *Console) addressAllowed(clientIP string) bool {
	if c.allowAllAddresses {
		return true
	}
	if len(c.allowedCIDRs) == 0 {
		if config.IsProduction() {
			unconfiguredOnce.Do(func() {
				slog.Error("control plane: refusing every address — production has no console allowlist",
					"remedy", "set "+AllowedCIDRsEnv+" to the operators' networks, or "+AllowAllEnv+"=true")
			})
			return false
		}
		return true
	}
	addr, err := netip.ParseAddr(strings.TrimSpace(clientIP))
	if err != nil {
		// No address to judge — behind a proxy that sends none, or a malformed
		// header. With an allowlist this refuses: this is the one place where
		// "unknown" must not read as "allowed".
		slog.Warn("control plane: refusing a request with no usable client address",
			"client_ip", clientIP)
		return false
	}
	// IPv4 arriving as ::ffff:a.b.c.d would otherwise miss every IPv4 prefix.
	if addr.Is4In6() {
		addr = addr.Unmap()
	}
	for _, prefix := range c.allowedCIDRs {
		if prefix.Contains(addr) {
			return true
		}
	}
	return false
}

var unconfiguredOnce sync.Once

// AddressesConfigured reports whether the environment says which addresses
// may reach the console: a list, or "open" said out loud. Production without
// either refuses everybody.
func AddressesConfigured() bool {
	return allowAllFromEnv() || len(allowedCIDRsFromEnv()) > 0
}

// allowedCIDRsFromEnv is what New reads at construction.
func allowedCIDRsFromEnv() []netip.Prefix {
	return parseAllowedCIDRs(os.Getenv(AllowedCIDRsEnv))
}

// allowAllFromEnv reports whether the deployment said out loud that the console
// has no address restriction: CONTROL_PLANE_ALLOW_ALL=true, or one of the words
// in openValues as the list.
func allowAllFromEnv() bool {
	switch strings.ToLower(strings.TrimSpace(os.Getenv(AllowAllEnv))) {
	case "true", "1", "yes":
		return true
	}
	return openValues[strings.ToLower(strings.TrimSpace(os.Getenv(AllowedCIDRsEnv)))]
}
