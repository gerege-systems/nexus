-- Утас нэвтэрсэн хэвээр үлдэнэ: native клиентийн урт хугацааны grant.
--
--   * registry.device_grants — нэг төхөөрөмжийн refresh token. Session
--     (workspace.sessions) 12 цагт заавал дуусдаг; энэ мөр нь тэр session-ийг
--     eID-ээр дахин нэвтрэлгүйгээр шинэчлэх эрх. token-ийн sha256 hex л
--     хадгалагдана, нэг удаа: ашиглах бүрт шинэ мөрөөр солигдоно (`used_at`),
--     ижил `family_id`-тай. Ашиглагдсан token дахин ирвэл хулгайлагдсан гэж
--     үзэж бүхэл гэр бүлийг хүчингүй болгоно.
--   * `family_started_at` нь гэр бүлийн анхны нэвтрэлт — шинэчлэлт хичнээн ч
--     байсан туйлын хугацаа түүнээс тоологдоно (auth.DeviceGrantLifetime).
--
-- 00138-ийн адил grant-гүй: зөвхөн нэвтрэлтийн зам (gerege_nexus_api).
--
-- Бүртгэлээ устгахаар товлосон хүн (00157, `deletion_scheduled_at`): 30 хоногт
-- session-ий мөр нэмэгдэх нь «дахин нэвтэрлээ» гэж устгалыг цуцалдаг
-- (`sign_in_keeps_the_account`). Утасны grant чимээгүй refresh хийхдээ ч session
-- үүсгэдэг тул товлосон агшинд хүний бүх grant хаагдана — хүний шийдвэрийг халаасан
-- дахь утас буцаахгүй. Refresh өөрөө ч товлогдсон хүнд татгалзана (device_grant.go).

-- +goose Up
CREATE TABLE IF NOT EXISTS registry.device_grants (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id         UUID        NOT NULL,
    user_id           UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    token_hash        VARCHAR(64) NOT NULL UNIQUE,
    device_name       VARCHAR(64) NOT NULL DEFAULT '',
    auth_method       VARCHAR(32) NOT NULL,
    user_agent        VARCHAR(512) NOT NULL DEFAULT '',
    ip_address        VARCHAR(64) NOT NULL DEFAULT '',
    family_started_at TIMESTAMPTZ NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at        TIMESTAMPTZ NOT NULL,
    used_at           TIMESTAMPTZ,
    revoked_at        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_device_grants_user ON registry.device_grants (user_id);
CREATE INDEX IF NOT EXISTS idx_device_grants_family ON registry.device_grants (family_id);
CREATE INDEX IF NOT EXISTS idx_device_grants_expiry ON registry.device_grants (expires_at);

REVOKE ALL ON registry.device_grants FROM PUBLIC, gerege_nexus_tenant, gerege_nexus_operator;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.leaving_ends_the_device_grants() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, pg_temp AS $fn$
BEGIN
    UPDATE registry.device_grants SET revoked_at = NOW()
     WHERE user_id = NEW.id AND revoked_at IS NULL;
    RETURN NULL;
END
$fn$;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS leaving_ends_the_device_grants ON registry.users;
CREATE TRIGGER leaving_ends_the_device_grants AFTER UPDATE OF deletion_scheduled_at ON registry.users
    FOR EACH ROW WHEN (NEW.deletion_scheduled_at IS NOT NULL AND OLD.deletion_scheduled_at IS NULL)
    EXECUTE FUNCTION registry.leaving_ends_the_device_grants();

-- +goose Down
DROP TRIGGER IF EXISTS leaving_ends_the_device_grants ON registry.users;
DROP FUNCTION IF EXISTS registry.leaving_ends_the_device_grants();
DROP TABLE IF EXISTS registry.device_grants;
