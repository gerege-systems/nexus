/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The authorization server, published as nexus.SSOClientRegistry.
//
// The app that administers OAuth2 clients left this repository on 2026-08-25
// and is the App Store's now. Everything it used to reach for was exported from
// this package and under internal/, which is the only reason it could not have
// been built anywhere else. This is the whole of what it needed, restated as
// the contract in pkg/nexus so that any distribution can carry it — and stated
// once, so the provider's own shape stays free to change.

package ssoprovider

import (
	"context"
	"errors"

	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// AsClientRegistry lends the provider to whichever app administers it.
func AsClientRegistry(p *SSOProvider) nexus.SSOClientRegistry { return clientRegistry{p} }

type clientRegistry struct{ p *SSOProvider }

func (r clientRegistry) Issuer() string { return r.p.Issuer() }

func (clientRegistry) SupportedScopes() []nexus.SSOScope {
	out := make([]nexus.SSOScope, 0, len(SupportedScopes))
	for _, s := range SupportedScopes {
		out = append(out, nexus.SSOScope{Name: s.Name, Description: s.Description, DescriptionMN: s.DescriptionMN, Sensitive: s.Sensitive})
	}
	return out
}

func (clientRegistry) SupportedGrantTypes() []string { return SupportedGrantTypes }

func (clientRegistry) IsSupportedScope(name string) bool { return IsSupportedScope(name) }

func (clientRegistry) AllowedRedirect(raw string) error { return ValidateRedirectURI(raw) }

func (clientRegistry) NewIdentifier(n int) string { return NewIdentifier(n) }

func (r clientRegistry) ListClients(ctx context.Context, tenantID string) ([]nexus.SSOClient, error) {
	clients, err := r.p.Store().ListClients(ctx, tenantID)
	if err != nil {
		return nil, err
	}
	out := make([]nexus.SSOClient, 0, len(clients))
	for _, c := range clients {
		out = append(out, nexus.SSOClient(*c))
	}
	return out, nil
}

func (r clientRegistry) GetClient(ctx context.Context, tenantID, clientID string) (nexus.SSOClient, error) {
	c, err := r.p.Store().GetTenantClient(ctx, tenantID, clientID)
	if err != nil {
		return nexus.SSOClient{}, absent(err)
	}
	return nexus.SSOClient(*c), nil
}

// CreateClient hashes the secret here rather than taking a digest.
//
// An app that had to hand over a digest would have to be told which function
// produced it, and the day that function changes is the day two deployments
// disagree about what a stored secret is. What an app has is a secret it just
// generated; what this deployment stores is its own business.
func (r clientRegistry) CreateClient(ctx context.Context, tenantID string, c nexus.SSOClient, secret, createdBy string) (nexus.SSOClient, error) {
	client := Client(c)
	client.WorkspaceID = tenantID

	secretHash := ""
	if secret != "" {
		secretHash = HashSecret(secret)
	}

	created, err := r.p.Store().CreateClient(ctx, &client, secretHash, createdBy)
	if err != nil {
		return nexus.SSOClient{}, err
	}
	record(ctx, tenantID, "oauth2.client_created", map[string]any{"client_id": created.ClientID, "client_name": created.ClientName})
	out := nexus.SSOClient(*created)
	// The only time it is ever readable.
	out.Secret = secret
	return out, nil
}

func (r clientRegistry) UpdateClient(ctx context.Context, tenantID string, c nexus.SSOClient) (nexus.SSOClient, error) {
	client := Client(c)
	updated, err := r.p.Store().UpdateClient(ctx, tenantID, &client)
	if err != nil {
		return nexus.SSOClient{}, absent(err)
	}
	record(ctx, tenantID, "oauth2.client_updated", map[string]any{"client_id": updated.ClientID, "disabled": updated.Disabled})
	return nexus.SSOClient(*updated), nil
}

func (r clientRegistry) DeleteClient(ctx context.Context, tenantID, clientID string) error {
	if err := r.p.Store().DeleteClient(ctx, tenantID, clientID); err != nil {
		return absent(err)
	}
	record(ctx, tenantID, "oauth2.client_deleted", map[string]any{"client_id": clientID})
	return nil
}

func (r clientRegistry) RotateClientSecret(ctx context.Context, tenantID, clientID, secret string) error {
	if err := r.p.Store().RotateClientSecret(ctx, tenantID, clientID, HashSecret(secret)); err != nil {
		return absent(err)
	}
	record(ctx, tenantID, "oauth2.client_secret_rotated", map[string]any{"client_id": clientID})
	return nil
}

func (r clientRegistry) ClientActivity(ctx context.Context, tenantID string) ([]nexus.SSOClientActivity, error) {
	return r.p.Store().ClientActivityByTenant(ctx, tenantID)
}

func (r clientRegistry) Consents(ctx context.Context, tenantID string, limit int) ([]nexus.SSOConsent, error) {
	return r.p.Store().ConsentsByTenant(ctx, tenantID, limit)
}

func (r clientRegistry) RevokeClientTokens(ctx context.Context, tenantID, clientID string) (int64, error) {
	revoked, err := r.p.Store().RevokeClientTokens(ctx, tenantID, clientID)
	if err == nil {
		record(ctx, tenantID, "oauth2.client_tokens_revoked", map[string]any{"client_id": clientID, "revoked": revoked})
	}
	return revoked, err
}

func (r clientRegistry) WithdrawConsent(ctx context.Context, tenantID, clientID, userID string) error {
	if err := r.p.Store().WithdrawConsent(ctx, tenantID, clientID, userID); err != nil {
		return absent(err)
	}
	record(ctx, tenantID, "oauth2.consent_withdrawn", map[string]any{"client_id": clientID, "user_id": userID})
	return nil
}

// record writes the provider's audit trail (resource "oauth2"), in the name of
// whoever the request says is acting — the anonymous actor for a client
// authenticating with its own secret.
func record(ctx context.Context, tenantID, action string, details map[string]any) {
	actor := audit.Anonymous
	if claims, err := nexus.UserFromContext(ctx); err == nil {
		actor = claims.UserID
	}
	audit.Record(ctx, tenantID, actor, action, "oauth2", details)
}

func (r clientRegistry) SigningKeys(ctx context.Context) ([]nexus.SSOSigningKey, error) {
	return r.p.Store().SigningKeys(ctx)
}

// absent translates this package's sentinel into the contract's, so a caller
// outside the repository can tell "no such client" from "the database is down"
// without importing internal/.
func absent(err error) error {
	if errors.Is(err, ErrNotFound) {
		return nexus.ErrSSOClientNotFound
	}
	return err
}
