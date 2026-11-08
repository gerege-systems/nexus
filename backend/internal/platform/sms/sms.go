/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Package sms carries one text message to one Mongolian mobile number through
 * the SMS gateway, for every part of the platform that needs one.
 */

package sms

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/credentials"
)

// DefaultURL is the gateway's send endpoint: POST, X-API-Key,
// {"phone_numbers": [...], "message": "..."}; 2xx sent, 4xx refused
// (a malformed number, a bad key, its own limit), 5xx its upstream failed.
// SMS_API_URL points a deployment at another one.
const DefaultURL = "https://sms-api.gedata.mn/api/v1/sms/send"

var (
	// ErrNotConfigured is a deployment with no sms.api_key.
	ErrNotConfigured = errors.New("sms.api_key is not set, so no SMS can be sent")
	// ErrRejected is a refusal for this request — the number, the key.
	// Retrying it changes nothing.
	ErrRejected = errors.New("the SMS gateway refused the message")
)

// Configured reports whether a key is set, read on every call so the console
// can set it without a restart.
func Configured() bool { return strings.TrimSpace(credentials.Get(credentials.SMSAPIKey)) != "" }

func url() string {
	if u := strings.TrimSpace(os.Getenv("SMS_API_URL")); u != "" {
		return u
	}
	return DefaultURL
}

var client = &http.Client{Timeout: 15 * time.Second}

// retryAfter is the pause before the one retry; a variable so tests need not sleep.
var retryAfter = time.Second

// Send carries message to phone (eight digits), trying twice when the failure
// is the gateway's or the network's: its upstream drops sends now and then,
// and a code that arrives twice is the same code.
func Send(ctx context.Context, phone, message string) error {
	key := strings.TrimSpace(credentials.Get(credentials.SMSAPIKey))
	if key == "" {
		return ErrNotConfigured
	}
	body, err := json.Marshal(map[string]any{"phone_numbers": []string{phone}, "message": message})
	if err != nil {
		return err
	}
	var last error
	for attempt := 0; attempt < 2; attempt++ {
		if attempt > 0 {
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(retryAfter):
			}
		}
		retry, err := once(ctx, key, body)
		if err == nil || !retry {
			return err
		}
		last = err
	}
	return last
}

func once(ctx context.Context, key string, body []byte) (retry bool, err error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url(), bytes.NewReader(body))
	if err != nil {
		return false, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-API-Key", key)
	resp, err := client.Do(req)
	if err != nil {
		return true, fmt.Errorf("send SMS: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	reply, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<10))
	switch {
	case resp.StatusCode >= 200 && resp.StatusCode < 300:
		return false, nil
	case resp.StatusCode >= 500:
		return true, fmt.Errorf("send SMS: the gateway answered %d: %s", resp.StatusCode, strings.TrimSpace(string(reply)))
	default:
		return false, fmt.Errorf("%w: %d %s", ErrRejected, resp.StatusCode, strings.TrimSpace(string(reply)))
	}
}

// Normalize reads a Mongolian mobile number the way people type it —
// "9911 2233", "+976-99112233", "976 99 11 22 33" — and answers its eight
// digits. Mobile numbers start 6, 7, 8 or 9; anything else is refused rather
// than guessed at, because a code sent to a guess reaches a stranger.
func Normalize(raw string) (string, bool) {
	var digits strings.Builder
	for _, r := range strings.TrimSpace(raw) {
		switch {
		case r >= '0' && r <= '9':
			digits.WriteRune(r)
		// A plus only before the digits: "(+976)" is a country code, "99+11" a typo.
		case r == '+' && digits.Len() == 0, r == ' ', r == '-', r == '(', r == ')', r == '.':
		default:
			return "", false
		}
	}
	s := digits.String()
	if len(s) == 11 && strings.HasPrefix(s, "976") {
		s = s[3:]
	}
	if len(s) != 8 || s[0] < '6' || s[0] > '9' {
		return "", false
	}
	return s, true
}

// Mask shows a number the way a log or an audit row should: the last four.
func Mask(phone string) string {
	if len(phone) < 4 {
		return "****"
	}
	return "****" + phone[len(phone)-4:]
}
