package integration

import (
	"errors"
	"fmt"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/credentials"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
)

// ErrProviderUnavailable is a provider this deployment cannot offer because
// nobody has registered an OAuth client for it. It is a gap in the deployment,
// not in the request, and the message names the variables to set.
var ErrProviderUnavailable = errors.New("this provider is not configured for this deployment")

// Provider identifies what a connector talks to.
type Provider string

const (
	// The original four: a target URL and, for webhooks, a signing secret.
	ProviderWebhook    Provider = "webhook"
	ProviderGovernment Provider = "government"
	ProviderPayment    Provider = "payment"
	ProviderCustomREST Provider = "custom_rest"

	// The SaaS connectors, which are reached with an OAuth grant rather than a
	// URL an operator types in.
	ProviderGoogleDrive Provider = "google_drive"
	ProviderDropbox     Provider = "dropbox"
	ProviderGoogleMeet  Provider = "google_meet"

	// ProviderTokenHub is a Token Hub (tokenhub.mn) account: the models it sells
	// by the token in ₮. Connected through Token Hub's OpenID Connect provider; its
	// token answer carries an API key (scope tokenhub:key), which is the grant kept.
	ProviderTokenHub Provider = "tokenhub"
)

// Capability is what a connector can be asked to do. It is what the business
// modules select a connector by: the esign module wants somewhere to file a
// PDF, not "a Dropbox".
type Capability string

const (
	// CapabilityFileExport: give it bytes and a filename, it stores them.
	CapabilityFileExport Capability = "file_export"
	// CapabilityMeeting: give it a title and a time, it returns a join URL.
	CapabilityMeeting Capability = "meeting"
	// CapabilityEventPush: give it an event, it POSTs the JSON.
	CapabilityEventPush Capability = "event_push"
	// CapabilityAI: an API key for language and image models, and its balance.
	CapabilityAI Capability = "ai"
)

// Spec describes one provider: how it authenticates, what it can do, and what
// the deployment must supply before it can be offered at all.
type Spec struct {
	Provider Provider
	// OAuth is false for the URL-and-secret connectors.
	OAuth bool
	// PKCE: the provider requires a code challenge (RFC 7636, S256), as Token Hub does.
	PKCE         bool
	Capabilities []Capability

	// AuthURL / TokenURL / Scopes are meaningful only when OAuth is true.
	AuthURL  string
	TokenURL string
	Scopes   []string

	// ClientIDKey / ClientSecretKey name the deployment credentials in the
	// console's store (internal/platform/credentials), which falls back to the
	// environment variable registered with each. Per-deployment rather than
	// per-tenant on purpose: an OAuth client is registered against a consent
	// screen the operator of this platform owns, and asking every tenant
	// administrator to create their own Google Cloud project is not a product.
	// Read on every use, so a client the operator sets in the console works
	// without a restart.
	ClientIDKey     string
	ClientSecretKey string

	// PlatformURLKey and PlatformSecretKey make a URL-and-secret connector the
	// platform's: one target, set by the operator in the console, that every
	// organisation uses. Such a provider is not registered per organisation
	// (Manager.Create refuses it); see PlatformTarget.
	PlatformURLKey    string
	PlatformSecretKey string
}

// Shown reports whether the operator offers a provider to organisations
// (settings.ConnectorShown).
func Shown(p Provider) bool { return settings.Bool(settings.ConnectorShown(string(p))) }

// PlatformTarget is the platform's own target for a provider, when the
// operator has set one.
func PlatformTarget(p Provider) (url, secret string, ok bool) {
	spec, known := specs[p]
	if !known || spec.PlatformURLKey == "" {
		return "", "", false
	}
	url = strings.TrimSpace(credentials.Get(spec.PlatformURLKey))
	return url, credentials.Get(spec.PlatformSecretKey), url != ""
}

