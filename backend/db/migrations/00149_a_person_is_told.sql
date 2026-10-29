-- Хүнд мэдэгдэл: модуль «гэрээ гарын үсэг хүлээж байна», «УБЕГ хариу өглөө»
-- гэж хэлэх нэг зам (pkg/nexus/notify.go).
--
--
-- PERSON_ITEMS БИШ.
--
-- `registry.person_items` (00086, 00093) бол нэг хүсэлтийн ТӨЛӨВ: хүсэлт
-- хөдлөх бүрд мөр нь дахин бичигдэнэ. Мэдэгдэл бол МЕССЕЖ: нэг удаа ирнэ,
-- уншигдана, уншсан хэвээр үлдэнэ. Хэлбэр нь өөр тул хүснэгт нь өөр. Харин
-- эзэмшил нь адил — мөр нь байгууллагынх биш, хүнийх: хүн аль ч байгууллагад
-- шилжсэн хонх нь түүнийг дагана. Тиймээс `registry`-д, `user_id`-аар, 00093-ын
-- `person_isolation` хэлбэрээр.
--
--
-- ИДЕМПОТЕНТ.
--
-- (user_id, app_id, key) нь мессежийн нэр. Ижил гурвалаар хоёр дахь дуудалт
-- юу ч хийхгүй (`ON CONFLICT DO NOTHING`) — шинэчлэхгүй, хоёр дахь мэйл
-- илгээхгүй. Давтагдсан job, хоёр реплик, шөнө бүр ижил хугацаа дуусалтыг
-- олдог шалгалт — хүн нэг л удаа сонсоно.
--
--
-- И-МЭЙЛ.
--
-- `email_state` нь бичих мөчид шийдэгдэнэ: хүн баталгаажсан хаягтай
-- (Google зэрэг баталгаажуулдаг танилт эсвэл `workspace.email_verifications`
-- дээрх VERIFIED мөр) бөгөөд энэ төрлийг дуугүй болгоогүй бол 'pending',
-- үгүй бол 'none'. Илгээгч (internal/person/notify.go) 'pending'-ийг
-- 'claimed' болгож АВААД дараа нь илгээнэ: давтан оролдлого ч, хоёр реплик ч
-- нэг мөрийг хоёр удаа илгээхгүй. Үнэ нь — авсны дараа унасан процесс тэр
-- мэйлийг алдана; хоёр удаа илгээхээс алдах нь дээр.
--
--
-- БИЧИХ ГАНЦ ЗАМ.
--
-- Тенантын роль INSERT эрхгүй: мэдэгдэл бичих нь `registry.notify` функцээр
-- л. Хүн өөрийн мөрийг уншиж, `read_at`-аа л тавьж чадна (баганын эрх). Хүн
-- өөртөө «яам зөвшөөрлөө» гэсэн мэдэгдэл зохиож чадахгүй — 00093-ын
-- шалтгаан.

-- +goose Up

CREATE TABLE IF NOT EXISTS registry.notifications (
    id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    -- Илгээсэн байгууллага, session-оос (параметрээс биш). Платформын замаас
    -- бичсэн бол хоосон.
    sender_tenant_id UUID          REFERENCES registry.tenants(id) ON DELETE SET NULL,
    app_id           VARCHAR(64)   NOT NULL,
    key              VARCHAR(200)  NOT NULL,
    kind             VARCHAR(64)   NOT NULL,
    -- locale → текст; "mn" заавал. Урт нь Go талын хязгаар (200 / 2000
    -- тэмдэгт, долоон хэл) дээр JSON-ы илүүдэл.
    title            JSONB         NOT NULL CHECK (title ? 'mn' AND length(title::text) <= 8000),
    body             JSONB         NOT NULL CHECK (body ? 'mn' AND length(body::text) <= 60000),
    -- Энэ сайт доторх зам. `//host`, `/\host` нь хөтөчид хост тул хориотой.
    link             VARCHAR(2048) NOT NULL DEFAULT ''
                     CHECK (link = '' OR (link LIKE '/%' AND link NOT LIKE '//%' AND position('\' IN link) = 0)),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    read_at          TIMESTAMPTZ,
    email_state      VARCHAR(16)   NOT NULL DEFAULT 'none'
                     CHECK (email_state IN ('none', 'pending', 'claimed', 'sent', 'failed')),
    email_sent_at    TIMESTAMPTZ,
    CONSTRAINT notifications_key_uniq UNIQUE (user_id, app_id, key)
);

CREATE INDEX IF NOT EXISTS idx_notifications_person
    ON registry.notifications (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread
    ON registry.notifications (user_id) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_mail_pending
    ON registry.notifications (created_at) WHERE email_state = 'pending';
CREATE INDEX IF NOT EXISTS idx_notifications_sender
    ON registry.notifications (sender_tenant_id);

-- Хүн нэг төрлийн мэдэгдлийг и-мэйлээр авахгүй гэж хэлсэн. Мөр байхгүй бол
-- авна. Хонхонд харагдсаар — энэ нь зөвхөн мэйлийг хаана.
CREATE TABLE IF NOT EXISTS registry.notification_email_mutes (
    user_id    UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    kind       VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, kind)
);

ALTER TABLE registry.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE registry.notification_email_mutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.notification_email_mutes FORCE ROW LEVEL SECURITY;

-- Хүн өөрийнхөө мөрийг л — 00093-ын хэлбэр, нэр нь ч адил.
CREATE POLICY person_isolation ON registry.notifications TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY person_isolation ON registry.notification_email_mutes TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);

-- Платформын зам (илгээгч, цэвэрлэгээ) — 00115-ын хэлбэр.
CREATE POLICY platform_path ON registry.notifications TO gerege_nexus_api USING (true) WITH CHECK (true);
CREATE POLICY platform_path ON registry.notification_email_mutes TO gerege_nexus_api USING (true) WITH CHECK (true);

REVOKE ALL ON registry.notifications, registry.notification_email_mutes FROM PUBLIC, gerege_nexus_tenant;
GRANT SELECT ON registry.notifications TO gerege_nexus_tenant;
GRANT UPDATE (read_at) ON registry.notifications TO gerege_nexus_tenant;
GRANT SELECT, INSERT, DELETE ON registry.notification_email_mutes TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.notifications, registry.notification_email_mutes TO gerege_nexus_api;

-- Бичих ганц зам.
--
-- SECURITY DEFINER тул RLS-ийг тойрно; нарийн байдал нь хамгаалалт. Session
-- уясан бол: хүн (байгууллагагүй) зөвхөн өөртөө, байгууллага хэнд ч —
-- 00124-ийн `publish_person_item`-ийн дүрэм. Илгээгч байгууллага нь
-- `app.current_tenant`-аас, дуудагч сонгохгүй. Шинэ мөр бичигдсэн бол TRUE.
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

-- +goose Down

DROP FUNCTION IF EXISTS registry.notify(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT);
DROP TABLE IF EXISTS registry.notification_email_mutes;
DROP TABLE IF EXISTS registry.notifications;
