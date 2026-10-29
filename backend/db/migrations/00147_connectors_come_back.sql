-- Гадаад холбогч (Google Drive, Dropbox, Google Meet, webhook) цөмд буцаж ирэв
-- (internal/workspace/integration). 00088 хаясан гурван хүснэгтийг 00022,
-- 00023-ын эцсийн хэлбэрээр дахин үүсгэнэ, гэхдээ одоогийн дүрмээр:
--
--   * мөр бүхэн байгууллагынх (workspace plane), tenant_isolation нь 00037-ийн
--     өргөн хэлбэр, platform_path нь API-ийн нэвтрэх эрхэд (00115) — OAuth буцах
--     хаяг session-гүй ирж, state-ийг tenant мэдэхээс өмнө уншина, цэвэрлэгээ
--     бүх байгууллагыг давна;
--   * хүүхэд хүснэгтүүд эцэгтээ (tenant_id, id)-аар холбогдоно, тиймээс нэг
--     байгууллагын илгээлт нөгөөгийн холбогчийг заах боломжгүй;
--   * мөр бүр уртаа заана (schema_hygiene_test.go).
--
-- Итгэмжлэл (secret_ciphertext, oauth_ciphertext) INTEGRATION_ENCRYPTION_KEY-ээр
-- AES-GCM-ээр битүүмжлэгдэнэ (internal/kernel/security). IF NOT EXISTS нь
-- 00088-ийн «_keep» алхмаар хүснэгтээ буцааж тавьсан хостод зориулсан.

-- +goose Up
CREATE TABLE IF NOT EXISTS workspace.integrations (
    id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id         UUID          NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    provider          VARCHAR(32)   NOT NULL,
    name              VARCHAR(255)  NOT NULL,
    target_url        VARCHAR(2048) NOT NULL DEFAULT '',
    -- Админы хүсэл (00023): алдаа нь last_error-д, status-д биш.
    status            VARCHAR(16)   NOT NULL DEFAULT 'ACTIVE',
    -- Нууц биш тохиргоо: хавтас, Dropbox зам, calendar id, auto_export.
    config            JSONB         NOT NULL DEFAULT '{}'::jsonb,
    secret_ciphertext BYTEA,
    oauth_ciphertext  BYTEA,
    account_label     VARCHAR(255)  NOT NULL DEFAULT '',
    connected_at      TIMESTAMPTZ,
    last_ping_at      TIMESTAMPTZ,
    last_error        VARCHAR(2000) NOT NULL DEFAULT '',
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT integrations_status_known CHECK (status IN ('ACTIVE', 'INACTIVE')),
    CONSTRAINT integrations_provider_known CHECK (provider IN (
        'webhook', 'government', 'payment', 'custom_rest',
        'google_drive', 'dropbox', 'google_meet')),
    CONSTRAINT integrations_name_unique_per_tenant UNIQUE (tenant_id, name),
    CONSTRAINT integrations_tenant_id_key UNIQUE (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_integrations_tenant ON workspace.integrations (tenant_id, provider);
CREATE INDEX IF NOT EXISTS idx_integrations_dispatch
    ON workspace.integrations (tenant_id) WHERE provider = 'webhook' AND status = 'ACTIVE';

-- OAuth-ийн `state`: гарын үсгээр биш хадгалж байгаа нь нэг удаагийн байхын
-- тулд. Буцаж ирэхэд устгагдана, хугацаа нь өнгөрвөл цэвэрлэгээ устгана.
CREATE TABLE IF NOT EXISTS workspace.integration_oauth_states (
    state          VARCHAR(64)   PRIMARY KEY,
    tenant_id      UUID          NOT NULL,
    integration_id UUID          NOT NULL,
    user_id        UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    redirect_uri   VARCHAR(2048) NOT NULL,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    expires_at     TIMESTAMPTZ   NOT NULL,
    FOREIGN KEY (tenant_id, integration_id)
        REFERENCES workspace.integrations (tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_integration_oauth_states_expiry
    ON workspace.integration_oauth_states (expires_at);
CREATE INDEX IF NOT EXISTS idx_integration_oauth_states_integration
    ON workspace.integration_oauth_states (tenant_id, integration_id);
CREATE INDEX IF NOT EXISTS idx_integration_oauth_states_user
    ON workspace.integration_oauth_states (user_id);

-- Платформоос юу гарсны бүртгэл. 180 хоног хадгална (housekeeping.go).
CREATE TABLE IF NOT EXISTS workspace.integration_deliveries (
    id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      UUID          NOT NULL,
    integration_id UUID          NOT NULL,
    kind           VARCHAR(32)   NOT NULL,
    reference      VARCHAR(255)  NOT NULL DEFAULT '',
    outcome        VARCHAR(16)   NOT NULL,
    detail         VARCHAR(2000) NOT NULL DEFAULT '',
    external_id    VARCHAR(255)  NOT NULL DEFAULT '',
    external_url   VARCHAR(2048) NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT integration_deliveries_outcome_known CHECK (outcome IN ('OK', 'FAILED')),
    FOREIGN KEY (tenant_id, integration_id)
        REFERENCES workspace.integrations (tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_integration_deliveries_tenant
    ON workspace.integration_deliveries (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_integration_deliveries_integration
    ON workspace.integration_deliveries (tenant_id, integration_id);
CREATE INDEX IF NOT EXISTS idx_integration_deliveries_created
    ON workspace.integration_deliveries (created_at);

-- +goose StatementBegin
DO $rls$
DECLARE
    target text;
BEGIN
    FOREACH target IN ARRAY ARRAY['integrations', 'integration_oauth_states', 'integration_deliveries'] LOOP
        EXECUTE format('ALTER TABLE workspace.%I ENABLE ROW LEVEL SECURITY', target);
        EXECUTE format('ALTER TABLE workspace.%I FORCE ROW LEVEL SECURITY', target);

        EXECUTE format('DROP POLICY IF EXISTS platform_path ON workspace.%I', target);
        EXECUTE format('CREATE POLICY platform_path ON workspace.%I TO gerege_nexus_api USING (true) WITH CHECK (true)', target);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON workspace.%I TO gerege_nexus_api', target);

        EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON workspace.%I', target);
        EXECUTE format($p$CREATE POLICY tenant_isolation ON workspace.%I TO gerege_nexus_tenant
            USING (tenant_id = ANY (COALESCE(
                (NULLIF(current_setting('app.allowed_tenants', true), ''))::uuid[],
                ARRAY[(NULLIF(current_setting('app.current_tenant', true), ''))::uuid])))
            WITH CHECK (tenant_id = (NULLIF(current_setting('app.current_tenant', true), ''))::uuid)$p$,
            target);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON workspace.%I TO gerege_nexus_tenant', target);
    END LOOP;
END
$rls$;
-- +goose StatementEnd

-- +goose Down
DROP TABLE IF EXISTS workspace.integration_deliveries;
DROP TABLE IF EXISTS workspace.integration_oauth_states;
DROP TABLE IF EXISTS workspace.integrations;
