-- И-мэйлийн баталгаажуулалт холбоосоос OTP код руу шилжив (verify.gecloud.mn):
-- үйлчилгээ 6 оронтой код илгээж, request_id буцаана; хүн кодоо манай хуудсанд
-- оруулахад /check-ээр шалгана.
--
--   * provider_request_id — /check-д хэрэгтэй тул задгай хадгална (нууц биш,
--     кодгүйгээр юу ч баталгаажуулахгүй).
--   * attempts — нэг баталгаажуулалтад код таах оролдлогын тоо; 5-аас
--     хэтэрвэл хаагдана (emailverify.MaxCodeAttempts).
--   * credential_grants.verification_id — урилга/сэргээлт аль код илгээлттэй
--     холбоотойг заана; хүн и-мэйл + кодоор урилгаа хэрэгжүүлнэ.
--
-- token_hash ба redirect_url хэвээр (NOT NULL): шинэ мөрөнд санамсаргүй ref-ийн
-- hash ба хоосон мөр бичигдэнэ; холбоосоор буцах зам устсан.

-- +goose Up
ALTER TABLE workspace.email_verifications
    ADD COLUMN provider_request_id VARCHAR(128),
    ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;

ALTER TABLE registry.credential_grants
    ADD COLUMN verification_id UUID REFERENCES workspace.email_verifications(id) ON DELETE SET NULL;
CREATE INDEX idx_credential_grants_verification_id ON registry.credential_grants (verification_id);

-- +goose Down
DROP INDEX IF EXISTS registry.idx_credential_grants_verification_id;
ALTER TABLE registry.credential_grants DROP COLUMN verification_id;
ALTER TABLE workspace.email_verifications
    DROP COLUMN attempts,
    DROP COLUMN provider_request_id;
