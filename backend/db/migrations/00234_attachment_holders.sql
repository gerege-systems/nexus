-- Swarm (docs/MESSAGES_P2P.md, 4-р шат): файлыг бүтэн авсан оролцогч бүр бусдад өгнө. Хэн барьж байгааг энд
-- тэмдэглэнэ (relay-д байсан эсэхээс үл хамааран); хүлээн авагч илгээгч офлайн бол бусад эзэмшигчээс татна.
-- attachment_fetches (00233) үүнд уусна: relay-ийн «бүгд авсан уу» мөн эндээс.

-- +goose Up
CREATE TABLE registry.attachment_holders (
    conversation_id UUID        NOT NULL REFERENCES registry.conversations(id) ON DELETE CASCADE,
    attachment_id   UUID        NOT NULL,
    user_id         UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    held_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (conversation_id, attachment_id, user_id)
);
CREATE INDEX idx_attachment_holders_user ON registry.attachment_holders (user_id);
ALTER TABLE registry.attachment_holders ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.attachment_holders TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.attachment_holders TO gerege_nexus_api;

INSERT INTO registry.attachment_holders (conversation_id, attachment_id, user_id, held_at)
SELECT conversation_id, attachment_id, user_id, fetched_at FROM registry.attachment_fetches;
DROP TABLE registry.attachment_fetches;

DROP FUNCTION registry.attachment_fetched(uuid, uuid);
-- +goose StatementBegin
-- A party holds the file now (fetched, or sent it). Answers whether a relay copy may go: there is one,
-- and every other participant holds the file.
CREATE FUNCTION registry.attachment_held(p_conversation uuid, p_attachment uuid) RETURNS boolean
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
-- Who else of this conversation holds the file, most recent first: the caller asks them in turn.
CREATE FUNCTION registry.attachment_holders_of(p_conversation uuid, p_attachment uuid)
    RETURNS TABLE (user_id uuid)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
    SELECT h.user_id FROM registry.attachment_holders h
     WHERE h.conversation_id = p_conversation AND h.attachment_id = p_attachment
       AND h.user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid
       AND registry.may_read_conversation(p_conversation)
       AND h.user_id IN (SELECT r.user_id FROM registry.conversation_recipients(p_conversation) r)
     ORDER BY h.held_at DESC
     LIMIT 20
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.attachment_held(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.attachment_holders_of(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.attachment_held(uuid, uuid) TO gerege_nexus_api, gerege_nexus_tenant;
GRANT EXECUTE ON FUNCTION registry.attachment_holders_of(uuid, uuid) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.attachment_holders_of(uuid, uuid);
DROP FUNCTION registry.attachment_held(uuid, uuid);
CREATE TABLE registry.attachment_fetches (
    conversation_id UUID        NOT NULL,
    attachment_id   UUID        NOT NULL,
    user_id         UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    fetched_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (conversation_id, attachment_id, user_id),
    FOREIGN KEY (conversation_id, attachment_id)
        REFERENCES registry.attachment_relays (conversation_id, attachment_id) ON DELETE CASCADE
);
CREATE INDEX idx_attachment_fetches_user ON registry.attachment_fetches (user_id);
ALTER TABLE registry.attachment_fetches ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.attachment_fetches TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.attachment_fetches TO gerege_nexus_api;
INSERT INTO registry.attachment_fetches (conversation_id, attachment_id, user_id, fetched_at)
SELECT h.conversation_id, h.attachment_id, h.user_id, h.held_at FROM registry.attachment_holders h
  JOIN registry.attachment_relays r USING (conversation_id, attachment_id);
-- +goose StatementBegin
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
REVOKE ALL ON FUNCTION registry.attachment_fetched(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.attachment_fetched(uuid, uuid) TO gerege_nexus_api, gerege_nexus_tenant;
DROP TABLE registry.attachment_holders;
