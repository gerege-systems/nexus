/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package pushtokens

import (
	"bytes"
	"context"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
)

// WNS (Windows Push Notification Services) for the Windows desktop app. The
// app's package SID and client secret (Partner Center) are exchanged at
// Microsoft's token endpoint for an access token, which authorises each POST
// to a channel URI — the address the app got from WNS and registered as its
// token — for a day.
const (
	wnsTokenURL = "https://login.live.com/accesstoken.srf" // #nosec G101 -- Microsoft's endpoint, not a credential.
	wnsScope    = "notify.windows.com"
	// An access token is renewed this long before it runs out so a send never
	// carries one that expires on the way.
	wnsRefreshMargin = 5 * time.Minute
	// A failed exchange is not retried for this long, as fcmExchangeBackoff.
	wnsExchangeBackoff = 30 * time.Second
	// WNS refuses a notification over 5000 bytes (413).
	wnsMaxPayload = 5000
	// wnsChannelMax bounds a channel URI; Microsoft's are a few hundred bytes.
	wnsChannelMax = 2048
	// wnsChannelSuffix is the only place a channel URI may point.
	wnsChannelSuffix = ".notify.windows.com"
)

// errWNSMisconfigured is Microsoft refusing this deployment's package
// credentials: every channel would be refused the same way, so none of them is
// at fault.
var errWNSMisconfigured = errors.New("WNS refused the package credentials")

type wnsClient struct {
	packageSID, secret string
	http               *http.Client
	// tokenURL is Microsoft's; a test points it at a fake.
	tokenURL string

	mu          sync.Mutex
	access      string
	expires     time.Time
	failure     error // the last exchange's, repeated until failedUntil
	failedUntil time.Time

	// refusalLogged keeps refused credentials to one log line until a send
	// goes through again.
	refusalLogged atomic.Bool
}

// wnsFromEnv reads WNS_PACKAGE_SID and WNS_SECRET_PATH. Both empty is a
// deployment without Windows push (nil, nil); one without the other, or a
// secret file that cannot be read, is a mistake worth saying out loud.
func wnsFromEnv() (*wnsClient, error) {
	sid := strings.TrimSpace(os.Getenv("WNS_PACKAGE_SID"))
	path := strings.TrimSpace(os.Getenv("WNS_SECRET_PATH"))
	switch {
	case sid == "" && path == "":
		return nil, nil
	case sid == "":
		return nil, errors.New("WNS_SECRET_PATH is set without WNS_PACKAGE_SID")
	case path == "":
		return nil, errors.New("WNS_PACKAGE_SID is set without WNS_SECRET_PATH")
	case !strings.HasPrefix(sid, "ms-app://"):
		return nil, errors.New("WNS_PACKAGE_SID is not a package SID (ms-app://…)")
	}
	raw, err := os.ReadFile(path) // #nosec G304 -- WNS_SECRET_PATH, set by whoever runs the process
	if err != nil {
		return nil, fmt.Errorf("read the WNS client secret: %w", err)
	}
	secret := strings.TrimSpace(string(raw))
	if secret == "" {
		return nil, errors.New("the WNS client secret file is empty")
	}
	return &wnsClient{
		packageSID: sid, secret: secret,
		// No redirect followed: one from the token endpoint would post the
		// secret again, and one from a channel the access token, to wherever
		// it pointed.
		http: &http.Client{Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error {
			return http.ErrUseLastResponse
		}},
		tokenURL: wnsTokenURL,
	}, nil
}

// validWNSChannel is whether raw may be held as a WNS channel: https, on a host
// under notify.windows.com, nothing else in the authority. The sweep POSTs to it
// with this deployment's access token, so a client must not be able to name
// any other host.
func validWNSChannel(raw string) bool {
	if len(raw) > wnsChannelMax {
		return false
	}
	// url.Parse lets a space or a control byte through in the query, and the
	// request line it makes would never be accepted.
	for i := 0; i < len(raw); i++ {
		if raw[i] <= ' ' || raw[i] == 0x7f {
			return false
		}
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Opaque != "" || u.User != nil || u.Port() != "" {
		return false
	}
	host := strings.ToLower(u.Host)
	if !strings.HasSuffix(host, wnsChannelSuffix) || len(host) == len(wnsChannelSuffix) {
		return false
	}
	for _, r := range host {
		if (r < 'a' || r > 'z') && (r < '0' || r > '9') && r != '-' && r != '.' {
			return false
		}
	}
	return true
}

// accessToken is the token sends carry, reused until wnsRefreshMargin before
// it expires. The lock is held across the exchange so that two sends do not
// both fetch one; a failed exchange is answered from memory for
// wnsExchangeBackoff.
func (c *wnsClient) accessToken(ctx context.Context, now time.Time) (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.access != "" && now.Before(c.expires.Add(-wnsRefreshMargin)) {
		return c.access, nil
	}
	if c.failure != nil && now.Before(c.failedUntil) {
		return "", c.failure
	}
	token, err := telemetry.ObserveExternalValue(ctx, telemetry.SystemWNS, "token", c.exchange)
	if err != nil {
		c.failure, c.failedUntil = err, now.Add(wnsExchangeBackoff)
		return "", err
	}
	c.failure = nil
	c.access, c.expires = token.token, now.Add(token.lifetime)
	return c.access, nil
}

// forget drops the cached access token, which WNS has just refused.
func (c *wnsClient) forget() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.access = ""
}

