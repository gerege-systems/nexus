/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package pushtokens

// Web Push: the bell's notifications in the browser, beside APNs on the phone.
//
// A browser subscribes through the Push API with the deployment's public VAPID
// key and hands its endpoint and keys here (registry.web_push_subscriptions,
// migration 00224). The sweep (deliver.go) encrypts each notification to the
// browser's key (RFC 8291, aes128gcm) and posts it to the endpoint, signed with
// the deployment's VAPID key (RFC 8292). Nothing but the standard library.
//
// Configured by WEB_PUSH_VAPID_PRIVATE_KEY (the P-256 private scalar, 32 bytes,
// base64url) and WEB_PUSH_SUBJECT (mailto: or https: — the push services'
// contact for the deployment). Without them there is no Web Push and the
// routes say so.

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"slices"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

var b64 = base64.RawURLEncoding

// webPushClient is the deployment's VAPID identity and the HTTP client the pushes go out on.
type webPushClient struct {
	key     *ecdsa.PrivateKey
	public  []byte // uncompressed P-256 point, 65 bytes
	subject string
	http    *http.Client
}

// webPushFromEnv is nil when Web Push is not configured, and an error when it is configured wrongly.
func webPushFromEnv() (*webPushClient, error) {
	raw := strings.TrimSpace(os.Getenv("WEB_PUSH_VAPID_PRIVATE_KEY"))
	subject := strings.TrimSpace(os.Getenv("WEB_PUSH_SUBJECT"))
	if raw == "" && subject == "" {
		return nil, nil
	}
	if !strings.HasPrefix(subject, "mailto:") && !strings.HasPrefix(subject, "https://") {
		return nil, errors.New("WEB_PUSH_SUBJECT must be a mailto: or https: address")
	}
	d, err := b64.DecodeString(strings.TrimRight(raw, "="))
	if err != nil {
		return nil, fmt.Errorf("WEB_PUSH_VAPID_PRIVATE_KEY is not base64url: %w", err)
	}
	key, err := ecdsa.ParseRawPrivateKey(elliptic.P256(), d)
	if err != nil {
		return nil, fmt.Errorf("WEB_PUSH_VAPID_PRIVATE_KEY is not a P-256 key: %w", err)
	}
	pub, err := key.PublicKey.Bytes()
	if err != nil {
		return nil, err
	}
	return &webPushClient{key: key, public: pub, subject: subject, http: &http.Client{Timeout: 10 * time.Second}}, nil
}

// pushServices are the hosts a subscription may point at: the browsers' own push services. An endpoint
// is an address this server posts to, so it may not be anywhere else (no SSRF through a subscription).
var pushServices = []string{"fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com"}

func validEndpoint(endpoint string) bool {
	u, err := url.Parse(endpoint)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" || len(endpoint) > 2048 {
		return false
	}
	host := strings.ToLower(u.Hostname())
	return slices.ContainsFunc(pushServices, func(s string) bool { return host == s || strings.HasSuffix(host, "."+s) })
}

// encrypt is RFC 8291's aes128gcm body for one browser: the payload encrypted to its key (uaPublic) with
// its auth secret, from a sender key and salt used once. asPrivate and salt are the caller's so a test can
// pin them; send makes fresh ones.
func encrypt(payload, uaPublic, authSecret []byte, asPrivate *ecdh.PrivateKey, salt []byte) ([]byte, error) {
	ua, err := ecdh.P256().NewPublicKey(uaPublic)
	if err != nil {
		return nil, fmt.Errorf("the browser's key: %w", err)
	}
	secret, err := asPrivate.ECDH(ua)
	if err != nil {
		return nil, err
	}
	asPublic := asPrivate.PublicKey().Bytes()
	keyInfo := append(append([]byte("WebPush: info\x00"), uaPublic...), asPublic...)
	ikm, err := hkdf.Key(sha256.New, secret, authSecret, string(keyInfo), 32)
	if err != nil {
		return nil, err
	}
	cek, err := hkdf.Key(sha256.New, ikm, salt, "Content-Encoding: aes128gcm\x00", 16)
	if err != nil {
		return nil, err
	}
	nonce, err := hkdf.Key(sha256.New, ikm, salt, "Content-Encoding: nonce\x00", 12)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(cek)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	// One record, the last: the payload and the 0x02 delimiter.
	sealed := gcm.Seal(nil, nonce, append(slices.Clone(payload), 0x02), nil)
	header := make([]byte, 0, 16+4+1+len(asPublic))
	header = append(header, salt...)
	header = binary.BigEndian.AppendUint32(header, 4096)
	header = append(header, byte(len(asPublic)))
	header = append(header, asPublic...)
	return append(header, sealed...), nil
}

// vapid is the Authorization header for one push service (RFC 8292): a JWT for the endpoint's origin,
// signed with the deployment's key, and that key.
func (c *webPushClient) vapid(endpoint string, now time.Time) (string, error) {
	u, err := url.Parse(endpoint)
	if err != nil {
		return "", err
	}
	header := b64.EncodeToString([]byte(`{"typ":"JWT","alg":"ES256"}`))
	claims, _ := json.Marshal(map[string]any{"aud": u.Scheme + "://" + u.Host, "exp": now.Add(12 * time.Hour).Unix(), "sub": c.subject})
	signing := header + "." + b64.EncodeToString(claims)
	digest := sha256.Sum256([]byte(signing))
	r, s, err := ecdsa.Sign(rand.Reader, c.key, digest[:])
	if err != nil {
		return "", err
	}
	sig := make([]byte, 64)
	r.FillBytes(sig[:32])
	s.FillBytes(sig[32:])
	return "vapid t=" + signing + "." + b64.EncodeToString(sig) + ", k=" + b64.EncodeToString(c.public), nil
}

