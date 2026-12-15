-- Windows компьютерын push token (2026-12-15): Windows апп WNS-ээс авсан channel URI-гаа
-- `POST /push-tokens` `{provider: "WNS", token: <channel URI>, app_id: <package family name>}`-ээр бүртгэнэ,
-- push sweep түүн рүү toast илгээнэ (internal/workspace/pushtokens/wns.go). Baseline-ийн CHECK зөвхөн
-- APNS, FCM-ийг зөвшөөрдөг тул WNS-ийг нэмнэ. Channel URI-ийн хост (*.notify.windows.com) handler дээр
-- шалгагдана; шифрлэсэн token_ciphertext varchar(4096)-д 2048 тэмдэгтийн URI багтана.

-- +goose Up
ALTER TABLE workspace.push_tokens DROP CONSTRAINT push_tokens_provider_check;
ALTER TABLE workspace.push_tokens ADD CONSTRAINT push_tokens_provider_check
    CHECK (provider IN ('APNS', 'FCM', 'WNS'));

-- +goose Down
ALTER TABLE workspace.push_tokens DROP CONSTRAINT push_tokens_provider_check;
ALTER TABLE workspace.push_tokens ADD CONSTRAINT push_tokens_provider_check
    CHECK (provider IN ('APNS', 'FCM')) NOT VALID;