type wnsAccess struct {
	token    string
	lifetime time.Duration
}

func (c *wnsClient) exchange(ctx context.Context) (wnsAccess, error) {
	form := url.Values{
		"grant_type":    {"client_credentials"},
		"client_id":     {c.packageSID},
		"client_secret": {c.secret},
		"scope":         {wnsScope},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.tokenURL, strings.NewReader(form.Encode()))
	if err != nil {
		return wnsAccess{}, err
	}
	req.Header.Set("content-type", "application/x-www-form-urlencoded")
	resp, err := c.http.Do(req)
	if err != nil {
		return wnsAccess{}, fmt.Errorf("WNS token: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	var body struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int64  `json:"expires_in"`
		Error       string `json:"error"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 64<<10)).Decode(&body)
	switch {
	case resp.StatusCode == http.StatusOK && body.AccessToken != "" && body.ExpiresIn > 0:
		return wnsAccess{token: body.AccessToken, lifetime: time.Duration(body.ExpiresIn) * time.Second}, nil
	case resp.StatusCode == http.StatusBadRequest, resp.StatusCode == http.StatusUnauthorized,
		resp.StatusCode == http.StatusForbidden:
		// invalid_client and its kin: a wrong SID, a rotated secret.
		// Retrying will not change Microsoft's mind.
		return wnsAccess{}, fmt.Errorf("%w: token endpoint %d %s", errWNSMisconfigured, resp.StatusCode, body.Error)
	default:
		return wnsAccess{}, fmt.Errorf("WNS token: %d %s", resp.StatusCode, body.Error)
	}
}

// wnsResult is what one delivery came to.
type wnsResult int

const (
	wnsSent wnsResult = iota
	// wnsGone: the channel will never work again — delete it.
	wnsGone
	// wnsFailed: this attempt did not go; the channel may still be good.
	wnsFailed
	// wnsMisconfigured: Microsoft refused this deployment, not the channel.
	wnsMisconfigured
)

// wnsAnswer is what WNS said to one send.
type wnsAnswer struct {
	status int
	// description is X-WNS-Error-Description, Microsoft's reason for a refusal.
	description string
}

// send delivers one notification to one Windows channel.
func (c *wnsClient) send(ctx context.Context, channel string, p pendingPush) (wnsResult, error) {
	if !validWNSChannel(channel) {
		// Registration refuses these; one stored all the same (by hand, before
		// the check) is never posted to.
		return wnsGone, errors.New("WNS: the stored channel is not a notify.windows.com address")
	}
	payload := wnsToast(p)
	answer, err := c.push(ctx, channel, payload)
	if err == nil && answer.status == http.StatusUnauthorized {
		// WNS refused the access token itself, as it does one expired early:
		// once more with a fresh one before calling it this deployment's
		// fault.
		c.forget()
		answer, err = c.push(ctx, channel, payload)
	}
	switch {
	case errors.Is(err, errWNSMisconfigured):
		return wnsMisconfigured, err
	case err != nil:
		return wnsFailed, err
	case answer.status == http.StatusOK:
		c.refusalLogged.Store(false)
		return wnsSent, nil
	case answer.status == http.StatusUnauthorized:
		c.forget()
		return wnsMisconfigured, fmt.Errorf("%w: WNS %d %s", errWNSMisconfigured, answer.status, answer.description)
	case answer.status == http.StatusForbidden:
		// A valid token, but this channel is another package's (a sideloaded
		// or debug build's): it fails alone and is kept, as FCM's
		// SENDER_ID_MISMATCH — the person's other computers still hear, and
		// the shared access token stays.
		return wnsFailed, fmt.Errorf("WNS %d %s", answer.status, answer.description)
	case answer.status == http.StatusNotFound, answer.status == http.StatusGone:
		// Not a channel WNS knows, or one that expired (they last 30 days;
		// the app registers a fresh one at each desk).
		return wnsGone, fmt.Errorf("WNS %d %s", answer.status, answer.description)
	default:
		// 406 throttled, 413, 5xx, a 3xx not followed.
		return wnsFailed, fmt.Errorf("WNS %d %s", answer.status, answer.description)
	}
}

// push is one send with the current access token. An answer WNS gave — a
// refused token included — is a call that worked; only one it never answered
// is not.
func (c *wnsClient) push(ctx context.Context, channel string, payload []byte) (wnsAnswer, error) {
	access, err := c.accessToken(ctx, time.Now())
	if err != nil {
		return wnsAnswer{}, err
	}
	return telemetry.ObserveExternalValue(ctx, telemetry.SystemWNS, "push",
		func(ctx context.Context) (wnsAnswer, error) { return c.post(ctx, channel, access, payload) })
}

func (c *wnsClient) post(ctx context.Context, channel, access string, payload []byte) (wnsAnswer, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, channel, bytes.NewReader(payload))
	if err != nil {
		// Not wrapped: url.Parse's error quotes the channel, which is a
		// credential of its own.
		return wnsAnswer{}, errors.New("WNS: the channel does not make a request")
	}
	req.Header.Set("authorization", "Bearer "+access)
	req.Header.Set("content-type", "text/xml")
	req.Header.Set("x-wns-type", "wns/toast")
	// An hour late is still news; a day late is noise the bell already has
	// (FCM's ttl, the sweep's pushWindow).
	req.Header.Set("x-wns-ttl", "3600")
	resp, err := c.http.Do(req)
	if err != nil {
		// *url.Error quotes the channel; only what went wrong is kept.
		var uerr *url.Error
		if errors.As(err, &uerr) {
			err = uerr.Err
		}
		return wnsAnswer{}, fmt.Errorf("WNS: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4<<10))
	description := resp.Header.Get("x-wns-error-description")
	if len(description) > 200 {
		description = description[:200]
	}
	return wnsAnswer{status: resp.StatusCode, description: description}, nil
}

// reportRefusal logs refused credentials once, until a send goes through
// again.
func (c *wnsClient) reportRefusal(err error) {
	if c.refusalLogged.CompareAndSwap(false, true) {
		slog.Error("push: Microsoft refused this deployment's WNS credentials; Windows computers hear nothing", "error", err)
	}
}

// wnsToast is the toast the channel is sent. Its launch arguments are the ones
// the Windows app's own notices carry (NoticeToasts: action, id, link), so a
// press on it opens the same way; title and body are those of the APNs and
// FCM payloads. A toast too long for WNS is cut, not dropped — the body first,
// then the title, then the link — the full text is on the bell.
func wnsToast(p pendingPush) []byte {
	title, body, link := p.title, p.body, p.link
	toast := func() []byte {
		launch := "action=open;id=" + escapeDataString(p.id) + ";link=" + escapeDataString(link)
		var b bytes.Buffer
		b.WriteString(`<toast launch="`)
		_ = xml.EscapeText(&b, []byte(launch))
		b.WriteString(`"><visual><binding template="ToastGeneric"><text>`)
		_ = xml.EscapeText(&b, []byte(title))
		b.WriteString(`</text><text>`)
		_ = xml.EscapeText(&b, []byte(body))
		b.WriteString(`</text></binding></visual></toast>`)
		return b.Bytes()
	}
	out := toast()
	for _, text := range []*string{&body, &title} {
		cut := []rune(*text)
		for len(out) > wnsMaxPayload && len(cut) > 0 {
			cut = cut[:len(cut)*3/4]
			*text = string(cut) + "…"
			out = toast()
		}
	}
	if len(out) > wnsMaxPayload {
		// A link this long is not one the app could open anyway.
		link = ""
		out = toast()
	}
	return out
}

// escapeDataString is .NET's Uri.EscapeDataString, which the Windows app
// undoes: the unreserved characters of RFC 3986 (A–Z a–z 0–9 - . _ ~) stay,
// every other UTF-8 byte is %XX. No ';' or '=' is left to split the launch
// arguments on.
func escapeDataString(s string) string {
	const hex = "0123456789ABCDEF"
	var b strings.Builder
	b.Grow(len(s))
	for i := 0; i < len(s); i++ {
		c := s[i]
		if 'A' <= c && c <= 'Z' || 'a' <= c && c <= 'z' || '0' <= c && c <= '9' || c == '-' || c == '.' || c == '_' || c == '~' {
			b.WriteByte(c)
			continue
		}
		b.WriteByte('%')
		b.WriteByte(hex[c>>4])
		b.WriteByte(hex[c&15])
	}
	return b.String()
}
