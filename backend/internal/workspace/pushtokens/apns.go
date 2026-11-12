/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package pushtokens

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
)

// APNs with a token key (.p8): one key per Apple team signs a short JWT that
// every request carries, so there is no certificate to renew each year.
//
// Two hosts. A build installed from Xcode registers a sandbox token, TestFlight
// and the App Store a production one, and the token does not say which it is.
// Production is tried first; a BadDeviceToken there is tried once on sandbox.
const (
	apnsProduction = "https://api.push.apple.com"
	apnsSandbox    = "https://api.sandbox.push.apple.com"
	// Apple refuses a provider token older than an hour and throttles one
	// renewed more often than every twenty minutes.
	apnsTokenLifetime = 40 * time.Minute
)

type apnsClient struct {
	keyID, teamID string
	key           *ecdsa.PrivateKey
	http          *http.Client
	production    string
	sandbox       string

	mu     sync.Mutex
	bearer string
	issued time.Time
}

// apnsFromEnv reads APNS_KEY_PATH, APNS_KEY_ID and APNS_TEAM_ID. All three
// empty is a deployment without push (nil, nil); some but not all is a
// mistake worth saying out loud.
func apnsFromEnv() (*apnsClient, error) {
	path := strings.TrimSpace(os.Getenv("APNS_KEY_PATH"))
	keyID := strings.TrimSpace(os.Getenv("APNS_KEY_ID"))
	teamID := strings.TrimSpace(os.Getenv("APNS_TEAM_ID"))
	if path == "" && keyID == "" && teamID == "" {
		return nil, nil
	}
	if path == "" || keyID == "" || teamID == "" {
		return nil, errors.New("APNS_KEY_PATH, APNS_KEY_ID and APNS_TEAM_ID are set together or not at all")
	}
	raw, err := os.ReadFile(path) // #nosec G304 -- APNS_KEY_PATH, set by whoever runs the process
	if err != nil {
		return nil, fmt.Errorf("read the APNs key: %w", err)
	}
	key, err := parseAPNsKey(raw)
	if err != nil {
		return nil, err
	}
	return &apnsClient{
		keyID: keyID, teamID: teamID, key: key,
		// http.Transport speaks HTTP/2 over TLS on its own, which APNs requires.
		http:       &http.Client{Timeout: 15 * time.Second},
		production: apnsProduction,
		sandbox:    apnsSandbox,
	}, nil
}

func parseAPNsKey(raw []byte) (*ecdsa.PrivateKey, error) {
	block, _ := pem.Decode(raw)
	if block == nil {
		return nil, errors.New("the APNs key is not PEM")
	}
	parsed, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, fmt.Errorf("parse the APNs key: %w", err)
	}
	key, ok := parsed.(*ecdsa.PrivateKey)
	if !ok {
		return nil, errors.New("the APNs key is not an EC key")
	}
	return key, nil
}

// providerToken is the ES256 JWT, reused until it is apnsTokenLifetime old.
func (c *apnsClient) providerToken(now time.Time) (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.bearer != "" && now.Sub(c.issued) < apnsTokenLifetime {
		return c.bearer, nil
	}
	header, _ := json.Marshal(map[string]string{"alg": "ES256", "kid": c.keyID})
	claims, _ := json.Marshal(map[string]any{"iss": c.teamID, "iat": now.Unix()})
	enc := base64.RawURLEncoding
	signing := enc.EncodeToString(header) + "." + enc.EncodeToString(claims)
	digest := sha256.Sum256([]byte(signing))
	r, s, err := ecdsa.Sign(rand.Reader, c.key, digest[:])
	if err != nil {
		return "", fmt.Errorf("sign the APNs token: %w", err)
	}
	// JWS wants r and s as two fixed-width big-endian halves, not ASN.1.
	sig := make([]byte, 64)
	r.FillBytes(sig[:32])
	s.FillBytes(sig[32:])
	c.bearer = signing + "." + enc.EncodeToString(sig)
	c.issued = now
	return c.bearer, nil
}

// apnsResult is what one delivery came to.
type apnsResult int

const (
	apnsSent apnsResult = iota
	// apnsGone: the token will never work again — delete it.
	apnsGone
	// apnsFailed: this attempt did not go; the token may still be good.
	apnsFailed
)

// send delivers payload to one device, falling back to sandbox once.
func (c *apnsClient) send(ctx context.Context, token, topic, collapseID string, payload []byte) (apnsResult, error) {
	status, reason, err := c.post(ctx, c.production, token, topic, collapseID, payload)
	if err == nil && status == http.StatusBadRequest && reason == "BadDeviceToken" {
		status, reason, err = c.post(ctx, c.sandbox, token, topic, collapseID, payload)
		if err == nil && status == http.StatusBadRequest && reason == "BadDeviceToken" {
			// Neither host knows it: not a token of this app on any device.
			return apnsGone, fmt.Errorf("APNs: BadDeviceToken on both hosts")
		}
	}
	switch {
	case err != nil:
		return apnsFailed, err
	case status == http.StatusOK:
		return apnsSent, nil
	case status == http.StatusGone, reason == "Unregistered", reason == "DeviceTokenNotForTopic":
		return apnsGone, fmt.Errorf("APNs %d %s", status, reason)
	default:
		return apnsFailed, fmt.Errorf("APNs %d %s", status, reason)
	}
}

// apnsAnswer is what Apple said to one request.
type apnsAnswer struct {
	status int
	reason string
}

// post times the request as a call to Apple. An answer Apple gave — a refused
// token included — is a call that worked; only one it never answered is not.
func (c *apnsClient) post(ctx context.Context, host, token, topic, collapseID string, payload []byte) (int, string, error) {
	answer, err := telemetry.ObserveExternalValue(ctx, telemetry.SystemAPNs, "push",
		func(ctx context.Context) (apnsAnswer, error) {
			status, reason, err := c.deliver(ctx, host, token, topic, collapseID, payload)
			return apnsAnswer{status: status, reason: reason}, err
		})
	return answer.status, answer.reason, err
}

func (c *apnsClient) deliver(ctx context.Context, host, token, topic, collapseID string, payload []byte) (int, string, error) {
	bearer, err := c.providerToken(time.Now())
	if err != nil {
		return 0, "", err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, host+"/3/device/"+token, bytes.NewReader(payload))
	if err != nil {
		return 0, "", err
	}
	req.Header.Set("authorization", "bearer "+bearer)
	req.Header.Set("apns-topic", topic)
	req.Header.Set("apns-push-type", "alert")
	req.Header.Set("apns-priority", "10")
	// An hour late is still news; a day late is noise the bell already has.
	req.Header.Set("apns-expiration", fmt.Sprint(time.Now().Add(time.Hour).Unix()))
	if collapseID != "" {
		req.Header.Set("apns-collapse-id", collapseID)
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return 0, "", fmt.Errorf("APNs: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	var body struct {
		Reason string `json:"reason"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 4<<10)).Decode(&body)
	return resp.StatusCode, body.Reason, nil
}
