-- `gerege_nexus_tenant` (dbguard-ийн request бүрийн role) зөвхөн кодын үнэхээр хэрэглэдэг эрхийг авна.
--
-- Дөрвөн олдвор, нэг файлд. Бүгд REVOKE / GRANT / ALTER DEFAULT PRIVILEGES: хүснэгт, багана, мөр
-- өөрчлөгдөхгүй, policy нэмэгдэхгүй, хасагдахгүй. Хасагдсан эрх бүрийг ашигладаг кодын зам шилжсэн
-- (тэр нь энэ PR-ийн Go өөрчлөлт) эсвэл огт байгаагүй.
--
--   1. Миграцын түүх (`public.goose_db_version`, `goose_db_version_<slug>`). Суурь (00169) tenant role-д
--      `goose_db_version` дээр DML, `public` schema-ийн default privileges-ээр дараа үүсэх модулийн түүх
--      бүрд мөн DML өгдөг байв. `cmd/migrate` зөвхөн `gerege_nexus_api`-аас хасдаг байсан — тэр NOINHERIT
--      тул SET ROLE-ийн дараах эрхийг хардаггүй. Одоо: runtime role бүрээс (api, tenant, operator,
--      public, dwh_reader) INSERT/UPDATE/DELETE/TRUNCATE хасна, `public`-ийн tenant default privilege-ийг
--      устгана; `cmd/migrate` ажил бүрийн төгсгөлд мөн бүх runtime role-оос хасдаг болсон. Унших эрх
--      (`SELECT`) хэвээр: консол, readiness хувилбарыг уншдаг.
--   2. Платформын нийтийн registry (RLS-гүй долоон хүснэгт). Tenant role `permissions`, `apps`,
--      `app_versions`-ийг уншина (эрхийн засварлагч, App Store, түүх) — бичихгүй. `feature_flags`,
--      `store_app_versions`, `app_dependencies`, `eid_sign_state`-д огт хүрэхгүй: request-ээс уншдаг код
--      байхгүй, эсвэл (eid_sign_state, catalog sync, апп суулгахдаа permission бүртгэх) platform path руу
--      шилжсэн. `eid_sign_state`-д байгууллагыг заах багана байхгүй тул policy биш, platform path.
--   3. `registry.users`. Хүснэгтийн түвшний INSERT/UPDATE/DELETE-ийг хасаж, зөвхөн tenant role-оор
--      шууд бичдэг зургаан баганад UPDATE өгнө: `name`, `phone`, `locale`, `timezone` (тохиргоо),
--      `username`, `email` (кодоор баталсан хаяг). Нууц үг, түгжээ (`password_hash`, `password_set_at`,
--      `failed_login_attempts`, `locked_until`), `ge_id` platform path-аар; `is_admin`, `active`,
--      `deletion_scheduled_at` зөвхөн definer функц, консол, sweep-ээр. Сесс хүн оруулж, устгахгүй.
--   4. `workspace` schema-ийн default privileges шинэ хүснэгт бүрд tenant role-д бүх DML өгч, 00190,
--      00194, 00205-ийн нарийн GRANT-ийг дарж байв. Одоо шинэ хүснэгт tenant role-д юу ч автоматаар
--      өгөхгүй — миграц бүр өөрөө GRANT бичнэ (MODULES.md-ийн жишээ аль хэдийн тэгдэг). Гурван хүснэгтийн
--      илүүдлийг хасна: `ai_memory` (зөвхөн job бичдэг), `profile_values` (зөвхөн
--      `set_profile_value` definer бичдэг), `admin_invitations`-ийн DELETE. Policy-гүй бичих эрх:
--      консолын таван хилийн хүснэгт (`announcements`, `feature_flag_overrides`,
--      `operator_impersonations`, `tenant_quotas`, `usage_events` — tenant-д зөвхөн FOR SELECT policy) ба
--      `report_grants`-ийн DELETE (бичих нь `report_grant_request`/`report_grant_answer` policy-оор,
--      устгах policy байхгүй). Бичигч нь бүгд консол эсвэл platform path.
--
-- Амьд сан дээр: каталогийн ACL-ийн мөр л өөрчлөгдөнө, хүснэгт дахин бичигдэхгүй, мөр уншигдахгүй.
-- `lock_timeout` дотор түгжээ хүлээвэл бүх файл нэг транзакцаараа буцна. Rolling deploy-ийн хоорондох
-- хэдэн секундэд хуучин binary эдгээр замаар (нууц үг солих, профайлаас e-ID холбох, апп суулгах,
-- «шинэчлэл шалгах», гарын үсгийн ceremony) 42501 авч болно — шинэ binary тэдгээрийг platform path-аар
-- хийнэ.

-- +goose Up
-- 1. Миграцын түүх.
-- +goose StatementBegin
DO $revoke$
DECLARE
    v RECORD;
    runtime TEXT;
