-- «Work»-ийн бусад хэсэг (/work, internal/workspace/person/): ур чадвар,
-- хуваарьт ажил, хуудсууд, мессеж суваг, API түлхүүр.
--
-- Бүгд хүнийх — 00181-ийн ажлууд шиг `user_id`-аар RLS-тэй, бүртгэл устахад
-- хамт устна, өөр хэн ч уншихгүй (нийтэд хуваалцсан хуудсыг токеноор нь
-- API-ийн замаар л уншина).
--
--   * person_skills — хүний өөрийн ур чадвар (заавар), эсвэл Nexus-ийн бэлэн
--     ур чадварыг (`builtin`) унтраасан тэмдэглэл.
--   * person_schedules — тогтсон цагт ажил эхлүүлэх даалгавар. Ажилласан үед
--     person_tasks-д `origin = 'schedule'` ажил үүснэ (person/schedules.go).
--   * person_pages — туслахын хариунаас хийсэн хуудас; `visibility` нь
--     private · link, `share_token` нь холбоосоор унших түлхүүр.
--   * person_channels — Telegram зэрэг мессеж суваг: холбох код, холбогдсон чат.
--   * person_api_keys — хүний API түлхүүр; зөвхөн hash нь хадгалагдана.

-- +goose Up
CREATE TABLE registry.person_skills (
    id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    builtin      VARCHAR(40),
    name         VARCHAR(100)  NOT NULL CHECK (length(btrim(name)) > 0),
    instructions VARCHAR(20000) NOT NULL DEFAULT '',
    enabled      BOOLEAN       NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (user_id, builtin)
);
CREATE INDEX idx_person_skills_person ON registry.person_skills (user_id, created_at);

CREATE TABLE registry.person_schedules (
    id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    prompt      VARCHAR(20000) NOT NULL CHECK (length(btrim(prompt)) > 0),
    cadence     VARCHAR(16)   NOT NULL CHECK (cadence IN ('once', 'daily', 'weekdays', 'weekly', 'monthly')),
    at_time     VARCHAR(5)    NOT NULL CHECK (at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
    timezone    VARCHAR(64)   NOT NULL DEFAULT 'Asia/Ulaanbaatar',
    enabled     BOOLEAN       NOT NULL DEFAULT true,
    next_run_at TIMESTAMPTZ,
    last_run_at TIMESTAMPTZ,
    last_task   UUID          REFERENCES registry.person_tasks(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_person_schedules_person ON registry.person_schedules (user_id, created_at);
CREATE INDEX idx_person_schedules_due ON registry.person_schedules (next_run_at) WHERE enabled;
CREATE INDEX idx_person_schedules_last_task ON registry.person_schedules (last_task);

CREATE TABLE registry.person_pages (
    id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    task_id     UUID          REFERENCES registry.person_tasks(id) ON DELETE SET NULL,
    title       VARCHAR(200)  NOT NULL CHECK (length(btrim(title)) > 0),
    body        VARCHAR(200000) NOT NULL,
    visibility  VARCHAR(16)   NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'link')),
    share_token VARCHAR(64)   NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_person_pages_person ON registry.person_pages (user_id, updated_at DESC);
CREATE INDEX idx_person_pages_task ON registry.person_pages (task_id);

CREATE TABLE registry.person_channels (
    id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    kind         VARCHAR(16)   NOT NULL CHECK (kind IN ('telegram')),
    status       VARCHAR(16)   NOT NULL DEFAULT 'pairing' CHECK (status IN ('pairing', 'connected')),
    pair_code    VARCHAR(16)   UNIQUE,
    external_id  VARCHAR(64),
    display_name VARCHAR(200)  NOT NULL DEFAULT '',
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    connected_at TIMESTAMPTZ,
    UNIQUE (user_id, kind)
);

CREATE TABLE registry.person_api_keys (
    id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    name         VARCHAR(100)  NOT NULL CHECK (length(btrim(name)) > 0),
    scope        VARCHAR(16)   NOT NULL CHECK (scope IN ('read', 'tasks')),
    prefix       VARCHAR(16)   NOT NULL,
    key_hash     VARCHAR(128)  NOT NULL UNIQUE,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    last_used_at TIMESTAMPTZ
);
CREATE INDEX idx_person_api_keys_person ON registry.person_api_keys (user_id, created_at);

ALTER TABLE registry.person_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_skills FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_skills TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_skills TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_skills TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_skills TO gerege_nexus_tenant;

ALTER TABLE registry.person_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_schedules FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_schedules TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_schedules TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_schedules TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_schedules TO gerege_nexus_tenant;

ALTER TABLE registry.person_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_pages FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_pages TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_pages TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_pages TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_pages TO gerege_nexus_tenant;

ALTER TABLE registry.person_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_channels FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_channels TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_channels TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_channels TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_channels TO gerege_nexus_tenant;

ALTER TABLE registry.person_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_api_keys FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_api_keys TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_api_keys TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_api_keys TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_api_keys TO gerege_nexus_tenant;


-- +goose Down
DROP TABLE registry.person_api_keys;
DROP TABLE registry.person_channels;
DROP TABLE registry.person_pages;
DROP TABLE registry.person_schedules;
DROP TABLE registry.person_skills;
