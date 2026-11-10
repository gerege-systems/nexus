-- Хариулах эрхтэй хүн өөрийн иргэний яриан дээр ч байгууллагын нэрээр хариулна.
--
-- 00197-д иргэн өөрөө тэр байгууллагын ажилтан бол бичсэн бүхэн нь иргэнийх (`as_tenant` false)
-- болдог байсан. Одоо аль ажлын орчноос бичсэнээр шийднэ: байгууллагын ажлын орчноос
-- (`app.current_tenant` = ярианы байгууллага) бичвэл байгууллагын нэрээр, гэрээсээ бичвэл иргэнийх.
-- Хэн унших, хэн бичихийг `may_read_conversation` хэвээр шийднэ.

-- +goose Up
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.post_message(p_conversation uuid, p_body text) RETURNS registry.messages
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me  uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    c   registry.conversations;
    msg registry.messages;
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'post_message: not a party to this conversation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO c FROM registry.conversations WHERE id = p_conversation FOR UPDATE;
    IF c.blocked_at IS NOT NULL AND me = c.citizen_id THEN
        RAISE EXCEPTION 'blocked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- ponytail: two posts racing at 29 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.messages
         WHERE sender_id = me AND created_at > clock_timestamp() - interval '60 seconds') >= 30 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;

    INSERT INTO registry.messages (conversation_id, sender_id, as_tenant, body)
    VALUES (p_conversation, me, c.kind = 'org' AND (me <> c.citizen_id OR here IS NOT DISTINCT FROM c.tenant_id), p_body)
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

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.post_message(p_conversation uuid, p_body text) RETURNS registry.messages
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me  uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    c   registry.conversations;
    msg registry.messages;
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'post_message: not a party to this conversation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO c FROM registry.conversations WHERE id = p_conversation FOR UPDATE;
    IF c.blocked_at IS NOT NULL AND me = c.citizen_id THEN
        RAISE EXCEPTION 'blocked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- ponytail: two posts racing at 29 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.messages
         WHERE sender_id = me AND created_at > clock_timestamp() - interval '60 seconds') >= 30 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;

    INSERT INTO registry.messages (conversation_id, sender_id, as_tenant, body)
    VALUES (p_conversation, me, c.kind = 'org' AND me <> c.citizen_id, p_body)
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
