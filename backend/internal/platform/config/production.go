package config

import (
	"fmt"
	"log/slog"
	"net/url"
	"os"
	"slices"
	"strings"

	eidrp "github.com/gerege-systems/nexus/backend/internal/platform/eid/rp"
)

// ValidateProduction rejects dangerous implicit development defaults before
// the server opens a listener.
func ValidateProduction() error {
	if err := refuseImplicitEnvironment(); err != nil {
		return err
	}
	if !IsProduction() {
		return nil
	}
	for _, name := range []string{"DATABASE_URL", "PUBLIC_ORIGIN", "ALLOWED_ORIGINS", "SSO_DEFAULT_CLIENT_SECRET"} {
		if strings.TrimSpace(os.Getenv(name)) == "" {
			return fmt.Errorf("%s is required in production", name)
		}
	}
	origin, err := url.Parse(os.Getenv("PUBLIC_ORIGIN"))
	if err != nil || origin.Scheme != "https" || origin.Host == "" || origin.User != nil {
		return fmt.Errorf("PUBLIC_ORIGIN must be an absolute HTTPS origin")
	}
	if origin.Path != "" && origin.Path != "/" {
		return fmt.Errorf("PUBLIC_ORIGIN must not contain a path")
	}
	if err := refuseIdentityMocks(); err != nil {
		return err
	}
	if err := refuseDemoSeeding(); err != nil {
		return err
	}
	if err := validateEIDVerification(); err != nil {
		return err
	}
	if err := validateEIDTrustStore(); err != nil {
		return err
	}
	if err := validateEIDClientCert(); err != nil {
		return err
	}
	return validateSSOClient()
}

// refuseImplicitEnvironment refuses to start a deployment that looks public but
// never said what it is.
//
// Everything that relaxes outside production — secure cookies, redirect hosts,
// the console's host gate, the checks below — keys off ENVIRONMENT=production,
// so an unset ENVIRONMENT is read as development. On a laptop that is right.
// On a server reached over HTTPS it is a production deployment running with
// development's allowances because one line was left out of an env file. An
// HTTPS PUBLIC_ORIGIN is the clearest signal there is that this is not a
// laptop; such a deployment has to name its environment, whatever it names.
func refuseImplicitEnvironment() error {
	if strings.TrimSpace(os.Getenv("ENVIRONMENT")) != "" {
		return nil
	}
	origin, err := url.Parse(strings.TrimSpace(os.Getenv("PUBLIC_ORIGIN")))
	if err == nil && strings.EqualFold(origin.Scheme, "https") {
		return fmt.Errorf("ENVIRONMENT is not set but PUBLIC_ORIGIN is HTTPS: set ENVIRONMENT=production " +
			"(or name the environment explicitly) so development defaults are not applied to a public deployment")
	}
	return nil
}

// validateEIDVerification refuses to start a production deployment that
// signs citizens in with e-ID but does not enforce the check of the CA's
// signature (platform/eid/rp/verify.go).
//
// Unset EID_VERIFY_RESPONSE means warn, the rollout default: an approval that
// does not verify is logged and admitted. In production that is an identity
// taken on the word of whoever answers at the CA's address, and it used to be
// silent. A deployment still collecting evidence that its CA verifies may keep
// warn with EID_VERIFY_RESPONSE_ALLOW_WARN=true, which is logged at ERROR on
// every start so that nobody forgets it is on. "off" has no escape hatch.
//
// A deployment with no relying party (EID_RP_UUID empty) has no e-ID sign-in
// to verify and is not asked.
func validateEIDVerification() error {
	if strings.TrimSpace(os.Getenv("EID_RP_UUID")) == "" {
		return nil
	}
	return EIDVerificationAllowed()
}

// EIDVerificationAllowed is the same rule asked at run time, by a relying
// party the console configured after boot: nil outside production, and in
// production only for enforce (or warn with the explicit override).
func EIDVerificationAllowed() error {
	if !IsProduction() {
		return nil
	}
	raw := os.Getenv("EID_VERIFY_RESPONSE")
	mode, known := eidrp.ParseVerifyMode(raw)
	switch {
	case known && mode == eidrp.VerifyEnforce:
		return nil
	case known && mode == eidrp.VerifyWarn && EnvBool("EID_VERIFY_RESPONSE_ALLOW_WARN", false):
		slog.Error("EID_VERIFY_RESPONSE is not enforce in production: an e-ID approval whose signature does not verify is admitted",
			"mode", string(mode), "override", "EID_VERIFY_RESPONSE_ALLOW_WARN=true",
			"remedy", "set EID_VERIFY_RESPONSE=enforce once the logs show no 'approved session did not verify'")
		return nil
	}
	return fmt.Errorf("EID_VERIFY_RESPONSE must be enforce in production (got %q): an e-ID approval would be admitted without its signature being checked; "+
		"set EID_VERIFY_RESPONSE=enforce, or EID_VERIFY_RESPONSE=warn with EID_VERIFY_RESPONSE_ALLOW_WARN=true while verification is still being proved", raw)
}

// eidTrustStore builds the chain sign-in and signing verify against; a
// variable so a test can make it fail.
var eidTrustStore = eidrp.DefaultTrustStore

