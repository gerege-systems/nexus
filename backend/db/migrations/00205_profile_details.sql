-- Мэдээлэл ба хуваалцалт: платформ даяар нэг кодтой мэдээлэл, нэг удаа бөглөөд хаа сайгүй ашиглана.
--
-- Дэлхийн жишиг: Сингапурын MyInfo (мэдээлэл бүр нэг код, зөвшөөрлөөр хуваалцана), Эстонийн X-Road
-- «нэг удаа» зарчим (иргэн, байгууллага мэдээллээ нэг л удаа өгнө), Эстонийн Data Tracker (хэн хэзээ
-- уншсаныг эзэн нь харна).
--
--   * `profile_fields` — кодын толь: `person.birth_date`, `org.bank.account` г.м., ангилал, төрөл,
--     эх сурвалж, мэдрэг эсэх. Тал нь хувь хүн (гэр) эсвэл байгууллага.
--   * Эх сурвалж нэг л газар: `eid` — e-ID бүртгэл (баталгаажсан, засахгүй); `account` — бүртгэлийн утас,
--     имэйл; `org_profile` — «Байгууллагын профайл» (`workspace.tenant_profiles`); `self` — энд бөглөнө
--     (`profile_values`). `registry.profile_of` бүгдийг нэг кодоор уншина: хуулбар хадгалахгүй.
--   * Хаяг, банк, ажил/боловсрол, яаралтай үед холбоо барих (өөрөө бөглөх) нь 3 хүртэл хувилбартай
--     (`entry` 1–3); 1 нь **үндсэн** — хүсэлт, маягт, тойм зөвхөн түүнийг уншина. «Үндсэн болгох» нь
--     хувилбаруудын дугаарыг солино (`make_profile_default`).
--   * Нэмэлт талбар: хүн, байгууллагын админ өөрөө талбар үүсгэнэ (`define_profile_field`, Wikidata-ийн
--     шинж шиг): кодыг түрүүлж үүсгэсэн нь тодорхойлно (`custom.<8 тэмдэгт>`), дараа нь ижил нэртэй
--     (том жижиг үсэг ялгахгүй) талбар үүсгэх гэвэл тэр кодыг дахин ашиглана — платформд нэг утгатай
--     хэвээр, түнш ч хүсэж болно. Нэр нь нийтийнх, утга нь эзнийх.
--   * `profile_bundles` — багц (маягт): гэрээ, албан бичиг, гишүүнчлэл, нэхэмжлэл, холбоо барих.
--   * `profile_shares` — түнш нөгөө түншээсээ багц хүснэ, зорилгоо бичнэ; эзэн нь яг аль талбарыг
--     хүссэнийг харж зөвшөөрнө. Зөвшөөрсний дараа түнш **одоогийн** утгыг уншина, хугацаа дуустал эсвэл
--     эзэн цуцлах хүртэл; түншлэл дуусвал унших эрх дуусна.
--   * `profile_access_log` — түнш бүрийн уншилт; эзэн нь харна.
--   * Эрх: гэрт эзэн нь бүгдийг; байгууллагад админ мэдээлэл засаж, хүсэлт зөвшөөрнө; хүсэлт илгээх,
--     хүлээн авсан мэдээллийг унших нь `partners.manage` / `partners.read`.

--   * Байгууллага бүр e-ID-ээр нээгдэнэ (улсын бүртгэлд захирал нь): албан ёсны нэр, регистр нь e-ID-ээр
--     баталгаажсан (`eid`) — хүний e-ID-ийн талбар шиг засагдахгүй.
--   * Хаягийн аймаг/нийслэл, сум/дүүрэг, баг/хороог Үндэсний статистикийн хорооны жагсаалтаас сонгоно
--     (frontend/public/admin-units.json); нэрээс гадна хамгийн нарийн нэгжийн MNS 5641 кодыг
--     (`*.address.admin_code`: аймаг 2, сум 4, баг 6 оронтой) хадгална.

-- +goose Up
ALTER TABLE workspace.tenant_profiles
    ADD COLUMN admin_unit_code VARCHAR(6) NOT NULL DEFAULT '' CHECK (admin_unit_code ~ '^([0-9]{2}){0,3}$');

CREATE TABLE registry.eid_representations (
    user_id    uuid         NOT NULL REFERENCES registry.users (id) ON DELETE CASCADE,
    register   VARCHAR(32)  NOT NULL,
    role       VARCHAR(64)  NOT NULL DEFAULT '',
    role_label VARCHAR(255) NOT NULL DEFAULT '',
    right_type VARCHAR(32)  NOT NULL DEFAULT '',
    source     VARCHAR(32)  NOT NULL DEFAULT '',
    valid_from timestamptz,
    valid_to   timestamptz,
    seen_at    timestamptz  NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, register, role)
);
CREATE INDEX idx_eid_representations_register ON registry.eid_representations (register);
ALTER TABLE registry.eid_representations ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.eid_representations FORCE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.eid_representations TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.eid_representations TO gerege_nexus_api;

