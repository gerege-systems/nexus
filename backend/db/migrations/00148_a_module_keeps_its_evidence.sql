-- Модулийн файл/нотолгооны хадгалалт: nexus.Files() (pkg/nexus/files.go,
-- internal/workspace/files).
--
--   * мөр бүхэн байгууллагынх (workspace plane), tenant_isolation нь 00037-ийн
--     өргөн хэлбэр, platform_path нь API-ийн нэвтрэх эрхэд (00115);
--   * зөвхөн нэмэгдэнэ: UPDATE, DELETE-ийн эрх олгохгүй, trigger ч мөн татгалзана.
--     Цорын ганц үл хамаарах зүйл нь байгууллага устгахад гардаг ON DELETE
--     CASCADE — audit_events-тэй (00117) ижил шалгалтаар: мөрийн байгууллага
--     registry.tenants-д байхгүй болсон бол DELETE-ийг зөвшөөрнө;
--   * хэмжээ байт тоогоороо хадгалагдаж, агуулгатайгаа тулгагдана. 100 MiB бол
--     BYTEA-гийн хатуу тааз; FILES_MAX_MB (анхдагч 25) үүнээс дээш гарахгүй;
--   * app_id нь аль модуль бичсэнийг заана (app gate-ээс), created_by нь
--     хэрэглэгч. created_by FK-гүй: нотолгоо түүнийг оруулсан хүний бүртгэл
--     устсаны дараа ч хэн оруулсныг хэлсээр байх ёстой.

-- +goose Up
CREATE TABLE IF NOT EXISTS workspace.files (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    UUID         NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    app_id       VARCHAR(64),
    name         VARCHAR(255) NOT NULL,
    content_type VARCHAR(127) NOT NULL,
    size         BIGINT       NOT NULL,
    sha256       VARCHAR(64)  NOT NULL,
    content      BYTEA        NOT NULL,
    created_by   UUID,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT files_size_bounded CHECK (size > 0 AND size <= 104857600),
    CONSTRAINT files_size_is_content CHECK (size = octet_length(content)),
    CONSTRAINT files_sha256_is_hex CHECK (sha256 ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_files_tenant ON workspace.files (tenant_id, created_at DESC);

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION workspace.files_are_append_only() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' AND NOT workspace.audit_events_tenant_exists(OLD.tenant_id) THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'workspace.files is append-only: % is not allowed', TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql SET search_path = pg_catalog, public;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS files_append_only ON workspace.files;
CREATE TRIGGER files_append_only
    BEFORE UPDATE OR DELETE ON workspace.files
    FOR EACH ROW EXECUTE FUNCTION workspace.files_are_append_only();

ALTER TABLE workspace.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace.files FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS platform_path ON workspace.files;
CREATE POLICY platform_path ON workspace.files TO gerege_nexus_api USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS tenant_isolation ON workspace.files;
CREATE POLICY tenant_isolation ON workspace.files TO gerege_nexus_tenant
    USING (tenant_id = ANY (COALESCE(
        (NULLIF(current_setting('app.allowed_tenants', true), ''))::uuid[],
        ARRAY[(NULLIF(current_setting('app.current_tenant', true), ''))::uuid])))
    WITH CHECK (tenant_id = (NULLIF(current_setting('app.current_tenant', true), ''))::uuid);

-- 00115-ийн ALTER DEFAULT PRIVILEGES API-д UPDATE, DELETE-ийг олгосон; буцаана.
REVOKE UPDATE, DELETE, TRUNCATE ON workspace.files FROM gerege_nexus_api, gerege_nexus_tenant;
GRANT SELECT, INSERT ON workspace.files TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP TABLE IF EXISTS workspace.files;
DROP FUNCTION IF EXISTS workspace.files_are_append_only();
