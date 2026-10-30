-- Хөгжүүлэгч eID CA-д relying party болох өргөдөл гаргана; оператор хянана.
--
-- Хөгжүүлэгчийн сайтын `/dev/ca` дэлгэц (frontend/src/app/dev/ca/page.tsx)
-- өргөдлөө `POST /api/v1/me/rp-applications`-ээр илгээж, өөрийнхөө жагсаалтыг
-- `GET`-ээр уншина (internal/person/rpapplication.go). Оператор консолын
-- «RP өргөдөл» дэлгэцээс бүгдийг уншиж APPROVED / REJECTED болгоно
-- (internal/operator/rpapplications).
--
--
-- ХҮНИЙХ, БАЙГУУЛЛАГЫНХ БИШ.
--
-- Өргөдөл гаргасан хүн аль байгууллагад шилжсэн ч өргөдөл нь түүнийг дагана —
-- 00149-ийн мэдэгдлийн адил `registry`-д, `user_id`-аар, `person_isolation`
-- хэлбэрээр.
--
--
-- ХҮН ӨӨРӨӨ ЗӨВШӨӨРЧ ЧАДАХГҮЙ.
--
-- Тенантын роль INSERT-ийг баганаар л авна: төлөв, хянасан тэмдэглэл, хянагч,
-- огноо түүнд олгогдохгүй тул шинэ мөр үргэлж `PENDING`. UPDATE огт байхгүй.
-- Шийдвэрийг зөвхөн операторын роль, зөвхөн тэр баганууд дээр бичнэ.

-- +goose Up

CREATE TABLE IF NOT EXISTS registry.rp_applications (
    id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Хүнд харагдах дугаар (`ca_application_id`). Санамсаргүй тул нэг
    -- өргөдлийн дугаараас бусдынхыг таахгүй.
    application_no VARCHAR(16)   NOT NULL UNIQUE
                   DEFAULT 'RP-' || upper(substr(md5(gen_random_uuid()::text), 1, 10)),
    user_id        UUID          NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    org_name       VARCHAR(255)  NOT NULL CHECK (org_name <> ''),
    org_register   VARCHAR(64)   NOT NULL CHECK (org_register <> ''),
    contact_name   VARCHAR(255)  NOT NULL CHECK (contact_name <> ''),
    contact_email  VARCHAR(320)  NOT NULL CHECK (contact_email <> ''),
    contact_phone  VARCHAR(32)   NOT NULL DEFAULT '',
    website        VARCHAR(2048) NOT NULL DEFAULT '',
    purpose        VARCHAR(16)   NOT NULL CHECK (purpose IN ('AUTH', 'SIGN', 'AUTH,SIGN')),
    callback_hosts VARCHAR(2000) NOT NULL DEFAULT '',
    cert_subject   VARCHAR(500)  NOT NULL DEFAULT '',
    note           VARCHAR(2000) NOT NULL DEFAULT '',
    status         VARCHAR(16)   NOT NULL DEFAULT 'PENDING'
                   CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    review_note    VARCHAR(2000) NOT NULL DEFAULT '',
    -- operator.operator_accounts-ийн id. Гадаад түлхүүргүй: оператор хасагдсан
    -- ч шийдвэр нь үлдэнэ, хэн гэдэг нь operator_audit-д бий.
    reviewed_by    UUID,
    reviewed_at    TIMESTAMPTZ,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rp_applications_person
    ON registry.rp_applications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rp_applications_queue
    ON registry.rp_applications (status, created_at DESC);

ALTER TABLE registry.rp_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.rp_applications FORCE ROW LEVEL SECURITY;

-- Хүн өөрийнхөө мөрийг л — 00093, 00149-ийн хэлбэр.
CREATE POLICY person_isolation ON registry.rp_applications TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);

-- Консол бүгдийг уншиж, шийднэ (00165-ийн operator_write-ийн адил).
CREATE POLICY operator_write ON registry.rp_applications
    FOR ALL TO gerege_nexus_operator USING (true) WITH CHECK (true);

CREATE POLICY platform_path ON registry.rp_applications
    TO gerege_nexus_api USING (true) WITH CHECK (true);

REVOKE ALL ON registry.rp_applications FROM PUBLIC, gerege_nexus_tenant, gerege_nexus_operator;
GRANT SELECT ON registry.rp_applications TO gerege_nexus_tenant;
GRANT INSERT (user_id, org_name, org_register, contact_name, contact_email, contact_phone,
              website, purpose, callback_hosts, cert_subject, note)
    ON registry.rp_applications TO gerege_nexus_tenant;
GRANT SELECT ON registry.rp_applications TO gerege_nexus_operator;
GRANT UPDATE (status, review_note, reviewed_by, reviewed_at, updated_at)
    ON registry.rp_applications TO gerege_nexus_operator;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.rp_applications TO gerege_nexus_api;

-- +goose Down

DROP TABLE IF EXISTS registry.rp_applications;
