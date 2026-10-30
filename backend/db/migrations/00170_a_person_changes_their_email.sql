-- Хүн профайлаасаа и-мэйлээ солино (internal/workspace/profile/email.go).
--
-- Шинэ хаяг руу 6 оронтой код илгээгдэж, хүн тэр кодыг буцааж оруулснаар
-- хаяг нь түүнийх гэдгийг баталж, нэвтрэх и-мэйл нь солигдоно. Код нь
-- `workspace.email_verifications`-ийн мөр (purpose = 'email_change'): хүлээгдэж
-- буй, баталгаажсан, хугацаа нь дууссан — бусад баталгаажуулалттай нэг хүснэгт,
-- нэг төлөв. Баталгаажсан мөр нь `registry.notify`-ийн «хаяг нь баталгаажсан»
-- нөхцөлийг (00149) хангаж, мэдэгдэл и-мэйлээр явж эхэлнэ.
--
-- Дутуу байсан нь: мөр аль хүнийх вэ. Модуль, урилгын баталгаажуулалт хүнгүй
-- (хаягаар) байдаг; солих код бол нэг хүний session-д л хамаарна — өөр хүн
-- түүнийг бататгаж болохгүй. Тиймээс `user_id`, хүн устахад мөр нь хамт.

-- +goose Up
ALTER TABLE workspace.email_verifications
    ADD COLUMN user_id UUID REFERENCES registry.users (id) ON DELETE CASCADE;
CREATE INDEX idx_email_verifications_user
    ON workspace.email_verifications (user_id, created_at DESC) WHERE user_id IS NOT NULL;

-- +goose Down
DROP INDEX IF EXISTS workspace.idx_email_verifications_user;
ALTER TABLE workspace.email_verifications DROP COLUMN IF EXISTS user_id;
