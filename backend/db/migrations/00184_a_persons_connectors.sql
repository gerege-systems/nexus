-- Хүний холболтууд: AI туслах гадны үйлчилгээний хэрэгслийг MCP-ээр дуудна.
--
-- «Work»-ийн «Холболт» (/work/connectors, internal/workspace/person/connectors.go)
-- нь Linear, Notion, Canva, Figma зэрэг үйлчилгээний өөрсдийн MCP серверийг,
-- эсвэл хүний өөрөө оруулсан MCP хаягийг холбоно. Туслах асуусан хүний
-- асаалттай холболтуудын хэрэгслийг (tools/list) хараад, хэрэгтэйгээ
-- tools/call-аар дуудна.
--
--   * `catalog` — Nexus-ийн сангийн түлхүүр (connector_catalog.go); хүний өөрийн
--     хаягт NULL.
--   * `token`, `refresh_token`, `client_secret` — security.Seal-ээр
--     (INTEGRATION_ENCRYPTION_KEY) шифрлэгдсэн. Түлхүүргүй суулгацад токен
--     шаардсан холболт хадгалагдахгүй.
--   * `client_id`, `client_secret`, `token_endpoint` — OAuth-оор холбосон үед
--     үйлчилгээнд бүртгүүлсэн client ба токен сэргээх хаяг.
--   * `oauth_state`, `oauth_verifier`, `redirect_uri` — нэвтрэлт явж байх
--     хооронд (PKCE): буцаж ирэхэд таарч, токен авмагц арилна.
--   * Хүнийх: `user_id`-аар RLS, бүртгэл устахад хамт устна.

-- +goose Up
CREATE TABLE registry.person_connectors (
    id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    catalog          VARCHAR(40),
    name             VARCHAR(100)  NOT NULL CHECK (length(btrim(name)) > 0),
    url              VARCHAR(500)  NOT NULL CHECK (url ~ '^https://'),
    enabled          BOOLEAN       NOT NULL DEFAULT true,
    token            BYTEA,
    refresh_token    BYTEA,
    token_expires_at TIMESTAMPTZ,
    client_id        VARCHAR(255),
    client_secret    BYTEA,
    token_endpoint   VARCHAR(500),
    oauth_state      VARCHAR(64),
    oauth_verifier   BYTEA,
    redirect_uri     VARCHAR(500),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (user_id, catalog)
);
CREATE INDEX idx_person_connectors_person ON registry.person_connectors (user_id, created_at);

ALTER TABLE registry.person_connectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_connectors FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_connectors TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_connectors TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_connectors TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_connectors TO gerege_nexus_tenant;

-- +goose Down
DROP TABLE registry.person_connectors;
