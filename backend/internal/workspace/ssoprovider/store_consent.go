/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ssoprovider

import (
	"context"
	"errors"
	"fmt"

	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/jackc/pgx/v5"
)

// GetConsent returns the scopes a user, acting in tenantID, has already
// granted a client. A grant is per organisation (00145): the row-level policy
// shows only the acting organisation's rows, so uniqueness says the same.
func (s *Store) GetConsent(ctx context.Context, tenantID, userID, clientID string) ([]string, error) {
	var scopes []string
	err := s.db.QueryRow(ctx,
		`SELECT scopes FROM workspace.oauth2_consents WHERE tenant_id = $1 AND user_id = $2 AND client_id = $3`,
		tenantID, userID, clientID).Scan(&scopes)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	return scopes, err
}

// SaveConsent records a grant, widening it if the user approves more later.
func (s *Store) SaveConsent(ctx context.Context, tenantID, userID, clientID string, scopes []string) error {
	_, err := s.db.Exec(ctx, `
		INSERT INTO workspace.oauth2_consents (tenant_id, user_id, client_id, scopes)
		VALUES ($1,$2,$3,$4)
		ON CONFLICT (tenant_id, user_id, client_id)
		DO UPDATE SET scopes = EXCLUDED.scopes, granted_at = NOW()`,
		tenantID, userID, clientID, scopes)
	return err
}

// RevokeConsent withdraws a grant and every token issued under it.
//
// One statement: two left a window in which the consent was gone but the
// tokens it had issued still worked, and a failure between them left it open.
func (s *Store) RevokeConsent(ctx context.Context, userID, clientID string) error {
	_, err := s.db.Exec(ctx, `
		WITH withdrawn AS (
			DELETE FROM workspace.oauth2_consents WHERE user_id = $1 AND client_id = $2
		)
		UPDATE workspace.oauth2_tokens SET revoked_at = NOW()
		 WHERE user_id = $1 AND client_id = $2 AND revoked_at IS NULL`, userID, clientID)
	if err != nil {
		return fmt.Errorf("revoke consent: %w", err)
	}
	return nil
}

// ClientActivity is one client's live footprint, for the portal's audit screen.
// The contract's own type, so the registry hands it over without a copy.
type ClientActivity = nexus.SSOClientActivity

// ConsentRecord is one user's standing grant to one client.
type ConsentRecord = nexus.SSOConsent

// ClientActivityByTenant reports live tokens and consents per client.
//
// Scoped by which tenant *owns the client*, not by the tenant on the token: a
// client owned here can sign in a user from elsewhere, and its owner is the
// one who needs to see that it did.
func (s *Store) ClientActivityByTenant(ctx context.Context, tenantID string) ([]ClientActivity, error) {
	rows, err := s.db.Query(ctx, `
		SELECT c.client_id, c.client_name, c.client_type, c.disabled, c.last_used_at,
		       count(*) FILTER (WHERE t.token_type = 'access'  AND t.revoked_at IS NULL AND t.expires_at > NOW()),
		       count(*) FILTER (WHERE t.token_type = 'refresh' AND t.revoked_at IS NULL AND t.expires_at > NOW()),
		       (SELECT count(*) FROM workspace.oauth2_consents oc WHERE oc.client_id = c.client_id)
		  FROM workspace.oauth2_clients c
		  LEFT JOIN workspace.oauth2_tokens t ON t.client_id = c.client_id
		 WHERE c.tenant_id = $1
		 GROUP BY c.client_id, c.client_name, c.client_type, c.disabled, c.last_used_at, c.created_at
		 ORDER BY c.created_at DESC
		 LIMIT $2`, tenantID, maxListedClients)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (ClientActivity, error) {
		var a ClientActivity
		err := row.Scan(&a.ClientID, &a.ClientName, &a.ClientType, &a.Disabled, &a.LastUsedAt,
			&a.ActiveAccess, &a.ActiveRefresh, &a.ConsentedUsers)
		return a, err
	})
}

// ConsentsByTenant lists the standing grants against this tenant's clients.
func (s *Store) ConsentsByTenant(ctx context.Context, tenantID string, limit int) ([]ConsentRecord, error) {
	rows, err := s.db.Query(ctx, `
		SELECT c.client_id, c.client_name, u.id::text, u.email, u.name, oc.scopes, oc.granted_at
		  FROM workspace.oauth2_consents oc
		  JOIN workspace.oauth2_clients c ON c.client_id = oc.client_id
		  JOIN registry.users u ON u.id = oc.user_id
		 WHERE c.tenant_id = $1
		 ORDER BY oc.granted_at DESC
		 LIMIT $2`, tenantID, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[ConsentRecord])
}

// RevokeClientTokens kills every live token a tenant's client holds — the
// switch to pull when a credential is suspected leaked but the integration
// itself should survive.
func (s *Store) RevokeClientTokens(ctx context.Context, tenantID, clientID string) (int64, error) {
	tag, err := s.db.Exec(ctx, `
		UPDATE workspace.oauth2_tokens t SET revoked_at = NOW()
		  FROM workspace.oauth2_clients c
		 WHERE t.client_id = c.client_id
		   AND c.tenant_id = $1 AND c.client_id = $2
		   AND t.revoked_at IS NULL`, tenantID, clientID)
	if err != nil {
		return 0, err
	}
	return tag.RowsAffected(), nil
}

// WithdrawConsent removes one user's grant to a tenant's client, and the tokens
// issued under it. The tenant guard is in the subquery: withdrawing consent on
// someone else's client is not this tenant's call.
func (s *Store) WithdrawConsent(ctx context.Context, tenantID, clientID, userID string) error {
	// One statement, so the consent and its tokens go together or not at all.
	// The UPDATE only touches tokens when the DELETE matched: withdrawing
	// nothing (or somebody else's client) must not revoke anything either.
	var withdrawn int
	err := s.db.QueryRow(ctx, `
		WITH withdrawn AS (
			DELETE FROM workspace.oauth2_consents oc
			 WHERE oc.client_id = $2 AND oc.user_id = $3
			   AND EXISTS (SELECT 1 FROM workspace.oauth2_clients c
			                WHERE c.client_id = oc.client_id AND c.tenant_id = $1)
			RETURNING oc.client_id
		), revoked AS (
			UPDATE workspace.oauth2_tokens SET revoked_at = NOW()
			 WHERE client_id = $2 AND user_id = $3 AND revoked_at IS NULL
			   AND EXISTS (SELECT 1 FROM withdrawn)
		)
		SELECT count(*) FROM withdrawn`,
		tenantID, clientID, userID).Scan(&withdrawn)
	if err != nil {
		return fmt.Errorf("withdraw consent: %w", err)
	}
	if withdrawn == 0 {
		return ErrNotFound
	}
	return nil
}
