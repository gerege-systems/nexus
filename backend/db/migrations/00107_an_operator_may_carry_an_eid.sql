-- +goose Up

-- Оператор eID-ээ холбож болно.
--
-- Консолын нэвтрэлт өнөөг хүртэл нууц үг + authenticator код. Gerege ID
-- утсан дээрх PKI баталгаажуулалт нь өөрөө "мэддэг зүйл + барьдаг зүйл"
-- тул QR уншуулаад нэвтрэх хоёр дахь зам. Данс аль иргэнийх гэдгийг энэ
-- нэг багана хэлнэ: PNOMN-<регистр> хэлбэрийн ETSI subject, registry-ийн
-- user_eid_identities.person_etsi-тэй адил дүрмээр (eidmongolia.PersonEtsi).
--
-- Нэг eID нэг л операторт: давхардлыг схем хаана, handler нь 409 хариулна.
ALTER TABLE operator.operator_accounts
    ADD COLUMN IF NOT EXISTS eid_person_etsi VARCHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS idx_operator_accounts_eid
    ON operator.operator_accounts (eid_person_etsi)
    WHERE eid_person_etsi IS NOT NULL;

-- +goose Down
DROP INDEX IF EXISTS operator.idx_operator_accounts_eid;
ALTER TABLE operator.operator_accounts DROP COLUMN IF EXISTS eid_person_etsi;
