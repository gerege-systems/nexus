/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

// ─── Settings ────────────────────────────────────────────────────────────────

// loadSettings returns the tenant's configuration, falling back to defaults
// when the row does not exist yet. It never returns an error for "no row":
// an unconfigured tenant is the normal case, not a failure.
func (s *store) loadSettings(ctx context.Context, tenantID string) (Placement, Policy, *time.Time, error) {
	var placementRaw, policyRaw []byte
	var updatedAt *time.Time
	err := s.db.QueryRow(ctx,
		`SELECT placement, policy, updated_at FROM workspace.esign_settings WHERE tenant_id = $1`,
		tenantID).Scan(&placementRaw, &policyRaw, &updatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return DefaultPlacement(), DefaultPolicy(), nil, nil
	}
	if err != nil {
		return Placement{}, Policy{}, nil, err
	}

	placement := DefaultPlacement()
	if len(placementRaw) > 0 {
		// A malformed blob must not lock the tenant out of their own settings
		// screen, so it degrades to the default rather than erroring.
		_ = json.Unmarshal(placementRaw, &placement)
	}
	policy := DefaultPolicy()
	if len(policyRaw) > 0 {
		_ = json.Unmarshal(policyRaw, &policy)
	}
	return placement.normalize(), policy.normalize(), updatedAt, nil
}

func (s *store) saveSettings(ctx context.Context, tenantID, updatedBy, column string, payload any) error {
	raw, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	// column comes from a closed set at the call sites, never from a request.
	_, err = s.db.Exec(ctx,
		`INSERT INTO workspace.esign_settings (tenant_id, `+column+`, updated_by, updated_at)
		 VALUES ($1, $2, $3, NOW())
		 ON CONFLICT (tenant_id) DO UPDATE
		    SET `+column+` = EXCLUDED.`+column+`, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
		tenantID, raw, nullable(updatedBy))
	return err
}

func (s *store) loadProbe(ctx context.Context, tenantID string) (*Probe, error) {
	var raw []byte
	err := s.db.QueryRow(ctx, `SELECT hsm FROM workspace.esign_settings WHERE tenant_id = $1`, tenantID).Scan(&raw)
	if errors.Is(err, pgx.ErrNoRows) || len(raw) == 0 {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	// Best effort: a malformed blob leaves LastProbe nil, which the screen
	// renders as "not tested yet". Failing here instead would lock an operator
	// out of the connection screen over a stale record of a past test.
	var stored struct {
		LastProbe *Probe `json:"last_probe"`
	}
	_ = json.Unmarshal(raw, &stored)
	return stored.LastProbe, nil
}
