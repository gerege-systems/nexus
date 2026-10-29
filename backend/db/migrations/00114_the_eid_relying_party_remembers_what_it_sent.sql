-- eID-ийн relying party (kernel/eidrp) session бүрд юу илгээснээ хадгална:
-- rpChallenge, өөрийн нэр, interactions мөр, callback URL, санал болгосон
-- flowType-ууд, хүссэн гэрчилгээний түвшин. Зөвшөөрөгдсөн хариуны гарын үсгийг
-- (ACSP_V2) яг эдгээрээр дахин угсарч шалгадаг (kernel/eidrp/verify.go).
--
-- Өмнө нь процессын санах ойд байсан: deploy-ийн restart хийхэд утсан дээрээ
-- зөвшөөрч буй иргэний бичлэг алдагдаж, enforce горимд тэр нэвтрэлт 502 авдаг,
-- хоёр дахь instance дээр poll буувал мөн адил. Хүснэгт болсноор poll аль
-- процесс дээр буусан ч шалгана.
--
-- Нууц агуулахгүй (challenge нь санамсаргүй, бусад нь энэ платформын өөрийн
-- утга), 15 минутын дараа хүчингүй; хугацаа дууссаныг binding sweep-тэй хамт
-- цэвэрлэнэ. Registry-д, хүснэгт өөрөө ямар ч ролийн grant-гүй.
--
-- Гэхдээ бичлэгийг зөвхөн session-гүй зам (иргэн нэвтэрч байна) хандахгүй:
-- нэвтэрсэн иргэн профайл дээрээ eID холбох нь dbguard-аар gerege_nexus_tenant,
-- операторын консолын eID холболт gerege_nexus_operator ролд ажиллана. Тиймээс
-- хүснэгтэд grant нээхийн оронд нэрлэсэн хоёр SECURITY DEFINER функц — put, get —
-- ба зөвхөн тэдгээрийг EXECUTE хийх эрх.
--
-- Дугаар: 00113 зориуд алгасагдсан — eid-mongolia-mn distribution-ий core/
-- дотор залгасан CA консолын миграц тэр дугаартай
-- (00113_the_ca_console_starts_installed.sql). numbering_test.go-д бүртгэлтэй.

-- +goose Up
CREATE TABLE IF NOT EXISTS registry.eid_rp_pending (
    session_id VARCHAR(64) PRIMARY KEY,
    record     JSONB       NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eid_rp_pending_expiry
    ON registry.eid_rp_pending (expires_at);

-- +goose StatementBegin
CREATE FUNCTION registry.eid_rp_pending_put(p_session varchar(64), p_record jsonb, p_expires timestamptz)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $fn$
    INSERT INTO registry.eid_rp_pending (session_id, record, expires_at)
    VALUES (p_session, p_record, p_expires)
    ON CONFLICT (session_id) DO UPDATE SET record = EXCLUDED.record, expires_at = EXCLUDED.expires_at
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE FUNCTION registry.eid_rp_pending_get(p_session varchar(64))
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $fn$
    SELECT record FROM registry.eid_rp_pending WHERE session_id = p_session AND expires_at > now()
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.eid_rp_pending_put(varchar, jsonb, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.eid_rp_pending_get(varchar) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.eid_rp_pending_put(varchar, jsonb, timestamptz) TO gerege_nexus_tenant, gerege_nexus_operator;
GRANT EXECUTE ON FUNCTION registry.eid_rp_pending_get(varchar) TO gerege_nexus_tenant, gerege_nexus_operator;

-- +goose Down
DROP FUNCTION IF EXISTS registry.eid_rp_pending_get(varchar);
DROP FUNCTION IF EXISTS registry.eid_rp_pending_put(varchar, jsonb, timestamptz);
DROP TABLE IF EXISTS registry.eid_rp_pending;
