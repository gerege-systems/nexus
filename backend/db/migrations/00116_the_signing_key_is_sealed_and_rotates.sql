-- id_token-ы гарын үсгийн түлхүүр ба OIDC-ийн «хэзээ нэвтэрсэн» гэсэн баримт.
--
-- 1. ХУВИЙН ТҮЛХҮҮР ЛОМБОДОЖ ХАДГАЛАГДАНА.
--
-- `registry.oauth2_signing_keys.private_key_pem` энгийн PEM байсан: DB-ийн нөөц
-- бүр энэ суулгацын нэрээр id_token зурах эрх байв. Одооноос Go
-- (ssoprovider/store.go) түүнийг INTEGRATION_ENCRYPTION_KEY-ээр AES-GCM-ээр
-- битүүмжилж `sealed:v1:<base64>` хэлбэрээр бичнэ. Хуучин PEM мөрийг уншихад
-- хүлээн авч, эхлэхдээ болон уншихдаа дахин битүүмжилнэ — түлхүүр SQL-д хэзээ ч
-- орохгүй тул энэ migration мөрийг хөрвүүлдэггүй. Битүүмжилсэн утга 2048 битийн
-- түлхүүрт ~2300 тэмдэгт, 00103-ийн varchar(8192)-д багтана.
--
-- 2. ТҮЛХҮҮРИЙГ ХЭН УНШИХ ВЭ.
--
-- 00102 тенантын ролиос эрхийг авсан. Энд PUBLIC, тенант, операторын ролиос
-- дахин (idempotent) авна: хувийн хагасыг зөвхөн нэвтрэх роль (платформын зам —
-- /oauth2/token, анхны түлхүүр үүсгэх, эргүүлэх CLI) уншина.
--
-- Нийтийн хагасыг (JWKS, logout-ийн id_token_hint, хөгжүүлэгчийн порталын
-- «аль kid» жагсаалт) session-тэй хүсэлт ч уншдаг — портал тенант холбогдсон
-- холболт дээр ажилладаг бөгөөд 00102-оос хойш 42501 авах байсан. Тиймээс
-- хүснэгтийн grant биш, хувийн багана огт буцаадаггүй нэг SECURITY DEFINER функц.
--
-- 3. auth_time.
--
-- id_token-ы `auth_time` нь токен зурсан мөч байсан — refresh бүр «дөнгөж
-- нэвтэрсэн» гэж худал хэлдэг. Жинхэнэ цаг нь session-ий created_at; код ба
-- токен түүнийг дамжуулж, refresh-ээр гарсан id_token анхны цагаа хадгална.

-- +goose Up
REVOKE ALL ON registry.oauth2_signing_keys FROM PUBLIC;
REVOKE ALL ON registry.oauth2_signing_keys FROM gerege_nexus_tenant;
REVOKE ALL ON registry.oauth2_signing_keys FROM gerege_nexus_operator;

-- +goose StatementBegin
CREATE FUNCTION registry.oauth2_signing_keys_public()
RETURNS TABLE (kid varchar, algorithm varchar, public_key_pem varchar,
               active boolean, created_at timestamptz, retired_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $fn$
    SELECT k.kid, k.algorithm, k.public_key_pem, k.active, k.created_at, k.retired_at
      FROM registry.oauth2_signing_keys k
     ORDER BY k.active DESC, k.created_at DESC
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.oauth2_signing_keys_public() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.oauth2_signing_keys_public() TO gerege_nexus_tenant, gerege_nexus_operator;

-- API-ийн нэвтрэх роль (00115) бол хувийн хагасыг уншдаг цорын ганц роль —
-- /oauth2/token, анхны түлхүүр, эргүүлэх CLI. 00115-ийн «бүх хүснэгт»
-- grant-д найдалгүй энд нэрлэж өгнө: хэн нэгэн тэр жагсаалтыг нарийсгавал
-- id_token чимээгүй алга болох ёсгүй. Роль байхгүй суулгацад (хуучин
-- superuser-ээр холбогддог) алгасна.
-- +goose StatementBegin
DO $api$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
        GRANT SELECT, INSERT, UPDATE ON registry.oauth2_signing_keys TO gerege_nexus_api;
        GRANT EXECUTE ON FUNCTION registry.oauth2_signing_keys_public() TO gerege_nexus_api;
    END IF;
END
$api$;
-- +goose StatementEnd

ALTER TABLE workspace.oauth2_authorization_codes ADD COLUMN IF NOT EXISTS auth_time TIMESTAMPTZ;
ALTER TABLE workspace.oauth2_tokens ADD COLUMN IF NOT EXISTS auth_time TIMESTAMPTZ;

-- +goose Down
ALTER TABLE workspace.oauth2_tokens DROP COLUMN IF EXISTS auth_time;
ALTER TABLE workspace.oauth2_authorization_codes DROP COLUMN IF EXISTS auth_time;
DROP FUNCTION IF EXISTS registry.oauth2_signing_keys_public();
