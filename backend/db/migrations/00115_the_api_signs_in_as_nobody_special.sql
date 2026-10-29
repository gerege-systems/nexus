-- API-ийн өөрийн нэвтрэх role: `gerege_nexus_api`.
--
-- Өнөөг хүртэл API нь `postgres` superuser-ээр холбогддог байв. dbguard нь
-- тенантын хүсэлтэд gerege_nexus_tenant, консолд gerege_nexus_operator руу
-- SET ROLE хийдэг ч session-гүй зам (нэвтрэх, session шийдэх, OAuth callback,
-- eID/DAN, төхөөрөмж бүртгэх, sweep-үүд) `SET ROLE NONE`-оор login role дээрээ
-- үлддэг — өөрөөр хэлбэл superuser. Процесс дотор код ажиллуулж чадсан хэн ч
-- (эсвэл SQL injection) `COPY … TO PROGRAM`-оор хостын shell, `ALTER TABLE …
-- DISABLE ROW LEVEL SECURITY`, `CREATE ROLE`, `DROP POLICY` хийж чадна.
--
-- Шийдэл нь тусдаа «платформын» role биш, login role өөрөө эрхгүй байх:
-- процесс хэзээ ч `RESET ROLE` хийж login role руугаа буцаж чаддаг тул
-- түүнээс доогуур эрхтэй platform role-д SET ROLE хийх нь юу ч хаахгүй.
--
-- Юу авах вэ (эзэмшигчээс бусад бүх зүйл нь өнөөгийн session-гүй замтай ижил):
--   * хүснэгт бүр дээр SELECT/INSERT/UPDATE/DELETE, sequence дээр USAGE/SELECT,
--     routine бүр дээр EXECUTE (00114-ийн PUBLIC-оос хаасан функцүүд ч мөн),
--     шинэ объектод ALTER DEFAULT PRIVILEGES-ээр;
--   * RLS идэвхтэй хүснэгт бүр дээр `platform_path` бодлого (USING true). Эзэн биш,
--     BYPASSRLS-гүй role-д RLS үргэлж үйлчилдэг бөгөөд бусад бодлого бүгд
--     tenant/operator ролд бичигдсэн тул үүнгүйгээр session-гүй зам тэг мөр харна
--     — нэвтрэлт чимээгүй унана. Бодлого нь dbguard-ын баримтжуулсан «платформын
--     зам бүгдийг харна» гэсэн өнөөгийн дүрмийг нэрлэж бичсэн хэлбэр;
--   * gerege_nexus_tenant ба gerege_nexus_operator-ийн гишүүнчлэл — dbguard SET
--     ROLE хийхэд. NOINHERIT: тэдгээрийн эрх login role-д өөрөө нэмэгдэхгүй.
--
-- Юу авахгүй вэ:
--   * SUPERUSER, BYPASSRLS, CREATEDB, CREATEROLE, REPLICATION;
--   * хүснэгтийн эзэмшил — ALTER/DROP, RLS унтраах, бодлого солих боломжгүй;
--   * схем дээр CREATE — DDL хийхгүй (гэхдээ доорх модулийн тэмдэглэлийг үз);
--   * workspace.audit_events ба operator.operator_audit дээр UPDATE/DELETE —
--     trigger-ийн дээрх эрхийн давхарга. Tenant устгахад гардаг FK cascade нь
--     хүснэгтийн эзнээр ажилладаг тул нөлөөлөхгүй.
--
-- Нууц үг энд байхгүй (00044 monitoring-тэй адил). Role нууц үггүй үүсэх тул
-- оператор `ALTER ROLE gerege_nexus_api PASSWORD …` хийж, API-ийн DATABASE_URL-ыг
-- түүн рүү шилжүүлэх хүртэл юу ч өөрчлөгдөхгүй — `postgres`-ээр ажилласаар
-- байгаа суулгац яг өмнөх шигээ ажиллана (docs/OPERATIONS.md «API-ийн өгөгдлийн
-- сангийн role»). Migration нь эзэмшигч role-оор (postgres) ажилласаар байна.
--
-- Цаашдын migration: RLS идэвхжүүлсэн шинэ хүснэгт бүр `platform_path`
-- бодлогоо өөрөө нэмэх ёстой — ALTER DEFAULT PRIVILEGES нь grant-ыг шийддэг ч
-- бодлогыг биш. api_role_test.go-ийн TestThePlatformPathReachesEveryProtectedTable
-- мартсаныг CI дээр барина.
--
-- Модулийн migration (nexus.Migrations): API ажиллах үедээ модулийн схемийг
-- өөрийн pool-оор goose-оор хэрэгжүүлдэг. Энэ role CREATE эрхгүй тул
-- хэрэгжээгүй шинэ модулийн migration «permission denied for schema» гэж унаж
-- лог бичнэ. Ийм модультай distribution нь шилжихээсээ өмнө модулийн
-- migration-оо хэрэгжүүлсэн байх ёстой (баримтыг үз).

-- +goose Up

-- +goose StatementBegin
DO $role$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
        CREATE ROLE gerege_nexus_api LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
        RAISE NOTICE 'created role "gerege_nexus_api" with no password; set one with ALTER ROLE before pointing DATABASE_URL at it';
    ELSE
        -- Өмнө нь гараар үүсгэсэн байж болно: шинж чанарыг нь заавал тохируулна.
        ALTER ROLE gerege_nexus_api LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
    END IF;
END
$role$;
-- +goose StatementEnd

GRANT gerege_nexus_tenant, gerege_nexus_operator TO gerege_nexus_api;

