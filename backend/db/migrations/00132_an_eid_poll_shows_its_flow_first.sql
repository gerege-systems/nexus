-- eID-ийн poll нь CA-аас асуухаасаа өмнө flow token-оо үзүүлнэ.
--
-- 00118-аар COMPLETE болсон session-ийг зөвхөн эхлүүлсэн клиент нь, нэг л
-- удаа дуусгадаг болсон. Гэвч `eid_flow_consume` нь CA COMPLETE гэж хариулсны
-- ДАРАА л дуудагддаг тул түүнээс өмнөх poll бүр (/auth/eid/poll,
-- /auth/bind/eid/poll, /profile/identities/eid) session_id-г л шаардаж CA-аас
-- төлөвийг асууж, хариуг буцаадаг байв. session_id нь QR код дотор ил тул
-- дэлгэц харсан хэн ч иргэний session-ий төлөвийг уншиж, CA руу хүсэлт
-- үүсгэж чадна.
--
-- `eid_flow_check` нь `eid_flow_consume`-ийн адил шалгана, зарцуулахгүй:
-- 'held' — token таарсан, зарцуулагдаагүй, хугацаа дуусаагүй; 'spent' ба
-- 'unbound' нь consume-ийнхтэй ижил утгатай. Эрх нь 00118-ийн гурван функцийн
-- адил: tenant (профайлд eID холбох) ба operator ролиуд, мөн API-ийн нэвтрэх
-- роль (00115, NOINHERIT) — нэвтрээгүй зам үүгээр дууддаг.

-- +goose Up

-- +goose StatementBegin
CREATE FUNCTION registry.eid_flow_check(p_session varchar(64), p_token_hash varchar(64))
RETURNS varchar(16)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
    SELECT CASE
        WHEN f.session_id IS NULL THEN 'unbound'
        WHEN f.consumed_at IS NOT NULL THEN 'spent'
        WHEN f.expires_at > clock_timestamp() THEN 'held'
        ELSE 'unbound'
    END::varchar(16)
      FROM (SELECT 1) AS one
      LEFT JOIN registry.eid_flows f
        ON f.session_id = p_session AND f.token_hash = p_token_hash
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.eid_flow_check(varchar, varchar) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.eid_flow_check(varchar, varchar) TO gerege_nexus_tenant, gerege_nexus_operator;

-- +goose StatementBegin
DO $api$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
        GRANT EXECUTE ON FUNCTION registry.eid_flow_check(varchar, varchar) TO gerege_nexus_api;
    END IF;
END
$api$;
-- +goose StatementEnd

-- +goose Down
DROP FUNCTION IF EXISTS registry.eid_flow_check(varchar, varchar);
