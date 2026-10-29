-- Нууц үгээр нэвтрэх хүнд хоёр дахь хүчин зүйл (TOTP).
--
-- Консолын оператор TOTP-тэй (00049) боловч workspace-ийн хүн нууц үгээр л
-- нэвтэрдэг байв: хулгайлсан нууц үг бол бүтэн данс. Энэ migration гурван
-- хүснэгт нэмнэ:
--
--   * registry.user_totp — хүний TOTP нууц (kernel/totp.Seal-ээр
--     INTEGRATION_ENCRYPTION_KEY-ээр битүүмжилсэн), баталгаажсан цаг, сүүлд
--     зарцуулсан алхам (нэг код нэг л удаа — operator_accounts.totp_last_step-ийн
--     адил).
--   * registry.user_recovery_codes — утсаа алдсан үед нэг удаагийн нөөц код;
--     зөвхөн sha256 hex хадгална (код нь 80 бит санамсаргүй тул удаан hash
--     хэрэггүй).
--   * registry.login_challenges — нууц үг зөв, хоёр дахь хүчин зүйл дутуу
--     байх 5 минутын хоорондох төлөв; token-ийн sha256 hex, нэг удаа зарцуулна.
--
-- Гурвуулаа grant-гүй (00114, 00118-ийн адил): tenant ба operator роль огт
-- хүрэхгүй — хамт ажиллагч хүний TOTP нууц, нөөц кодыг унших ёсгүй. Зөвхөн
-- нэвтрэлтийн зам (gerege_nexus_api, 00115-ийн ALTER DEFAULT PRIVILEGES) хүрнэ;
-- профайлын дэлгэц нь nexus.WithoutWorkspace-ээр, хүсэлтийн өөрийн user_id-аар.

-- +goose Up
CREATE TABLE IF NOT EXISTS registry.user_totp (
    user_id      UUID         PRIMARY KEY REFERENCES registry.users(id) ON DELETE CASCADE,
    secret       VARCHAR(128) NOT NULL,
    confirmed_at TIMESTAMPTZ,
    last_step    BIGINT       NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS registry.user_recovery_codes (
    user_id   UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    code_hash VARCHAR(64) NOT NULL,
    used_at   TIMESTAMPTZ,
    PRIMARY KEY (user_id, code_hash)
);

CREATE TABLE IF NOT EXISTS registry.login_challenges (
    token_hash  VARCHAR(64) PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    attempts    INT         NOT NULL DEFAULT 0,
    expires_at  TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_challenges_expiry ON registry.login_challenges (expires_at);
CREATE INDEX IF NOT EXISTS idx_login_challenges_user ON registry.login_challenges (user_id);

REVOKE ALL ON registry.user_totp, registry.user_recovery_codes, registry.login_challenges
    FROM PUBLIC, gerege_nexus_tenant, gerege_nexus_operator;

-- +goose Down
DROP TABLE IF EXISTS registry.login_challenges;
DROP TABLE IF EXISTS registry.user_recovery_codes;
DROP TABLE IF EXISTS registry.user_totp;
