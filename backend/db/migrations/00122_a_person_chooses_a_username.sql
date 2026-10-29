-- +goose Up

-- Нэвтрэх нэр: хүн профайлаасаа өөрөө сонгоно, и-мэйлийн оронд нэвтрэхэд
-- хэрэглэж болно. Жижиг үсгээр хадгалагдана, `@` агуулахгүй — тиймээс нэг
-- нэвтрэх талбарт бичсэн утга нэр эсвэл и-мэйлийн аль нэг л байж чадна.
ALTER TABLE registry.users ADD COLUMN username VARCHAR(32);
ALTER TABLE registry.users ADD CONSTRAINT users_username_shape
    CHECK (username IS NULL OR username ~ '^[a-z0-9][a-z0-9._-]{2,31}$');
CREATE UNIQUE INDEX users_username_key ON registry.users (username) WHERE username IS NOT NULL;

-- Хүн өөрөө мэддэг нууц үг тохируулсан эсэх. eID, SSO, операторын урилгаар
-- үүссэн данс хэнд ч хэлээгүй hash-тай байдаг бөгөөд hash-аар нь үүнийг
-- ялгах аргагүй. NULL бол профайлаас нууц үгээ одоогийнхыг асуулгүйгээр
-- анх тохируулна; утгатай бол солихдоо одоогийнхыг асууна.
ALTER TABLE registry.users ADD COLUMN password_set_at TIMESTAMPTZ;

-- Одоо байгаа дансууд: нууц үгээр нэвтэрч байсан, холбоосоор нууц үгээ
-- сонгосон, профайлаасаа солисон, эсвэл суулгацын админ бол нууц үгтэй гэж
-- тооцно. Үлдсэн нь (eID-ээр л ирсэн хүмүүс) анх тохируулах горимд орно.
-- Текстээр харьцуулна: audit_events.user_id нь varchar (anonymous-ыг ч
-- бичдэг), бусад нь uuid.
UPDATE registry.users u SET password_set_at = u.created_at
 WHERE u.is_admin
    OR EXISTS (SELECT 1 FROM workspace.sessions s WHERE s.user_id::text = u.id::text AND s.auth_method = 'password')
    OR EXISTS (SELECT 1 FROM registry.credential_grants g WHERE g.user_id::text = u.id::text AND g.redeemed_at IS NOT NULL)
    OR EXISTS (SELECT 1 FROM workspace.audit_events a WHERE a.user_id::text = u.id::text AND a.action = 'profile.password_changed');

-- +goose Down
ALTER TABLE registry.users DROP COLUMN IF EXISTS password_set_at;
DROP INDEX IF EXISTS registry.users_username_key;
ALTER TABLE registry.users DROP CONSTRAINT IF EXISTS users_username_shape;
ALTER TABLE registry.users DROP COLUMN IF EXISTS username;
