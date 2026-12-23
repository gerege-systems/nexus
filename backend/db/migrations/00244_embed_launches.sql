-- Host-ийн launch токеныг нэг л удаа солино (docs/MINI_APPS.md «Нэвтрэх урсгал»). Токен URL-ийн fragment-аар ирдэг,
-- 5 минут хүчинтэй: тэр хооронд хуулж авсан хүн дахин илгээж session авч болдог байв. Одоо солигдсон токен
-- бүрийн гарын үсэг зурсан хэсгийн digest токены хугацаа дуустал энд үлдэнэ. Токен өөрөө, хэнийх болох нь
-- хадгалагдахгүй. Хугацаа нь дууссан мөрийг identity.SweepExpiredBindings устгана.

-- +goose Up
CREATE TABLE registry.embed_launches (
    token_hash CHAR(64) PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_embed_launches_expiry ON registry.embed_launches (expires_at);

-- Reached only by a sign-in, before anybody is signed in: the platform path, no tenant role.
ALTER TABLE registry.embed_launches ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.embed_launches TO gerege_nexus_api USING (true) WITH CHECK (true);
REVOKE ALL ON registry.embed_launches FROM gerege_nexus_tenant, gerege_nexus_operator;
GRANT SELECT, INSERT, DELETE ON registry.embed_launches TO gerege_nexus_api;

-- +goose Down
DROP TABLE registry.embed_launches;