var specs = map[Provider]Spec{
	ProviderWebhook: {Provider: ProviderWebhook, Capabilities: []Capability{CapabilityEventPush},
		PlatformURLKey: credentials.WebhookURL, PlatformSecretKey: credentials.WebhookSecret},
	ProviderGovernment: {Provider: ProviderGovernment,
		PlatformURLKey: credentials.GovernmentURL, PlatformSecretKey: credentials.GovernmentSecret},
	ProviderPayment: {Provider: ProviderPayment,
		PlatformURLKey: credentials.PaymentURL, PlatformSecretKey: credentials.PaymentSecret},
	ProviderCustomREST: {Provider: ProviderCustomREST,
		PlatformURLKey: credentials.CustomRESTURL, PlatformSecretKey: credentials.CustomRESTSecret},

	ProviderGoogleDrive: {
		Provider:     ProviderGoogleDrive,
		OAuth:        true,
		Capabilities: []Capability{CapabilityFileExport},
		AuthURL:      "https://accounts.google.com/o/oauth2/v2/auth",
		TokenURL:     "https://oauth2.googleapis.com/token",
		// drive.file is deliberately narrow: it grants access only to files
		// this application creates, so connecting a Drive does not hand the
		// platform the rest of someone's documents.
		Scopes:          []string{"https://www.googleapis.com/auth/drive.file", "openid", "email"},
		ClientIDKey:     credentials.GoogleOAuthClientID,
		ClientSecretKey: credentials.GoogleOAuthClientSecret,
	},

	ProviderGoogleMeet: {
		Provider:     ProviderGoogleMeet,
		OAuth:        true,
		Capabilities: []Capability{CapabilityMeeting},
		AuthURL:      "https://accounts.google.com/o/oauth2/v2/auth",
		TokenURL:     "https://oauth2.googleapis.com/token",
		// There is no standalone Meet API for creating a meeting. A Meet link
		// is issued by Calendar as part of an event, through
		// conferenceData.createRequest — so the scope a "Meet connector" needs
		// is the Calendar one.
		Scopes:          []string{"https://www.googleapis.com/auth/calendar.events", "openid", "email"},
		ClientIDKey:     credentials.GoogleOAuthClientID,
		ClientSecretKey: credentials.GoogleOAuthClientSecret,
	},

	ProviderTokenHub: {
		Provider:     ProviderTokenHub,
		OAuth:        true,
		PKCE:         true,
		Capabilities: []Capability{CapabilityAI},
		AuthURL:      "https://sso.tokenhub.mn/oauth/authorize",
		TokenURL:     "https://sso.tokenhub.mn/oauth/token",
		// tokenhub:key asks for an API key named after this deployment, billed
		// to whoever the person chooses on Token Hub's consent page.
		Scopes:          []string{"openid", "profile", "tokenhub:key"},
		ClientIDKey:     credentials.TokenHubClientID,
		ClientSecretKey: credentials.TokenHubClientSecret,
	},

	ProviderDropbox: {
		Provider:     ProviderDropbox,
		OAuth:        true,
		Capabilities: []Capability{CapabilityFileExport},
		AuthURL:      "https://www.dropbox.com/oauth2/authorize",
		TokenURL:     "https://api.dropbox.com/oauth2/token",
		// Dropbox scopes are granular, and each of these is asked for because
		// something here calls it: files.content.write to upload,
		// account_info.read to name the connected account, sharing.write for
		// the shared link recorded against the delivery. Requesting a scope
		// short of what the code calls is not a build error — the upload
		// succeeds and the link silently never appears — so the list is
		// pinned by a test against the endpoints actually used.
		Scopes:          []string{"files.content.write", "account_info.read", "sharing.write"},
		ClientIDKey:     credentials.DropboxOAuthClientID,
		ClientSecretKey: credentials.DropboxOAuthClientSecret,
	},
}

// SpecFor returns the provider description, or an error naming the provider so
// a bad value in a request body reads as a bad value and not as a 500.
func SpecFor(p Provider) (Spec, error) {
	spec, ok := specs[p]
	if !ok {
		return Spec{}, invalid("unknown integration provider %q", p)
	}
	return spec, nil
}

// Supports reports whether the provider offers a capability.
func (s Spec) Supports(c Capability) bool {
	for _, have := range s.Capabilities {
		if have == c {
			return true
		}
	}
	return false
}

// Credentials returns the deployment's OAuth client for this provider.
func (s Spec) Credentials() (id, secret string, err error) {
	if !s.OAuth {
		return "", "", fmt.Errorf("provider %s does not use OAuth", s.Provider)
	}
	id, secret = credentials.Get(s.ClientIDKey), credentials.Get(s.ClientSecretKey)
	if id == "" || secret == "" {
		// Wrapped rather than plain, because the API layer answers this
		// differently: it is not the administrator's form that is wrong, it is
		// the deployment that has not been given a client to speak with. Named
		// both ways — the console key and the variable behind it — because
		// either is how an operator sets it.
		return "", "", fmt.Errorf("%w: provider %s needs %s and %s (%s, %s)",
			ErrProviderUnavailable, s.Provider, s.ClientIDKey, s.ClientSecretKey,
			envOf(s.ClientIDKey), envOf(s.ClientSecretKey))
	}
	return id, secret, nil
}

func envOf(name string) string {
	spec, _ := credentials.Lookup(name)
	return spec.Env
}

// Available reports whether the deployment can offer this provider at all. The
// integrations screen greys out what it cannot connect rather than letting an
// administrator fill in a form that was never going to work.
func (s Spec) Available() bool {
	if s.PlatformURLKey != "" {
		_, _, ok := PlatformTarget(s.Provider)
		return ok
	}
	if !s.OAuth {
		return true
	}
	_, _, err := s.Credentials()
	return err == nil
}

// ProviderCatalog is what the UI lists.
type ProviderCatalog struct {
	Provider     Provider     `json:"provider"`
	OAuth        bool         `json:"oauth"`
	Capabilities []Capability `json:"capabilities"`
	Available    bool         `json:"available"`
	// Platform is a connector the operator sets once for every organisation;
	// TargetURL is where it points, when set. Nothing secret is sent.
	Platform  bool   `json:"platform"`
	TargetURL string `json:"target_url,omitempty"`
	// Reason is empty when Available; otherwise it says what is missing, in
	// terms of the console credential (and its variable) an operator has to set.
	Reason string `json:"reason,omitempty"`
}

// Catalog lists every provider with whether this deployment can offer it.
func Catalog() []ProviderCatalog {
	order := []Provider{
		ProviderWebhook, ProviderGovernment, ProviderPayment, ProviderCustomREST,
		ProviderGoogleDrive, ProviderDropbox, ProviderGoogleMeet, ProviderTokenHub,
	}
	out := make([]ProviderCatalog, 0, len(order))
	for _, p := range order {
		// Hidden by the operator: not this deployment's to offer.
		if !Shown(p) {
			continue
		}
		spec := specs[p]
		entry := ProviderCatalog{
			Provider:     p,
			OAuth:        spec.OAuth,
			Capabilities: spec.Capabilities,
			Available:    spec.Available(),
			Platform:     spec.PlatformURLKey != "",
		}
		if entry.Platform {
			entry.TargetURL, _, _ = PlatformTarget(p)
		}
		if !entry.Available && spec.OAuth {
			if _, _, err := spec.Credentials(); err != nil {
				entry.Reason = err.Error()
			}
		}
		if entry.Capabilities == nil {
			entry.Capabilities = []Capability{}
		}
		out = append(out, entry)
	}
	return out
}
