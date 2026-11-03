-- Хүний төслүүд: «Work»-ийн ажлуудыг бүлэглэнэ.
--
-- Хажуу цэсний «Төслүүд» (internal/workspace/person/projects.go): хүн төсөл
-- үүсгээд ажлаа түүн дотор эхлүүлнэ, эсвэл дараа нь оруулна. `folder` нь
-- ширээний аппын ажиллах хавтас (заавал биш): туслах тэр хавтасны файлтай
-- ажиллана. Төсөл устахад ажлууд нь үлдэж, «Сүүлийн» руу буцна.

-- +goose Up
CREATE TABLE registry.person_projects (
    id         UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    name       VARCHAR(100)  NOT NULL CHECK (length(btrim(name)) > 0),
    folder     VARCHAR(500),
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_person_projects_person ON registry.person_projects (user_id, created_at);

ALTER TABLE registry.person_tasks
    ADD COLUMN project_id UUID REFERENCES registry.person_projects(id) ON DELETE SET NULL;
CREATE INDEX idx_person_tasks_project ON registry.person_tasks (project_id);

ALTER TABLE registry.person_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_projects FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_projects TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_projects TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_projects TO gerege_nexus_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_projects TO gerege_nexus_tenant;

-- +goose Down
ALTER TABLE registry.person_tasks DROP COLUMN project_id;
DROP TABLE registry.person_projects;
