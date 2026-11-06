-- PKCE (RFC 7636) for the integrations' OAuth: the code verifier a connect attempt sends at
-- the token exchange, kept with its state (internal/workspace/integration/oauth.go). Token Hub
-- requires it; '' for providers connected without it.

-- +goose Up
ALTER TABLE workspace.integration_oauth_states
    ADD COLUMN code_verifier VARCHAR(128) NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE workspace.integration_oauth_states DROP COLUMN code_verifier;
