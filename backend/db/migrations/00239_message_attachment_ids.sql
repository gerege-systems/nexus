-- Хавсралтын id-ийн эзний хүснэгт (2026-12-04): 00238-ийн trigger мессеж бүрд ярианы бүх мессежийг
-- (`attachments`-д индексгүй) уншдаг, тэр хооронд post_message ярианы мөрийг FOR UPDATE барьдаг тул урт ярианд
-- илгээх нь удааширч, нэг ярианы мессежүүд ээлжилж байв. Одоо (conversation_id, attachment_id) түлхүүртэй
-- жижиг хүснэгт id бүрийн анхны илгээгчийг хадгална: шалгалт нь PK-ийн нэг хайлт. Байгаа мессежүүдийн id-г
-- нэг удаа хуулна; хоёр илгээгчтэй хуучин id-ийн хувьд эхнийх нь эзэн болно (relay_attachment, attachment_held
-- тэдгээрийг 00238-ийн дагуу хүлээн авахгүй хэвээр).

-- +goose Up
CREATE TABLE registry.message_attachment_ids (
    conversation_id UUID NOT NULL REFERENCES registry.conversations(id) ON DELETE CASCADE,
    attachment_id   UUID NOT NULL,
    sender_id       UUID REFERENCES registry.users(id) ON DELETE CASCADE,
    PRIMARY KEY (conversation_id, attachment_id)
);
CREATE INDEX idx_message_attachment_ids_sender ON registry.message_attachment_ids (sender_id);

-- Only the definer trigger function below reads or writes it.
ALTER TABLE registry.message_attachment_ids ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.message_attachment_ids TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, DELETE ON registry.message_attachment_ids TO gerege_nexus_api;

INSERT INTO registry.message_attachment_ids (conversation_id, attachment_id, sender_id)
SELECT DISTINCT ON (m.conversation_id, lower(a->>'id'))
       m.conversation_id, lower(a->>'id')::uuid, m.sender_id
  FROM registry.messages m, jsonb_array_elements(m.attachments) a
 WHERE jsonb_array_length(m.attachments) > 0
 ORDER BY m.conversation_id, lower(a->>'id'), m.created_at, m.id
ON CONFLICT DO NOTHING;

-- +goose StatementBegin
-- post_message holds the conversation row FOR UPDATE, so two posts of one id cannot both pass. Only another
-- sender's id is refused: the sender's own retry of a post whose answer was lost reuses its ids.
CREATE OR REPLACE FUNCTION registry.messages_attachment_ids_unique() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    IF jsonb_array_length(NEW.attachments) = 0 THEN
        RETURN NEW;
    END IF;
    INSERT INTO registry.message_attachment_ids (conversation_id, attachment_id, sender_id)
    SELECT NEW.conversation_id, lower(a->>'id')::uuid, NEW.sender_id
      FROM jsonb_array_elements(NEW.attachments) a
    ON CONFLICT (conversation_id, attachment_id) DO NOTHING;
    IF EXISTS (
        SELECT 1 FROM registry.message_attachment_ids x, jsonb_array_elements(NEW.attachments) a
         WHERE x.conversation_id = NEW.conversation_id AND x.attachment_id = lower(a->>'id')::uuid
           AND x.sender_id IS DISTINCT FROM NEW.sender_id) THEN
        RAISE EXCEPTION 'attachment id already used in this conversation' USING ERRCODE = 'unique_violation';
    END IF;
    RETURN NEW;
END $$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.messages_attachment_ids_unique() RETURNS trigger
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
DROP TABLE registry.message_attachment_ids;
