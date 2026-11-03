-- Хүний «Work» дахь ажлууд (/work, internal/workspace/person/work.go).
--
-- Ажил нь хүн туслахад өгсөн нэг даалгавар ба түүний яриа: хүн юу хүссэн,
-- туслах юу хийж, юу хариулсан. Хүнийх — person_received шиг `user_id`-аар
-- RLS-тэй, өөр хэн ч уншихгүй, бүртгэл устахад хамт устна. Байгууллагын
-- хүснэгт биш: хүн байгууллагад нэгдэж, гарахад ажлууд нь дагана.
--
--   * person_tasks — гарчиг, төлөв (running · done · failed), бэхэлсэн эсэх,
--     хэн эхлүүлсэн (`origin`: хүн өөрөө эсвэл түүний хуваарь).
--   * person_task_turns — ярианы нэг алхам: хэн (user · model), бичвэр,
--     туслахын ашигласан хэрэгслүүд (`tools`), алдаатай хариу эсэх (`degraded`).
--     `user_id` нь энд ч бий: бодлого нь нэг мөрөөс л уншина.

-- +goose Up
CREATE TABLE registry.person_tasks (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL CHECK (length(btrim(title)) > 0),
    status     VARCHAR(16)  NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'done', 'failed')),
    pinned     BOOLEAN      NOT NULL DEFAULT false,
    -- Who started it: the person, or one of their schedules (00182).
    origin     VARCHAR(16)  NOT NULL DEFAULT 'person' CHECK (origin IN ('person', 'schedule')),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_person_tasks_person ON registry.person_tasks (user_id, updated_at DESC, id DESC);

CREATE TABLE registry.person_task_turns (
    id         UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id    UUID          NOT NULL REFERENCES registry.person_tasks(id) ON DELETE CASCADE,
    user_id    UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    role       VARCHAR(8)    NOT NULL CHECK (role IN ('user', 'model')),
    body       VARCHAR(100000) NOT NULL,
    tools      JSONB         NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tools) = 'array'),
    degraded   BOOLEAN       NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_person_task_turns_task ON registry.person_task_turns (task_id, created_at, id);
CREATE INDEX idx_person_task_turns_person ON registry.person_task_turns (user_id);

ALTER TABLE registry.person_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_tasks FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_tasks TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_tasks TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_tasks TO gerege_nexus_api;
GRANT SELECT, INSERT, DELETE, UPDATE (title, status, pinned, updated_at) ON registry.person_tasks TO gerege_nexus_tenant;

ALTER TABLE registry.person_task_turns ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_task_turns FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_task_turns TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_task_turns TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_task_turns TO gerege_nexus_api;
GRANT SELECT, INSERT ON registry.person_task_turns TO gerege_nexus_tenant;

-- +goose Down
DROP TABLE registry.person_task_turns;
DROP TABLE registry.person_tasks;
