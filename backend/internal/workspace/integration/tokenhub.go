/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package integration

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"time"
)

// Token Hub (tokenhub.mn): models sold by the token in ₮. Connected through its
// OpenID Connect provider (providers.go; tokenhub-mn gateway/spec chapter 15): the
// token answer carries an API key, the connector's grant. Here: its balance.

// hubAPIBase is Token Hub's API host; a var so the tests point it at a fake.
var hubAPIBase = "https://api.tokenhub.mn"

// TokenHubKey is the API key of the workspace's connected Token Hub, or "" when it has none:
// the assistant answers through it (workspace/ai). Errors read as "none" — the platform's own
// AI provider, if any, is then used.
func (m *Manager) TokenHubKey(ctx context.Context, tenantID string) string {
	var id string
	if err := m.store.db.QueryRow(ctx, `SELECT id::text FROM workspace.integrations
		WHERE tenant_id = $1 AND provider = 'tokenhub' AND status = 'ACTIVE' AND oauth_ciphertext IS NOT NULL
		ORDER BY connected_at DESC NULLS LAST LIMIT 1`, tenantID).Scan(&id); err != nil {
		return ""
	}
	tok, err := m.store.tokens(ctx, tenantID, id)
	if err != nil {
		return ""
	}
	return tok.AccessToken
}

// TokenHubUsage is a connected Token Hub account's money, in ₮.
type TokenHubUsage struct {
	// Account is who the key belongs to; Workspace the Token Hub workspace that pays, if any.
	Account   string `json:"account"`
	Workspace string `json:"workspace,omitempty"`
	// Balance is the personal wallet (a workspace's wallet is never shown, §9.2); nil for a workspace key.
	Balance  *int64 `json:"balance_mnt,omitempty"`
	Month    int64  `json:"month_mnt"`
	Requests int64  `json:"month_requests"`
}

// TokenHubUsage reads the connector's balance and this month's spend (GET /api/usage/self).
func (m *Manager) TokenHubUsage(ctx context.Context, tenantID, id string) (*TokenHubUsage, error) {
	conn, err := m.store.get(ctx, tenantID, id)
	if err != nil {
		return nil, err
	}
	if conn.Provider != ProviderTokenHub {
		return nil, invalid("connector %s is not Token Hub", id)
	}
	tok, err := m.store.tokens(ctx, tenantID, id)
	if err != nil {
		return nil, err
	}
	return m.tokenHubUsage(ctx, tok.AccessToken)
}

func (m *Manager) tokenHubUsage(ctx context.Context, key string) (*TokenHubUsage, error) {
	var self struct {
		Data struct {
			QuotaPerUnit float64 `json:"quota_per_unit"`
			User         struct {
				Username    string `json:"username"`
				DisplayName string `json:"display_name"`
			} `json:"user"`
			Wallet       struct{ Quota int64 }  `json:"wallet"`
			Organization *struct{ Name string } `json:"organization"`
			Month        struct {
				Requests int64 `json:"requests"`
				Quota    int64 `json:"quota"`
			} `json:"month"`
			Currency struct {
				PerUSD float64 `json:"per_usd"`
			} `json:"currency"`
		} `json:"data"`
	}
	status, err := m.tokenHub(ctx, http.MethodGet, "/api/usage/self", key, nil, &self)
	if err != nil || status != http.StatusOK {
		return nil, fmt.Errorf("token hub: usage: %d %w", status, err)
	}
	d := self.Data
	// Units → USD → ₮: quota_per_unit units to a dollar, per_usd ₮ to a dollar.
	mnt := func(units int64) int64 {
		if d.QuotaPerUnit <= 0 || d.Currency.PerUSD <= 0 {
			return 0
		}
		return int64(math.Round(float64(units) / d.QuotaPerUnit * d.Currency.PerUSD))
	}
	out := &TokenHubUsage{Account: firstNonEmpty(d.User.DisplayName, d.User.Username), Month: mnt(d.Month.Quota), Requests: d.Month.Requests}
	if d.Organization != nil {
		out.Workspace = d.Organization.Name
	} else {
		balance := mnt(d.Wallet.Quota)
		out.Balance = &balance
	}
	return out, nil
}

// tokenHub makes one JSON call to Token Hub and decodes the answer whatever its status
// (the device endpoints answer 400 with an error field while they wait).
func (m *Manager) tokenHub(ctx context.Context, method, path, key string, body, out any) (int, error) {
	var reader io.Reader
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			return 0, err
		}
		reader = bytes.NewReader(raw)
	}
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, method, hubAPIBase+path, reader)
	if err != nil {
		return 0, err
	}
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if key != "" {
		req.Header.Set("Authorization", "Bearer "+key)
	}
	resp, err := m.httpClient.Do(req)
	if err != nil {
		return 0, err
	}
	defer func() { _ = resp.Body.Close() }()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return resp.StatusCode, err
	}
	if len(bytes.TrimSpace(raw)) > 0 {
		_ = json.Unmarshal(raw, out)
	}
	return resp.StatusCode, nil
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}
