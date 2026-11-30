-- Хавсралтын түр relay (docs/MESSAGES_P2P.md, 3-р шат): илгээгчээс P2P-ээр хүрч амжаагүй файлыг илгээгч
-- шифрлээд объект сан руу (Garage, presigned URL) өөрөө хуулна; энд зөвхөн тэр нь хэзээ хүртэл байх, хэн татсан нь.
-- Файлын байт, түлхүүр энд байхгүй (түлхүүр мессежийн хавсралтад). Хугацаа дуусмагц объект сангийн lifecycle
-- устгана; ярианы бусад бүх оролцогч татмагц backend эрт устгана.

-- +goose Up
CREATE TABLE registry.attachment_relays (
    conversation_id UUID        NOT NULL REFERENCES registry.conversations(id) ON DELETE CASCADE,
    attachment_id   UUID        NOT NULL,
    sender_id       UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (conversation_id, attachment_id)
);

CREATE TABLE registry.attachment_fetches (
    conversation_id UUID        NOT NULL,
    attachment_id   UUID        NOT NULL,
    user_id         UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    fetched_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (conversation_id, attachment_id, user_id),
    FOREIGN KEY (conversation_id, attachment_id)
        REFERENCES registry.attachment_relays (conversation_id, attachment_id) ON DELETE CASCADE
);

CREATE INDEX idx_attachment_relays_sender ON registry.attachment_relays (sender_id);
CREATE INDEX idx_attachment_fetches_user ON registry.attachment_fetches (user_id);

-- Only the definer functions below read or write them.
ALTER TABLE registry.attachment_relays ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.attachment_fetches ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.attachment_relays TO gerege_nexus_api USING (true) WITH CHECK (true);
CREATE POLICY platform_path ON registry.attachment_fetches TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.attachment_relays, registry.attachment_fetches TO gerege_nexus_api;

-- +goose StatementBegin
-- The sender puts one of their own message's files on the relay, until p_ttl from now. Answers when it goes.
CREATE FUNCTION registry.relay_attachment(p_conversation uuid, p_attachment uuid, p_ttl interval) RETURNS timestamptz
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

-- +goose StatementBegin
-- When a party may fetch a relayed file: its expiry, or nothing (not relayed, gone, or not theirs to read).
CREATE FUNCTION registry.relayed_attachment(p_conversation uuid, p_attachment uuid) RETURNS timestamptz
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
    SELECT r.expires_at FROM registry.attachment_relays r
     WHERE r.conversation_id = p_conversation AND r.attachment_id = p_attachment AND r.expires_at > now()
       AND registry.may_read_conversation(p_conversation)
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- A party has the file. True when every other party of the conversation (conversation_participants) has it
-- now: the backend then deletes the object and the row goes.
CREATE FUNCTION registry.attachment_fetched(p_conversation uuid, p_attachment uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE
    me     uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    r      registry.attachment_relays;
    done   boolean;
BEGIN
    SELECT * INTO r FROM registry.attachment_relays
     WHERE conversation_id = p_conversation AND attachment_id = p_attachment
       AND registry.may_read_conversation(p_conversation);
    IF NOT FOUND THEN
        RAISE EXCEPTION 'attachment_fetched: no such relayed file' USING ERRCODE = 'no_data_found';
    END IF;
    IF me <> r.sender_id THEN
        INSERT INTO registry.attachment_fetches (conversation_id, attachment_id, user_id)
        VALUES (p_conversation, p_attachment, me) ON CONFLICT DO NOTHING;
    END IF;
    SELECT NOT EXISTS (
        SELECT 1 FROM registry.conversation_participants p
         WHERE p.conversation_id = p_conversation AND p.user_id <> r.sender_id
           AND NOT EXISTS (SELECT 1 FROM registry.attachment_fetches f
                            WHERE f.conversation_id = p_conversation AND f.attachment_id = p_attachment
                              AND f.user_id = p.user_id)) INTO done;
    IF done THEN
        DELETE FROM registry.attachment_relays WHERE conversation_id = p_conversation AND attachment_id = p_attachment;
    END IF;
    RETURN done;
END
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.relay_attachment(uuid, uuid, interval) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.relayed_attachment(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.attachment_fetched(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.relay_attachment(uuid, uuid, interval) TO gerege_nexus_api, gerege_nexus_tenant;
GRANT EXECUTE ON FUNCTION registry.relayed_attachment(uuid, uuid) TO gerege_nexus_api, gerege_nexus_tenant;
GRANT EXECUTE ON FUNCTION registry.attachment_fetched(uuid, uuid) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.attachment_fetched(uuid, uuid);
DROP FUNCTION registry.relayed_attachment(uuid, uuid);
DROP FUNCTION registry.relay_attachment(uuid, uuid, interval);
DROP TABLE registry.attachment_fetches;
DROP TABLE registry.attachment_relays;
