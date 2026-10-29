-- Аудитын гинжийн сүүлийг олох unique индекс, бичилтийг зогсоохгүйгээр.
--
-- 00117-д байсан. Энгийн CREATE INDEX нь workspace.audit_events дээр SHARE
-- lock авч, бүх хүснэгтийг уншиж дуусах хүртэл audit.Record бүрийг (мөн
-- impersonation-ий транзакцийг) хүлээлгэдэг. CONCURRENTLY нь бичилтийг
-- хаахгүй ч транзакц дотор ажиллахгүй тул энэ файл NO TRANSACTION.
--
-- Индекс нь хоёр үүрэгтэй: trigger сүүлийн мөрийг хурдан олох, ба ижил
-- (tenant_id, chain_seq)-тэй хоёр мөр салаалсан гинж үүсгэхээс хамгаалах
-- сүүлчийн хаалт. Дарааллыг advisory lock баталдаг тул энэ индекс үүсэхээс
-- өмнөх INSERT-үүд ч зөв.
--
-- CONCURRENTLY тасалдвал INVALID индекс үлдэнэ; IF NOT EXISTS түүнийг
-- «байна» гэж алгасна. Тэр тохиолдолд: DROP INDEX CONCURRENTLY
-- workspace.idx_audit_events_chain; дараа нь migrate дахин.

-- +goose NO TRANSACTION

-- +goose Up
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_events_chain
    ON workspace.audit_events (tenant_id, chain_seq) NULLS NOT DISTINCT
    WHERE chain_seq IS NOT NULL;

-- 00117-ийн NOT VALID CHECK-үүдийг баталгаажуулна. VALIDATE нь SHARE UPDATE
-- EXCLUSIVE lock авдаг — бичилт, уншилтыг хаахгүй. NO TRANSACTION файлд
-- statement бүр тусдаа ажилладаг тул энд байж болно. Хоёр дахь удаа ажиллавал
-- аль хэдийн баталгаажсан constraint дээр юу ч хийхгүй.
ALTER TABLE workspace.audit_events VALIDATE CONSTRAINT audit_events_hash_is_sha256;
ALTER TABLE workspace.audit_events VALIDATE CONSTRAINT audit_events_prev_hash_is_sha256;

-- +goose Down
-- Баталгаажуулалтыг буцаах зүйл байхгүй: constraint-ууд 00117-ийн Down-д устна.
DROP INDEX CONCURRENTLY IF EXISTS workspace.idx_audit_events_chain;
