-- Мэдэгдэл и-мэйлээр явах эсэхийг модуль хэлнэ (nexus.Notification.SendEmail).
--
-- 00149-өөс хойш баталгаажсан хаягтай хүнд мэдэгдэл бүр и-мэйлээр давхар
-- явдаг байв. Зарим нь ажлын урсгалын дохио — 15 минут тутмын шалгалтын «N
-- нэхэмжлэх олдлоо» — шуудангийн хайрцагт хамаарахгүй. Одооноос мэдэгдэл
-- анхдагчаар зөвхөн хонхоор; модуль мэйлээр явуулахыг хүсвэл тодорхой хэлнэ
-- (`p_send_email = true`). Хүний баталгаажсан хаяг ба төрлөөр хаасан эсэх
-- хэвээр шалгагдана.
--
--   * `send_email` — мөр бүр модуль и-мэйлийг хүссэн эсэх. Хүний «и-мэйлээр
--     авах» дэлгэц (person.EmailKinds) зөвхөн хонхны төрлийг шилжүүлэгчгүй
--     харуулахын тулд; мэйлийг шийдэх нь email_state хэвээр.
--   * `registry.notify(…, p_send_email)` — анхдагч FALSE (Go-гийн bool-ийн
--     тэгтэй адил). Хоёр функц зэрэг байвал 7 аргументтай дуудлага хоёрдмол
--     болох тул хуучныг устгаж шинийг үүсгэнэ.

-- +goose Up
ALTER TABLE registry.notifications ADD COLUMN send_email BOOLEAN NOT NULL DEFAULT FALSE;

DROP FUNCTION IF EXISTS registry.notify(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT);

-- +goose StatementBegin
CREATE FUNCTION registry.notify(
    p_user_id UUID,
    p_app_id  TEXT,
    p_key     TEXT,
    p_kind    TEXT,
    p_title   JSONB,
    p_body    JSONB,
    p_link    TEXT,
    p_send_email BOOLEAN DEFAULT FALSE
) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
DECLARE
    session_bound  BOOLEAN := coalesce(current_setting('role', true), 'none') <> 'none';
    session_person UUID    := NULLIF(current_setting('app.current_user', true), '')::uuid;
    session_tenant UUID    := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    mail           BOOLEAN;
    written        INTEGER;
BEGIN
    IF session_bound AND session_tenant IS NULL AND p_user_id IS DISTINCT FROM session_person THEN
        RAISE EXCEPTION 'notify: a session without an organisation notifies only its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT coalesce(p_send_email, FALSE)
           AND u.active
           AND (EXISTS (SELECT 1 FROM registry.user_sso_identities i
                         WHERE i.user_id = u.id AND lower(i.email) = lower(u.email)
                           AND i.claims->>'email_verified' = 'true')
                OR EXISTS (SELECT 1 FROM workspace.email_verifications v
                            WHERE lower(v.email) = lower(u.email) AND v.status = 'VERIFIED'))
           AND NOT EXISTS (SELECT 1 FROM registry.notification_email_mutes m
                            WHERE m.user_id = u.id AND m.kind = p_kind)
      INTO mail
      FROM registry.users u WHERE u.id = p_user_id;

    INSERT INTO registry.notifications
        (user_id, sender_tenant_id, app_id, key, kind, title, body, link, email_state, send_email)
    VALUES
        (p_user_id, CASE WHEN session_bound THEN session_tenant END, p_app_id, p_key, p_kind,
         p_title, p_body, coalesce(p_link, ''),
         CASE WHEN coalesce(mail, false) THEN 'pending' ELSE 'none' END, coalesce(p_send_email, FALSE))
    ON CONFLICT (user_id, app_id, key) DO NOTHING;
    GET DIAGNOSTICS written = ROW_COUNT;
    RETURN written > 0;
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.notify(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.notify(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, BOOLEAN) TO gerege_nexus_tenant, gerege_nexus_api;

-- +goose Down
DROP FUNCTION IF EXISTS registry.notify(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, BOOLEAN);

-- +goose StatementBegin
CREATE FUNCTION registry.notify(
    p_user_id UUID,
    p_app_id  TEXT,
    p_key     TEXT,
    p_kind    TEXT,
    p_title   JSONB,
    p_body    JSONB,
    p_link    TEXT
) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
DECLARE
    session_bound  BOOLEAN := coalesce(current_setting('role', true), 'none') <> 'none';
    session_person UUID    := NULLIF(current_setting('app.current_user', true), '')::uuid;
    session_tenant UUID    := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    mail           BOOLEAN;
    written        INTEGER;
BEGIN
    IF session_bound AND session_tenant IS NULL AND p_user_id IS DISTINCT FROM session_person THEN
        RAISE EXCEPTION 'notify: a session without an organisation notifies only its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT u.active
           AND (EXISTS (SELECT 1 FROM registry.user_sso_identities i
                         WHERE i.user_id = u.id AND lower(i.email) = lower(u.email)
                           AND i.claims->>'email_verified' = 'true')
                OR EXISTS (SELECT 1 FROM workspace.email_verifications v
                            WHERE lower(v.email) = lower(u.email) AND v.status = 'VERIFIED'))
           AND NOT EXISTS (SELECT 1 FROM registry.notification_email_mutes m
                            WHERE m.user_id = u.id AND m.kind = p_kind)
      INTO mail
      FROM registry.users u WHERE u.id = p_user_id;

    INSERT INTO registry.notifications
        (user_id, sender_tenant_id, app_id, key, kind, title, body, link, email_state)
    VALUES
        (p_user_id, CASE WHEN session_bound THEN session_tenant END, p_app_id, p_key, p_kind,
         p_title, p_body, coalesce(p_link, ''),
         CASE WHEN coalesce(mail, false) THEN 'pending' ELSE 'none' END)
    ON CONFLICT (user_id, app_id, key) DO NOTHING;
    GET DIAGNOSTICS written = ROW_COUNT;
    RETURN written > 0;
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.notify(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.notify(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT) TO gerege_nexus_tenant, gerege_nexus_api;

ALTER TABLE registry.notifications DROP COLUMN IF EXISTS send_email;
