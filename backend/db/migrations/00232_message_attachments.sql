-- Мессежийн хавсралт (docs/MESSAGES_P2P.md, 2-р шат): файл сервер дээр биш, илгээгчийн төхөөрөмж дээр байна,
-- энд зөвхөн түүний тухай (id, нэр, хэмжээ, MIME, sha256-ийн root, ≤ 8 КБ thumbnail). Хүлээн авагч файлыг
-- илгээгчээс WebRTC-ээр (POST …/signal) татна. Хавсралттай мессеж текстгүй байж болно.

-- +goose Up
ALTER TABLE registry.messages
    ADD COLUMN attachments jsonb NOT NULL DEFAULT '[]'
        CONSTRAINT messages_attachments_bounded CHECK (
            jsonb_typeof(attachments) = 'array' AND jsonb_array_length(attachments) <= 10
            AND octet_length(attachments::text) <= 16384);
ALTER TABLE registry.messages DROP CONSTRAINT messages_body_check;
ALTER TABLE registry.messages ADD CONSTRAINT messages_body_check
    CHECK (length(btrim(body)) > 0 OR jsonb_array_length(attachments) > 0);

DROP FUNCTION registry.post_message(uuid, text);
-- +goose StatementBegin
CREATE FUNCTION registry.post_message(p_conversation uuid, p_body text, p_attachments jsonb DEFAULT '[]')
    RETURNS registry.messages
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me   uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    c    registry.conversations;
    msg  registry.messages;
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'post_message: not a party to this conversation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO c FROM registry.conversations WHERE id = p_conversation FOR UPDATE;
    IF c.blocked_at IS NOT NULL AND me = c.citizen_id THEN
        RAISE EXCEPTION 'blocked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF c.kind = 'partner' AND NOT registry.are_partners(c.tenant_id, c.peer_tenant_id) THEN
        RAISE EXCEPTION 'ended' USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- ponytail: two posts racing at 29 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.messages
         WHERE sender_id = me AND created_at > clock_timestamp() - interval '60 seconds') >= 30 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;

    -- In a partner conversation the side is the workspace written from; an organisation's is as_tenant.
    INSERT INTO registry.messages (conversation_id, sender_id, as_tenant, body, sender_tenant_id, attachments)
    VALUES (p_conversation, me,
            CASE WHEN c.kind = 'partner'
                 THEN EXISTS (SELECT 1 FROM registry.tenants t WHERE t.id = here AND t.kind = 'organisation')
                 ELSE c.kind = 'org' AND me <> c.citizen_id END,
            p_body,
            CASE WHEN c.kind = 'partner' THEN here END,
            coalesce(p_attachments, '[]'))
    RETURNING * INTO msg;

    UPDATE registry.conversations SET last_message_at = msg.created_at WHERE id = p_conversation;
    INSERT INTO registry.conversation_participants (conversation_id, user_id, last_read_at)
    VALUES (p_conversation, me, msg.created_at)
    ON CONFLICT (conversation_id, user_id)
        DO UPDATE SET last_read_at = greatest(conversation_participants.last_read_at, EXCLUDED.last_read_at);
    RETURN msg;
END
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.post_message(uuid, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.post_message(uuid, text, jsonb) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.post_message(uuid, text, jsonb);
-- +goose StatementBegin
CREATE FUNCTION registry.post_message(p_conversation uuid, p_body text) RETURNS registry.messages
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me   uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    c    registry.conversations;
    msg  registry.messages;
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'post_message: not a party to this conversation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO c FROM registry.conversations WHERE id = p_conversation FOR UPDATE;
    IF c.blocked_at IS NOT NULL AND me = c.citizen_id THEN
        RAISE EXCEPTION 'blocked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF c.kind = 'partner' AND NOT registry.are_partners(c.tenant_id, c.peer_tenant_id) THEN
        RAISE EXCEPTION 'ended' USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- ponytail: two posts racing at 29 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.messages
         WHERE sender_id = me AND created_at > clock_timestamp() - interval '60 seconds') >= 30 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;

    -- In a partner conversation the side is the workspace written from; an organisation's is as_tenant.
    INSERT INTO registry.messages (conversation_id, sender_id, as_tenant, body, sender_tenant_id)
    VALUES (p_conversation, me,
            CASE WHEN c.kind = 'partner'
                 THEN EXISTS (SELECT 1 FROM registry.tenants t WHERE t.id = here AND t.kind = 'organisation')
                 ELSE c.kind = 'org' AND me <> c.citizen_id END,
            p_body,
            CASE WHEN c.kind = 'partner' THEN here END)
    RETURNING * INTO msg;

    UPDATE registry.conversations SET last_message_at = msg.created_at WHERE id = p_conversation;
    INSERT INTO registry.conversation_participants (conversation_id, user_id, last_read_at)
    VALUES (p_conversation, me, msg.created_at)
    ON CONFLICT (conversation_id, user_id)
        DO UPDATE SET last_read_at = greatest(conversation_participants.last_read_at, EXCLUDED.last_read_at);
    RETURN msg;
END
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.post_message(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.post_message(uuid, text) TO gerege_nexus_api, gerege_nexus_tenant;
DELETE FROM registry.messages WHERE length(btrim(body)) = 0;
ALTER TABLE registry.messages DROP CONSTRAINT messages_body_check;
ALTER TABLE registry.messages ADD CONSTRAINT messages_body_check CHECK (length(btrim(body)) > 0);
ALTER TABLE registry.messages DROP COLUMN attachments;
