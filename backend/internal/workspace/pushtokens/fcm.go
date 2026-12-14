/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package pushtokens

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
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

// FCM (Firebase Cloud Messaging, HTTP v1) for Android phones. A Firebase
// service account signs a short RS256 JWT, Google's token endpoint exchanges
// it for an OAuth access token, and that token authorises each send for an
// hour.
const (
	fcmTokenURI = "https://oauth2.googleapis.com/token" // #nosec G101 -- Google's endpoint, not a credential.
	fcmSendHost = "https://fcm.googleapis.com"
	fcmScope    = "https://www.googleapis.com/auth/firebase.messaging"
	// Google's access tokens last an hour; one is renewed this long before it
	// runs out so a send never carries one that expires on the way.
	fcmRefreshMargin = 5 * time.Minute
	// A failed exchange is not retried for this long: without it every token
	// of every notification in a sweep would ask Google again, each waiting
	// out the timeout when Google does not answer.
	fcmExchangeBackoff = 30 * time.Second
	// FCM refuses a message over 4000 bytes.
	fcmMaxMessage = 4000
)

// errFCMMisconfigured is Google refusing this deployment's credentials:
// every token would be refused the same way, so none of them is at fault.
var errFCMMisconfigured = errors.New("FCM refused the service account")

type fcmClient struct {
	projectID, clientEmail string
	key                    *rsa.PrivateKey
	http                   *http.Client
	// tokenURL and sendHost are Google's; a test points them at fakes.
	tokenURL string
	sendHost string

	mu          sync.Mutex
	access      string
	expires     time.Time
	failure     error // the last exchange's, repeated until failedUntil
	failedUntil time.Time

	// refusalLogged keeps a refused service account to one log line until a
	// send goes through again.
	refusalLogged atomic.Bool
}

// fcmServiceAccount is the JSON Firebase hands out under Project settings →
// Service accounts. Only these fields are read.
type fcmServiceAccount struct {
	Type        string `json:"type"`
	ProjectID   string `json:"project_id"`
	ClientEmail string `json:"client_email"`
	PrivateKey  string `json:"private_key"`
	TokenURI    string `json:"token_uri"`
}

// fcmFromEnv reads FCM_SERVICE_ACCOUNT_PATH. Empty is a deployment without
// Android push (nil, nil); a file that cannot be read or is not a service
// account is a mistake worth saying out loud.
func fcmFromEnv() (*fcmClient, error) {
	path := strings.TrimSpace(os.Getenv("FCM_SERVICE_ACCOUNT_PATH"))
	if path == "" {
		return nil, nil
	}
	raw, err := os.ReadFile(path) // #nosec G304 -- FCM_SERVICE_ACCOUNT_PATH, set by whoever runs the process
	if err != nil {
		return nil, fmt.Errorf("read the FCM service account: %w", err)
	}
	return parseFCMServiceAccount(raw)
}

func parseFCMServiceAccount(raw []byte) (*fcmClient, error) {
	var sa fcmServiceAccount
	if err := json.Unmarshal(raw, &sa); err != nil {
		return nil, fmt.Errorf("parse the FCM service account: %w", err)
	}
	if sa.Type != "" && sa.Type != "service_account" {
		return nil, fmt.Errorf("the FCM credentials are a %q, not a service_account", sa.Type)
	}
	if sa.ProjectID == "" || sa.ClientEmail == "" || sa.PrivateKey == "" {
		return nil, errors.New("the FCM service account needs project_id, client_email and private_key")
	}
	// The signed assertion goes to token_uri: anywhere but Google's endpoint
	// would hand a credential for this project to somebody else.
	if sa.TokenURI != "" && sa.TokenURI != fcmTokenURI {
		return nil, fmt.Errorf("the FCM service account's token_uri is not %s", fcmTokenURI)
	}
	key, err := parseFCMKey([]byte(sa.PrivateKey))
	if err != nil {
		return nil, err
	}
	return &fcmClient{
		projectID: sa.ProjectID, clientEmail: sa.ClientEmail, key: key,
		// No redirect followed: one from the token endpoint would post the
		// signed assertion again, to wherever it pointed.
		http: &http.Client{Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error {
			return http.ErrUseLastResponse
		}},
		tokenURL: fcmTokenURI,
		sendHost: fcmSendHost,
	}, nil
}

func parseFCMKey(raw []byte) (*rsa.PrivateKey, error) {
	block, _ := pem.Decode(raw)
	if block == nil {
		return nil, errors.New("the FCM private key is not PEM")
	}
	if key, err := x509.ParsePKCS1PrivateKey(block.Bytes); err == nil {
		return key, nil
	}
	parsed, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, fmt.Errorf("parse the FCM private key: %w", err)
	}
	key, ok := parsed.(*rsa.PrivateKey)
	if !ok {
		return nil, errors.New("the FCM private key is not an RSA key")
	}
	return key, nil
}

