-- Түншүүдийн мессеж (Slack Connect, LinkedIn-ий холболтын мессеж шиг).
--
--   * `partner` яриа: идэвхтэй түншлэлтэй хоёр tenant (байгууллага↔байгууллага, хүн↔хүн) хооронд,
--     хос бүрт нэг (`tenant_id` < `peer_tenant_id`). Тал бүр өөрийн нэрээр бичнэ: мессеж
--     аль талын нэрийн өмнөөс бичигдсэнийг `messages.sender_tenant_id` хадгална, байгууллагынх бол
--     `as_tenant` (бичсэн ажилтныг `message_staff_name` хэлнэ).
--   * Хүн↔байгууллага түншүүд шинэ төрөл үүсгэхгүй: 00197-ийн `org` thread-ээ хэрэглэнэ, нэг хосод
--     хоёр яриа гарахгүй. Ялгаа нь: түнш болсон бол байгууллагын тал thread-ийг өөрөө нээж эхэлж
--     бичиж болно (өмнө нь зөвхөн иргэн нээдэг байсан).
--   * Хэн унших: хүний тал нь гэрийн эзэн; байгууллагын тал нь `org` thread-тэй ижил
--     (`holds_message_reply`: admin эсвэл `messages.reply`).
--   * Түншлэл дуусмагц `partner` яриа уншигдсаар, бичигдэхгүй (`post_message`, 42501 'ended').

-- +goose Up
ALTER TABLE registry.conversations DROP CONSTRAINT conversations_kind_check;
ALTER TABLE registry.conversations ADD CONSTRAINT conversations_kind_check CHECK (kind IN ('staff', 'org', 'partner'));
ALTER TABLE registry.conversations ADD COLUMN peer_tenant_id UUID REFERENCES registry.tenants(id) ON DELETE CASCADE;
ALTER TABLE registry.conversations ADD CONSTRAINT conversations_peer_check
    CHECK ((kind = 'partner') = (peer_tenant_id IS NOT NULL) AND (peer_tenant_id IS NULL OR tenant_id < peer_tenant_id));
CREATE UNIQUE INDEX uq_conversations_partner_pair ON registry.conversations (tenant_id, peer_tenant_id) WHERE kind = 'partner';
CREATE INDEX idx_conversations_peer ON registry.conversations (peer_tenant_id, last_message_at DESC) WHERE peer_tenant_id IS NOT NULL;

ALTER TABLE registry.messages ADD COLUMN sender_tenant_id UUID REFERENCES registry.tenants(id) ON DELETE SET NULL;
CREATE INDEX idx_messages_sender_tenant ON registry.messages (sender_tenant_id) WHERE sender_tenant_id IS NOT NULL;

