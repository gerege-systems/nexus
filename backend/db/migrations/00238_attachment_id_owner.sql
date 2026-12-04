-- Хавсралтын id ярианд нэг л илгээгчийнх (2026-12-04): id-г клиент сонгодог, өмнө нь зөвхөн нэг мессеж дотор
-- давтагдахгүй байсан. Ярианы өөр оролцогч бусдын хавсралтын id-г өөрийн мессежид хийгээд relay_attachment-аар
-- тэр илгээгчийн relay объект (conversation/aid) дээр presigned PUT авч чаддаг байв. Одоо ярианд аль хэдийн
-- байгаа id-тай мессежийг (23505) татгалзана; relay_attachment, attachment_held зөвхөн ганц эзэн илгээгчтэй
-- id-г хүлээн авна, өөр хүний relay мөрийг дарж бичихгүй.

-- +goose Up

-- +goose StatementBegin
-- post_message holds the conversation row FOR UPDATE, so two posts of one id cannot both pass. Only another
-- sender's id is refused: the sender's own retry of a post whose answer was lost reuses its ids.
CREATE FUNCTION registry.messages_attachment_ids_unique() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    IF jsonb_array_length(NEW.attachments) > 0 AND EXISTS (
        SELECT 1 FROM registry.messages m, jsonb_array_elements(NEW.attachments) a
         WHERE m.conversation_id = NEW.conversation_id AND m.id <> NEW.id
           AND m.sender_id IS DISTINCT FROM NEW.sender_id
           AND m.attachments @> jsonb_build_array(jsonb_build_object('id', a->>'id'))) THEN
        RAISE EXCEPTION 'attachment id already used in this conversation' USING ERRCODE = 'unique_violation';
    END IF;
    RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER messages_attachment_ids_unique BEFORE INSERT ON registry.messages
    FOR EACH ROW EXECUTE FUNCTION registry.messages_attachment_ids_unique();

-- +goose StatementBegin
-- The sender puts one of their own message's files on the relay, until p_ttl from now. Answers when it goes.
-- The id must be this sender's alone in the conversation, and a relay row of another sender is not theirs.
CREATE OR REPLACE FUNCTION registry.relay_attachment(p_conversation uuid, p_attachment uuid, p_ttl interval) RETURNS timestamptz
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE
    me  uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    out timestamptz;
BEGIN
    IF p_ttl <= interval '0' OR p_ttl > interval '30 days' THEN
        RAISE EXCEPTION 'relay_attachment: a time to live of up to 30 days' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF NOT registry.may_read_conversation(p_conversation) OR NOT EXISTS (
        SELECT 1 FROM registry.messages m
         WHERE m.conversation_id = p_conversation AND m.sender_id = me
           AND m.attachments @> jsonb_build_array(jsonb_build_object('id', p_attachment::text)))
       OR EXISTS (
        SELECT 1 FROM registry.messages m
         WHERE m.conversation_id = p_conversation AND m.sender_id IS DISTINCT FROM me
           AND m.attachments @> jsonb_build_array(jsonb_build_object('id', p_attachment::text))) THEN
        RAISE EXCEPTION 'relay_attachment: not a file this user sent here' USING ERRCODE = 'no_data_found';
    END IF;
    DELETE FROM registry.attachment_relays WHERE expires_at < now();
    INSERT INTO registry.attachment_relays (conversation_id, attachment_id, sender_id, expires_at)
    VALUES (p_conversation, p_attachment, me, now() + p_ttl)
    ON CONFLICT (conversation_id, attachment_id) DO UPDATE SET expires_at = EXCLUDED.expires_at
        WHERE attachment_relays.sender_id = EXCLUDED.sender_id
    RETURNING expires_at INTO out;
    IF out IS NULL THEN
        RAISE EXCEPTION 'relay_attachment: not a file this user sent here' USING ERRCODE = 'no_data_found';
    END IF;
    RETURN out;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- A party holds the file now (fetched, or sent it). Answers whether a relay copy may go: there is one,