// assertion is the RS256 JWT the token endpoint exchanges.
func (c *fcmClient) assertion(now time.Time) (string, error) {
	header, _ := json.Marshal(map[string]string{"alg": "RS256", "typ": "JWT"})
	claims, _ := json.Marshal(map[string]any{
		"iss":   c.clientEmail,
		"scope": fcmScope,
		"aud":   fcmTokenURI,
		"iat":   now.Unix(),
		"exp":   now.Add(time.Hour).Unix(),
	})
	enc := base64.RawURLEncoding
	signing := enc.EncodeToString(header) + "." + enc.EncodeToString(claims)
	digest := sha256.Sum256([]byte(signing))
	sig, err := rsa.SignPKCS1v15(rand.Reader, c.key, crypto.SHA256, digest[:])
	if err != nil {
		return "", fmt.Errorf("sign the FCM assertion: %w", err)
	}
	return signing + "." + enc.EncodeToString(sig), nil
}

// accessToken is the OAuth token sends carry, reused until fcmRefreshMargin
// before it expires. The lock is held across the exchange so that two sends
// do not both fetch one; a failed exchange is answered from memory for
// fcmExchangeBackoff.
func (c *fcmClient) accessToken(ctx context.Context, now time.Time) (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.access != "" && now.Before(c.expires.Add(-fcmRefreshMargin)) {
		return c.access, nil
	}
	if c.failure != nil && now.Before(c.failedUntil) {
		return "", c.failure
	}
	jwt, err := c.assertion(now)
	if err != nil {
		return "", err
	}
	token, err := telemetry.ObserveExternalValue(ctx, telemetry.SystemFCM, "token",
		func(ctx context.Context) (fcmAccess, error) { return c.exchange(ctx, jwt) })
	if err != nil {
		c.failure, c.failedUntil = err, now.Add(fcmExchangeBackoff)
		return "", err
	}
	c.failure = nil
	c.access, c.expires = token.token, now.Add(token.lifetime)
	return c.access, nil
}

// forget drops the cached access token, which Google has just refused.
func (c *fcmClient) forget() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.access = ""
}

type fcmAccess struct {
	token    string
	lifetime time.Duration
}

func (c *fcmClient) exchange(ctx context.Context, jwt string) (fcmAccess, error) {
	form := url.Values{
		"grant_type": {"urn:ietf:params:oauth:grant-type:jwt-bearer"},
		"assertion":  {jwt},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.tokenURL, strings.NewReader(form.Encode()))
	if err != nil {
		return fcmAccess{}, err
	}
	req.Header.Set("content-type", "application/x-www-form-urlencoded")
	resp, err := c.http.Do(req)
	if err != nil {
		return fcmAccess{}, fmt.Errorf("FCM token: %w", err)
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
		return fcmAccess{token: body.AccessToken, lifetime: time.Duration(body.ExpiresIn) * time.Second}, nil
	case resp.StatusCode == http.StatusBadRequest, resp.StatusCode == http.StatusUnauthorized,
		resp.StatusCode == http.StatusForbidden:
		// invalid_grant and its kin: a deleted key, a disabled account, a
		// clock far off. Retrying will not change Google's mind.
		return fcmAccess{}, fmt.Errorf("%w: token endpoint %d %s", errFCMMisconfigured, resp.StatusCode, body.Error)
	default:
		return fcmAccess{}, fmt.Errorf("FCM token: %d %s", resp.StatusCode, body.Error)
	}
}

// fcmResult is what one delivery came to.
type fcmResult int

const (
	fcmSent fcmResult = iota
	// fcmGone: the token will never work again — delete it.
	fcmGone
	// fcmFailed: this attempt did not go; the token may still be good.
	fcmFailed
	// fcmMisconfigured: Google refused this deployment, not the token.
	fcmMisconfigured
)

// fcmAnswer is what Google said to one send.
type fcmAnswer struct {
	status int
	// code is the FcmError errorCode, else the RPC status.
	code string
	// badToken: a 400 that names the token as what is wrong with the message.
	badToken bool
}

// send delivers one notification to one Android token.
func (c *fcmClient) send(ctx context.Context, token string, p pendingPush) (fcmResult, error) {
	payload, err := fcmMessage(token, p)
	if err != nil {
		return fcmFailed, err
	}
	answer, err := c.push(ctx, payload)
	if err == nil && answer.status == http.StatusUnauthorized {
		// Google refused the access token itself, as it does one revoked or
		// expired early: once more with a fresh one before calling it this
		// deployment's fault.
		c.forget()
		answer, err = c.push(ctx, payload)
	}
	switch {
	case errors.Is(err, errFCMMisconfigured):
		return fcmMisconfigured, err
	case err != nil:
		return fcmFailed, err
	case answer.status == http.StatusOK:
		c.refusalLogged.Store(false)
		return fcmSent, nil
	case answer.status == http.StatusUnauthorized:
		c.forget()
		return fcmMisconfigured, fmt.Errorf("%w: FCM %d %s", errFCMMisconfigured, answer.status, answer.code)
	case answer.status == http.StatusForbidden && answer.code == "SENDER_ID_MISMATCH":
		// This one token is another Firebase project's (a debug build's, an
		// earlier project's): its owner's other phones still get the notice,
		// and it is kept — the deployment's own account is not at fault.
		return fcmFailed, fmt.Errorf("FCM %d %s", answer.status, answer.code)
	case answer.status == http.StatusForbidden:
		return fcmMisconfigured, fmt.Errorf("%w: FCM %d %s", errFCMMisconfigured, answer.status, answer.code)
	case answer.code == "UNREGISTERED", answer.badToken:
		return fcmGone, fmt.Errorf("FCM %d %s", answer.status, answer.code)
	default:
		// 429, 5xx, and a 400 about the message rather than the token.
		return fcmFailed, fmt.Errorf("FCM %d %s", answer.status, answer.code)
	}
}

