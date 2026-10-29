-- Гарын үсэг зурах баримт өөрийн state-д багтана.
--
-- `registry.eid_sign_state.value` нь eID-ийн гарын үсгийн ёслолын туршид
-- (internal/kernel/eidsign) зурах PDF-ийг base64-ээр хадгалдаг. 00103 бүх текст
-- баганад урт өгөхдөө үүнийг `varchar(8192)` болгосон — PEM-ийн хэмжээ. Тэр
-- өдрөөс хойш ~6 KB-аас том бодит PDF бүр ёслол эхлэх үед state бичих алхам
-- дээр унадаг байв (prod-д 2026-09-30-нд `varchar(8192)`, мөр 0 гэж баталсан).
--
-- Хэрэгтэй урт: eID-ээр зурах PDF 10 MiB хүртэл (eidsign maxPDFBytes — CA-ийн
-- stamp endpoint үүнээс илүү уншдаггүй) → base64 ≈ 13 981 016 тэмдэгт + JSON
-- (digest, нэр, гарын үсгийн объект, гэрчилгээ) ≈ 14.1M. Энэ нь varchar-ийн
-- дээд хязгаар 10 485 760-аас их тул `varchar(n)` боломжгүй: багана `text`
-- болж, урт нь нэртэй CHECK-д (16 MiB байт) бичигдэнэ. schema_hygiene_test.go-
-- ийн columnsThatAreDeliberatelyText-д шалтгаантай нь нэмсэн.
--
-- Down: `varchar(8192)` руу буцаахад тэр уртаас давсан мөр байвал ALTER унана —
-- зориудаар. Мөрүүд нь 30 минутын TTL-тэй, явагдаж буй ёслолууд; тэднийг
-- чимээгүй устгахын оронд sweep/TTL-ийг хүлээгээд дахин ажиллуулна.

-- +goose Up
ALTER TABLE registry.eid_sign_state ALTER COLUMN value TYPE text;
ALTER TABLE registry.eid_sign_state
    ADD CONSTRAINT eid_sign_state_value_size CHECK (octet_length(value) <= 16777216);

-- +goose Down
ALTER TABLE registry.eid_sign_state DROP CONSTRAINT IF EXISTS eid_sign_state_value_size;
ALTER TABLE registry.eid_sign_state ALTER COLUMN value TYPE varchar(8192);
