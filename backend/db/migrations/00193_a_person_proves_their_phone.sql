-- Хүн утасны дугаараа SMS кодоор баталгаажуулна (internal/workspace/profile/phone.go).
--
-- Дугаар нь `registry.users.phone` хэвээр — хүний холбоо барих утас нэг л газар
-- хадгалагдана. Шинэ нь `phone_verified_at`: тэр дугаар руу явсан 6 оронтой кодыг
-- хүн буцааж оруулсан цаг.
--
--   * Баталгаажсан дугаар НЭГ хүнийх (`users_verified_phone_key`). Оператор
--     дугаарыг дахин олгодог тул өөр хүн ижил дугаарыг баталгаажуулбал өмнөх
--     эзний баталгаа арилна: SIM-ийг барьж буй хүн л код авч чадна.
--   * `phone` ямар ч замаар (тохиргоо, eID, синк) өөрчлөгдвөл баталгаа нь
--     арилна (`phone_change_unverifies`) — баталсан нь өмнөх дугаар байсан.
--   * `registry.phone_codes` — илгээсэн код: зөвхөн sha256(id || ':' || код),
--     5 минут, 5 оролдлого, нэг удаа. Хүн, дугаар тус бүрээр цагт 5 код —
--     дугаараар тоолох нь хүнийг давдаг тул хүснэгт нь user_totp шиг зөвхөн
--     platform path-д нээлттэй, үргэлж дуудагчийн өөрийн user_id-аар.

-- +goose Up
ALTER TABLE registry.users ADD COLUMN phone_verified_at TIMESTAMPTZ;
GRANT SELECT (phone_verified_at) ON registry.users TO gerege_nexus_tenant;
CREATE UNIQUE INDEX users_verified_phone_key ON registry.users (phone) WHERE phone_verified_at IS NOT NULL;

-- +goose StatementBegin
CREATE FUNCTION registry.phone_change_unverifies() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
BEGIN
    IF NEW.phone IS DISTINCT FROM OLD.phone
       AND NEW.phone_verified_at IS NOT DISTINCT FROM OLD.phone_verified_at THEN
        NEW.phone_verified_at := NULL;
    END IF;
    RETURN NEW;
END
$$;
-- +goose StatementEnd
CREATE TRIGGER phone_change_unverifies BEFORE UPDATE OF phone ON registry.users
    FOR EACH ROW EXECUTE FUNCTION registry.phone_change_unverifies();

CREATE TABLE registry.phone_codes (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    phone       VARCHAR(16) NOT NULL,
    code_hash   VARCHAR(64) NOT NULL,
    attempts    INTEGER     NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ
);
CREATE INDEX idx_phone_codes_user ON registry.phone_codes (user_id, created_at);
CREATE INDEX idx_phone_codes_phone ON registry.phone_codes (phone, created_at);

ALTER TABLE registry.phone_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.phone_codes FORCE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.phone_codes TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.phone_codes TO gerege_nexus_api;

-- +goose Down
DROP TABLE IF EXISTS registry.phone_codes;
DROP TRIGGER IF EXISTS phone_change_unverifies ON registry.users;
DROP FUNCTION IF EXISTS registry.phone_change_unverifies();
DROP INDEX IF EXISTS registry.users_verified_phone_key;
ALTER TABLE registry.users DROP COLUMN IF EXISTS phone_verified_at;