// push is one send with the current access token. An answer Google gave — a
// refused token included — is a call that worked; only one it never answered
// is not.
func (c *fcmClient) push(ctx context.Context, payload []byte) (fcmAnswer, error) {
	access, err := c.accessToken(ctx, time.Now())
	if err != nil {
		return fcmAnswer{}, err
	}
	return telemetry.ObserveExternalValue(ctx, telemetry.SystemFCM, "push",
		func(ctx context.Context) (fcmAnswer, error) { return c.post(ctx, access, payload) })
}

func (c *fcmClient) post(ctx context.Context, access string, payload []byte) (fcmAnswer, error) {
	endpoint := c.sendHost + "/v1/projects/" + url.PathEscape(c.projectID) + "/messages:send"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return fcmAnswer{}, err
	}
	req.Header.Set("authorization", "Bearer "+access)
	req.Header.Set("content-type", "application/json; charset=utf-8")
	resp, err := c.http.Do(req)
	if err != nil {
		return fcmAnswer{}, fmt.Errorf("FCM: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	answer := fcmAnswer{status: resp.StatusCode}
	if resp.StatusCode == http.StatusOK {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4<<10))
		return answer, nil
	}
	var body struct {
		Error struct {
			Message string `json:"message"`
			Status  string `json:"status"`
			Details []struct {
				ErrorCode       string `json:"errorCode"`
				FieldViolations []struct {
					Field string `json:"field"`
				} `json:"fieldViolations"`
			} `json:"details"`
		} `json:"error"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 16<<10)).Decode(&body)
	answer.code = body.Error.Status
	for _, d := range body.Error.Details {
		if d.ErrorCode != "" {
			answer.code = d.ErrorCode
		}
		for _, v := range d.FieldViolations {
			if v.Field == "message.token" {
				answer.badToken = true
			}
		}
	}
	if answer.code == "INVALID_ARGUMENT" && strings.Contains(strings.ToLower(body.Error.Message), "registration token") {
		answer.badToken = true
	}
	answer.badToken = answer.badToken && answer.code == "INVALID_ARGUMENT"
	return answer, nil
}

// reportRefusal logs a refused service account once, until a send goes
// through again.
func (c *fcmClient) reportRefusal(err error) {
	if c.refusalLogged.CompareAndSwap(false, true) {
		slog.Error("push: Firebase refused this deployment's service account; Android phones hear nothing", "error", err)
	}
}

type fcmNotification struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

type fcmAndroid struct {
	Priority     string `json:"priority"`
	TTL          string `json:"ttl"`
	Notification struct {
		ChannelID string `json:"channel_id"`
	} `json:"notification"`
}

type fcmPayload struct {
	Message struct {
		Token        string            `json:"token"`
		Notification fcmNotification   `json:"notification"`
		Data         map[string]string `json:"data"`
		Android      fcmAndroid        `json:"android"`
	} `json:"message"`
}

// fcmMessage is the messages:send body. The phone shows the notification
// itself; data carries the same fields the APNs payload does, as strings, so
// the app opens the right screen when it is tapped.
func fcmMessage(token string, p pendingPush) ([]byte, error) {
	var m fcmPayload
	m.Message.Token = token
	m.Message.Notification = fcmNotification{Title: p.title, Body: p.body}
	m.Message.Data = map[string]string{
		"notification_id": p.id,
		"kind":            p.kind,
		"title":           p.title,
		"body":            p.body,
	}
	if p.link != "" {
		m.Message.Data["link"] = p.link
	}
	// An hour late is still news; a day late is noise the bell already has.
	m.Message.Android = fcmAndroid{Priority: "HIGH", TTL: "3600s"}
	m.Message.Android.Notification.ChannelID = "notices"
	body, err := json.Marshal(m)
	if err != nil {
		return nil, err
	}
	// A body too long for FCM is cut, not dropped: the full text is on the bell.
	cut := []rune(p.body)
	for len(body) > fcmMaxMessage && len(cut) > 0 {
		cut = cut[:len(cut)*3/4]
		m.Message.Notification.Body = string(cut) + "…"
		m.Message.Data["body"] = m.Message.Notification.Body
		if body, err = json.Marshal(m); err != nil {
			return nil, err
		}
	}
	return body, nil
}
