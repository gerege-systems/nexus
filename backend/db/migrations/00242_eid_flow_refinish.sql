-- e-ID-ээр нэвтрэлт хэзээ ч алдагдахгүй: эхлүүлсэн хөтөч 2 минутын дотор дахин дуусгаж болно (2026-12-15).
--
-- Нэвтрэлт COMPLETE-ийг анх олсон poll дээр flow-ыг зарцуулж, session cookie-г зөвхөн тэр хариунд илгээдэг. Тэр хариу
-- хүрэхгүй бол (таб нуугдахад poll цуцлагдсан, iOS хөтчийг түр зогсоосон, таб хаагдсан) зөвшөөрөл шатаж, хэн ч
-- нэвтрээгүй үлддэг — mutar.mn prod, iPhone Chrome, Safari, 2026-12-15. CA сессийг нэг уншсаны дараа устгадаг тул дахин
-- асуух боломжгүй.
--
-- So the first finish writes down whom it signed in (eid_flow_record), and for two minutes after it the same flow token —
-- the same browser's HttpOnly cookie, or a native client's echoed token — may sign that person in again
-- (eid_flow_refinish) without asking the CA. The token is the proof it is the browser that started; it gains nothing it
-- did not already have.

-- +goose Up
ALTER TABLE registry.eid_flows
    ADD COLUMN finished_user uuid,
    ADD COLUMN finished_tenant uuid,
    ADD COLUMN finished_challenge varchar(256);

-- +goose StatementBegin
CREATE FUNCTION registry.eid_flow_record(p_session character varying, p_token_hash character varying,
                                         p_user uuid, p_tenant uuid, p_challenge character varying) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    UPDATE registry.eid_flows
       SET finished_user = p_user, finished_tenant = p_tenant, finished_challenge = p_challenge
     WHERE session_id = p_session AND token_hash = p_token_hash AND consumed_at IS NOT NULL;
    RETURN FOUND;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE FUNCTION registry.eid_flow_refinish(p_session character varying, p_token_hash character varying,
                                           p_within interval) RETURNS jsonb
    LANGUAGE sql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
    SELECT jsonb_build_object('user_id', f.finished_user, 'tenant_id', f.finished_tenant,
                              'challenge', COALESCE(f.finished_challenge, ''))
      FROM registry.eid_flows f
     WHERE f.session_id = p_session AND f.token_hash = p_token_hash
       AND f.consumed_at IS NOT NULL AND f.finished_user IS NOT NULL
       AND f.consumed_at > clock_timestamp() - p_within
       AND f.expires_at > clock_timestamp()
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.eid_flow_record(character varying, character varying, uuid, uuid, character varying) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.eid_flow_record(character varying, character varying, uuid, uuid, character varying) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.eid_flow_record(character varying, character varying, uuid, uuid, character varying) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.eid_flow_record(character varying, character varying, uuid, uuid, character varying) TO gerege_nexus_operator;
REVOKE ALL ON FUNCTION registry.eid_flow_refinish(character varying, character varying, interval) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.eid_flow_refinish(character varying, character varying, interval) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.eid_flow_refinish(character varying, character varying, interval) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.eid_flow_refinish(character varying, character varying, interval) TO gerege_nexus_operator;

-- +goose Down
DROP FUNCTION registry.eid_flow_refinish(character varying, character varying, interval);
DROP FUNCTION registry.eid_flow_record(character varying, character varying, uuid, uuid, character varying);
ALTER TABLE registry.eid_flows
    DROP COLUMN finished_challenge,
    DROP COLUMN finished_tenant,
    DROP COLUMN finished_user;