-- +goose StatementBegin
-- Сессийн хэрэглэгч p_tenant-ийн нэрээр мессеж уншиж, бичих үү: гэрийн эзэн, эсвэл
-- байгууллагын хариулах эрхтэй идэвхтэй гишүүн. p_tenant нь сессийн tenant байх ёстой.
CREATE FUNCTION registry.speaks_for(p_tenant uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT p_tenant = NULLIF(current_setting('app.current_tenant', true), '')::uuid
       AND (EXISTS (SELECT 1 FROM registry.tenants t
                     WHERE t.id = p_tenant AND t.kind = 'personal'
                       AND t.owner_user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
            OR EXISTS (SELECT 1 FROM workspace.memberships m
                         JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation'
                        WHERE m.tenant_id = p_tenant AND m.active
                          AND m.user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
                          AND registry.holds_message_reply(m.id)))
$$;

-- Хоёр tenant идэвхтэй түнш үү.
CREATE FUNCTION registry.are_partners(p_a uuid, p_b uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT EXISTS (SELECT 1 FROM registry.partnerships p
                    WHERE p.status = 'active'
                      AND least(p.requester_id, p.addressee_id) = least(p_a, p_b)
                      AND greatest(p.requester_id, p.addressee_id) = greatest(p_a, p_b))
$$;

CREATE OR REPLACE FUNCTION registry.may_read_conversation(p_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM registry.conversations c
         WHERE c.id = p_id
           AND (
                (c.kind = 'org' AND c.citizen_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
             OR (c.kind = 'partner' AND (registry.speaks_for(c.tenant_id) OR registry.speaks_for(c.peer_tenant_id)))
             OR (c.kind <> 'partner' AND c.tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
                 AND EXISTS (
                     SELECT 1 FROM workspace.memberships m
                      WHERE m.tenant_id = c.tenant_id
                        AND m.user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
                        AND m.active
                        AND CASE WHEN c.kind = 'staff' THEN
                                EXISTS (SELECT 1 FROM registry.conversation_participants p
                                         WHERE p.conversation_id = c.id AND p.user_id = m.user_id)
                            ELSE registry.holds_message_reply(m.id)
                            END))
           )
    )
$$;

CREATE OR REPLACE FUNCTION registry.post_message(p_conversation uuid, p_body text) RETURNS registry.messages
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

-- Түнштэйгээ яриа нээх (эсвэл байгааг нь олох). Хүн↔байгууллага бол тэдний `org` thread,
-- бусад нь `partner` яриа. Нээгч нь сессийн tenant-ийн нэрээр бичиж чаддаг байх ёстой.
CREATE FUNCTION registry.open_partner_conversation(p_partnership uuid)
    RETURNS TABLE (conversation_id uuid, created boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me    uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    here  uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    p     registry.partnerships;
    a     registry.tenants;
    b     registry.tenants;
    found uuid;
BEGIN
    SELECT * INTO p FROM registry.partnerships WHERE id = p_partnership;
    IF p.id IS NULL OR p.status <> 'active' OR here NOT IN (p.requester_id, p.addressee_id) THEN
        RAISE EXCEPTION 'open_partner_conversation: no active partnership here' USING ERRCODE = 'no_data_found';
    END IF;
    IF NOT registry.speaks_for(here) THEN
        RAISE EXCEPTION 'open_partner_conversation: may not write for this workspace' USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO a FROM registry.tenants WHERE id = p.requester_id;
    SELECT * INTO b FROM registry.tenants WHERE id = p.addressee_id;

    IF a.kind <> b.kind THEN
        -- A person and an organisation: their one citizen thread.
        IF a.kind = 'personal' THEN
            SELECT * INTO a FROM registry.tenants WHERE id = p.addressee_id;
            SELECT * INTO b FROM registry.tenants WHERE id = p.requester_id;
        END IF;
        INSERT INTO registry.conversations (kind, tenant_id, citizen_id, created_by)
        VALUES ('org', a.id, b.owner_user_id, me)
        ON CONFLICT (tenant_id, citizen_id) WHERE kind = 'org' DO NOTHING
        RETURNING id INTO found;
        IF found IS NOT NULL THEN
            RETURN QUERY SELECT found, true;
            RETURN;
        END IF;
        SELECT c.id INTO found FROM registry.conversations c
         WHERE c.kind = 'org' AND c.tenant_id = a.id AND c.citizen_id = b.owner_user_id;
        RETURN QUERY SELECT found, false;
        RETURN;
    END IF;

    INSERT INTO registry.conversations (kind, tenant_id, peer_tenant_id, created_by)
    VALUES ('partner', least(a.id, b.id), greatest(a.id, b.id), me)
    ON CONFLICT (tenant_id, peer_tenant_id) WHERE kind = 'partner' DO NOTHING
    RETURNING id INTO found;
    IF found IS NOT NULL THEN
        RETURN QUERY SELECT found, true;
        RETURN;
    END IF;
    SELECT c.id INTO found FROM registry.conversations c
     WHERE c.kind = 'partner' AND c.tenant_id = least(a.id, b.id) AND c.peer_tenant_id = greatest(a.id, b.id);
    RETURN QUERY SELECT found, false;
END
$$;

-- `partner` ярианы нөгөө тал, сессийн tenant-аас харахад: нэр, төрөл, түншлэл идэвхтэй эсэх.
-- Хүний гэрийн нэрийг person_isolation нуудаг тул definer.
CREATE FUNCTION registry.conversation_party(p_conversation uuid)
    RETURNS TABLE (party_id uuid, party_name text, party_kind text, open boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT t.id, t.name::text, t.kind::text, registry.are_partners(c.tenant_id, c.peer_tenant_id)
      FROM registry.conversations c
      JOIN registry.tenants t ON t.id = CASE WHEN c.tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
                                             THEN c.peer_tenant_id ELSE c.tenant_id END
     WHERE c.id = p_conversation AND c.kind = 'partner' AND registry.may_read_conversation(p_conversation)
$$;

CREATE OR REPLACE FUNCTION registry.conversation_recipients(p_conversation uuid)
    RETURNS TABLE (user_id uuid, last_read_at timestamptz)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH c AS (
        SELECT c.*, NULLIF(current_setting('app.current_user', true), '')::uuid AS me,
               CASE WHEN c.tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
                    THEN c.peer_tenant_id ELSE c.tenant_id END AS other
          FROM registry.conversations c
         WHERE c.id = p_conversation AND registry.may_read_conversation(p_conversation)
    ), who AS (
        SELECT m.user_id FROM c JOIN workspace.memberships m ON m.tenant_id = c.tenant_id AND m.active
         WHERE c.kind = 'staff'
           AND EXISTS (SELECT 1 FROM registry.conversation_participants p
                        WHERE p.conversation_id = c.id AND p.user_id = m.user_id)
        UNION
        SELECT m.user_id FROM c JOIN workspace.memberships m ON m.tenant_id = c.tenant_id AND m.active
         WHERE c.kind = 'org' AND c.me = c.citizen_id AND registry.holds_message_reply(m.id)
        UNION
        SELECT c.citizen_id FROM c WHERE c.kind = 'org' AND c.me IS DISTINCT FROM c.citizen_id
        UNION
        -- partner: the other side's readers — the home's owner, or the organisation's repliers.
        SELECT t.owner_user_id FROM c JOIN registry.tenants t ON t.id = c.other AND t.kind = 'personal'
         WHERE c.kind = 'partner'
        UNION
        SELECT m.user_id FROM c JOIN workspace.memberships m ON m.tenant_id = c.other AND m.active
          JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation'
         WHERE c.kind = 'partner' AND registry.holds_message_reply(m.id)
    )
    SELECT who.user_id, coalesce(p.last_read_at, 'epoch')
      FROM who CROSS JOIN c
      LEFT JOIN registry.conversation_participants p ON p.conversation_id = c.id AND p.user_id = who.user_id
     WHERE who.user_id IS DISTINCT FROM c.me
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.speaks_for(uuid), registry.are_partners(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.open_partner_conversation(uuid), registry.conversation_party(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.open_partner_conversation(uuid), registry.conversation_party(uuid)
    TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DELETE FROM registry.conversations WHERE kind = 'partner';
DROP FUNCTION registry.conversation_party(uuid);
DROP FUNCTION registry.open_partner_conversation(uuid);

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.conversation_recipients(p_conversation uuid)
    RETURNS TABLE (user_id uuid, last_read_at timestamptz)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH c AS (
        SELECT c.*, NULLIF(current_setting('app.current_user', true), '')::uuid AS me
          FROM registry.conversations c
         WHERE c.id = p_conversation AND registry.may_read_conversation(p_conversation)
    ), who AS (
        SELECT m.user_id FROM c JOIN workspace.memberships m ON m.tenant_id = c.tenant_id AND m.active
         WHERE c.kind = 'staff'
           AND EXISTS (SELECT 1 FROM registry.conversation_participants p
                        WHERE p.conversation_id = c.id AND p.user_id = m.user_id)
        UNION
        SELECT m.user_id FROM c JOIN workspace.memberships m ON m.tenant_id = c.tenant_id AND m.active
         WHERE c.kind = 'org' AND c.me = c.citizen_id AND registry.holds_message_reply(m.id)
        UNION
        SELECT c.citizen_id FROM c WHERE c.kind = 'org' AND c.me IS DISTINCT FROM c.citizen_id
    )
    SELECT who.user_id, coalesce(p.last_read_at, 'epoch')
      FROM who CROSS JOIN c
      LEFT JOIN registry.conversation_participants p ON p.conversation_id = c.id AND p.user_id = who.user_id
     WHERE who.user_id IS DISTINCT FROM c.me
$$;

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

CREATE OR REPLACE FUNCTION registry.may_read_conversation(p_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM registry.conversations c
         WHERE c.id = p_id
           AND (
                (c.kind = 'org' AND c.citizen_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
             OR (c.tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
                 AND EXISTS (
                     SELECT 1 FROM workspace.memberships m
                      WHERE m.tenant_id = c.tenant_id
                        AND m.user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
                        AND m.active
                        AND CASE WHEN c.kind = 'staff' THEN
                                EXISTS (SELECT 1 FROM registry.conversation_participants p
                                         WHERE p.conversation_id = c.id AND p.user_id = m.user_id)
                            ELSE registry.holds_message_reply(m.id)
                            END))
           )
    )
$$;
-- +goose StatementEnd

DROP FUNCTION registry.are_partners(uuid, uuid);
DROP FUNCTION registry.speaks_for(uuid);
DROP INDEX registry.idx_messages_sender_tenant;
ALTER TABLE registry.messages DROP COLUMN sender_tenant_id;
DROP INDEX registry.idx_conversations_peer;
DROP INDEX registry.uq_conversations_partner_pair;
ALTER TABLE registry.conversations DROP CONSTRAINT conversations_peer_check;
ALTER TABLE registry.conversations DROP COLUMN peer_tenant_id;
ALTER TABLE registry.conversations DROP CONSTRAINT conversations_kind_check;
ALTER TABLE registry.conversations ADD CONSTRAINT conversations_kind_check CHECK (kind IN ('staff', 'org'));