-- and every other participant holds the file. A file id two senders used is nobody's here.
CREATE OR REPLACE FUNCTION registry.attachment_held(p_conversation uuid, p_attachment uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE
    me      uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    sender  uuid;
    senders int;
    done    boolean;
BEGIN
    SELECT count(DISTINCT m.sender_id), min(m.sender_id::text)::uuid INTO senders, sender FROM registry.messages m
     WHERE m.conversation_id = p_conversation
       AND m.attachments @> jsonb_build_array(jsonb_build_object('id', p_attachment::text))
       AND registry.may_read_conversation(p_conversation);
    IF senders <> 1 THEN
        RAISE EXCEPTION 'attachment_held: no such file here' USING ERRCODE = 'no_data_found';
    END IF;
    INSERT INTO registry.attachment_holders (conversation_id, attachment_id, user_id)
    VALUES (p_conversation, p_attachment, me) ON CONFLICT DO NOTHING;
    IF NOT EXISTS (SELECT 1 FROM registry.attachment_relays
                    WHERE conversation_id = p_conversation AND attachment_id = p_attachment AND sender_id = sender) THEN
        RETURN false;
    END IF;
    SELECT NOT EXISTS (
        SELECT 1 FROM registry.conversation_participants p
         WHERE p.conversation_id = p_conversation AND p.user_id IS DISTINCT FROM sender
           AND NOT EXISTS (SELECT 1 FROM registry.attachment_holders h
                            WHERE h.conversation_id = p_conversation AND h.attachment_id = p_attachment
                              AND h.user_id = p.user_id)) INTO done;
    IF done THEN
        DELETE FROM registry.attachment_relays WHERE conversation_id = p_conversation AND attachment_id = p_attachment;
    END IF;
    RETURN done;
END
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.attachment_held(p_conversation uuid, p_attachment uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE
    me     uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    sender uuid;
    done   boolean;
BEGIN
    SELECT m.sender_id INTO sender FROM registry.messages m
     WHERE m.conversation_id = p_conversation
       AND m.attachments @> jsonb_build_array(jsonb_build_object('id', p_attachment::text))
       AND registry.may_read_conversation(p_conversation)
     LIMIT 1;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'attachment_held: no such file here' USING ERRCODE = 'no_data_found';
    END IF;
    INSERT INTO registry.attachment_holders (conversation_id, attachment_id, user_id)
    VALUES (p_conversation, p_attachment, me) ON CONFLICT DO NOTHING;
    IF NOT EXISTS (SELECT 1 FROM registry.attachment_relays
                    WHERE conversation_id = p_conversation AND attachment_id = p_attachment) THEN
        RETURN false;
    END IF;
    SELECT NOT EXISTS (
        SELECT 1 FROM registry.conversation_participants p
         WHERE p.conversation_id = p_conversation AND p.user_id IS DISTINCT FROM sender
           AND NOT EXISTS (SELECT 1 FROM registry.attachment_holders h
                            WHERE h.conversation_id = p_conversation AND h.attachment_id = p_attachment
                              AND h.user_id = p.user_id)) INTO done;
    IF done THEN
        DELETE FROM registry.attachment_relays WHERE conversation_id = p_conversation AND attachment_id = p_attachment;
    END IF;
    RETURN done;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.relay_attachment(p_conversation uuid, p_attachment uuid, p_ttl interval) RETURNS timestamptz
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE
    me  uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    out timestamptz;
BEGIN
    IF p_ttl <= interval '0' OR p_ttl > interval '30 days' THEN
        RAISE EXCEPTION 'relay_attachment: a time to live of up to 30 days' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF NOT registry.may_read_conversation(p_conversation) OR NOT EXISTS (
        SELECT 1 FROM registry.messages m
         WHERE m.conversation_id = p_conversation AND m.sender_id = me
           AND m.attachments @> jsonb_build_array(jsonb_build_object('id', p_attachment::text))) THEN
        RAISE EXCEPTION 'relay_attachment: not a file this user sent here' USING ERRCODE = 'no_data_found';
    END IF;
    DELETE FROM registry.attachment_relays WHERE expires_at < now();
    INSERT INTO registry.attachment_relays (conversation_id, attachment_id, sender_id, expires_at)
    VALUES (p_conversation, p_attachment, me, now() + p_ttl)
    ON CONFLICT (conversation_id, attachment_id) DO UPDATE SET expires_at = EXCLUDED.expires_at
    RETURNING expires_at INTO out;
    RETURN out;
END
$$;
-- +goose StatementEnd

DROP TRIGGER messages_attachment_ids_unique ON registry.messages;
DROP FUNCTION registry.messages_attachment_ids_unique();
