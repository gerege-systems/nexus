-- Байгууллага зөвшөөрөгдсөн аппуудаа л авна.
--
-- Консол байгууллага бүрд «Зөвшөөрөгдсөн аппууд»-ыг тавьдаг: бүгд (анхдагч)
-- эсвэл сонгосон жагсаалт. Энэ хүснэгт сонгосон жагсаалтыг л хадгална —
-- байгууллагад мөр байхгүй бол бүх апп нээлттэй, өмнөх шиг. Тиймээс миграц
-- одоо байгаа ямар ч суулгацын ажиллагааг өөрчлөхгүй.
--
-- Мөр байвал `app_ids`-д байхгүй апп тэр байгууллагад байхгүйтэй адил:
-- дэлгүүр санал болгохгүй, суулгах ба идэвхжүүлэх татгалзана, gate хаана,
-- цэсэнд гарахгүй, default аппын sweep суулгахгүй
-- (internal/workspace/appinstall/allowed.go). Аль хэдийн суусан аппын мөр,
-- өгөгдөл хөндөгдөхгүй — зөвшөөрлийг буцаавал бүгд хэвээрээ сэргэнэ.
--
-- Бичих нь зөвхөн консол (operator role). Байгууллагын role өөрийн мөрийг
-- уншина, бичихгүй: `registry.tenants`-ийн мөрөө байгууллага өөрөө засдаг
-- (00106) тул жагсаалтыг тэнд багана болгох нь админд өөрийнхөө хязгаарыг
-- арилгах зам үлдээх байсан.

-- +goose Up
CREATE TABLE IF NOT EXISTS registry.tenant_app_access (
    tenant_id  UUID           PRIMARY KEY REFERENCES registry.tenants(id) ON DELETE CASCADE,
    app_ids    VARCHAR(255)[] NOT NULL DEFAULT '{}',
    updated_at TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(255)   NOT NULL DEFAULT ''
);

ALTER TABLE registry.tenant_app_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.tenant_app_access FORCE ROW LEVEL SECURITY;

-- Байгууллага өөрийнхөө (00037-ийн өргөн хэлбэрээр — хэд хэдэн байгууллагын
-- гишүүн тэдгээрийнхээ) мөрийг уншина. Зөвхөн SELECT: бичих эрх доор олгогдохгүй.
DROP POLICY IF EXISTS tenant_isolation ON registry.tenant_app_access;
CREATE POLICY tenant_isolation ON registry.tenant_app_access
    FOR SELECT TO gerege_nexus_tenant
    USING (tenant_id = ANY (COALESCE(
        NULLIF(current_setting('app.allowed_tenants', true), '')::uuid[],
        ARRAY[NULLIF(current_setting('app.current_tenant', true), '')::uuid])));

-- Консол шийднэ (00050-ийн operator_write-ийн адил).
DROP POLICY IF EXISTS operator_write ON registry.tenant_app_access;
CREATE POLICY operator_write ON registry.tenant_app_access
    FOR ALL TO gerege_nexus_operator USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS platform_path ON registry.tenant_app_access;
CREATE POLICY platform_path ON registry.tenant_app_access
    TO gerege_nexus_api USING (true) WITH CHECK (true);

-- `registry` дээр ALTER DEFAULT PRIVILEGES байхгүй (00079) тул эрхийг энд
-- нэрлэнэ: байгууллага уншина, консол бичнэ. gerege_nexus_api-ийнхийг 00115-ын
-- default privileges өгнө.
GRANT SELECT ON registry.tenant_app_access TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.tenant_app_access TO gerege_nexus_operator;

-- +goose Down
DROP TABLE IF EXISTS registry.tenant_app_access;
