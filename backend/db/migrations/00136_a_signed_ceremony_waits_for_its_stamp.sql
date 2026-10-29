-- Иргэн PIN2-оор зурсан, баталгаажсан гарын үсэг eID-ийн stamp-ийг хүлээнэ.
--
-- 00135-ын дараа eID-ийн stamp унавал session `pending` хэвээр үлдэж, дараагийн
-- poll бүр stamp-ийг (10 MiB хүртэлх PDF) дахин илгээдэг байв. Хоёр асуудал:
--
--   1. `pending` мөр 20 минутын дараа (signing.sessionTTL) housekeeping-ээр
--      `expired`/`abandoned` болдог — иргэн аль хэдийн зурсан гарын үсэг CA-ийн
--      20 минутын тасалдлаар «орхигдсон» болж алга болно.
--   2. 1.5 секунд тутмын poll бүр, blue-green үед хоёр backend зэрэг, том PDF-ийг
--      CA руу давтан илгээнэ.
--
-- Шийдэл: шинэ төлөв `stamping` — eID гарын үсгийг баталгаажуулсан, зөвхөн stamp
-- дутуу. Энэ төлөвт expires_at нь eidsign.StampWindow (24 цаг) болж сунгагдана;
-- housekeeping үүнийг `abandoned` болгохгүй, цонх дуусвал `failed` /
-- `stamp_unavailable` болгоно. Stamp-ийн оролдлого бүр мөрийг
-- `UPDATE … WHERE stamp_next_at <= NOW() RETURNING` -ээр авч (нэг л оролдлого,
-- олон replica-д ч), дараагийн боломжит цагийг exponential backoff-оор
-- (30с → 5 мин дээд) урьдчилан бичнэ. Хөтөч хаагдсан ч housekeeping (5 мин тутам)
-- хугацаа нь болсон `stamping` мөрүүдийг ижил claim-ээр дахин оролдоно.
--
-- Down: `stamping` мөрүүд `pending` руу буцна — хуучин код тэднийг poll-оор
-- дахин stamp хийхийг оролдоно (00135-ын зан төлөв).

-- +goose Up
-- NOT VALID + VALIDATE: the scan of existing rows runs without holding the
-- ACCESS EXCLUSIVE lock the ADD takes.
ALTER TABLE workspace.esign_sign_sessions DROP CONSTRAINT esign_sign_sessions_state_check;
ALTER TABLE workspace.esign_sign_sessions ADD CONSTRAINT esign_sign_sessions_state_check
    CHECK (state IN ('pending', 'stamping', 'completed', 'failed', 'expired', 'rejected')) NOT VALID;
ALTER TABLE workspace.esign_sign_sessions VALIDATE CONSTRAINT esign_sign_sessions_state_check;

ALTER TABLE workspace.esign_sign_sessions
    ADD COLUMN stamp_attempts smallint NOT NULL DEFAULT 0
        CONSTRAINT esign_sign_sessions_stamp_attempts_check CHECK (stamp_attempts >= 0),
    ADD COLUMN stamp_next_at timestamptz;

-- Housekeeping walks stamping rows past their window, as it does pending ones.
CREATE INDEX IF NOT EXISTS idx_esign_sign_sessions_stamping
    ON workspace.esign_sign_sessions (expires_at)
    WHERE state = 'stamping';

-- +goose Down
UPDATE workspace.esign_sign_sessions SET state = 'pending' WHERE state = 'stamping';
DROP INDEX IF EXISTS workspace.idx_esign_sign_sessions_stamping;
ALTER TABLE workspace.esign_sign_sessions
    DROP COLUMN IF EXISTS stamp_next_at,
    DROP COLUMN IF EXISTS stamp_attempts;
ALTER TABLE workspace.esign_sign_sessions DROP CONSTRAINT esign_sign_sessions_state_check;
ALTER TABLE workspace.esign_sign_sessions ADD CONSTRAINT esign_sign_sessions_state_check
    CHECK (state IN ('pending', 'completed', 'failed', 'expired', 'rejected'));
