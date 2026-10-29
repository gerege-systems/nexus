-- Байгууллагын хаалга QR-тэй, маягттай болно.
--
-- 00089 хүнд байгууллагад элсэх хүсэлт илгээх зам нээсэн, 00104 байгууллагад
-- «яаж орох вэ» гэж хэлэх эрх өгсөн. Хоёулаа хүнийг байгууллагын slug-ийг
-- мэддэг гэж үзсэн. Байгууллага өөрийн хүмүүсээ (ажилтан, гишүүн, оюутан)
-- бүртгэх гэхээр хоёр зүйл дутуу байв:
--
--   * хаалганы хаяг — хананд наах, илгээх нэг тогтмол QR (/join/<slug>);
--   * eID өгч чадахгүй мэдээлэл — албан тушаал, хэлтэс, утас, ажилтны дугаар.
--     eID нь хэн болохыг хэлнэ; байгууллагад юу болохыг хэлэхгүй.
--
-- Тиймээс байгууллагын мөрөнд маягтын тайлбар (`join_fields`), хүсэлтийн
-- мөрөнд хүний хариулт (`answers`). Маягт нь байгууллагынх, хариулт нь тэр
-- хүсэлтийнх — админ хүсэлтийг шийдэхдээ хариултыг хамт харна.
--
-- `join_fields` нь [{key, label, type, required, options}] жагсаалт; хэлбэрийг
-- Go шалгана (internal/workspace/profile, internal/person). Багана нь
-- CHECK-ээр зөвхөн JSON массив гэдгээ барина.
--
-- Хариулт бичих нь request_to_join-оос тусдаа функц: тэр функцийн гэрээ
-- (00124) өөрчлөгдөхгүй, хуучин клиент хариултгүйгээр хэвээр ажиллана.
--
-- Нийтийн хуудас (/join/<slug>) нэвтрээгүй хүнд байгууллагын нэр, бодлого,
-- маягтыг харуулна: 00151-ийн `gerege_nexus_public` роль зөвхөн эдгээр
-- баганыг, зөвхөн байгууллагын мөрөөс уншина.

-- +goose Up

ALTER TABLE registry.tenants
    ADD COLUMN IF NOT EXISTS join_fields JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE registry.tenants DROP CONSTRAINT IF EXISTS tenants_join_fields_is_a_list;
ALTER TABLE registry.tenants
    ADD CONSTRAINT tenants_join_fields_is_a_list CHECK (jsonb_typeof(join_fields) = 'array');

ALTER TABLE workspace.join_requests
    ADD COLUMN IF NOT EXISTS answers JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE workspace.join_requests DROP CONSTRAINT IF EXISTS join_requests_answers_is_an_object;
ALTER TABLE workspace.join_requests
    ADD CONSTRAINT join_requests_answers_is_an_object CHECK (jsonb_typeof(answers) = 'object');

-- Хүн өөрийн хүсэлтэд хариулт хавсаргана. request_to_join-ий адил: холбогдсон
-- session зөвхөн өөрийн хүний өмнөөс.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.answer_join_request(
    p_user_id    UUID,
    p_request_id UUID,
    p_answers    JSONB
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'answer_join_request: a session may only answer for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    UPDATE workspace.join_requests
       SET answers = coalesce(p_answers, '{}'::jsonb)
     WHERE id = p_request_id AND user_id = p_user_id;
END
$fn$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.answer_join_request(UUID, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.answer_join_request(UUID, UUID, JSONB) TO gerege_nexus_tenant;

-- Нийтийн хаалга.
GRANT USAGE ON SCHEMA registry TO gerege_nexus_public;
GRANT SELECT (id, slug, name, kind, join_policy, join_fields, suspended_at, deletion_scheduled_at)
    ON registry.tenants TO gerege_nexus_public;
DROP POLICY IF EXISTS the_door_is_public ON registry.tenants;
CREATE POLICY the_door_is_public ON registry.tenants
    FOR SELECT TO gerege_nexus_public USING (kind = 'organisation');

-- +goose Down

DROP POLICY IF EXISTS the_door_is_public ON registry.tenants;
REVOKE SELECT (id, slug, name, kind, join_policy, join_fields, suspended_at, deletion_scheduled_at)
    ON registry.tenants FROM gerege_nexus_public;
DROP FUNCTION IF EXISTS registry.answer_join_request(UUID, UUID, JSONB);
ALTER TABLE workspace.join_requests DROP CONSTRAINT IF EXISTS join_requests_answers_is_an_object;
ALTER TABLE workspace.join_requests DROP COLUMN IF EXISTS answers;
ALTER TABLE registry.tenants DROP CONSTRAINT IF EXISTS tenants_join_fields_is_a_list;
ALTER TABLE registry.tenants DROP COLUMN IF EXISTS join_fields;
