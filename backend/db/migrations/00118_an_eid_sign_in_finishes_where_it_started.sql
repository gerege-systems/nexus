-- eID-ийн session-ийг эхлүүлсэн клиент л дуусгана, тэр нь ганц удаа.
--
-- session_id нь нууц биш: QR код дотор (`sessionId=…&vc=…`) дэлгэц дээр ил
-- харагддаг, callback холбоосонд явдаг. Өмнө нь /auth/eid/poll (мөн
-- /auth/bind/eid/poll, /profile/identities/eid, консолын /session/eid ба
-- /me/eid) session_id-г л шаардсан тул дэлгэц харсан хэн ч иргэнийг утсан
-- дээрээ зөвшөөрмөгц түүний session cookie-г авч чадна; хөтөч биш клиент
-- (Sec-Fetch-Site-гүй curl) cookie-ийн шалгалтаас бүрэн чөлөөлөгдөж байв.
-- COMPLETE болсон session-ийг дахин poll хийж дахин session авах боломжтой байв.
--
-- Эхлүүлэх үед клиентэд санамсаргүй flow token өгнө (хөтөчид HttpOnly cookie,
-- native клиентэд хариуны `flow_token`); энд зөвхөн sha256-ийн hex хадгална.
-- COMPLETE-ийн дараа session олгох бүр `eid_flow_consume`-ээр тэр мөрийг
-- атомаар «зарцуулна»: token таарахгүй бол 'unbound', аль хэдийн зарцуулсан
-- бол 'spent'. registry.eid_rp_pending (00114)-ээс тусдаа: тэр бичлэгийг
-- хоёр tab хоёулаа verify хийхийн тулд зориуд устгадаггүй (c568142d), mock
-- горимд огт бичигддэггүй; энэ хүснэгт нь «хэн дуусгах эрхтэй» гэдгийг л барина.
--
-- Хүснэгт grant-гүй, 00114-ийн адил: tenant (профайлд eID холбох) ба operator
-- (консолын eID) ролиуд зөвхөн хоёр SECURITY DEFINER функцээр хүрнэ.
-- Нэвтрээгүй зам (login role) нь функцийг эзэмшигчийн эрхээр дуудна.

-- +goose Up
CREATE TABLE IF NOT EXISTS registry.eid_flows (
    session_id  VARCHAR(64) PRIMARY KEY,
    token_hash  VARCHAR(64) NOT NULL,
    consumed_at TIMESTAMPTZ,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eid_flows_expiry ON registry.eid_flows (expires_at);

-- Эхний бичлэг ялна: CA-ийн session_id давтагддаггүй тул мөргөлдөөн нь
-- хэн нэгэн бусдын session-д token тавих оролдлого л байж болно — хуучныг нь
-- хэзээ ч солихгүй, false буцаана.
-- +goose StatementBegin
CREATE FUNCTION registry.eid_flow_open(p_session varchar(64), p_token_hash varchar(64), p_expires timestamptz)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $fn$
BEGIN
    INSERT INTO registry.eid_flows (session_id, token_hash, expires_at)
    VALUES (p_session, p_token_hash, p_expires)
    ON CONFLICT (session_id) DO NOTHING;
    RETURN FOUND;
END
$fn$;
-- +goose StatementEnd

-- 'ok' — энэ дуудлага зарцуулсан; 'spent' — token таарсан ч өмнө нь
-- зарцуулагдсан; 'unbound' — token таарахгүй, мөр байхгүй эсвэл хугацаа дууссан.
-- +goose StatementBegin
CREATE FUNCTION registry.eid_flow_consume(p_session varchar(64), p_token_hash varchar(64))
RETURNS varchar(16)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $fn$
BEGIN
    UPDATE registry.eid_flows SET consumed_at = clock_timestamp()
     WHERE session_id = p_session AND token_hash = p_token_hash
       AND consumed_at IS NULL AND expires_at > clock_timestamp();
    IF FOUND THEN
        RETURN 'ok';
    END IF;
    IF EXISTS (SELECT 1 FROM registry.eid_flows
                WHERE session_id = p_session AND token_hash = p_token_hash
                  AND consumed_at IS NOT NULL) THEN
        RETURN 'spent';
    END IF;
    RETURN 'unbound';
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.eid_flow_open(varchar, varchar, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.eid_flow_consume(varchar, varchar) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.eid_flow_open(varchar, varchar, timestamptz) TO gerege_nexus_tenant, gerege_nexus_operator;
GRANT EXECUTE ON FUNCTION registry.eid_flow_consume(varchar, varchar) TO gerege_nexus_tenant, gerege_nexus_operator;

-- Зарцуулсан flow-г буцааж нээнэ: COMPLETE-ийн дараа хэрэглэгч эсвэл session
-- үүсгэх нь түр зуурын DB алдаагаар унавал иргэний зөвшөөрөл шатахгүй. Зөвхөн
-- token таарсан, хугацаа нь дуусаагүй, зарцуулагдсан мөрийг.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.eid_flow_reopen(p_session varchar(64), p_token_hash varchar(64))
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $fn$
BEGIN
    UPDATE registry.eid_flows SET consumed_at = NULL
     WHERE session_id = p_session AND token_hash = p_token_hash
       AND consumed_at IS NOT NULL AND expires_at > clock_timestamp();
    RETURN FOUND;
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.eid_flow_reopen(varchar, varchar) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.eid_flow_reopen(varchar, varchar) TO gerege_nexus_tenant, gerege_nexus_operator;

-- +goose Down
DROP FUNCTION IF EXISTS registry.eid_flow_reopen(varchar, varchar);
DROP FUNCTION IF EXISTS registry.eid_flow_consume(varchar, varchar);
DROP FUNCTION IF EXISTS registry.eid_flow_open(varchar, varchar, timestamptz);
DROP TABLE IF EXISTS registry.eid_flows;
