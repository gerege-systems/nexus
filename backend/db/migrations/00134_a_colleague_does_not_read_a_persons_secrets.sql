-- Хамт ажилладаг хүн нэрийг нь уншина, нууцыг нь биш.
--
-- 00131-ийн `person_isolation` (FOR SELECT) нь `registry.users`,
-- `registry.user_eid_identities` дээр «өөрөө, эсвэл миний байгууллагын гишүүн»
-- гэсэн МӨРИЙГ нээдэг, 00029-ийн GRANT нь хүснэгтийг БҮХЭЛД нь. Хоёулаа
-- нийлэхээр тенантын ролийн дор ямар ч гишүүн хамт ажилладаг хүнийхээ
--
--   * `users.password_hash` — нууц үгийн hash (offline таах, дараа нь нэвтрэх);
--   * `user_eid_identities.civil_id`, `reg_number`, `document_number` —
--     иргэний бүртгэлийн дугаар, регистр, төхөөрөмжийн баримтын дугаар;
--   * `user_eid_identities.claims` — eID-ийн буцаасан бүхэн (утас, хаяг …)
--
-- баганыг уншиж чаддаг байв. Модуль бүр тенантад уясан түүхий pool авдаг тул
-- нэг WHERE-гүй query, нэг injection л хангалттай. Мөрийг өргөн уншдаг нь
-- зориудынх (эрхийн дэлгэц, аудитын нэр — 00102, 00131), баганыг өргөн уншдаг
-- нь биш: бодлого мөрийг хаадаг, баганыг биш, тиймээс энэ асуудлын зөв
-- хэрэгсэл нь 00133-ийн адил баганын GRANT.
--
--
-- ДҮРЭМ.
--
--   users                 SELECT зөвхөн: id, email, name, is_admin, created_at,
--                         failed_login_attempts, locked_until, phone, locale,
--                         timezone, active, ge_id, username, password_set_at
--                         (password_hash-аас бусад бүх багана, 2026-09-27-ны
--                         байдлаар — шинэ багана нэмэх migration нь тенантын
--                         ролид уншуулах бол GRANT-аа өөрөө бичнэ;
--                         person_secrets_test.go жагсаалтыг схемтэй тулгана)
--   user_eid_identities   SELECT зөвхөн: user_id, person_etsi, given_name,
--                         surname, linked_at, last_seen_at
--   INSERT/UPDATE/DELETE  өөрчлөгдөхгүй — 00131-ийн «зөвхөн өөрөө» бодлогууд
--
-- `user_sso_identities`-ийг хөндөхгүй: багана нь issuer/subject/email/name/claims,
-- нууц үг ч, улсын дугаар ч байхгүй.
--
--
-- ӨӨРИЙН МӨРӨӨ УНШДАГ ГАЗРУУД (Go-г шалгасан, 2026-09-27) — баганын GRANT нь
-- «өөрийн мөр» гэж ялгаж чаддаггүй тул эдгээр нь SECURITY DEFINER функцээр
-- явна. Функц бүр уясан session-д (`role` GUC <> 'none', 00124/00126-ийн
-- хэлбэр) `p_user`-ийг `app.current_user`-тай тулгана; платформын зам
-- (`'none'`) `platform_path`-аар (00115) хүснэгтийг шууд уншдаг тул түүнд
-- аргументаа итгэнэ.
--
--   own_password(p_user)       profile/password.go — нууц үг солихдоо одоогийнхтой
--                              тулгах. Зөвхөн password_hash ба «сонгосон эсэх».
--   own_eid_identity(p_user)   identity/linked.go (профайлын «нэвтрэх аргууд»
--                              дэлгэц claims-ээ харуулна), signing/store.go
--                              (гарын үсгийн модуль document_number-оор
--                              төхөөрөмж рүү илгээнэ).
--   link_eid_identity(...)     auth/handlers.go writeEIDLink — `ON CONFLICT DO
--                              UPDATE SET civil_id = COALESCE(EXCLUDED.civil_id,
--                              user_eid_identities.civil_id)` нь хуучин баганыг
--                              УНШДАГ тул баганын SELECT-гүй роль 42501 авна.
--                              Профайлаас eID холбох (link_eid.go, тенантын
--                              роль) энэ замаар; нэвтрэлт ба бүртгэл
--                              (платформын зам) ч ижил функцийг дуудна — нэг
--                              бичлэг, нэг газар. 23505 (person_etsi давхцал)
--                              функцээс ижил кодоор гарна, Go түүнийг
--                              ErrEIDBelongsToSomebodyElse болгосоор байна.
--
-- Бусад уншилт (нэвтрэлт, rehash, хуучин eID нууц үгийн шүүр, сэргээлт, SSO
-- callback) платформын зам; консол оператор ролиороо (00099-ийн GRANT
-- хөндөгдөхгүй). person_etsi-ээр устгах (unlink), тоолох, EXISTS — уншигдах
-- багана дээр.
--
-- ХОЙШ НИЙЦТЭЙ БИШ, зориудаар: хуучин binary-ийн профайлын нууц үг солих,
-- «нэвтрэх аргууд», профайлаас eID холбох, гарын үсгийн модулийн actor
-- тенантын роль дээр 42501 авна. Migration ба binary хамт гарна.

-- +goose Up

REVOKE SELECT ON registry.users FROM gerege_nexus_tenant;
GRANT SELECT (id, email, name, is_admin, created_at, failed_login_attempts, locked_until,
              phone, locale, timezone, active, ge_id, username, password_set_at)
    ON registry.users TO gerege_nexus_tenant;