type webPushResult int

const (
	webPushSent webPushResult = iota
	webPushGone
	webPushFailed
)

type subscription struct{ id, endpoint, p256dh, auth string }

// send posts one notification to one browser.
func (c *webPushClient) send(ctx context.Context, s subscription, payload []byte) (webPushResult, error) {
	uaPublic, err1 := b64.DecodeString(strings.TrimRight(s.p256dh, "="))
	authSecret, err2 := b64.DecodeString(strings.TrimRight(s.auth, "="))
	if err1 != nil || err2 != nil {
		return webPushGone, errors.New("the subscription's keys are not base64url")
	}
	asPrivate, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		return webPushFailed, err
	}
	salt := make([]byte, 16)
	_, _ = rand.Read(salt)
	body, err := encrypt(payload, uaPublic, authSecret, asPrivate, salt)
	if err != nil {
		return webPushGone, err
	}
	authz, err := c.vapid(s.endpoint, time.Now())
	if err != nil {
		return webPushFailed, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.endpoint, bytes.NewReader(body))
	if err != nil {
		return webPushFailed, err
	}
	req.Header.Set("Content-Encoding", "aes128gcm")
	req.Header.Set("Content-Type", "application/octet-stream")
	req.Header.Set("TTL", "3600")
	req.Header.Set("Urgency", "normal")
	req.Header.Set("Authorization", authz)
	res, err := c.http.Do(req)
	if err != nil {
		return webPushFailed, err
	}
	defer func() { _ = res.Body.Close() }()
	_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, 4096))
	switch {
	case res.StatusCode >= 200 && res.StatusCode < 300:
		return webPushSent, nil
	case res.StatusCode == http.StatusNotFound || res.StatusCode == http.StatusGone:
		return webPushGone, fmt.Errorf("the push service answered %d", res.StatusCode)
	default:
		return webPushFailed, fmt.Errorf("the push service answered %d", res.StatusCode)
	}
}

// webPushPayload is what the service worker shows (frontends/classic/public/sw.js): kept under the push services'
// 4 KB, the body cut first.
func webPushPayload(p pendingPush) ([]byte, error) {
	msg := map[string]string{"id": p.id, "kind": p.kind, "title": p.title, "body": p.body, "link": p.link}
	body, err := json.Marshal(msg)
	for err == nil && len(body) > 3000 && msg["body"] != "" {
		cut := []rune(msg["body"])
		msg["body"] = string(cut[:len(cut)*3/4]) + "…"
		body, err = json.Marshal(msg)
	}
	return body, err
}

// ------------------------------------------------------------------ routes

// WebPushRoutes is a person's browser subscription, inside the authenticated group.
func (h *Handlers) WebPushRoutes(r chi.Router) {
	r.Get("/web-push/key", h.HandleWebPushKey)
	r.With(auth.RefuseImpersonated).Post("/web-push", h.HandleWebPushSubscribe)
	r.With(auth.RefuseImpersonated).Delete("/web-push", h.HandleWebPushUnsubscribe)
}

// HandleWebPushKey is the deployment's public VAPID key, which the browser subscribes with; 404 when Web
// Push is not configured.
func (h *Handlers) HandleWebPushKey(w http.ResponseWriter, r *http.Request) {
	c, err := webPushFromEnv()
	if err != nil || c == nil {
		httpx.Error(w, http.StatusNotFound, "web push is not configured")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"key": b64.EncodeToString(c.public)})
}

type subscribeRequest struct {
	Endpoint string `json:"endpoint"`
	Keys     struct {
		P256dh string `json:"p256dh"`
		Auth   string `json:"auth"`
	} `json:"keys"`
}

// HandleWebPushSubscribe takes a PushSubscription's JSON.
func (h *Handlers) HandleWebPushSubscribe(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var req subscribeRequest
	if httpx.DecodeLimited(r, &req, 8<<10) != nil || !validEndpoint(req.Endpoint) {
		httpx.Error(w, http.StatusBadRequest, "not a browser push subscription")
		return
	}
	key, err1 := b64.DecodeString(strings.TrimRight(req.Keys.P256dh, "="))
	secret, err2 := b64.DecodeString(strings.TrimRight(req.Keys.Auth, "="))
	if err1 != nil || err2 != nil || len(secret) != 16 {
		httpx.Error(w, http.StatusBadRequest, "not a browser push subscription")
		return
	}
	if _, err := ecdh.P256().NewPublicKey(key); err != nil {
		httpx.Error(w, http.StatusBadRequest, "not a browser push subscription")
		return
	}
	if _, err := h.db.Exec(r.Context(), `SELECT registry.subscribe_web_push($1, $2, $3)`,
		req.Endpoint, b64.EncodeToString(key), b64.EncodeToString(secret)); err != nil {
		httpx.Error(w, http.StatusServiceUnavailable, "could not keep the subscription")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// HandleWebPushUnsubscribe forgets the caller's own subscription for that endpoint. Always 204.
func (h *Handlers) HandleWebPushUnsubscribe(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var req struct {
		Endpoint string `json:"endpoint"`
	}
	if httpx.DecodeLimited(r, &req, 8<<10) != nil || req.Endpoint == "" {
		httpx.Error(w, http.StatusBadRequest, "an endpoint is required")
		return
	}
	if _, err := h.db.Exec(r.Context(),
		`DELETE FROM registry.web_push_subscriptions WHERE endpoint = $1 AND user_id = $2::uuid`, req.Endpoint, claims.UserID); err != nil {
		httpx.Error(w, http.StatusServiceUnavailable, "could not remove the subscription")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
