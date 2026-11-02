-- Хүн AI туслахаасаа (Claude, ChatGPT, Gemini) өөртөө илгээсэн зүйл.
--
-- Хүн чатад юм бичүүлээд «Nexus руу явуул» гэхэд туслах MCP-ээр
-- (`/api/v1/mcp`, internal/workspace/person/received.go) энд нэг мөр бичнэ.
-- Мөр хүнийх: түүний өөрийн OAuth зөвшөөрлөөр, түүний өөрийн нэр дээр ирсэн
-- бичвэр, өөр хэн ч уншихгүй. Байгууллагын хүснэгт биш, person_items шиг
-- хураангуй ч биш — хүн өөрөө илгээсэн агуулга тул бүтнээр нь хадгална.
--
--   * `source` — илгээсэн туслахын бүртгэсэн нэр (OAuth client_name).
--   * `body` — markdown, 200 000 тэмдэгт хүртэл: нэг урт хариулт багтана,
--     файлын сан болохгүй.
--   * Бүртгэл устахад хамт устна (ON DELETE CASCADE).

-- +goose Up
CREATE TABLE registry.person_received (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    source     VARCHAR(100) NOT NULL,
    title      VARCHAR(200) NOT NULL CHECK (length(btrim(title)) > 0),
    body       VARCHAR(200000) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    read_at    TIMESTAMPTZ
);
CREATE INDEX idx_person_received_person ON registry.person_received (user_id, created_at DESC, id DESC);

ALTER TABLE registry.person_received ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.person_received FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON registry.person_received TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.person_received TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.person_received TO gerege_nexus_api;
-- Хүн өөрийнхөө session-оор (workspace role) уншиж, уншсан болгож, устгана.
GRANT SELECT, DELETE, UPDATE (read_at) ON registry.person_received TO gerege_nexus_tenant;

-- +goose Down
DROP TABLE registry.person_received;