REVOKE SELECT ON registry.user_eid_identities FROM gerege_nexus_tenant;
GRANT SELECT (user_id, person_etsi, given_name, surname, linked_at, last_seen_at)
    ON registry.user_eid_identities TO gerege_nexus_tenant;

-- +goose StatementBegin
CREATE FUNCTION registry.own_password(p_user UUID)
RETURNS TABLE (password_hash VARCHAR, password_set BOOLEAN)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'own_password: a session reads only its own password'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    RETURN QUERY
    SELECT u.password_hash::varchar, u.password_set_at IS NOT NULL
      FROM registry.users u
     WHERE u.id = p_user;
END
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE FUNCTION registry.own_eid_identity(p_user UUID)
RETURNS TABLE (civil_id VARCHAR, reg_number VARCHAR, person_etsi VARCHAR, document_number VARCHAR,
               given_name VARCHAR, surname VARCHAR, claims JSONB,
               linked_at TIMESTAMPTZ, last_seen_at TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'own_eid_identity: a session reads only its own eID identity'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    RETURN QUERY
    SELECT i.civil_id::varchar, i.reg_number::varchar, i.person_etsi::varchar, i.document_number::varchar,
           i.given_name::varchar, i.surname::varchar, i.claims, i.linked_at, i.last_seen_at
      FROM registry.user_eid_identities i
     WHERE i.user_id = p_user;
END
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE FUNCTION registry.link_eid_identity(p_user UUID, p_civil_id VARCHAR, p_reg_number VARCHAR,
                                           p_person_etsi VARCHAR, p_given_name VARCHAR, p_surname VARCHAR,
                                           p_claims JSONB)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
    written INTEGER;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'link_eid_identity: a session links an eID only to its own account'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- writeEIDLink-ийн бичлэг, үгчлэн: eID энэ удаа буцаагаагүй утгыг хоосноор
    -- дарахгүй, claims ба person_etsi-ийг үргэлж шинэчилнэ. WHERE нь «нэг
    -- иргэн» дүрэм — байгаа мөрийг шинэчилнэ, өөр иргэн рүү заалгахгүй; 0 мөр
    -- гэдэг нь Go-д ErrEIDAlreadyLinkedToAnotherCitizen.
    INSERT INTO registry.user_eid_identities AS existing
        (user_id, civil_id, reg_number, person_etsi, given_name, surname, claims, last_seen_at)
    VALUES (p_user, NULLIF(p_civil_id, ''), NULLIF(p_reg_number, ''), p_person_etsi,
            NULLIF(p_given_name, ''), NULLIF(p_surname, ''), p_claims, now())
    ON CONFLICT (user_id) DO UPDATE SET
        civil_id     = COALESCE(EXCLUDED.civil_id, existing.civil_id),
        reg_number   = COALESCE(EXCLUDED.reg_number, existing.reg_number),
        person_etsi  = EXCLUDED.person_etsi,
        given_name   = COALESCE(EXCLUDED.given_name, existing.given_name),
        surname      = COALESCE(EXCLUDED.surname, existing.surname),
        claims       = EXCLUDED.claims,
        last_seen_at = now()
      WHERE (existing.person_etsi = EXCLUDED.person_etsi
             OR existing.civil_id = EXCLUDED.civil_id
             OR existing.reg_number = EXCLUDED.reg_number
             OR existing.person_etsi = 'PNOMN-' || EXCLUDED.reg_number)
        AND (existing.civil_id IS NULL OR EXCLUDED.civil_id IS NULL
             OR existing.civil_id = EXCLUDED.civil_id);

    GET DIAGNOSTICS written = ROW_COUNT;
    RETURN written;
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.own_password(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.own_eid_identity(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.link_eid_identity(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.own_password(UUID) TO gerege_nexus_tenant;
GRANT EXECUTE ON FUNCTION registry.own_eid_identity(UUID) TO gerege_nexus_tenant;
GRANT EXECUTE ON FUNCTION registry.link_eid_identity(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, JSONB) TO gerege_nexus_tenant;

-- API-ийн нэвтрэх роль (00115) NOINHERIT тул tenant role-ийн эрхийг өвлөхгүй;
-- нэвтрэлт ба бүртгэл link_eid_identity-г платформын зам дээр дуудна. Роль
-- байхгүй суулгацад алгасна (00116-ийн хэлбэр).
-- +goose StatementBegin
DO $api$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
        GRANT EXECUTE ON FUNCTION registry.own_password(UUID) TO gerege_nexus_api;
        GRANT EXECUTE ON FUNCTION registry.own_eid_identity(UUID) TO gerege_nexus_api;
        GRANT EXECUTE ON FUNCTION registry.link_eid_identity(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, JSONB) TO gerege_nexus_api;
    END IF;
END
$api$;
-- +goose StatementEnd

-- +goose Down

DROP FUNCTION IF EXISTS registry.link_eid_identity(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, JSONB);
DROP FUNCTION IF EXISTS registry.own_eid_identity(UUID);
DROP FUNCTION IF EXISTS registry.own_password(UUID);

REVOKE SELECT (user_id, person_etsi, given_name, surname, linked_at, last_seen_at)
    ON registry.user_eid_identities FROM gerege_nexus_tenant;
GRANT SELECT ON registry.user_eid_identities TO gerege_nexus_tenant;

REVOKE SELECT (id, email, name, is_admin, created_at, failed_login_attempts, locked_until,
               phone, locale, timezone, active, ge_id, username, password_set_at)
    ON registry.users FROM gerege_nexus_tenant;
GRANT SELECT ON registry.users TO gerege_nexus_tenant;
