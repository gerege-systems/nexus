package identity

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoclient"
)

// signInitData builds initData the way Telegram does, so the verifier is
// checked against the documented algorithm rather than against itself.
func signInitData(botToken string, fields map[string]string) string {
	lines := []string{}
	for k, v := range fields {
		lines = append(lines, k+"="+v)
	}
	sort.Strings(lines)
	secret := hmac.New(sha256.New, []byte("WebAppData"))
	secret.Write([]byte(botToken))
	mac := hmac.New(sha256.New, secret.Sum(nil))
	mac.Write([]byte(strings.Join(lines, "\n")))
	values := url.Values{}
	for k, v := range fields {
		values.Set(k, v)
	}
	values.Set("hash", hex.EncodeToString(mac.Sum(nil)))
	return values.Encode()
}

func TestTelegramInitDataIsBelievedOnlyWithTheBotsSignatureAndWhileFresh(t *testing.T) {
	const bot = "123456:secret-part"
	now := time.Unix(1_800_000_000, 0)
	fields := map[string]string{
		"auth_date": strconv.FormatInt(now.Add(-time.Hour).Unix(), 10),
		"query_id":  "AAH",
		"user":      `{"id":42,"first_name":"Бат","last_name":"Дорж","username":"bat"}`,
	}
	initData := signInitData(bot, fields)

	identity, err := verifyTelegramInitData(bot, initData, now)
	if err != nil {
		t.Fatalf("a correctly signed initData was refused: %v", err)
	}
	if identity.Subject != "42" || identity.Name != "Бат Дорж" {
		t.Errorf("identity = %+v", identity)
	}

	if _, err := verifyTelegramInitData("999:other-bot", initData, now); err == nil {
		t.Error("initData signed for another bot was believed")
	}
	tampered := strings.Replace(initData, "%22id%22%3A42", "%22id%22%3A43", 1)
	if _, err := verifyTelegramInitData(bot, tampered, now); err == nil {
		t.Error("a changed user id was believed")
	}
	if _, err := verifyTelegramInitData(bot, initData, now.Add(telegramMaxAge)); err == nil {
		t.Error("initData older than a day was believed")
	}
}

func TestEmbedHostsDropEntriesThatCannotWork(t *testing.T) {
	hosts := LoadEmbedHosts(`[
		{"id":"tg","kind":"telegram","bot_token":"123:abc"},
		{"id":"bank","kind":"oidc","issuer":"https://id.bank.test","audience":"nexus"},
		{"id":"plain","kind":"oidc","issuer":"http://id.bank.test","audience":"nexus"},
		{"id":"half","kind":"telegram"},
		{"kind":"telegram","bot_token":"1:x"},
		{"id":"teams","kind":"teams","tenant":"0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0","audience":"11111111-2222-3333-4444-555555555555"},
		{"id":"teams-typo","kind":"teams","tenant":"common","audience":"11111111-2222-3333-4444-555555555555"}
	]`)
	if len(hosts) != 3 || hosts["tg"] == nil || hosts["bank"] == nil || hosts["teams"] == nil {
		t.Fatalf("hosts = %v, want only tg, bank and teams", hosts)
	}
	// One tenant's issuer, never "common": any organisation's Entra ID would pass.
	if got := hosts["teams"].issuer(); got != "https://login.microsoftonline.com/0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0/v2.0" {
		t.Errorf("teams issuer = %q", got)
	}
	if got := hosts["tg"].issuer(); got != "telegram:123" {
		t.Errorf("telegram issuer = %q; the bot token's secret half must never be the key", got)
	}
	if hosts["tg"].Name != "tg" {
		t.Errorf("a host without a name is shown by its id")
	}
	if len(LoadEmbedHosts("not json")) != 0 || len(LoadEmbedHosts("")) != 0 {
		t.Error("an unreadable or empty EMBED_HOSTS must mean no hosts")
	}
}

func TestMultiTenantTeamsHostKeysEachOrganisationByItsOwnIssuer(t *testing.T) {
	hosts := LoadEmbedHosts(`[
		{"id":"teams","kind":"teams","tenant":"organizations","audience":"11111111-2222-3333-4444-555555555555"},
		{"id":"teams-noaud","kind":"teams","tenant":"organizations","audience":"app"}
	]`)
	host := hosts["teams"]
	if len(hosts) != 1 || host == nil || !host.multiTenant() {
		t.Fatalf("hosts = %v, want only the multi-tenant teams host", hosts)
	}

	// A Gerege link made while the host was single-tenant is still found.
	gerege := "https://login.microsoftonline.com/a09a1267-348a-480b-a4fe-ff46c77ea03d/v2.0"
	identity := &ssoclient.Identity{Subject: "s", Claims: map[string]any{"iss": gerege}}
	if got := host.issuerOf(identity); got != gerege {
		t.Errorf("issuerOf = %q, want the token's own tenant issuer", got)
	}
	for issuer, want := range map[string]bool{
		gerege: true,
		"https://login.microsoftonline.com/organizations/v2.0": false,
		"https://login.microsoftonline.com/a09a1267/v2.0":      false,
		"https://accounts.google.com":                          false,
	} {
		if host.covers(issuer) != want {
			t.Errorf("covers(%q) = %v, want %v", issuer, !want, want)
		}
	}

	// The tenant is read only to pick the issuer; a token without one is refused.
	body := func(claims string) string {
		return "e30." + base64.RawURLEncoding.EncodeToString([]byte(claims)) + ".sig"
	}
	for _, payload := range []string{"nope", body(`{}`), body(`{"tid":"common"}`)} {
		if _, _, err := host.tenantVerifier(payload); err == nil {
			t.Errorf("tenantVerifier(%q) accepted a token naming no tenant", payload)
		}
	}
	verifier, tenant, err := host.tenantVerifier(body(`{"tid":"A09A1267-348A-480B-A4FE-FF46C77EA03D"}`))
	if err != nil || tenant != "a09a1267-348a-480b-a4fe-ff46c77ea03d" || verifier.Config().Issuer != gerege {
		t.Fatalf("tenantVerifier = %v, %q, %v", verifier, tenant, err)
	}
	if _, ok := host.tenants.Load(tenant); ok {
		t.Error("a verifier was cached before any token from that tenant verified")
	}
}