CREATE TABLE registry.profile_fields (
    code      VARCHAR(64)  PRIMARY KEY CHECK (code ~ '^((person|org)\.[a-z0-9_.]+|custom\.[a-z0-9]{8})$'),
    party     VARCHAR(12)  NOT NULL CHECK (party IN ('person', 'organisation')),
    category  VARCHAR(24)  NOT NULL,
    kind      VARCHAR(12)  NOT NULL CHECK (kind IN ('text', 'date', 'email', 'phone', 'number', 'select', 'textarea', 'url')),
    source    VARCHAR(12)  NOT NULL CHECK (source IN ('self', 'eid', 'account', 'org_profile')),
    sensitive BOOLEAN      NOT NULL DEFAULT false,
    ordinal   INT          NOT NULL,
    label_mn  VARCHAR(120) NOT NULL,
    label_en  VARCHAR(120) NOT NULL,
    options   TEXT[]       NOT NULL DEFAULT '{}',
    -- Up to three entries, the first the default (address, bank, work, emergency).
    repeatable BOOLEAN     NOT NULL DEFAULT false,
    -- A custom field's: who defined it first, and when (NULL for the platform's own).
    created_by UUID        REFERENCES registry.tenants(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_profile_fields_created_by ON registry.profile_fields (created_by, created_at);
-- One custom field per name and side: whoever names it first defines it for everyone.
CREATE UNIQUE INDEX uq_profile_fields_custom_label ON registry.profile_fields (party, lower(label_mn)) WHERE category = 'custom';

CREATE TABLE registry.profile_bundles (
    code           VARCHAR(32)  PRIMARY KEY,
    ordinal        INT          NOT NULL,
    label_mn       VARCHAR(120) NOT NULL,
    label_en       VARCHAR(120) NOT NULL,
    description_mn VARCHAR(300) NOT NULL,
    description_en VARCHAR(300) NOT NULL,
    fields         TEXT[]       NOT NULL
);

INSERT INTO registry.profile_fields (code, party, category, kind, source, sensitive, ordinal, label_mn, label_en, options) VALUES
 -- Хувь хүн: таних (e-ID)
 ('person.surname',              'person', 'identity',  'text',  'eid',     false, 10, 'Овог', 'Surname', '{}'),
 ('person.given_name',           'person', 'identity',  'text',  'eid',     false, 11, 'Нэр', 'Given name', '{}'),
 ('person.family_name',          'person', 'identity',  'text',  'eid',     false, 12, 'Ургийн овог', 'Family name', '{}'),
 ('person.name_latin',           'person', 'identity',  'text',  'eid',     false, 13, 'Нэр (латин)', 'Name (Latin)', '{}'),
 ('person.reg_number',           'person', 'identity',  'text',  'eid',     true,  14, 'Регистрийн дугаар', 'Register number', '{}'),
 ('person.birth_date',           'person', 'identity',  'date',  'eid',     true,  15, 'Төрсөн огноо', 'Date of birth', '{}'),
 ('person.gender',               'person', 'identity',  'text',  'eid',     false, 16, 'Хүйс', 'Gender', '{}'),
 ('person.civil_id',             'person', 'identity',  'text',  'eid',     true,  18, 'Иргэний бүртгэлийн дугаар', 'Civil registration number', '{}'),
 ('person.ge_id',                'person', 'identity',  'text',  'eid',     false, 19, 'Gerege ID', 'Gerege ID', '{}'),
 ('person.eid_certificate',      'person', 'identity',  'text',  'eid',     false, 20, 'e-ID гэрчилгээний дугаар', 'e-ID certificate number', '{}'),
 ('person.nationality',          'person', 'identity',  'text',  'self',    false, 17, 'Иргэншил', 'Citizenship', '{}'),
 -- Хувь хүн: холбоо барих
 ('person.phone',                'person', 'contact',   'phone', 'account', false, 20, 'Утас', 'Phone', '{}'),
 ('person.email',                'person', 'contact',   'email', 'account', false, 21, 'Имэйл', 'Email', '{}'),
 ('person.phone_alt',            'person', 'contact',   'phone', 'self',    false, 22, 'Нэмэлт утас', 'Other phone', '{}'),
 -- Хувь хүн: хаяг
 ('person.address.province',     'person', 'address',   'text',  'self',    false, 30, 'Аймаг, хот', 'Province or city', '{}'),
 ('person.address.district',     'person', 'address',   'text',  'self',    false, 31, 'Сум, дүүрэг', 'District', '{}'),
 ('person.address.khoroo',       'person', 'address',   'text',  'self',    false, 32, 'Баг, хороо', 'Khoroo', '{}'),
('person.address.admin_code',   'person', 'address',   'text',  'self',    false, 35, 'Засаг захиргааны код', 'Administrative unit code', '{}'),
 ('person.address.line',         'person', 'address',   'text',  'self',    false, 33, 'Гудамж, байр, тоот', 'Street and number', '{}'),
 ('person.address.postal_code',  'person', 'address',   'text',  'self',    false, 34, 'Шуудангийн код', 'Postal code', '{}'),
 -- Хувь хүн: ажил, боловсрол
 ('person.employer',             'person', 'work',      'text',  'self',    false, 40, 'Ажлын газар', 'Employer', '{}'),
 ('person.position',             'person', 'work',      'text',  'self',    false, 41, 'Албан тушаал', 'Position', '{}'),
 ('person.profession',           'person', 'work',      'text',  'self',    false, 42, 'Мэргэжил', 'Profession', '{}'),
 ('person.education.level',      'person', 'work',      'select','self',    false, 43, 'Боловсрол', 'Education', '{Бүрэн дунд,Тусгай мэргэжлийн,Бакалавр,Магистр,Доктор}'),
 ('person.education.institution','person', 'work',      'text',  'self',    false, 44, 'Төгссөн сургууль', 'School', '{}'),
 -- Хувь хүн: банк
 ('person.bank.name',            'person', 'bank',      'text',  'self',    false, 50, 'Банк', 'Bank', '{}'),
 ('person.bank.account',         'person', 'bank',      'text',  'self',    true,  51, 'Дансны дугаар', 'Account number', '{}'),
 ('person.bank.account_holder',  'person', 'bank',      'text',  'self',    false, 52, 'Данс эзэмшигч', 'Account holder', '{}'),
 -- Хувь хүн: яаралтай үед холбоо барих
 ('person.emergency.name',       'person', 'emergency', 'text',  'self',    false, 60, 'Холбоо барих хүн', 'Emergency contact', '{}'),
 ('person.emergency.relation',   'person', 'emergency', 'text',  'self',    false, 61, 'Хамаарал', 'Relationship', '{}'),
 ('person.emergency.phone',      'person', 'emergency', 'phone', 'self',    false, 62, 'Түүний утас', 'Their phone', '{}'),
 -- Байгууллага: таних
 ('org.name',                    'organisation', 'identity', 'text', 'org_profile', false, 10, 'Платформд харагдах нэр', 'Name on the platform', '{}'),
 ('org.legal_name',              'organisation', 'identity', 'text', 'eid',         false, 11, 'Албан ёсны нэр (улсын бүртгэлд)', 'Legal name (as registered)', '{}'),
 ('org.registration_number',     'organisation', 'identity', 'text', 'eid',         false, 12, 'Регистрийн дугаар', 'Registration number', '{}'),
 ('org.tax_number',              'organisation', 'identity', 'text', 'org_profile', false, 13, 'ТТД', 'Tax number', '{}'),
 ('org.legal_form',              'organisation', 'identity', 'select','self',       false, 14, 'Хэлбэр', 'Legal form', '{ХХК,ХК,ТӨХК,ТББ,Сан,Хоршоо,Төрийн байгууллага,Бусад}'),
 ('org.established_date',        'organisation', 'identity', 'date', 'self',        false, 15, 'Үүсгэн байгуулсан огноо', 'Established', '{}'),
 ('org.industry',                'organisation', 'identity', 'text', 'self',        false, 16, 'Үйл ажиллагааны чиглэл', 'Industry', '{}'),
 ('org.vat_payer',               'organisation', 'identity', 'select','self',       false, 17, 'НӨАТ төлөгч', 'VAT payer', '{Тийм,Үгүй}'),
 ('org.employee_count',          'organisation', 'identity', 'number','self',       false, 18, 'Ажилтны тоо', 'Employees', '{}'),
 -- Байгууллага: хаяг, холбоо барих («Байгууллагын профайл»)
 ('org.address.province',        'organisation', 'address', 'text',  'org_profile', false, 30, 'Аймаг, хот', 'Province or city', '{}'),
 ('org.address.district',        'organisation', 'address', 'text',  'org_profile', false, 31, 'Сум, дүүрэг', 'District', '{}'),
 ('org.address.khoroo',          'organisation', 'address', 'text',  'org_profile', false, 32, 'Баг, хороо', 'Khoroo', '{}'),
('org.address.admin_code',      'organisation', 'address', 'text',  'org_profile', false, 35, 'Засаг захиргааны код', 'Administrative unit code', '{}'),
 ('org.address.line',            'organisation', 'address', 'text',  'org_profile', false, 33, 'Гудамж, байр, тоот', 'Street and number', '{}'),
 ('org.address.postal_code',     'organisation', 'address', 'text',  'org_profile', false, 34, 'Шуудангийн код', 'Postal code', '{}'),
 ('org.phone',                   'organisation', 'contact', 'phone', 'org_profile', false, 20, 'Утас', 'Phone', '{}'),
 ('org.email',                   'organisation', 'contact', 'email', 'org_profile', false, 21, 'Имэйл', 'Email', '{}'),
 ('org.website',                 'organisation', 'contact', 'url',   'org_profile', false, 22, 'Вэб сайт', 'Website', '{}'),
('org.logo_url',                'organisation', 'contact', 'url',   'org_profile', false, 23, 'Лого (URL)', 'Logo (URL)', '{}'),
 -- Байгууллага: удирдлага, хариуцсан хүн
 ('org.director.name',           'organisation', 'representative', 'text',  'eid',  false, 40, 'Захирлын нэр', 'Director', '{}'),
 ('org.director.position',       'organisation', 'representative', 'text',  'eid',  false, 41, 'Захирлын албан тушаал', 'Director''s title', '{}'),
 ('org.director.reg_number',     'organisation', 'representative', 'text',  'eid',  true,  42, 'Захирлын регистр', 'Director''s register number', '{}'),
 ('org.director.phone',          'organisation', 'representative', 'phone', 'self', false, 43, 'Захирлын утас', 'Director''s phone', '{}'),
('org.signatories',             'organisation', 'signatories',    'textarea', 'eid',  false, 44, 'Төлөөлж гарын үсэг зурах эрхтэй', 'Authorised to sign', '{}'),
 ('org.contact_person.name',     'organisation', 'representative', 'text',  'self', false, 44, 'Хариуцсан ажилтан', 'Contact person', '{}'),
 ('org.contact_person.phone',    'organisation', 'representative', 'phone', 'self', false, 45, 'Хариуцсан ажилтны утас', 'Contact person''s phone', '{}'),
 ('org.contact_person.email',    'organisation', 'representative', 'email', 'self', false, 46, 'Хариуцсан ажилтны имэйл', 'Contact person''s email', '{}'),
 -- Байгууллага: банк
 ('org.bank.name',               'organisation', 'bank', 'text', 'self', false, 50, 'Банк', 'Bank', '{}'),
 ('org.bank.account',            'organisation', 'bank', 'text', 'self', true,  51, 'Дансны дугаар', 'Account number', '{}'),
 ('org.bank.iban',               'organisation', 'bank', 'text', 'self', true,  52, 'IBAN', 'IBAN', '{}'),
 ('org.bank.account_holder',     'organisation', 'bank', 'text', 'self', false, 53, 'Данс эзэмшигч', 'Account holder', '{}');

UPDATE registry.profile_fields SET repeatable = true
 WHERE source = 'self' AND category IN ('address', 'bank', 'work', 'emergency');

INSERT INTO registry.profile_bundles (code, ordinal, label_mn, label_en, description_mn, description_en, fields) VALUES
 ('contract', 1, 'Гэрээ байгуулах', 'Signing a contract',
  'Талуудын нэр, регистр, хаяг, удирдлага, данс', 'Parties'' names, registration, address, management, bank account',
  '{person.surname,person.given_name,person.reg_number,person.birth_date,person.address.province,person.address.district,person.address.khoroo,person.address.admin_code,person.address.line,person.phone,person.email,person.bank.name,person.bank.account,person.bank.account_holder,org.legal_name,org.registration_number,org.tax_number,org.legal_form,org.address.province,org.address.district,org.address.khoroo,org.address.admin_code,org.address.line,org.director.name,org.director.position,org.phone,org.email,org.bank.name,org.bank.account,org.bank.iban,org.bank.account_holder}'),
 ('official_letter', 2, 'Албан бичиг', 'Official letter',
  'Хаяглах нэр, хаяг, холбоо барих', 'Addressee name, address, contacts',
  '{person.surname,person.given_name,person.address.province,person.address.district,person.address.khoroo,person.address.admin_code,person.address.line,person.address.postal_code,person.phone,person.email,org.legal_name,org.director.name,org.director.position,org.address.province,org.address.district,org.address.khoroo,org.address.admin_code,org.address.line,org.address.postal_code,org.phone,org.email}'),
 ('membership', 3, 'Гишүүнчлэлийн бүртгэл', 'Membership registration',
  'Гишүүний бүртгэлд шаардлагатай мэдээлэл', 'What a membership register asks for',
  '{person.surname,person.given_name,person.family_name,person.reg_number,person.birth_date,person.gender,person.phone,person.email,person.address.province,person.address.district,person.address.line,person.employer,person.position,person.education.level,person.emergency.name,person.emergency.relation,person.emergency.phone,org.legal_name,org.registration_number,org.contact_person.name,org.contact_person.phone,org.contact_person.email}'),
 ('invoice', 4, 'Төлбөр, нэхэмжлэл', 'Payment and invoicing',
  'Нэхэмжлэх, төлбөр хийхэд хэрэгтэй', 'What an invoice or a payment needs',
  '{person.surname,person.given_name,person.reg_number,person.email,person.bank.name,person.bank.account,person.bank.account_holder,org.legal_name,org.registration_number,org.tax_number,org.vat_payer,org.address.line,org.email,org.bank.name,org.bank.account,org.bank.iban,org.bank.account_holder}'),
 ('contact', 5, 'Холбоо барих', 'Contacts',
  'Нэр, утас, имэйл', 'Name, phone, email',
  '{person.surname,person.given_name,person.phone,person.email,org.legal_name,org.phone,org.email,org.website,org.contact_person.name,org.contact_person.phone,org.contact_person.email}');

CREATE TABLE workspace.profile_values (
    tenant_id  UUID          NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    code       VARCHAR(64)   NOT NULL REFERENCES registry.profile_fields(code) ON DELETE CASCADE,
    -- 1 is the default, the one everything reads; 2–3 are alternatives (0 only mid-swap).
    entry      SMALLINT      NOT NULL DEFAULT 1 CHECK (entry BETWEEN 0 AND 3),
    value      VARCHAR(1000) NOT NULL CHECK (length(btrim(value)) > 0),
    updated_by UUID          REFERENCES registry.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, code, entry)
);
CREATE INDEX idx_profile_values_code ON workspace.profile_values (code);
CREATE INDEX idx_profile_values_updated_by ON workspace.profile_values (updated_by);

