-- Хамт ажилладаг хүн уншина, харин бичихгүй.
--
-- 00102-ийн `person_isolation` нь `FOR` заалтгүй тул бүх командад (SELECT,
-- INSERT, UPDATE, DELETE) хамаардаг байсан бөгөөд USING, WITH CHECK хоёулаа
-- «өөрөө, эсвэл миний байгууллагын гишүүн» гэж зөвшөөрдөг байв. Өөрөөр хэлбэл
-- тенантын ролийн дор нэг гишүүн нөгөө гишүүнийхээ `registry.users` мөрийг
-- (email, password_hash) болон `registry.user_eid_identities` мөрийг
-- (person_etsi, civil_id) засах, устгах боломжтой байв — handler-ийн нэг алдаа
-- эсвэл injection л хангалттай, дараагийн алхам нь eID нэвтрэлтийг булаах.
--
-- Уншилтын өргөн нь зориуд (эрхийн дэлгэц, аудитын нэр — 00102-ийн тайлбар),
-- бичилтийнх зориуд биш байсан: хүний мөрийг зөвхөн тэр хүн өөрөө бичдэг.
--
--
-- БИЧДЭГ ГАЗРУУД (Go-г шалгасан, 2026-09-25).
--
--   tenant role, claims.UserID = бичиж буй мөр:
--       profile (нэр/утас/хэл, нэвтрэх нэр, нууц үг), identity/unlink.go,
--       identity/link_eid.go → LinkEIDIdentityStrict + rememberGeID,
--       identity/google.go-ийн холболт
--   платформын зам (claims-гүй, login role, `platform_path` 00115):
--       нэвтрэлт/бүртгэл/SSO callback/eID poll/bind, access/recovery.go
--   operator role: өөрийн `console_*` бодлогууд (00102), хөндөхгүй
--
-- Гишүүн өөр гишүүний мөрийг тенантын ролиор бичдэг хууль ёсны зам алга. Нэг
-- өдөр хэрэгтэй болбол SECURITY DEFINER функц эсвэл консолын замаар — бодлогыг
-- дахин өргөсгөж биш.
--
--
-- ДҮРЭМ.
--
--   person_isolation     FOR SELECT  өөрөө, эсвэл хамт ажилладаг хүн (өмнөхтэй ижил)
--   person_inserts_self  FOR INSERT  зөвхөн өөрөө
--   person_updates_self  FOR UPDATE  зөвхөн өөрөө (USING ба WITH CHECK)
--   person_deletes_self  FOR DELETE  зөвхөн өөрөө
--
-- `person_isolation` нэрийг SELECT бодлогод үлдээв: хуучин тестүүд, тайлбарууд
-- (00111, 00126, joinrequests_*) уншилтын дүрмийг энэ нэрээр дурддаг.

-- +goose Up

-- +goose StatementBegin
DO $person$
DECLARE
    target RECORD;
    is_self TEXT;
BEGIN
    FOR target IN
        SELECT * FROM (VALUES
            ('users',               'id'),
            ('user_sso_identities', 'user_id'),
            ('user_eid_identities', 'user_id')
        ) AS t(table_name, person_column)
    LOOP
        is_self := format('%I = NULLIF(current_setting(''app.current_user'', true), '''')::uuid',
                       target.person_column);

        EXECUTE format('DROP POLICY IF EXISTS person_isolation ON registry.%I', target.table_name);
        EXECUTE format(
            'CREATE POLICY person_isolation ON registry.%I FOR SELECT TO gerege_nexus_tenant '
            'USING (%s OR EXISTS (SELECT 1 FROM workspace.memberships m WHERE m.user_id = registry.%I.%I))',
            target.table_name, is_self, target.table_name, target.person_column);
        EXECUTE format(
            'CREATE POLICY person_inserts_self ON registry.%I FOR INSERT TO gerege_nexus_tenant WITH CHECK (%s)',
            target.table_name, is_self);
        EXECUTE format(
            'CREATE POLICY person_updates_self ON registry.%I FOR UPDATE TO gerege_nexus_tenant USING (%s) WITH CHECK (%s)',
            target.table_name, is_self, is_self);
        EXECUTE format(
            'CREATE POLICY person_deletes_self ON registry.%I FOR DELETE TO gerege_nexus_tenant USING (%s)',
            target.table_name, is_self);
    END LOOP;
END
$person$;
-- +goose StatementEnd

-- +goose Down

-- 00102-ийн бүх командад хамаарах хэлбэр рүү буцна.

-- +goose StatementBegin
DO $person$
DECLARE
    target RECORD;
BEGIN
    FOR target IN
        SELECT * FROM (VALUES
            ('users',               'id'),
            ('user_sso_identities', 'user_id'),
            ('user_eid_identities', 'user_id')
        ) AS t(table_name, person_column)
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS person_deletes_self ON registry.%I', target.table_name);
        EXECUTE format('DROP POLICY IF EXISTS person_updates_self ON registry.%I', target.table_name);
        EXECUTE format('DROP POLICY IF EXISTS person_inserts_self ON registry.%I', target.table_name);
        EXECUTE format('DROP POLICY IF EXISTS person_isolation ON registry.%I', target.table_name);
        EXECUTE format(
            'CREATE POLICY person_isolation ON registry.%I TO gerege_nexus_tenant '
            'USING (%I = NULLIF(current_setting(''app.current_user'', true), '''')::uuid '
            '       OR EXISTS (SELECT 1 FROM workspace.memberships m WHERE m.user_id = registry.%I.%I)) '
            'WITH CHECK (%I = NULLIF(current_setting(''app.current_user'', true), '''')::uuid '
            '       OR EXISTS (SELECT 1 FROM workspace.memberships m WHERE m.user_id = registry.%I.%I))',
            target.table_name,
            target.person_column, target.table_name, target.person_column,
            target.person_column, target.table_name, target.person_column);
    END LOOP;
END
$person$;
-- +goose StatementEnd
