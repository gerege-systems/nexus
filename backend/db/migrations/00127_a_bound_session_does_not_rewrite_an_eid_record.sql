-- Уясан session eID-ийн хүлээгдэж буй бичлэгийг дарж бичихгүй.
--
-- `registry.eid_rp_pending_put` (00114) нь SECURITY DEFINER, EXECUTE нь
-- gerege_nexus_tenant ба gerege_nexus_operator-т, биеийн
-- `ON CONFLICT DO UPDATE` нь хэний ч бичлэгийг ямар ч нөхцөлгүй солино. Модуль
-- бүр tenant-д уясан түүхий pool авдаг (`appinstall/module_platform.go`),
-- session_id нь нууц биш (QR код, callback холбоос — 00118), тиймээс модулийн
-- код өөр хүний нэвтрэлтийн бичлэгийг (rpChallenge, interactions, callback)
-- өөрийнхөөрөө сольж чадна. Хариуны гарын үсгийг яг энэ бичлэгээр шалгадаг
-- (kernel/eidrp/verify.go) — бичлэгийн бүрэн бүтэн байдал л хамгаалалт.
--
-- ЭНЭ НЬ ХОРЛОНТОЙ МОДУЛИЙГ ХААХГҮЙ — 00124-ийн адил: түүхий pool-той код
-- `set_config('role', 'none')` хийж платформын зам руу гарч чадна. Хаах нь
-- ердийн уясан session-ээс гарах зам.
--
--
-- ДУУДАГЧИД (Go-г шалгасан).
--
--   put  платформын зам:  /auth/eid/start, /auth/eid/start-id,
--                         /auth/bind/eid/start, консолын /session/eid/start
--        tenant role:     модулийн `nexus.EIDSigner.StartSignature`
--                         (eid.AsSigner → EIDService.StartSignature → Initiate)
--   get  платформын зам:  /auth/eid/poll, /auth/bind/eid/poll, callback
--        tenant role:     /profile/identities/eid (иргэн eID холбох),
--                         модулийн `EIDSigner.Poll`
--        operator role:   консолын /me/eid ба /session/eid
--
-- Тиймээс EXECUTE-г tenant/operator-оос хураах боломжгүй: гарын үсгийн ёслол
-- уясан put хийдэг, eID холболт уясан get хийдэг.
--
--
-- ДҮРЭМ.
--
--   put  уясан (`role` GUC <> 'none') бол зөвхөн шинэ session эсвэл хугацаа нь
--        дууссан бичлэг бичнэ; амьд бичлэгийг солихгүй — 42501. Хуучин бичлэг
--        хэн үүсгэснийг хадгалах багана нэмээгүй: зөв дуудагч нэг session_id-г
--        хоёр дахь удаа хэзээ ч бичихгүй (`eidrp.remember` нь initiate бүрд
--        нэг удаа, CA-ийн session_id давтагддаггүй), тиймээс «өөрийнхөө
--        бичлэгийг дахин бичих» тохиолдол алга. Платформын зам хязгаарлагдахгүй:
--        `platform_path` бодлогоор (00115) хүснэгтэд шууд бичиж чаддаг тул
--        функцэд хаах нь юу ч хаахгүй.
--
--   get  өөрчлөгдөхгүй, зориуд. «Үүсгэсэн context-д л» гэх нь eID холболтыг
--        эвдэнэ: session-ийг нийтийн /auth/eid/start (платформын зам) эхлүүлж,
--        /profile/identities/eid (tenant role, иргэний уяатай) дуусгадаг —
--        бичлэгийг үүсгэсэн уяа, уншиж буй уяа үргэлж өөр. Бичлэг нууц агуулахгүй
--        (00114), нэвтрэлтийг дуусгах эрх нь get биш, flow token (00118
--        `eid_flow_consume`).
--
-- `search_path` нь `pg_catalog, public, pg_temp` — 00125-ын ALTER-тай ижил;
-- бие дэх нэр бүр schema-тай. `CREATE OR REPLACE` нь EXECUTE эрхийг (tenant,
-- operator, 00115-ийн gerege_nexus_api) хадгална. PUBLIC-оос 00114 хаасан.
--
-- ХОЙШ НИЙЦТЭЙ. Гарын үсэг (аргумент, `RETURNS void`) өөрчлөгдөхгүй, зөвхөн хэл
-- sql → plpgsql. Хуучин binary ижил дуудлагаа хийнэ; түүний уясан put бүр шинэ
-- session_id дээр тул шинэ татгалзал гарахгүй.

-- +goose Up

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.eid_rp_pending_put(p_session varchar(64), p_record jsonb, p_expires timestamptz)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
    written INTEGER;
BEGIN
    INSERT INTO registry.eid_rp_pending AS existing (session_id, record, expires_at)
    VALUES (p_session, p_record, p_expires)
    ON CONFLICT (session_id) DO UPDATE SET record = EXCLUDED.record, expires_at = EXCLUDED.expires_at
     -- A bound session replaces only a record that is already dead. The
     -- platform path ('none') is outside every policy and is left as it was.
     WHERE coalesce(current_setting('role', true), 'none') = 'none'
        OR existing.expires_at <= now();

    GET DIAGNOSTICS written = ROW_COUNT;
    IF written = 0 THEN
        RAISE EXCEPTION 'eid_rp_pending_put: a session may not replace a live eID record'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
END
$fn$;
-- +goose StatementEnd

-- +goose Down

-- Биеийг 00114-ийн хэлбэрт буцаана. search_path нь 00125-ын дараах утга:
-- pg_temp-гүй хувилбар руу буцаах нь 00125-ын Down-ийн ажил.

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.eid_rp_pending_put(p_session varchar(64), p_record jsonb, p_expires timestamptz)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
    INSERT INTO registry.eid_rp_pending (session_id, record, expires_at)
    VALUES (p_session, p_record, p_expires)
    ON CONFLICT (session_id) DO UPDATE SET record = EXCLUDED.record, expires_at = EXCLUDED.expires_at
$fn$;
-- +goose StatementEnd
