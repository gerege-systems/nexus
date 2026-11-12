-- Бодит шүүлтүүрт дутсан хоёр индекс. Өөр юу ч өөрчлөхгүй: хүснэгт, багана, constraint, өгөгдөл хэвээр.
--
--   * `registry.user_eid_identities (reg_number)` — регистрийн дугаараар хүн хайх
--     (`accounts/preregister.go`): урьдчилан бүртгэх `reg_number = $1 OR person_etsi = $2`, ба e-ID-ээр
--     анх нэвтрэх хүнийг урьдчилсан бүртгэлтэй нь холбох `reg_number = $1 AND civil_id IS NULL`.
--     Одоог хүртэл зөвхөн PK (`user_id`) ба `person_etsi`-ийн unique индекс байсан тул энэ хоёр
--     хүснэгтийг бүтнээр уншдаг байв.
--   * `registry.person_channels (external_id)` — Telegram-аас ирсэн мессеж бүр чатын дугаараар
--     эзнээ хайдаг (`person/channels.go`: `kind = 'telegram' AND status = 'connected' AND external_id = $1`).
--
-- Хоёр хүснэгт хоёулаа жижиг (e-ID-ээр баталгаажсан хүн бүрд нэг мөр; хүн бүрд суваг тус бүр нэг мөр),
-- тиймээс `CONCURRENTLY`-гүй: goose файл бүрийг транзакцид ажиллуулдаг, `CREATE INDEX` нь уншилтыг
-- зогсоохгүй, бичилтийг индекс баригдах агшинд л хүлээлгэнэ. `IF NOT EXISTS` — дахин ажиллахад алдаагүй.

-- +goose Up
CREATE INDEX IF NOT EXISTS idx_user_eid_identities_reg_number ON registry.user_eid_identities (reg_number);
CREATE INDEX IF NOT EXISTS idx_person_channels_external_id ON registry.person_channels (external_id);

-- +goose Down
DROP INDEX IF EXISTS registry.idx_person_channels_external_id;
DROP INDEX IF EXISTS registry.idx_user_eid_identities_reg_number;