-- +goose StatementBegin
DO $grants$
DECLARE
    s RECORD;
    target RECORD;
BEGIN
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO gerege_nexus_api', current_database());

    -- Системийн бус схем бүр: registry, workspace, operator, public, мөн
    -- distribution-ий нэмсэн схем байвал.
    FOR s IN
        SELECT nspname FROM pg_namespace
         WHERE nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
           AND nspname NOT LIKE 'pg\_temp\_%' AND nspname NOT LIKE 'pg\_toast\_temp\_%'
    LOOP
        EXECUTE format('GRANT USAGE ON SCHEMA %I TO gerege_nexus_api', s.nspname);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO gerege_nexus_api', s.nspname);
        EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO gerege_nexus_api', s.nspname);
        EXECUTE format('GRANT EXECUTE ON ALL ROUTINES IN SCHEMA %I TO gerege_nexus_api', s.nspname);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gerege_nexus_api', s.nspname);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO gerege_nexus_api', s.nspname);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT EXECUTE ON FUNCTIONS TO gerege_nexus_api', s.nspname);
    END LOOP;

    FOR target IN
        SELECT n.nspname, c.relname
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE c.relkind IN ('r', 'p')
           AND c.relrowsecurity
           AND n.nspname NOT IN ('pg_catalog', 'information_schema')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS platform_path ON %I.%I', target.nspname, target.relname);
        EXECUTE format('CREATE POLICY platform_path ON %I.%I TO gerege_nexus_api USING (true) WITH CHECK (true)',
                       target.nspname, target.relname);
    END LOOP;
END
$grants$;
-- +goose StatementEnd

-- Audit нь зөвхөн нэмэгдэнэ (00049, 00101 trigger). Эрх ч мөн адил.
REVOKE UPDATE, DELETE ON workspace.audit_events FROM gerege_nexus_api;
REVOKE UPDATE, DELETE ON operator.operator_audit FROM gerege_nexus_api;

-- goose-ийн хувилбарын хүснэгтүүд (public.goose_db_version ба модулийн
-- goose_db_version_<slug>) дээрх бичих эрхийг буцаана. Дээрх
-- `ON ALL TABLES IN SCHEMA public` тэднийг ч хамарсан: injection нэг удаа
-- `DELETE FROM public.goose_db_version` хийвэл дараагийн deploy бүх миграцыг
-- дахин ажиллуулна. Уншихыг үлдээнэ — консол хувилбарыг харуулдаг.
--
-- Default privileges-ээс хүснэгт нэрээр хасах арга Postgres-д байхгүй. Ирээдүйн
-- модулийн хувилбарын хүснэгтийг appinstall (runModuleMigrations) үүсгэдэг;
-- тэр нь үүсгэсний дараа энэ REVOKE-г давтах ёстой. api_role_test.go
-- (TestTheAPIRoleCannotRewriteMigrationHistory) эзэмшигч нь өөр ролийн бүх
-- goose_db_version% хүснэгтийг шалгана.
-- +goose StatementBegin
DO $versions$
DECLARE
    v RECORD;
BEGIN
    FOR v IN
        SELECT schemaname, tablename FROM pg_tables WHERE tablename LIKE 'goose\_db\_version%'
    LOOP
        EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON %I.%I FROM gerege_nexus_api',
                       v.schemaname, v.tablename);
    END LOOP;
END
$versions$;
-- +goose StatementEnd

-- +goose Down

-- +goose StatementBegin
DO $undo$
DECLARE
    s RECORD;
    target RECORD;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
        RETURN;
    END IF;

    FOR target IN
        SELECT schemaname, tablename FROM pg_policies WHERE policyname = 'platform_path'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS platform_path ON %I.%I', target.schemaname, target.tablename);
    END LOOP;

    FOR s IN
        SELECT nspname FROM pg_namespace
         WHERE nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
           AND nspname NOT LIKE 'pg\_temp\_%' AND nspname NOT LIKE 'pg\_toast\_temp\_%'
    LOOP
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLES FROM gerege_nexus_api', s.nspname);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE USAGE, SELECT ON SEQUENCES FROM gerege_nexus_api', s.nspname);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE EXECUTE ON FUNCTIONS FROM gerege_nexus_api', s.nspname);
        EXECUTE format('REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA %I FROM gerege_nexus_api', s.nspname);
        EXECUTE format('REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA %I FROM gerege_nexus_api', s.nspname);
        EXECUTE format('REVOKE ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA %I FROM gerege_nexus_api', s.nspname);
        EXECUTE format('REVOKE USAGE ON SCHEMA %I FROM gerege_nexus_api', s.nspname);
    END LOOP;

    EXECUTE format('REVOKE CONNECT ON DATABASE %I FROM gerege_nexus_api', current_database());
    REVOKE gerege_nexus_tenant, gerege_nexus_operator FROM gerege_nexus_api;
END
$undo$;
-- +goose StatementEnd

-- Role нь кластерын өмч (00044-ийн monitoring-тэй адил шалтгаан): өөр өгөгдлийн
-- сан эрх олгосон хэвээр бол DROP унаж буцаалтыг бүхэлд нь унагах тул үлдээгээд
-- мэдэгдэл бичнэ.
-- +goose StatementBegin
DO $drop$
BEGIN
    DROP ROLE IF EXISTS gerege_nexus_api;
EXCEPTION WHEN dependent_objects_still_exist OR insufficient_privilege OR object_in_use THEN
    RAISE NOTICE 'left role gerege_nexus_api in place: %', SQLERRM;
END
$drop$;
-- +goose StatementEnd
