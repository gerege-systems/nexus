-- PUBLIC-ээс тухайн сан дээрх TEMPORARY, `public` schema дээрх CREATE эрхийг хасна.
--
-- PostgreSQL анхдагчаар PUBLIC-д (бүх role) сан дээр TEMPORARY өгдөг. Runtime role-ууд
-- (`gerege_nexus_api`, `gerege_nexus_tenant`, `gerege_nexus_operator`, `gerege_nexus_public`,
-- `gerege_nexus_dwh_reader`, `monitoring`) ямар ч schema дээр CREATE-гүй (00169) — объект үүсгэж болох
-- цорын ганц газар нь `pg_temp` байв: түр хүснэгт, түүн дээрх trigger, `pg_temp.f()` функц. Тэр нь
-- дурын SQL ажиллуулж чадсан session-д (жишээ нь trigger-ийн гүнийг өсгөж, гүнээр хамгаалсан BEFORE
-- trigger-ийг тойрох) хэрэгсэл өгнө. Цөмийн append-only trigger-үүд (`operator_audit`, `audit_events`,
-- `workspace.files`) гүн шалгадаггүй — энэ нь distribution-ий ийм загварын trigger-ийг хамгаална.
--
-- Цөмийн Go, SQL-д түр хүснэгт (CREATE TEMP, ON COMMIT DROP, CopyFrom түр хүснэгт рүү) огт байхгүй
-- тул TEMPORARY-г ямар ч role-д буцааж өгөхгүй. Сангийн эзэмшигч (миграц) ба superuser өөрийн эрхээр
-- үлдэнэ. PG15+-д `public` schema дээрх CREATE аль хэдийн PUBLIC-д байдаггүй; хуучин template-ээс
-- үүссэн сан дээр л хасагдана.
--
-- Амьд сан дээр: `pg_database`, `pg_namespace`-ийн ACL мөр л өөрчлөгдөнө. Нээлттэй session-ий
-- одоо байгаа түр хүснэгт хэвээр; шинээр үүсгэх нь 42501.

-- +goose Up
-- +goose StatementBegin
DO $hardening$
BEGIN
    EXECUTE format('REVOKE TEMPORARY ON DATABASE %I FROM PUBLIC', current_database());
    IF has_schema_privilege('public', 'public', 'CREATE') THEN
        -- The API's start-up pass creates each module's public.goose_db_version_<slug>
        -- as the login role (appinstall/migrate.go). Where that role had CREATE only
        -- through PUBLIC, it keeps it explicitly; every other role loses it.
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
            GRANT CREATE ON SCHEMA public TO gerege_nexus_api;
        END IF;
        REVOKE CREATE ON SCHEMA public FROM PUBLIC;
    END IF;
END
$hardening$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DO $hardening$
BEGIN
    EXECUTE format('GRANT TEMPORARY ON DATABASE %I TO PUBLIC', current_database());
END
$hardening$;
-- +goose StatementEnd
