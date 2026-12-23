/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Signing in when this platform is itself the mini app: opened inside another
 * platform (a Telegram bot, a bank's app, another Nexus) that already knows who
 * the person is and says so in a signed launch payload. docs/MINI_APPS.md.
 *
 * The host's word is treated exactly like Google's: it says which account on
 * the host this is, not who the person is. A host identity already linked to an
 * account here signs straight in; one that is not is parked and bound once with
 * e-ID through the same binding flow (binding.go). Nothing is created on a
 * host's say-so, which is what platform.access_mode=private requires.
 */

package identity

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoclient"
	"github.com/jackc/pgx/v5"
)

// EmbedHost is one platform allowed to open this one and vouch for its user.
// Configured in EMBED_HOSTS as a JSON array:
//
//	[{"id":"telegram","kind":"telegram","name":"Telegram","bot_token":"123:abc"},
//	 {"id":"bank","kind":"oidc","name":"Bank","issuer":"https://id.bank.mn","audience":"nexus"},
//	 {"id":"teams","kind":"teams","name":"Microsoft Teams","tenant":"<tenant id>","audience":"<client id>"}]
//
// "same_person":true on an "oidc" host is for another Gerege platform; see
// EmbedHost.SamePerson.
//
// "oidc" covers any host that mints an RS256 id_token with a discoverable JWKS
// — including another Nexus, whose mini-app launch token is exactly that.
// "teams" is a Teams tab's single sign-on: an Entra ID v2 access token for the
// tab's app registration, issued in one tenant and asked for by Teams itself.
// "tenant":"organizations" is a multi-tenant app (a store-listed Teams app):
// any organisation's Entra ID may vouch, each token checked against its own
// tenant's issuer, and its identities kept under that issuer.
type EmbedHost struct {
	ID       string `json:"id"`
	Kind     string `json:"kind"`
	Name     string `json:"name"`
	BotToken string `json:"bot_token,omitempty"`
	Issuer   string `json:"issuer,omitempty"`
	Audience string `json:"audience,omitempty"`
	Tenant   string `json:"tenant,omitempty"`
	// SamePerson is for an "oidc" host that is a Gerege platform itself: its
	// tokens carry ge_id, the number e-ID gave the person there, and a first
	// sign-in is bound only to that citizen. Without it a launch link sent to
	// somebody else would bind the sender's host account to whoever approves
	// with e-ID. A person the host never proved with e-ID is refused.
	SamePerson bool `json:"same_person,omitempty"`

	verifier *ssoclient.Client
	// tenants caches one verifier per organisation for a multi-tenant
	// "teams" host, keyed by tenant id; filled only after a token verifies.
	tenants sync.Map
}

// anyOrganization is the "tenant" of a multi-tenant Teams host — Entra ID's
// own name for "any work or school account".
const anyOrganization = "organizations"

// entraIssuer is Entra ID v2's issuer for one tenant.
func entraIssuer(tenant string) string {
	return "https://login.microsoftonline.com/" + tenant + "/v2.0"
}

// multiTenant reports a Teams host that accepts every organisation.
func (h *EmbedHost) multiTenant() bool { return h.Kind == "teams" && h.Tenant == anyOrganization }

// teamsClients are Microsoft's own Teams clients, the ones that ask Entra ID
// for a tab's token (learn.microsoft.com, "Enable SSO for tab app": the
// desktop and mobile client, and the web client). The tab's app registration
// pre-authorises the same two.
var teamsClients = []string{"1fec8e78-bce4-4aaf-ab1b-5451cc387264", "5e3ce6c0-2b1f-4285-8d4b-75ee78787346"}

// validGUID is Entra ID's shape for a tenant or client id.
func validGUID(value string) bool {
	if len(value) != 36 {
		return false
	}
	for i, r := range value {
		switch {
		case i == 8 || i == 13 || i == 18 || i == 23:
			if r != '-' {
				return false
			}
		case !strings.ContainsRune("0123456789abcdefABCDEF", r):
			return false
		}
	}
	return true
}

// telegramMaxAge bounds how old a Telegram initData may be. Telegram signs it
// once when the mini app opens and the page trades it for a session right
// away, so minutes cover a slow phone and a slow network; anything older is a
// launch that already happened. A session that lapses later is renewed by
// opening the mini app again, which signs a new one.
const telegramMaxAge = 5 * time.Minute

// telegramClockSkew is how far ahead of this server's clock Telegram's
// auth_date may be and still be believed.
const telegramClockSkew = time.Minute