BEGIN
    SELECT string_agg(quote_ident(rolname), ', ' ORDER BY rolname) INTO runtime
      FROM pg_roles
     WHERE rolname IN ('gerege_nexus_api', 'gerege_nexus_tenant', 'gerege_nexus_operator',
                       'gerege_nexus_public', 'gerege_nexus_dwh_reader');
    IF runtime IS NULL THEN
        RETURN;
    END IF;
    FOR v IN
        SELECT schemaname, tablename FROM pg_tables WHERE tablename LIKE 'goose\_db\_version%'
    LOOP
        EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON %I.%I FROM %s',
                       v.schemaname, v.tablename, runtime);
    END LOOP;
END
$revoke$;
-- +goose StatementEnd

-- 1 ба 4: `public` ба `workspace`-ийн шинэ хүснэгт tenant role-д юу ч автоматаар өгөхгүй. Default
-- privileges нь тэдгээрийг бичсэн role-ийнх (00169-ийг ажиллуулсан эзэмшигч): энэ миграцыг өөр role
-- ажиллуулж байгаа сан дээр тэр role-ийн бичлэгийг ч, хэрэв энэ role түүний гишүүн бол, мөн хасна.
-- +goose StatementBegin
DO $defaults$
DECLARE
    d RECORD;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_tenant') THEN
        RETURN;
    END IF;
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM gerege_nexus_tenant';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA workspace REVOKE ALL ON TABLES FROM gerege_nexus_tenant';
    FOR d IN
        SELECT DISTINCT r.rolname AS owner, n.nspname AS schema
          FROM pg_default_acl a
          JOIN pg_roles r ON r.oid = a.defaclrole
          JOIN pg_namespace n ON n.oid = a.defaclnamespace
          CROSS JOIN LATERAL aclexplode(a.defaclacl) x
         WHERE a.defaclobjtype = 'r'
           AND n.nspname IN ('public', 'workspace')
           AND x.grantee = (SELECT oid FROM pg_roles WHERE rolname = 'gerege_nexus_tenant')
           AND r.rolname <> current_user
           AND pg_has_role(current_user, a.defaclrole, 'MEMBER')
    LOOP
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL ON TABLES FROM gerege_nexus_tenant',
                       d.owner, d.schema);
    END LOOP;
END
$defaults$;
-- +goose StatementEnd

-- 2. Платформын нийтийн registry: tenant role уншина, бичихгүй; уншдаггүй дөрөвт хүрэхгүй.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON registry.permissions, registry.apps, registry.app_versions
    FROM gerege_nexus_tenant;
REVOKE ALL ON registry.feature_flags, registry.store_app_versions, registry.app_dependencies, registry.eid_sign_state
    FROM gerege_nexus_tenant;

-- 3. registry.users: хүн өөрийн мөрөнд зөвхөн текстээр засдаг зургаан баганыг.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON registry.users FROM gerege_nexus_tenant;
GRANT UPDATE (name, phone, locale, timezone, username, email) ON registry.users TO gerege_nexus_tenant;

-- 4. Өмнөх миграцуудын бичсэн нарийн GRANT (default privileges нь дээр хасагдсан), ба policy-гүй бичих эрх.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON workspace.ai_memory, workspace.profile_values FROM gerege_nexus_tenant;
REVOKE DELETE, TRUNCATE ON workspace.admin_invitations, workspace.report_grants FROM gerege_nexus_tenant;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON registry.announcements, registry.feature_flag_overrides,
    registry.operator_impersonations, registry.tenant_quotas, registry.usage_events
    FROM gerege_nexus_tenant;

-- +goose Down
GRANT INSERT, UPDATE, DELETE ON registry.announcements, registry.feature_flag_overrides,
    registry.operator_impersonations, registry.tenant_quotas, registry.usage_events
    TO gerege_nexus_tenant;
GRANT DELETE ON workspace.admin_invitations, workspace.report_grants TO gerege_nexus_tenant;
GRANT INSERT, UPDATE, DELETE ON workspace.ai_memory, workspace.profile_values TO gerege_nexus_tenant;
ALTER DEFAULT PRIVILEGES IN SCHEMA workspace GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gerege_nexus_tenant;

REVOKE UPDATE (name, phone, locale, timezone, username, email) ON registry.users FROM gerege_nexus_tenant;
GRANT INSERT, UPDATE, DELETE ON registry.users TO gerege_nexus_tenant;

GRANT SELECT, INSERT, UPDATE, DELETE ON registry.feature_flags, registry.store_app_versions,
    registry.app_dependencies, registry.eid_sign_state TO gerege_nexus_tenant;
GRANT INSERT, UPDATE, DELETE ON registry.permissions, registry.apps, registry.app_versions TO gerege_nexus_tenant;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gerege_nexus_tenant;
GRANT INSERT, UPDATE, DELETE ON public.goose_db_version TO gerege_nexus_tenant;
