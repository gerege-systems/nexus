-- Гарын үсэг зурсан баримтын e-ID-ийн баталгаажуулах хуудас (QR-ийн хаяг):
-- e-ID бүртгэсний дараа `verify_url`-д хадгалж, дуусгах дэлгэц ба «Баримтын сан»
-- холбоосоор харуулна (internal/workspace/signing).

-- +goose Up
ALTER TABLE workspace.esign_sign_sessions
    ADD COLUMN verify_url VARCHAR(500) NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE workspace.esign_sign_sessions DROP COLUMN verify_url;