// validateEIDTrustStore refuses to start a production deployment with an e-ID
// relying party when the trust store cannot be built. Sign-in would otherwise
// fall back to verification off ("running unverified") and every signature
// would fail its check after the citizen had entered PIN2 — both found out
// from logs, after the fact. EID_ROOT_CA_* and EID_CITIZEN_ISSUER_SKIS only
// add to or narrow this store; without it there is nothing to verify against.
func validateEIDTrustStore() error {
	if strings.TrimSpace(os.Getenv("EID_RP_UUID")) == "" {
		return nil
	}
	if _, err := eidTrustStore(); err != nil {
		return fmt.Errorf("the e-ID trust store cannot be built, so e-ID responses and signatures could not be verified: %w", err)
	}
	// What the env adds is checked too: outside production an unusable anchor
	// or issuer list is logged and skipped, which here would be sign-ins and
	// signatures failing against a CA somebody meant to trust.
	if err := eidTrustEnvError(); err != nil {
		return fmt.Errorf("the e-ID trust settings cannot be used: %w", err)
	}
	return nil
}

// identityMockFlags are the mock switches that mint a citizen, or a citizen's
// signature, out of nothing. MockEnabled only warned about them in production,
// and a warning is a line somebody reads after the fact: with one of these on,
// any registration number signs in as a "verified" person, or a document is
// stored as SIGNED with no signature in it (ESIGN_MOCK_MODE hands the PDF back
// unchanged; EID_SIGN_MOCK_MODE completes a PIN2 ceremony nobody approved).
// Production refuses to start instead.
var identityMockFlags = []string{"EID_MOCK_MODE", "ESIGN_MOCK_MODE", "EID_SIGN_MOCK_MODE"}

func refuseIdentityMocks() error {
	for _, name := range identityMockFlags {
		if !EnvBool(name, false) {
			continue
		}
		switch name {
		case "ESIGN_MOCK_MODE", "EID_SIGN_MOCK_MODE":
			return fmt.Errorf("%s must not be enabled in production: it stores unsigned documents as signed", name)
		}
		return fmt.Errorf("%s must not be enabled in production: it signs in any registration number as a verified citizen", name)
	}
	return nil
}

// refuseDemoSeeding refuses to start a production deployment that asks for the
// demo account (SeedingEnabled).
//
// The seeder creates admin@example.com with the password this repository
// documents, makes it administrator and founder of the demo organisations, and
// does so on every boot. Opt-in was the only guard, and .env.example shipped
// the flag on: a production .env copied from it came up with a known login.
// Like the identity mocks, this is refused rather than ignored — a flag that
// is silently dropped is a flag somebody believes is working.
func refuseDemoSeeding() error {
	if SeedingEnabled() {
		return fmt.Errorf("SEED_DEMO_DATA must not be enabled in production: it creates an administrator with a published password")
	}
	return nil
}

// validateSSOClient rejects a half-written relying-party configuration.
//
// The full check lives with the package that acts on it (ssoclient.Config's own
// Validate, which every deployment runs at startup). What is here is the part
// that is only a mistake *in production*: a plain-HTTP provider is allowed on
// the loopback interface so a developer can run two instances against each
// other, and that same allowance in production would be an identity handed
// across an unprotected hop.
func validateSSOClient() error {
	issuer := strings.TrimSpace(os.Getenv("SSO_CLIENT_ISSUER"))
	if issuer == "" {
		return nil
	}
	parsed, err := url.Parse(issuer)
	if err != nil || parsed.Scheme != "https" || parsed.Host == "" {
		return fmt.Errorf("SSO_CLIENT_ISSUER must be an absolute HTTPS origin in production")
	}
	if strings.TrimSpace(os.Getenv("SSO_CLIENT_ID")) == "" {
		return fmt.Errorf("SSO_CLIENT_ID is required when SSO_CLIENT_ISSUER is set")
	}
	return nil
}

// RedirectHosts resolves the hostnames a redirect issued by this platform may
// send somebody to.
//
// The platform's own origin is always one of them, so the ordinary case needs
// no configuration. Anything else is named in envName, comma-separated, because
// sending a person somewhere else is a decision the operator makes once — not
// one a tenant administrator makes per request by typing a URL into a form.
//
// Outside production the loopback names are added, so a developer can point a
// verification link at the app they are running.
func RedirectHosts(envName string) []string {
	hosts := make([]string, 0, 4)
	if origin, err := url.Parse(strings.TrimSpace(os.Getenv("PUBLIC_ORIGIN"))); err == nil {
		if host := strings.ToLower(origin.Hostname()); host != "" {
			hosts = append(hosts, host)
		}
	}
	for _, extra := range strings.Split(os.Getenv(envName), ",") {
		if extra = strings.ToLower(strings.TrimSpace(extra)); extra != "" {
			hosts = append(hosts, extra)
		}
	}
	if !IsProduction() {
		hosts = append(hosts, "localhost", "127.0.0.1", "::1")
	}
	return hosts
}

// HostAllowed reports whether host is one of the allowed ones. The match is
// exact: a subdomain does not inherit its parent's trust, because on this
// deployment the neighbours under gerege.mn are other products.
func HostAllowed(host string, allowed []string) bool {
	return slices.Contains(allowed, strings.ToLower(strings.TrimSpace(host)))
}