// LoadEmbedHosts reads EMBED_HOSTS. An entry that cannot work is dropped with
// a log line rather than stopping the process: a typo in one host must not
// take sign-in down for everybody else.
func LoadEmbedHosts(raw string) map[string]*EmbedHost {
	hosts := map[string]*EmbedHost{}
	if strings.TrimSpace(raw) == "" {
		return hosts
	}
	var list []*EmbedHost
	if err := json.Unmarshal([]byte(raw), &list); err != nil {
		slog.Error("EMBED_HOSTS is not a JSON array of hosts; embedded sign-in is off", "error", err)
		return hosts
	}
	for _, host := range list {
		switch {
		case host.ID == "":
			slog.Error("an EMBED_HOSTS entry has no id; skipped")
			continue
		case host.Kind == "telegram" && strings.Contains(host.BotToken, ":"):
		case host.Kind == "oidc" && strings.HasPrefix(host.Issuer, "https://") && host.Audience != "":
			host.verifier = ssoclient.New(ssoclient.Config{Issuer: host.Issuer, ClientID: host.Audience})
		case host.Kind == "teams" && validGUID(host.Tenant) && validGUID(host.Audience):
			// One tenant's issuer: a token from any other organisation's
			// Entra ID fails the issuer check.
			host.Issuer = entraIssuer(host.Tenant)
			host.verifier = ssoclient.New(ssoclient.Config{Issuer: host.Issuer, ClientID: host.Audience, AuthorizedParties: teamsClients})
		case host.multiTenant() && validGUID(host.Audience):
			// The issuer is each token's own tenant's; see verify.
		default:
			slog.Error("an EMBED_HOSTS entry is incomplete for its kind; skipped", "id", host.ID, "kind", host.Kind)
			continue
		}
		if host.Name == "" {
			host.Name = host.ID
		}
		hosts[host.ID] = host
	}
	return hosts
}

// issuer is the key the host's identities are stored under in
// registry.user_sso_identities, beside Google's and the federated provider's.
// A Telegram bot's id is the part of its token before the colon: stable, not
// secret, and different for every bot — two bots' user ids are not one space.
func (h *EmbedHost) issuer() string {
	if h.Kind == "telegram" {
		return "telegram:" + strings.SplitN(h.BotToken, ":", 2)[0]
	}
	return h.Issuer
}

// issuerOf is the issuer an identity this host verified is stored under: the
// host's one issuer, or for a multi-tenant host the token's tenant's — the
// same key a single-tenant host for that organisation used, so switching a
// host to "organizations" keeps every link already made.
func (h *EmbedHost) issuerOf(identity *ssoclient.Identity) string {
	if h.multiTenant() {
		iss, _ := identity.Claims["iss"].(string)
		return iss
	}
	return h.issuer()
}

// covers reports whether identities stored under issuer came through h.
func (h *EmbedHost) covers(issuer string) bool {
	if h.multiTenant() {
		tenant, ok := strings.CutPrefix(issuer, "https://login.microsoftonline.com/")
		tenant, ok2 := strings.CutSuffix(tenant, "/v2.0")
		return ok && ok2 && validGUID(tenant)
	}
	return h.issuer() == issuer
}

// tenantVerifier is the verifier for one organisation of a multi-tenant host.
// The tenant id is read from the token before it is verified — it only picks
// which issuer to check against, and that issuer's discovery and keys then
// decide. A verifier is kept only once a token from that tenant verified, so
// unverified tenant ids cannot grow the cache.
// ponytail: an unverified token still costs one discovery fetch to Microsoft;
// rate-limit the endpoint if that is ever abused.
func (h *EmbedHost) tenantVerifier(payload string) (*ssoclient.Client, string, error) {
	parts := strings.Split(payload, ".")
	if len(parts) != 3 {
		return nil, "", errors.New("the host's token is not a JWT")
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return nil, "", errors.New("the host's token is not a JWT")
	}
	var claims struct {
		Tenant string `json:"tid"`
	}
	if json.Unmarshal(raw, &claims) != nil || !validGUID(claims.Tenant) {
		return nil, "", errors.New("the host's token names no tenant")
	}
	tenant := strings.ToLower(claims.Tenant)
	if cached, ok := h.tenants.Load(tenant); ok {
		return cached.(*ssoclient.Client), tenant, nil
	}
	return ssoclient.New(ssoclient.Config{Issuer: entraIssuer(tenant), ClientID: h.Audience, AuthorizedParties: teamsClients}), tenant, nil
}

// verify turns the host's launch payload into an identity, or refuses it.
func (h *EmbedHost) verify(ctx context.Context, payload string, now time.Time) (*ssoclient.Identity, error) {
	if h.Kind == "telegram" {
		return verifyTelegramInitData(h.BotToken, payload, now)
	}
	verifier, tenant := h.verifier, ""
	if h.multiTenant() {
		var err error
		if verifier, tenant, err = h.tenantVerifier(payload); err != nil {
			return nil, err
		}
	}
	claims, err := verifier.VerifyIDToken(ctx, payload)
	if err != nil {
		return nil, err
	}
	if tenant != "" {
		h.tenants.LoadOrStore(tenant, verifier)
	}
	subject, _ := claims["sub"].(string)
	if subject == "" {
		return nil, errors.New("the host's token names nobody")
	}
	name, _ := claims["name"].(string)
	return &ssoclient.Identity{Subject: subject, Name: name, Claims: claims}, nil
}