CREATE TABLE registry.profile_shares (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id UUID         NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    owner_id     UUID         NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    bundle       VARCHAR(32)  NOT NULL DEFAULT '',
    fields       TEXT[]       NOT NULL CHECK (cardinality(fields) BETWEEN 1 AND 100),
    purpose      VARCHAR(300) NOT NULL CHECK (length(btrim(purpose)) >= 3),
    status       VARCHAR(10)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined', 'revoked')),
    expires_at   TIMESTAMPTZ  NOT NULL,
    requested_by UUID         REFERENCES registry.users(id) ON DELETE SET NULL,
    decided_by   UUID         REFERENCES registry.users(id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    decided_at   TIMESTAMPTZ,
    CHECK (requester_id <> owner_id)
);
CREATE INDEX idx_profile_shares_requester ON registry.profile_shares (requester_id, created_at DESC);
CREATE INDEX idx_profile_shares_owner ON registry.profile_shares (owner_id, created_at DESC);
CREATE INDEX idx_profile_shares_requested_by ON registry.profile_shares (requested_by);
CREATE INDEX idx_profile_shares_decided_by ON registry.profile_shares (decided_by);

CREATE TABLE registry.profile_access_log (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    share_id    UUID        NOT NULL REFERENCES registry.profile_shares(id) ON DELETE CASCADE,
    reader_user UUID        REFERENCES registry.users(id) ON DELETE SET NULL,
    fields      INT         NOT NULL,
    at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_profile_access_log_share ON registry.profile_access_log (share_id, at DESC);
CREATE INDEX idx_profile_access_log_reader ON registry.profile_access_log (reader_user);

-- +goose StatementBegin
-- Сессийн хэрэглэгч p_tenant-ийн мэдээллийг удирдах уу: сессийн tenant, гэрийн эзэн эсвэл
-- байгууллагын идэвхтэй админ.
CREATE FUNCTION registry.manages_profile(p_tenant uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT p_tenant = NULLIF(current_setting('app.current_tenant', true), '')::uuid
       AND (EXISTS (SELECT 1 FROM registry.tenants t
                     WHERE t.id = p_tenant AND t.kind = 'personal'
                       AND t.owner_user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
            OR EXISTS (SELECT 1 FROM workspace.memberships m
                         JOIN workspace.membership_roles mr ON mr.membership_id = m.id
                         JOIN workspace.roles r ON r.id = mr.role_id AND r.tenant_id = m.tenant_id
                        WHERE m.tenant_id = p_tenant AND m.active AND r.code = 'admin' AND r.active
                          AND m.user_id = NULLIF(current_setting('app.current_user', true), '')::uuid))
$$;

-- Нэг талын бүх мэдээлэл, кодоор: e-ID, бүртгэл, «Байгууллагын профайл», өөрөө бөглөсөн.
-- Хэнд ч олгохгүй: доорх функцүүд л дуудна.
CREATE FUNCTION registry.profile_of(p_tenant uuid)
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH t AS (SELECT * FROM registry.tenants WHERE id = p_tenant),
    org AS (SELECT tp.* FROM t JOIN workspace.tenant_profiles tp ON tp.tenant_id = t.id WHERE t.kind = 'organisation'),
    u AS (SELECT u.* FROM t JOIN registry.users u ON u.id = t.owner_user_id WHERE t.kind = 'personal'),
    e AS (SELECT e.* FROM u JOIN registry.user_eid_identities e ON e.user_id = u.id ORDER BY e.linked_at DESC LIMIT 1),
    v (code, value, verified, source) AS (
        SELECT 'org.name', t.name::text, false, 'org_profile' FROM t WHERE t.kind = 'organisation'
        -- Founded through e-ID (person/found.go): the state register named the founder its director and
        -- gave the legal name and the register, so both are vouched for — as a person's e-ID fields are.
        UNION ALL SELECT 'org.legal_name', org.legal_name::text, t.founded_by IS NOT NULL AND NOT t.sandbox, 'eid' FROM org, t
        UNION ALL SELECT 'org.registration_number', org.registration_number::text, t.founded_by IS NOT NULL AND NOT t.sandbox, 'eid' FROM org, t
        UNION ALL SELECT 'org.signatories',
                         (SELECT string_agg(DISTINCT btrim(coalesce(i.claims->>'last_name', i.surname, '') || ' '
                                                           || coalesce(i.claims->>'first_name', i.given_name, ''))
                                                     || ' — ' || coalesce(NULLIF(r.role_label, ''), r.role), E'\n')
                            FROM registry.eid_representations r
                            JOIN LATERAL (SELECT * FROM registry.user_eid_identities x WHERE x.user_id = r.user_id
                                           ORDER BY x.linked_at DESC LIMIT 1) i ON true
                           WHERE r.register = btrim(org.registration_number) AND org.registration_number <> ''
                             AND (r.valid_from IS NULL OR r.valid_from <= now()) AND (r.valid_to IS NULL OR r.valid_to >= now())),
                         true, 'eid' FROM org
        UNION ALL SELECT 'org.tax_number', org.tax_number::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.province', org.province::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.district', org.district::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.khoroo', org.khoroo::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.line', org.address_line::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.postal_code', org.postal_code::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.admin_code', org.admin_unit_code::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.phone', org.phone::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.email', org.email::text,
                         EXISTS (SELECT 1 FROM workspace.email_verifications ev
                                  WHERE ev.tenant_id = org.tenant_id AND lower(ev.email) = lower(org.email) AND ev.status = 'VERIFIED'),
                         'org_profile' FROM org
        UNION ALL SELECT 'org.website', org.website::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.logo_url', org.logo_url::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'person.surname', coalesce(e.claims->>'last_name', e.surname)::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.given_name', coalesce(e.claims->>'first_name', e.given_name)::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.family_name', (e.claims->>'family_name')::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.name_latin',
                         btrim(coalesce(e.claims->>'first_name_en', '') || ' ' || coalesce(e.claims->>'last_name_en', '')), true, 'eid' FROM e
        UNION ALL SELECT 'person.reg_number', e.reg_number::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.birth_date', (e.claims->>'birth_date')::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.gender', CASE e.claims->>'gender' WHEN 'M' THEN 'Эрэгтэй' WHEN 'F' THEN 'Эмэгтэй' WHEN 'X' THEN 'Бусад' ELSE e.claims->>'gender' END, true, 'eid' FROM e
        UNION ALL SELECT 'person.civil_id', e.civil_id::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.ge_id', NULLIF(e.claims->>'ge_id', '0'), true, 'eid' FROM e
        UNION ALL SELECT 'person.eid_certificate', (e.claims->>'certificate_serial')::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.phone', coalesce(NULLIF(u.phone, ''), e.claims->>'phone')::text,
                         u.phone_verified_at IS NOT NULL OR (u.phone = '' AND coalesce(e.claims->>'phone', '') <> ''), 'account'
                    FROM u LEFT JOIN e ON true
        UNION ALL SELECT 'person.email', u.email::text,
                         EXISTS (SELECT 1 FROM workspace.email_verifications ev
                                  WHERE ev.user_id = u.id AND lower(ev.email) = lower(u.email) AND ev.status = 'VERIFIED'),
                         'account'
                    FROM u WHERE u.email NOT ILIKE '%@identity.invalid' AND u.email NOT ILIKE '%@gemail.com'
        -- Kept here; e-ID's when the field is (the director, filled only by set_director_from_eid).
        UNION ALL SELECT pv.code::text, pv.value::text, coalesce(f.source = 'eid', false), coalesce(f.source, 'self')::text
                    FROM workspace.profile_values pv LEFT JOIN registry.profile_fields f ON f.code = pv.code
                   WHERE pv.tenant_id = p_tenant AND pv.entry = 1
    )
    SELECT v.code, v.value, v.verified, v.source FROM v WHERE coalesce(btrim(v.value), '') <> ''
$$;

-- Сессийн ажлын орчны мэдээлэл (гэрийн эзэн, байгууллагын админ).
CREATE FUNCTION registry.my_profile()
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT p.* FROM registry.profile_of(NULLIF(current_setting('app.current_tenant', true), '')::uuid) p
     WHERE registry.manages_profile(NULLIF(current_setting('app.current_tenant', true), '')::uuid)
$$;

-- Сессийн хэрэглэгчийн өөрийн (гэрийнх нь) мэдээлэл, хаана ч байсан: маягт урьдчилан бөглөхөд.
CREATE FUNCTION registry.my_person_profile()
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT p.* FROM registry.tenants h, registry.profile_of(h.id) p
     WHERE h.kind = 'personal' AND h.owner_user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
$$;

-- Өөрөө бөглөх талбар бичих (хоосон бол устгана).
CREATE FUNCTION registry.set_profile_value(p_code text, p_value text, p_entry int) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    f    registry.profile_fields;
    v    text := btrim(coalesce(p_value, ''));
BEGIN
    IF NOT registry.manages_profile(here) THEN
        RAISE EXCEPTION 'set_profile_value: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO f FROM registry.profile_fields WHERE code = p_code;
    IF f.code IS NULL OR f.source <> 'self'
       OR f.party <> (SELECT CASE WHEN kind = 'personal' THEN 'person' ELSE 'organisation' END FROM registry.tenants WHERE id = here) THEN
        RAISE EXCEPTION 'set_profile_value: % is not filled in here', p_code USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF p_entry NOT BETWEEN 1 AND 3 OR (p_entry > 1 AND NOT f.repeatable) THEN
        RAISE EXCEPTION 'set_profile_value: % has one entry', p_code USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF v = '' THEN
        DELETE FROM workspace.profile_values WHERE tenant_id = here AND code = p_code AND entry = p_entry;
        RETURN;
    END IF;
    IF p_code = 'person.address.admin_code' AND v !~ '^([0-9]{2}){1,3}$' THEN
        RAISE EXCEPTION 'set_profile_value: an administrative unit code has 2, 4 or 6 digits' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF cardinality(f.options) > 0 AND NOT v = ANY (f.options) THEN
        RAISE EXCEPTION 'set_profile_value: not one of the options' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    INSERT INTO workspace.profile_values (tenant_id, code, entry, value, updated_by)
    VALUES (here, p_code, p_entry, v, NULLIF(current_setting('app.current_user', true), '')::uuid)
    ON CONFLICT (tenant_id, code, entry) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now();
END
$$;

-- Нэмэлт талбар үүсгэх, эсвэл ижил нэртэйг нь олох. Кодыг буцаана; шинэ эсэхийг ч.
CREATE FUNCTION registry.define_profile_field(p_label text, p_kind text, p_options text[])
    RETURNS TABLE (code text, created boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    here  uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    label text := btrim(regexp_replace(coalesce(p_label, ''), '\s+', ' ', 'g'));
    side  text;
    found text;
    opts  text[] := ARRAY(SELECT DISTINCT btrim(o) FROM unnest(coalesce(p_options, '{}')) o WHERE btrim(o) <> '');
BEGIN
    IF NOT registry.manages_profile(here) THEN
        RAISE EXCEPTION 'define_profile_field: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF char_length(label) NOT BETWEEN 2 AND 60 OR p_kind NOT IN ('text', 'date', 'email', 'phone', 'number', 'select', 'textarea', 'url')
       OR (p_kind = 'select' AND cardinality(opts) NOT BETWEEN 2 AND 20) THEN
        RAISE EXCEPTION 'define_profile_field: a name of 2–60 characters, a known kind, a list of 2–20 options'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;
    SELECT CASE WHEN t.kind = 'personal' THEN 'person' ELSE 'organisation' END INTO side FROM registry.tenants t WHERE t.id = here;
    PERFORM pg_advisory_xact_lock(hashtextextended(side || lower(label), 0));
    SELECT f.code INTO found FROM registry.profile_fields f
     WHERE f.category = 'custom' AND f.party = side AND lower(f.label_mn) = lower(label);
    IF found IS NOT NULL THEN
        RETURN QUERY SELECT found, false;
        RETURN;
    END IF;
    -- ponytail: two definitions racing at 29 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.profile_fields f WHERE f.created_by = here AND f.created_at > now() - interval '1 day') >= 30 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;
    found := 'custom.' || substr(md5(gen_random_uuid()::text), 1, 8);
    INSERT INTO registry.profile_fields (code, party, category, kind, source, ordinal, label_mn, label_en, options, created_by)
    VALUES (found, side, 'custom', p_kind, 'self', 100, label, label, CASE WHEN p_kind = 'select' THEN opts ELSE '{}' END, here);
    RETURN QUERY SELECT found, true;
END
$$;

-- Сессийн ажлын орчны өөрөө бөглөсөн бүх хувилбар (засах дэлгэцэнд).
CREATE FUNCTION registry.my_profile_entries()
    RETURNS TABLE (code text, entry int, value text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT pv.code::text, pv.entry::int, pv.value::text FROM workspace.profile_values pv
     WHERE pv.tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
       AND registry.manages_profile(pv.tenant_id)
     ORDER BY pv.code, pv.entry
$$;

-- Ангиллын p_entry хувилбарыг үндсэн (1) болгоно: хоёрын дугаарыг солино.
CREATE FUNCTION registry.make_profile_default(p_category text, p_entry int) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
BEGIN
    IF NOT registry.manages_profile(here) THEN
        RAISE EXCEPTION 'make_profile_default: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF p_entry NOT BETWEEN 2 AND 3 THEN
        RAISE EXCEPTION 'make_profile_default: entry 2 or 3' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE workspace.profile_values SET entry = 0
     WHERE tenant_id = here AND entry = p_entry
       AND code IN (SELECT f.code FROM registry.profile_fields f WHERE f.category = p_category AND f.repeatable);
    UPDATE workspace.profile_values SET entry = p_entry
     WHERE tenant_id = here AND entry = 1
       AND code IN (SELECT f.code FROM registry.profile_fields f WHERE f.category = p_category AND f.repeatable);
    UPDATE workspace.profile_values SET entry = 1
     WHERE tenant_id = here AND entry = 0;
END
$$;

-- Ангиллын нэг хувилбарыг устгаад үлдсэнийг 1-ээс дараалуулна (үндсэн устгавал дараагийнх нь үндсэн).
CREATE FUNCTION registry.remove_profile_entry(p_category text, p_entry int) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
BEGIN
    IF NOT registry.manages_profile(here) THEN
        RAISE EXCEPTION 'remove_profile_entry: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    DELETE FROM workspace.profile_values
     WHERE tenant_id = here AND entry = p_entry
       AND code IN (SELECT f.code FROM registry.profile_fields f WHERE f.category = p_category AND f.repeatable);
    -- Close the gap: 2→1 or 3→2 (each step frees the number the next one takes).
    FOR n IN p_entry + 1 .. 3 LOOP
        UPDATE workspace.profile_values SET entry = n - 1
         WHERE tenant_id = here AND entry = n
           AND code IN (SELECT f.code FROM registry.profile_fields f WHERE f.category = p_category AND f.repeatable);
    END LOOP;
END
$$;

-- Түншээсээ мэдээлэл хүсэх: багцаар эсвэл талбараар, зорилготой, хугацаатай.
CREATE FUNCTION registry.request_profile_share(p_owner uuid, p_bundle text, p_fields text[], p_purpose text, p_days int)
    RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me     uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    mine   uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    owner_kind text;
    wanted text[];
    id     uuid;
BEGIN
    IF me IS NULL OR mine IS NULL OR NOT registry.acts_for_partner(mine, 'partners.manage') THEN
        RAISE EXCEPTION 'request_profile_share: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT registry.are_partners(mine, p_owner) THEN
        RAISE EXCEPTION 'request_profile_share: ask a partner' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT CASE WHEN t.kind = 'personal' THEN 'person' ELSE 'organisation' END INTO owner_kind FROM registry.tenants t WHERE t.id = p_owner;
    -- The bundle's and the named fields, those that are the owner's kind, in the catalogue's order.
    SELECT array_agg(f.code ORDER BY f.category, f.ordinal) INTO wanted
      FROM registry.profile_fields f
     WHERE f.party = owner_kind
       AND (f.code = ANY (coalesce(p_fields, '{}'))
            OR f.code = ANY (coalesce((SELECT b.fields FROM registry.profile_bundles b WHERE b.code = p_bundle), '{}')));
    IF coalesce(cardinality(wanted), 0) = 0 THEN
        RAISE EXCEPTION 'request_profile_share: name what you need' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    -- ponytail: two requests racing at 19 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.profile_shares
         WHERE requester_id = mine AND created_at > now() - interval '1 hour') >= 20 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;
    INSERT INTO registry.profile_shares (requester_id, owner_id, bundle, fields, purpose, expires_at, requested_by)
    VALUES (mine, p_owner, coalesce(p_bundle, ''), wanted, btrim(coalesce(p_purpose, '')),
            now() + make_interval(days => least(greatest(coalesce(p_days, 90), 1), 365)), me)
    RETURNING profile_shares.id INTO id;
    RETURN id;
END
$$;

-- Эзэн нь хүсэлтэд хариулна.
CREATE FUNCTION registry.respond_profile_share(p_id uuid, p_accept boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL OR NOT registry.manages_profile(s.owner_id) THEN
        RAISE EXCEPTION 'respond_profile_share: no such request here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status <> 'pending' THEN
        RAISE EXCEPTION 'respond_profile_share: already answered' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF p_accept AND NOT registry.are_partners(s.requester_id, s.owner_id) THEN
        RAISE EXCEPTION 'respond_profile_share: no longer partners' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.profile_shares
       SET status = CASE WHEN p_accept THEN 'approved' ELSE 'declined' END,
           decided_by = NULLIF(current_setting('app.current_user', true), '')::uuid, decided_at = now()
     WHERE id = p_id;
END
$$;

-- Эзэн нь цуцална, эсвэл хүсэгч хүлээгдэж буйгаа буцаана.
CREATE FUNCTION registry.end_profile_share(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL OR NOT (registry.manages_profile(s.owner_id)
                            OR (s.status = 'pending' AND registry.acts_for_partner(s.requester_id, 'partners.manage'))) THEN
        RAISE EXCEPTION 'end_profile_share: no such share here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status NOT IN ('pending', 'approved') THEN
        RAISE EXCEPTION 'end_profile_share: already over' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.profile_shares SET status = 'revoked', decided_at = coalesce(decided_at, now()) WHERE id = p_id;
END
$$;

-- Сессийн ажлын орчны хуваалцсан, хүссэн мэдээлэл: хоёр чиглэлд.
CREATE FUNCTION registry.my_profile_shares()
    RETURNS TABLE (id uuid, incoming boolean, party_id uuid, party_name text, party_kind text, bundle text, fields text[],
                   purpose text, status text, expires_at timestamptz, created_at timestamptz, decided_at timestamptz, reads bigint)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid AS t)
    SELECT s.id, s.owner_id = me.t, o.id, o.name::text, o.kind::text, s.bundle::text, s.fields, s.purpose::text,
           CASE WHEN s.status = 'approved' AND s.expires_at <= now() THEN 'expired' ELSE s.status::text END,
           s.expires_at, s.created_at, s.decided_at,
           (SELECT count(*) FROM registry.profile_access_log l WHERE l.share_id = s.id)
      FROM registry.profile_shares s CROSS JOIN me
      JOIN registry.tenants o ON o.id = CASE WHEN s.owner_id = me.t THEN s.requester_id ELSE s.owner_id END
     WHERE (s.owner_id = me.t AND registry.manages_profile(me.t))
        OR (s.requester_id = me.t AND registry.acts_for_partner(me.t, 'partners.read'))
     ORDER BY s.created_at DESC
     LIMIT 500
$$;

-- Хүсэгч зөвшөөрөгдсөн мэдээллийг уншина (одоогийн утга); уншилт бүр бүртгэгдэнэ.
CREATE FUNCTION registry.shared_profile(p_id uuid)
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
    n int;
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE profile_shares.id = p_id;
    IF s.id IS NULL OR NOT registry.acts_for_partner(s.requester_id, 'partners.read') THEN
        RAISE EXCEPTION 'shared_profile: no such share here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status <> 'approved' OR s.expires_at <= now() OR NOT registry.are_partners(s.requester_id, s.owner_id) THEN
        RAISE EXCEPTION 'shared_profile: not shared now' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY SELECT p.code, p.value, p.verified, p.source FROM registry.profile_of(s.owner_id) p WHERE p.code = ANY (s.fields);
    GET DIAGNOSTICS n = ROW_COUNT;
    INSERT INTO registry.profile_access_log (share_id, reader_user, fields)
    VALUES (p_id, NULLIF(current_setting('app.current_user', true), '')::uuid, n);
END
$$;

-- Эзэн нь нэг хуваалцлын уншилтыг харна: хэн, хэзээ, хэдэн талбар.
CREATE FUNCTION registry.profile_share_log(p_id uuid)
    RETURNS TABLE (reader_name text, fields int, at timestamptz)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT coalesce(u.name, '')::text, l.fields, l.at
      FROM registry.profile_access_log l
      JOIN registry.profile_shares s ON s.id = l.share_id
      LEFT JOIN registry.users u ON u.id = l.reader_user
     WHERE l.share_id = p_id AND registry.manages_profile(s.owner_id)
     ORDER BY l.at DESC
     LIMIT 200
$$;

-- Хэнд мэдэгдэх вэ: хүсэлт — эзний талын шийдвэр гаргагчид (гэрийн эзэн, байгууллагын админ);
-- хариу — хүсэгч талын partners.manage эзэмшигчид. Тус бүр өөрийн ажлын орчинтой.
CREATE FUNCTION registry.profile_share_recipients(p_id uuid)
    RETURNS TABLE (user_id uuid, workspace_id uuid)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH s AS (
        SELECT s.*, NULLIF(current_setting('app.current_tenant', true), '')::uuid = s.requester_id AS asked
          FROM registry.profile_shares s
         WHERE s.id = p_id
           AND NULLIF(current_setting('app.current_tenant', true), '')::uuid IN (s.requester_id, s.owner_id)
    ), other AS (SELECT CASE WHEN s.asked THEN s.owner_id ELSE s.requester_id END AS t, s.asked FROM s)
    SELECT t.owner_user_id, t.id FROM other JOIN registry.tenants t ON t.id = other.t AND t.kind = 'personal'
    UNION
    SELECT m.user_id, m.tenant_id FROM other
      JOIN workspace.memberships m ON m.tenant_id = other.t AND m.active
      JOIN workspace.membership_roles mr ON mr.membership_id = m.id
      JOIN workspace.roles r ON r.id = mr.role_id AND r.tenant_id = m.tenant_id AND r.active
     WHERE r.code = 'admin'
        OR (NOT other.asked AND EXISTS (SELECT 1 FROM workspace.role_permissions rp
                                          JOIN registry.permissions pm ON pm.id = rp.permission_id
                                         WHERE rp.role_id = r.id AND pm.code = 'partners.manage'))
$$;
-- +goose StatementEnd

-- Захирлын мэдээллийг дуудагчийн өөрийн e-ID-ээс бөглөнө: байгууллага нээх үед (person/found.go — e-ID
-- түүнийг улсын бүртгэлд захирал гэж хэлсэн) ба «e-ID-ээр шинэчлэх» үед (шинэ захирал e-ID-ээрээ
-- нотолсны дараа, person/found.go). Нэр, албан тушаал, регистр нь `eid` — гараар засаж, устгахгүй, зөвхөн e-ID-ээр
-- шинэчлэгдэнэ; утас нь гараар засагдана.
-- +goose StatementBegin
CREATE FUNCTION registry.set_director_from_eid(p_tenant uuid, p_position text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    e  registry.user_eid_identities;
    u  registry.users;
BEGIN
    IF me IS NULL OR NOT EXISTS (SELECT 1 FROM registry.tenants t
                                  WHERE t.id = p_tenant AND t.kind = 'organisation'
                                    AND (t.founded_by = me OR registry.manages_profile(p_tenant))) THEN
        RAISE EXCEPTION 'set_director_from_eid: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO e FROM registry.user_eid_identities WHERE user_id = me ORDER BY linked_at DESC LIMIT 1;
    IF e.user_id IS NULL THEN
        RAISE EXCEPTION 'set_director_from_eid: no e-ID' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    SELECT * INTO u FROM registry.users WHERE id = me;
    INSERT INTO workspace.profile_values (tenant_id, code, entry, value, updated_by)
    SELECT p_tenant, v.code, 1, v.value, me
      FROM (VALUES
              ('org.director.name', btrim(coalesce(e.claims->>'last_name', e.surname, '') || ' ' || coalesce(e.claims->>'first_name', e.given_name, ''))),
              ('org.director.position', btrim(coalesce(p_position, ''))),
              ('org.director.reg_number', btrim(coalesce(e.reg_number, ''))),
              ('org.director.phone', btrim(coalesce(NULLIF(u.phone, ''), e.claims->>'phone', '')))
           ) AS v (code, value)
     WHERE v.value <> ''
    ON CONFLICT (tenant_id, code, entry) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now();
END
$$;
-- +goose StatementEnd

-- Хүн бүрийн e-ID-ийн төлөөлөл (аль байгууллагыг, ямар үүргээр төлөөлөх): тэр хүний төлөөллийг e-ID-ээс
-- уншсан бүрт (байгууллага нээх, профайлын e-ID карт, «e-ID-ээс шинэчлэх») өөрөө бичнэ
-- (`record_my_representations`). Байгууллагын «Төлөөлж гарын үсэг зурах эрхтэй» нь эндээс бодогдоно —
-- гараар бөглөхгүй, зөвхөн платформд e-ID-ээр бүртгэлтэй хүн орно.
-- +goose StatementBegin
CREATE FUNCTION registry.record_my_representations(p_reps jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
BEGIN
    IF me IS NULL THEN
        RAISE EXCEPTION 'record_my_representations: no person' USING ERRCODE = 'insufficient_privilege';
    END IF;
    DELETE FROM registry.eid_representations WHERE user_id = me;
    INSERT INTO registry.eid_representations (user_id, register, role, role_label, right_type, source, valid_from, valid_to)
    SELECT DISTINCT ON (btrim(r->>'register'), coalesce(r->>'role', ''))
           me, btrim(r->>'register'), coalesce(r->>'role', ''), coalesce(r->>'role_label', ''),
           coalesce(r->>'right_type', ''), coalesce(r->>'source', ''),
           NULLIF(r->>'valid_from', '')::timestamptz, NULLIF(r->>'valid_to', '')::timestamptz
      FROM jsonb_array_elements(coalesce(p_reps, '[]'::jsonb)) r
     WHERE coalesce(btrim(r->>'register'), '') <> '';
END
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.manages_profile(uuid), registry.profile_of(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.my_profile(), registry.my_person_profile(), registry.set_profile_value(text, text, int),
    registry.my_profile_entries(), registry.make_profile_default(text, int), registry.remove_profile_entry(text, int),
    registry.define_profile_field(text, text, text[]),
    registry.request_profile_share(uuid, text, text[], text, int), registry.respond_profile_share(uuid, boolean),
    registry.end_profile_share(uuid), registry.my_profile_shares(), registry.shared_profile(uuid),
    registry.profile_share_log(uuid), registry.profile_share_recipients(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.my_profile(), registry.my_person_profile(), registry.set_profile_value(text, text, int),
    registry.my_profile_entries(), registry.make_profile_default(text, int), registry.remove_profile_entry(text, int),
    registry.define_profile_field(text, text, text[]),
    registry.request_profile_share(uuid, text, text[], text, int), registry.respond_profile_share(uuid, boolean),
    registry.end_profile_share(uuid), registry.my_profile_shares(), registry.shared_profile(uuid),
    registry.profile_share_log(uuid), registry.profile_share_recipients(uuid)
    TO gerege_nexus_api, gerege_nexus_tenant;
REVOKE ALL ON FUNCTION registry.set_director_from_eid(uuid, text), registry.record_my_representations(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.set_director_from_eid(uuid, text), registry.record_my_representations(jsonb) TO gerege_nexus_api, gerege_nexus_tenant;

-- Толь, багц нь нийтийнх (уншина л). Утга, хуваалцалт, бүртгэл нь зөвхөн дээрх функцээр.
GRANT SELECT ON registry.profile_fields, registry.profile_bundles TO gerege_nexus_api, gerege_nexus_tenant;

ALTER TABLE workspace.profile_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace.profile_values FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON workspace.profile_values TO gerege_nexus_tenant
    USING (tenant_id = ANY (COALESCE(NULLIF(current_setting('app.allowed_tenants', true), '')::uuid[],
                                     ARRAY[NULLIF(current_setting('app.current_tenant', true), '')::uuid])))
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);
CREATE POLICY platform_path ON workspace.profile_values TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT ON workspace.profile_values TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON workspace.profile_values TO gerege_nexus_api;

ALTER TABLE registry.profile_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.profile_shares FORCE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.profile_shares TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.profile_shares TO gerege_nexus_api;

ALTER TABLE registry.profile_access_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.profile_access_log FORCE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.profile_access_log TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.profile_access_log TO gerege_nexus_api;

-- +goose Down
DROP FUNCTION registry.profile_share_recipients(uuid);
DROP FUNCTION registry.profile_share_log(uuid);
DROP FUNCTION registry.shared_profile(uuid);
DROP FUNCTION registry.my_profile_shares();
DROP FUNCTION registry.end_profile_share(uuid);
DROP FUNCTION registry.respond_profile_share(uuid, boolean);
DROP FUNCTION registry.request_profile_share(uuid, text, text[], text, int);
DROP FUNCTION registry.define_profile_field(text, text, text[]);
DROP FUNCTION registry.remove_profile_entry(text, int);
DROP FUNCTION registry.make_profile_default(text, int);
DROP FUNCTION registry.my_profile_entries();
DROP FUNCTION IF EXISTS registry.record_my_representations(jsonb);
DROP FUNCTION IF EXISTS registry.set_director_from_eid(uuid, text);
DROP FUNCTION registry.set_profile_value(text, text, int);
DROP FUNCTION registry.my_person_profile();
DROP FUNCTION registry.my_profile();
DROP FUNCTION registry.profile_of(uuid);
DROP FUNCTION registry.manages_profile(uuid);
DROP TABLE registry.profile_access_log;
DROP TABLE registry.profile_shares;
DROP TABLE workspace.profile_values;
DROP TABLE registry.profile_bundles;
DROP TABLE registry.profile_fields;
DROP TABLE IF EXISTS registry.eid_representations;
ALTER TABLE workspace.tenant_profiles DROP COLUMN IF EXISTS admin_unit_code;
