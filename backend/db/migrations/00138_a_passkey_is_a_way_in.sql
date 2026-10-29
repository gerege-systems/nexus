-- Passkey (WebAuthn): нууц үггүйгээр, төхөөрөмжийн түгжээгээр нэвтрэх.
--
--   * registry.user_passkeys — хүний бүртгүүлсэн passkey бүр (нэг хүнд олон,
--     нэртэй). credential нь go-webauthn-ий webauthn.Credential JSON: нийтийн
--     түлхүүр, sign count, flag-ууд — нууц биш боловч хүний төхөөрөмжүүдийн
--     жагсаалт тул хамт ажиллагчид харагдах ёсгүй.
--   * registry.passkey_ceremonies — бүртгэл/нэвтрэлтийн begin ба finish хоорондох
--     5 минутын төлөв (webauthn.SessionData), token-ийн sha256 hex, нэг удаа.
--
-- 00137-ийн адил grant-гүй: зөвхөн нэвтрэлтийн зам (gerege_nexus_api).

-- +goose Up
CREATE TABLE IF NOT EXISTS registry.user_passkeys (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    credential_id BYTEA       NOT NULL UNIQUE,
    credential    JSONB       NOT NULL,
    name          VARCHAR(64) NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_user_passkeys_user ON registry.user_passkeys (user_id);

CREATE TABLE IF NOT EXISTS registry.passkey_ceremonies (
    token_hash  VARCHAR(64) PRIMARY KEY,
    user_id     UUID        REFERENCES registry.users(id) ON DELETE CASCADE,
    purpose     VARCHAR(16) NOT NULL CHECK (purpose IN ('register', 'login')),
    session     JSONB       NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_passkey_ceremonies_user ON registry.passkey_ceremonies (user_id);
CREATE INDEX IF NOT EXISTS idx_passkey_ceremonies_expiry ON registry.passkey_ceremonies (expires_at);

REVOKE ALL ON registry.user_passkeys, registry.passkey_ceremonies
    FROM PUBLIC, gerege_nexus_tenant, gerege_nexus_operator;

-- +goose Down
DROP TABLE IF EXISTS registry.passkey_ceremonies;
DROP TABLE IF EXISTS registry.user_passkeys;