// launchSpentMargin outlasts the verifier's clock skew and the gap between this
// process's clock and the database's, so a spent launch is never swept while
// its token would still verify.
const launchSpentMargin = 5 * time.Minute

// spendLaunch records that an "oidc" host's launch token was traded, and
// reports whether this is the first time. The token travels in a URL fragment
// and lives for minutes; whoever copies it meanwhile gets nothing.
//
// The key is the digest of the signed part, not of the whole token: a
// signature's last base64 letter has spare bits, so one token can be spelled
// several ways, and only what the signature covers cannot change.
func (h *Handlers) spendLaunch(ctx context.Context, payload string, claims map[string]any) (bool, error) {
	signed := payload[:strings.LastIndexByte(payload, '.')]
	expiry, _ := claims["exp"].(float64) // VerifyIDToken refuses a token without one
	tag, err := h.db.Exec(ctx,
		`INSERT INTO registry.embed_launches (token_hash, expires_at) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
		secrethash.Hex(signed), time.Unix(int64(expiry), 0).Add(launchSpentMargin))
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, nil
}

// geIDOf is the Gerege number a host's token states, 0 when it states none.
func geIDOf(claims map[string]any) int64 {
	number, _ := claims["ge_id"].(float64)
	return int64(number)
}

// samePersonHost reports whether an identity stored under issuer may be bound
// only to the citizen its token names (EmbedHost.SamePerson).
func (h *Handlers) samePersonHost(issuer string) bool {
	for _, host := range h.embedHosts() {
		if host.SamePerson && host.covers(issuer) {
			return true
		}
	}
	return false
}

// verifyTelegramInitData checks Telegram's signature over a Mini App's
// initData (core.telegram.org/bots/webapps, "Validating data received via the
// Mini App"): the fields but the hash, sorted and joined by newlines, HMACed
// with a key that is itself HMAC("WebAppData", bot token).
func verifyTelegramInitData(botToken, initData string, now time.Time) (*ssoclient.Identity, error) {
	values, err := url.ParseQuery(initData)
	if err != nil {
		return nil, errors.New("initData is not a query string")
	}
	got := values.Get("hash")
	if got == "" {
		return nil, errors.New("initData carries no hash")
	}
	lines := make([]string, 0, len(values))
	for key := range values {
		if key != "hash" {
			lines = append(lines, key+"="+values.Get(key))
		}
	}
	sort.Strings(lines)
	secret := hmac.New(sha256.New, []byte("WebAppData"))
	secret.Write([]byte(botToken))
	mac := hmac.New(sha256.New, secret.Sum(nil))
	mac.Write([]byte(strings.Join(lines, "\n")))
	want := hex.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(got), []byte(want)) {
		return nil, errors.New("initData signature does not verify")
	}

	authDate, err := strconv.ParseInt(values.Get("auth_date"), 10, 64)
	if err != nil {
		return nil, errors.New("initData carries no auth_date")
	}
	if age := now.Sub(time.Unix(authDate, 0)); age > telegramMaxAge || age < -telegramClockSkew {
		return nil, errors.New("initData is outside the accepted age")
	}

	var user struct {
		ID        int64  `json:"id"`
		FirstName string `json:"first_name"`
		LastName  string `json:"last_name"`
		Username  string `json:"username"`
	}
	if err := json.Unmarshal([]byte(values.Get("user")), &user); err != nil || user.ID == 0 {
		return nil, errors.New("initData names no user")
	}
	name := strings.TrimSpace(user.FirstName + " " + user.LastName)
	return &ssoclient.Identity{
		Subject: strconv.FormatInt(user.ID, 10),
		Name:    name,
		Claims:  map[string]any{"telegram_id": user.ID, "username": user.Username, "name": name},
	}, nil
}

// HandleEmbedExchange signs in the person a host platform vouches for.
//
//	POST /api/v1/auth/embed/exchange {"host": "<id>", "payload": "<initData or id_token>"}
//
// Answers {"status":"signed_in"} with the session cookie, or
// {"status":"bind","bind_url":…} for a host identity not linked yet — the same
// screen a first Google sign-in lands on. A payload that does not verify is
// 401 with no detail: which check failed is the attacker's question.
func (h *Handlers) HandleEmbedExchange(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Host    string `json:"host"`
		Payload string `json:"payload"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid request body")
		return
	}
	host, ok := h.embedHosts()[body.Host]
	if !ok {
		httpx.Error(w, http.StatusNotFound, "this platform does not accept that host")
		return
	}
	identity, err := host.verify(r.Context(), body.Payload, time.Now())
	if err != nil {
		slog.Info("refused an embedded sign-in", "host", host.ID, "error", err)
		httpx.Error(w, http.StatusUnauthorized, "the host's sign-in could not be verified")
		return
	}

	// Once per token. Telegram's initData and Teams' token are the host's to
	// hand over again while they live; a launch token is minted per launch.
	if host.Kind == "oidc" {
		first, err := h.spendLaunch(r.Context(), body.Payload, identity.Claims)
		if err != nil {
			slog.Error("could not record an embedded sign-in's launch", "error", err)
			httpx.Error(w, http.StatusInternalServerError, "could not sign in")
			return
		}
		if !first {
			slog.Warn("refused an embedded sign-in: its launch token was already used", "host", host.ID)
			httpx.Error(w, http.StatusUnauthorized, "the host's sign-in could not be verified")
			return
		}
	}

	issuer := host.issuerOf(identity)
	var userID string
	userID, err = h.ssoIdentityOwner(r.Context(), issuer, identity.Subject)
	if errors.Is(err, pgx.ErrNoRows) {
		if h.samePersonHost(issuer) && geIDOf(identity.Claims) == 0 {
			httpx.ErrorCode(w, http.StatusForbidden, "HOST_EID_REQUIRED",
				host.Name+" дээр e-ID-ээр баталгаажаагүй байна. Эхлээд тэнд e-ID-ээр баталгаажаад дахин нээнэ үү. / "+
					"Prove who you are with e-ID on "+host.Name+" first, then open this again.")
			return
		}
		token, bindErr := h.startIdentityBinding(r.Context(), issuer, identity)
		if bindErr != nil {
			slog.Error("could not start an identity binding for an embedded sign-in", "error", bindErr)
			httpx.Error(w, http.StatusInternalServerError, "could not start sign-in")
			return
		}
		setBindingCookie(w, token)
		httpx.JSON(w, http.StatusOK, map[string]string{
			"status": "bind", "bind_url": "/login/bind?b=" + url.QueryEscape(token) + "&next=/profile",
		})
		return
	}
	if err != nil {
		slog.Error("could not look up an embedded identity", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign in")
		return
	}

	h.touchSSOIdentity(r.Context(), issuer, identity)
	tenantID, err := h.authn.FirstTenantFor(r.Context(), userID)
	if err != nil {
		slog.Error("could not choose a workspace for an embedded sign-in", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign in")
		return
	}
	token, expiresAt, err := h.authn.IssueSession(r, userID, tenantID, "embed:"+host.ID)
	if err != nil {
		slog.Error("could not establish a session for an embedded sign-in", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign in")
		return
	}
	auth.SetSessionCookie(w, token, expiresAt)
	audit.Record(r.Context(), tenantID, userID, "auth.login_success", "user", map[string]any{
		"method": "embed", "host": host.ID,
	})
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "signed_in"})
}

// embedHostName is BindingProviderName's answer for a host's issuer.
func (h *Handlers) embedHostName(issuer string) (string, bool) {
	for _, host := range h.embedHosts() {
		if host.covers(issuer) {
			return host.Name, true
		}
	}
	return "", false
}

// embedSource is host.Options.EmbedHosts: where the hosts are read, as
// EMBED_HOSTS's JSON. Unset, the variable itself.
var embedSource atomic.Pointer[func() string]

// SetEmbedHosts takes the distribution's source of the embed hosts — one that
// keeps them in its database and has an operator change them in its console
// rather than in the host's .env. nil reads EMBED_HOSTS. Set before the
// server is built; the source is asked at every embedded sign-in.
func SetEmbedHosts(source func() string) {
	if source == nil {
		embedSource.Store(nil)
		return
	}
	embedSource.Store(&source)
}

func embedHostsRaw() string {
	if source := embedSource.Load(); source != nil {
		return (*source)()
	}
	return os.Getenv("EMBED_HOSTS")
}

// embedCache holds the hosts as last parsed, with the text they came from: a
// host keeps its verifier (its JWKS, a Teams tenant's issuers) while its
// source says the same, and a changed source is taken at once — a platform
// approved in the console signs people in without the core being restarted.
type embedCache struct {
	mu    sync.Mutex
	raw   string
	read  bool
	hosts map[string]*EmbedHost
}

func (h *Handlers) embedHosts() map[string]*EmbedHost {
	raw := embedHostsRaw()
	h.embed.mu.Lock()
	defer h.embed.mu.Unlock()
	if !h.embed.read || raw != h.embed.raw {
		h.embed.hosts, h.embed.raw, h.embed.read = LoadEmbedHosts(raw), raw, true
	}
	return h.embed.hosts
}
