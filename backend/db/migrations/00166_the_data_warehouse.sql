-- Дата агуулах (data warehouse) — консолын BI ба AI-ийн уншдаг давхарга.
--
-- `dwh` schema нь үйл ажиллагааны хүснэгтүүдийн хуулбар биш, асуултад
-- хариулахаар дахин зохион байгуулсан хэлбэр: нэг байгууллага нэг мөр
-- (dim_organisation), нэг өдөр × байгууллага × хэмжүүр нэг мөр (fact_*).
-- Мөр бүрийг internal/operator/dwh-ийн ачаалагч platform замаар (login role)
-- бүтнээр нь дахин бичнэ, тиймээс энд гадаад түлхүүр байхгүй: устсан
-- байгууллагын мөр дараагийн ачаалалтаар өөрөө алга болно.
--
-- Гурван role, гурван өөр эрх:
--
--   gerege_nexus_api       — ачаалагч: SELECT, INSERT, DELETE.
--   gerege_nexus_operator  — консолын BI самбар: зөвхөн SELECT.
--   gerege_nexus_dwh_reader — AI-ийн бичсэн SQL: зөвхөн энэ schema-г SELECT.
--
-- Сүүлийнх нь яагаад тусдаа вэ: операторын role нь хүмүүсийн и-мэйл, session
-- уншиж чаддаг. Загварын бичсэн SQL-ийг тэр role-оор ажиллуулбал «агуулахаас
-- асуух» нь «операторын харж болох бүхнээс асуух» болно. dwh_reader нь
-- registry, workspace, operator-т USAGE ч үгүй — тэдгээр нь түүнд байхгүйтэй
-- адил. Тенантын role энд юу ч авахгүй: агуулах нь байгууллага хоорондын.

-- +goose Up

CREATE SCHEMA IF NOT EXISTS dwh;

CREATE TABLE IF NOT EXISTS dwh.dim_organisation (
    organisation_id UUID         PRIMARY KEY,
    slug            VARCHAR(64)  NOT NULL,
    name            VARCHAR(255) NOT NULL,
    kind            VARCHAR(32)  NOT NULL,
    sandbox         BOOLEAN      NOT NULL,
    suspended       BOOLEAN      NOT NULL,
    created_on      DATE         NOT NULL,
    -- Одоо идэвхтэй гишүүд.
    members         INTEGER      NOT NULL
);

-- registry.usage_events-ийн хэмжүүр, өдрөөр.
CREATE TABLE IF NOT EXISTS dwh.fact_usage_daily (
    day             DATE        NOT NULL,
    organisation_id UUID        NOT NULL,
    metric          VARCHAR(64) NOT NULL,
    value           BIGINT      NOT NULL,
    PRIMARY KEY (day, organisation_id, metric)
);

-- workspace.audit_events, өдөр × байгууллага × үйлдлээр тоолсон.
CREATE TABLE IF NOT EXISTS dwh.fact_activity_daily (
    day             DATE         NOT NULL,
    organisation_id UUID         NOT NULL,
    action          VARCHAR(255) NOT NULL,
    events          BIGINT       NOT NULL,
    PRIMARY KEY (day, organisation_id, action)
);

-- Платформын өсөлт, өдрөөр.
CREATE TABLE IF NOT EXISTS dwh.fact_growth_daily (
    day               DATE    PRIMARY KEY,
    new_people        INTEGER NOT NULL,
    new_memberships   INTEGER NOT NULL,
    new_organisations INTEGER NOT NULL
);

-- Mart бүрийн сүүлийн ачаалалт. Консол «хэр шинэ вэ» гэдгийг эндээс уншина.
CREATE TABLE IF NOT EXISTS dwh.loads (
    mart      VARCHAR(64) PRIMARY KEY,
    loaded_at TIMESTAMPTZ NOT NULL,
    rows      BIGINT      NOT NULL,
    took_ms   INTEGER     NOT NULL
);

-- +goose StatementBegin
DO $role$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_dwh_reader') THEN
        CREATE ROLE gerege_nexus_dwh_reader NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
    END IF;
END
$role$;
-- +goose StatementEnd

-- dbguard-ийн бусад role-ын адил: login role гишүүн байж байж SET ROLE хийнэ.
GRANT gerege_nexus_dwh_reader TO gerege_nexus_api;

GRANT USAGE ON SCHEMA dwh TO gerege_nexus_api, gerege_nexus_operator, gerege_nexus_dwh_reader;
GRANT SELECT, INSERT, DELETE ON ALL TABLES IN SCHEMA dwh TO gerege_nexus_api;
GRANT SELECT ON ALL TABLES IN SCHEMA dwh TO gerege_nexus_operator, gerege_nexus_dwh_reader;

-- +goose Down

DROP SCHEMA IF EXISTS dwh CASCADE;

-- +goose StatementBegin
DO $drop$
BEGIN
    DROP ROLE IF EXISTS gerege_nexus_dwh_reader;
EXCEPTION WHEN dependent_objects_still_exist OR insufficient_privilege THEN
    RAISE NOTICE 'left role gerege_nexus_dwh_reader in place: %', SQLERRM;
END
$drop$;
-- +goose StatementEnd
