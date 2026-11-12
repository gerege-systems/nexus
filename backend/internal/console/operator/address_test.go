package operator

import (
	"net/netip"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
)

// When the console asks about an address, and when it does not.

// The access mode says who may hold an account; it no longer says which
// networks may reach the console. A public platform keeps its list.
func TestAPublicPlatformKeepsItsAddressList(t *testing.T) {
	t.Setenv("PLATFORM_ACCESS_MODE", settings.AccessPublic)
	console := &Console{allowedCIDRs: parseAllowedCIDRs("198.51.100.7/32")}
	if console.addressAllowed("203.0.113.7") {
		t.Error("a public platform ignored its console allowlist")
	}
	if !console.addressAllowed("198.51.100.7") {
		t.Error("a listed address was refused on a public platform")
	}
}

func TestAPrivatePlatformKeepsItsAddressList(t *testing.T) {
	t.Setenv("PLATFORM_ACCESS_MODE", settings.AccessPrivate)
	console := &Console{allowedCIDRs: parseAllowedCIDRs("198.51.100.7/32, 10.0.0.0/24")}

	for _, allowed := range []string{"198.51.100.7", "10.0.0.4", "10.0.0.255"} {
		if !console.addressAllowed(allowed) {
			t.Errorf("%s should be allowed", allowed)
		}
	}
	for _, refused := range []string{"198.51.100.8", "10.0.1.4", "203.0.113.7", ""} {
		if console.addressAllowed(refused) {
			t.Errorf("%s should be refused", refused)
		}
	}
}

// Outside production an empty list is "not configured", so localhost works.
// Outside production is a named environment: one that names nothing, or
// something unrecognised, is production and stays closed.
func TestNoListIsOpenOutsideProduction(t *testing.T) {
	console := &Console{allowedCIDRs: parseAllowedCIDRs("")}
	for _, environment := range []string{"development", "test"} {
		t.Setenv("ENVIRONMENT", environment)
		if !console.addressAllowed("203.0.113.7") {
			t.Errorf("ENVIRONMENT=%q: an unconfigured list refused an address", environment)
		}
	}
	for _, environment := range []string{"", "prod"} {
		t.Setenv("ENVIRONMENT", environment)
		if console.addressAllowed("203.0.113.7") {
			t.Errorf("ENVIRONMENT=%q: an unconfigured list let an address in", environment)
		}
	}
}

// In production a forgotten variable closes the console rather than opening it
// to the internet — whatever the access mode.
func TestNoListIsClosedInProductionUnlessAllowAllIsSaid(t *testing.T) {
	t.Setenv("ENVIRONMENT", "production")
	for _, mode := range []string{settings.AccessPublic, settings.AccessPrivate} {
		t.Setenv("PLATFORM_ACCESS_MODE", mode)
		console := &Console{allowedCIDRs: parseAllowedCIDRs("")}
		if console.addressAllowed("203.0.113.7") {
			t.Errorf("%s production with no allowlist let an address in", mode)
		}
	}

	t.Setenv(AllowedCIDRsEnv, "")
	t.Setenv(AllowAllEnv, "true")
	if !allowAllFromEnv() {
		t.Fatal("CONTROL_PLANE_ALLOW_ALL=true was not read as allow-all")
	}
	console := &Console{allowAllAddresses: allowAllFromEnv()}
	if !console.addressAllowed("203.0.113.7") {
		t.Error("CONTROL_PLANE_ALLOW_ALL=true still refused")
	}

	t.Setenv(AllowAllEnv, "")
	t.Setenv(AllowedCIDRsEnv, "open")
	if !allowAllFromEnv() {
		t.Error(`CONTROL_PLANE_ALLOWED_CIDRS=open was not read as allow-all`)
	}
	t.Setenv(AllowedCIDRsEnv, "10.0.0.0/8")
	if allowAllFromEnv() {
		t.Error("a real list was read as allow-all")
	}
}

func TestTheListIsWrittenTheWayAnOperatorWouldWriteIt(t *testing.T) {
	got := parseAllowedCIDRs("198.51.100.7, 10.0.0.0/24\n2001:db8::/48  not-an-address")
	want := []netip.Prefix{
		netip.MustParsePrefix("198.51.100.7/32"),
		netip.MustParsePrefix("10.0.0.0/24"),
		netip.MustParsePrefix("2001:db8::/48"),
	}
	if len(got) != len(want) {
		t.Fatalf("parsed %v", got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("entry %d is %v, want %v", i, got[i], want[i])
		}
	}

	// The words that mean "no restriction". Written out rather than 0.0.0.0/0,
	// which the deploy refuses so that a mistyped prefix cannot open the door.
	for _, open := range []string{"open", "any", "ALL", "none", "  "} {
		if parsed := parseAllowedCIDRs(open); len(parsed) != 0 {
			t.Errorf("%q parsed as a restriction: %v", open, parsed)
		}
	}
}

// IPv4 arriving over an IPv6 socket is the same address, and a console that
// refused it would refuse whoever is behind a dual-stack proxy.
func TestAnIPv4AddressInIPv6FormIsTheSameAddress(t *testing.T) {
	t.Setenv("PLATFORM_ACCESS_MODE", settings.AccessPrivate)
	console := &Console{allowedCIDRs: parseAllowedCIDRs("198.51.100.7/32")}
	if !console.addressAllowed("::ffff:198.51.100.7") {
		t.Error("the mapped form of an allowed address was refused")
	}
}
