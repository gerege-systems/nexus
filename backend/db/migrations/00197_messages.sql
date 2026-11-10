-- Мессеж: иргэн ба байгууллагын хооронд, эсвэл нэг байгууллагын ажилтнуудын дунд.
--
--   * `conversations.kind`:
--       - `org` — нэг иргэн (`citizen_id`) ба нэг байгууллага. Иргэнд нэг
--         байгууллагатай нэг л яриа. Байгууллагын талыг админ болон
--         `messages.reply` эрхтэй ажилтан уншиж, байгууллагын нэрээр
--         (`as_tenant`) хариулна.
--       - `staff` — нэг байгууллагын ажилтнуудын яриа; гишүүнчлэл нь
--         `conversation_participants`.
--   * `conversation_participants` — `staff` ярианд гишүүнчлэл, `org` ярианд
--     зөвхөн хэн хаана хүртэл уншсаныг тэмдэглэнэ.
--   * Хэн унших вэ гэдгийг `may_read_conversation` ганцаараа шийднэ: RLS ч,
--     `post_message` ч түүнийг дуудна. Go handler WHERE-ээ мартсан ч өөр хүний
--     яриа харагдахгүй. Админыг auth.RequirePermission-тэй адил тодорхойлно
--     (auth.HoldsAdminSQL, access.SQLPermissionStore).
--   * Tenant role хүснэгтэд шууд бичихгүй: мессежийг `post_message`-ээр л
--     бичнэ (хаалт, хурдны хязгаар, `as_tenant`-ийг тэр шийднэ). Яриа нээх,
--     гишүүн нэмэх, гарах, хаах, уншсан тэмдэг — бүгд доорх definer функцээр,
--     тус бүр сессийг өөрөө шалгана.
--   * `messages.reply` эрх: одоо байгаа бүх `manager` үүрэгт олгоно, шинэ
--     байгууллагын `manager` ч авна (seed_tenant_access_roles).

-- +goose Up
CREATE TABLE registry.conversations (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    kind            VARCHAR(8)   NOT NULL CHECK (kind IN ('staff', 'org')),
    tenant_id       UUID         NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    citizen_id      UUID         REFERENCES registry.users(id) ON DELETE CASCADE,
    title           VARCHAR(120) NOT NULL DEFAULT '',
    created_by      UUID,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    last_message_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    blocked_at      TIMESTAMPTZ,
    CHECK ((kind = 'org') = (citizen_id IS NOT NULL))
);
CREATE UNIQUE INDEX uq_conversations_org_citizen ON registry.conversations (tenant_id, citizen_id) WHERE kind = 'org';
CREATE INDEX idx_conversations_tenant ON registry.conversations (tenant_id, last_message_at DESC);
CREATE INDEX idx_conversations_citizen ON registry.conversations (citizen_id, last_message_at DESC);

CREATE TABLE registry.conversation_participants (
    conversation_id UUID        NOT NULL REFERENCES registry.conversations(id) ON DELETE CASCADE,
    user_id         UUID        NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    last_read_at    TIMESTAMPTZ NOT NULL DEFAULT 'epoch',
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX idx_conversation_participants_user ON registry.conversation_participants (user_id);

CREATE TABLE registry.messages (
    id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID          NOT NULL REFERENCES registry.conversations(id) ON DELETE CASCADE,
    sender_id       UUID          REFERENCES registry.users(id) ON DELETE SET NULL,
    as_tenant       BOOLEAN       NOT NULL DEFAULT false,
    body            VARCHAR(4000) NOT NULL CHECK (length(btrim(body)) > 0),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX idx_messages_conversation ON registry.messages (conversation_id, created_at, id);
-- post_message-ийн хурдны хязгаар бичигчийн сүүлийн минутыг тоолно.
CREATE INDEX idx_messages_sender ON registry.messages (sender_id, created_at);

-- +goose StatementBegin
-- Иргэнд байгууллагын нэрээр хэн хариулах вэ: идэвхтэй гишүүнчлэлтэй, тухайн
-- байгууллагын идэвхтэй admin үүрэгтэй эсвэл `messages.reply` эрхтэй. Хэн унших
-- (may_read_conversation), хэнд мэдэгдэх (conversation_recipients) хоёулаа үүнийг
-- дуудна, тиймээс хоёр нь зөрөхгүй.
CREATE FUNCTION registry.holds_message_reply(p_membership uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM workspace.memberships m
         WHERE m.id = p_membership AND m.active
           AND (
                -- auth.HoldsAdminSQL
                EXISTS (SELECT 1 FROM workspace.membership_roles mr
                          JOIN workspace.roles r ON r.id = mr.role_id
                         WHERE mr.membership_id = m.id AND r.tenant_id = m.tenant_id
                           AND r.code = 'admin' AND r.active)
                -- access.SQLPermissionStore.GetUserPermissions
                OR EXISTS (SELECT 1 FROM workspace.membership_roles mr
                             JOIN workspace.role_permissions rp ON rp.role_id = mr.role_id
                             JOIN registry.permissions pm ON pm.id = rp.permission_id
                             JOIN workspace.roles r ON r.id = mr.role_id AND r.tenant_id = m.tenant_id AND r.active
                            WHERE mr.membership_id = m.id AND pm.code = 'messages.reply'))
    )
$$;

CREATE FUNCTION registry.may_read_conversation(p_id uuid) RETURNS boolean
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

CREATE FUNCTION registry.post_message(p_conversation uuid, p_body text) RETURNS registry.messages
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

-- Зөвхөн дээрх definer функцүүд дуудна (эзэмшигчийн эрхээр); tenant role-д олгохгүй.
REVOKE ALL ON FUNCTION registry.holds_message_reply(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.may_read_conversation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.may_read_conversation(uuid) TO gerege_nexus_api, gerege_nexus_tenant;
REVOKE ALL ON FUNCTION registry.post_message(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.post_message(uuid, text) TO gerege_nexus_api, gerege_nexus_tenant;

-- Үлдсэн бичилт бүр definer функцээр: tenant role хүснэгтэд INSERT/DELETE
-- хийхгүй. Функц бүр сессийг (app.current_user, app.current_tenant) өөрөө
-- шалгана; яриандаа хамааралгүй бол `no_data_found` (404), эрхгүй бол
-- `insufficient_privilege` (403), буруу оролт бол `invalid_parameter_value`.

-- Иргэн гэрээсээ байгууллагад бичих яриагаа нээнэ. Байгууллага нь
-- /me/directory/organisations-ийн жагсаалтад орох ёстой (person/directory.go).
-- +goose StatementBegin
CREATE FUNCTION registry.open_org_conversation(p_slug text)
    RETURNS TABLE (conversation_id uuid, created boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me     uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    home   uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    target uuid;
    found  registry.conversations;
BEGIN
    IF me IS NULL OR NOT EXISTS (SELECT 1 FROM registry.tenants
                                  WHERE id = home AND kind = 'personal' AND owner_user_id = me) THEN
        RAISE EXCEPTION 'open_org_conversation: a citizen writes from their own home'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT t.id INTO target FROM registry.tenants t
     WHERE t.slug = p_slug AND t.kind = 'organisation' AND t.suspended_at IS NULL
       AND t.deletion_scheduled_at IS NULL AND t.join_policy <> 'closed' AND NOT t.sandbox;
    IF target IS NULL THEN
        RAISE EXCEPTION 'open_org_conversation: no listed organisation %', p_slug USING ERRCODE = 'no_data_found';
    END IF;

    INSERT INTO registry.conversations (kind, tenant_id, citizen_id, created_by)
    VALUES ('org', target, me, me)
    ON CONFLICT (tenant_id, citizen_id) WHERE kind = 'org' DO NOTHING
    RETURNING * INTO found;
    IF found.id IS NOT NULL THEN
        RETURN QUERY SELECT found.id, true;
        RETURN;
    END IF;
    SELECT * INTO found FROM registry.conversations c
     WHERE c.kind = 'org' AND c.tenant_id = target AND c.citizen_id = me;
    IF found.blocked_at IS NOT NULL THEN
        RAISE EXCEPTION 'blocked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY SELECT found.id, false;
END
$$;

-- Ажилтан өөрийн байгууллагын идэвхтэй гишүүдтэй яриа нээнэ. Хоёр хүний,
-- гарчиггүй яриа давхардахгүй: байгаа бол түүнийг буцаана.
CREATE FUNCTION registry.open_staff_conversation(p_members uuid[], p_title text)
    RETURNS TABLE (conversation_id uuid, created boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me      uuid   := NULLIF(current_setting('app.current_user', true), '')::uuid;
    org     uuid   := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    members uuid[] := ARRAY(SELECT DISTINCT u FROM unnest(coalesce(p_members, '{}') || me) u WHERE u IS NOT NULL ORDER BY u);
    title   text   := btrim(coalesce(p_title, ''));
    found   uuid;
BEGIN
    IF me IS NULL OR NOT EXISTS (SELECT 1 FROM workspace.memberships m JOIN registry.tenants t ON t.id = m.tenant_id
                                  WHERE m.tenant_id = org AND m.user_id = me AND m.active AND t.kind = 'organisation') THEN
        RAISE EXCEPTION 'open_staff_conversation: only an active member of an organisation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF cardinality(members) < 2 THEN
        RAISE EXCEPTION 'open_staff_conversation: name somebody else' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(members) u
                WHERE NOT EXISTS (SELECT 1 FROM workspace.memberships m
                                   WHERE m.tenant_id = org AND m.user_id = u AND m.active)) THEN
        RAISE EXCEPTION 'open_staff_conversation: not an active member of this organisation'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF cardinality(members) = 2 AND title = '' THEN
        -- Two people pressing "write" to each other at once still get one conversation.
        PERFORM pg_advisory_xact_lock(hashtextextended(org::text || array_to_string(members, ','), 0));
        SELECT c.id INTO found FROM registry.conversations c
          JOIN registry.conversation_participants mine ON mine.conversation_id = c.id AND mine.user_id = me
         WHERE c.kind = 'staff' AND c.tenant_id = org AND c.title = ''
           AND ARRAY(SELECT p.user_id FROM registry.conversation_participants p
                      WHERE p.conversation_id = c.id ORDER BY p.user_id) = members
         LIMIT 1;
        IF found IS NOT NULL THEN
            RETURN QUERY SELECT found, false;
            RETURN;
        END IF;
    END IF;

    INSERT INTO registry.conversations (kind, tenant_id, title, created_by)
    VALUES ('staff', org, title, me) RETURNING id INTO found;
    INSERT INTO registry.conversation_participants (conversation_id, user_id)
    SELECT found, u FROM unnest(members) u;
    RETURN QUERY SELECT found, true;
END
$$;

-- Ажилтны ярианд өөрийн байгууллагын идэвхтэй гишүүн нэмнэ.
CREATE FUNCTION registry.add_conversation_members(p_conversation uuid, p_users uuid[]) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    c registry.conversations;
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'add_conversation_members: no such conversation' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT * INTO c FROM registry.conversations WHERE id = p_conversation;
    IF c.kind <> 'staff' THEN
        RAISE EXCEPTION 'add_conversation_members: only a staff conversation has members'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(coalesce(p_users, '{}')) u
                WHERE u IS NULL OR NOT EXISTS (SELECT 1 FROM workspace.memberships m
                                                WHERE m.tenant_id = c.tenant_id AND m.user_id = u AND m.active)) THEN
        RAISE EXCEPTION 'add_conversation_members: not an active member of this organisation'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;
    INSERT INTO registry.conversation_participants (conversation_id, user_id)
    SELECT p_conversation, u FROM unnest(p_users) u
    ON CONFLICT DO NOTHING;
END
$$;

-- Ажилтны ярианаас гарна.
CREATE FUNCTION registry.leave_conversation(p_conversation uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'leave_conversation: no such conversation' USING ERRCODE = 'no_data_found';
    END IF;
    IF (SELECT kind FROM registry.conversations WHERE id = p_conversation) <> 'staff' THEN
        RAISE EXCEPTION 'leave_conversation: only a staff conversation is left' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    DELETE FROM registry.conversation_participants
     WHERE conversation_id = p_conversation
       AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid;
END
$$;

-- Байгууллагын тал иргэний яриаг хаана / нээнэ. Хаалттай ч иргэн хуучнаа уншина.
CREATE FUNCTION registry.block_conversation(p_conversation uuid, p_blocked boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me  uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    org uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    c   registry.conversations;
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'block_conversation: no such conversation' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT * INTO c FROM registry.conversations WHERE id = p_conversation FOR UPDATE;
    IF c.kind <> 'org' THEN
        RAISE EXCEPTION 'block_conversation: only a citizen''s thread is blocked' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    -- may_read lets the citizen in too; only the organisation's side blocks.
    IF c.tenant_id IS DISTINCT FROM org OR c.citizen_id = me THEN
        RAISE EXCEPTION 'block_conversation: only the organisation blocks' USING ERRCODE = 'insufficient_privilege';
    END IF;
    UPDATE registry.conversations
       SET blocked_at = CASE WHEN p_blocked THEN coalesce(blocked_at, now()) END
     WHERE id = p_conversation;
END
$$;

-- Уншсан тэмдэг: цагийг сервер өгнө, клиент биш.
CREATE FUNCTION registry.mark_conversation_read(p_conversation uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'mark_conversation_read: no such conversation' USING ERRCODE = 'no_data_found';
    END IF;
    -- For a staff conversation may_read already needs the row, so this only
    -- ever inserts a read mark on a citizen's thread, never a membership.
    INSERT INTO registry.conversation_participants (conversation_id, user_id, last_read_at)
    VALUES (p_conversation, NULLIF(current_setting('app.current_user', true), '')::uuid, now())
    ON CONFLICT (conversation_id, user_id) DO UPDATE SET last_read_at = greatest(conversation_participants.last_read_at, now());
END
$$;

-- Иргэний нэр: байгууллагын ажилтан иргэнтэй гишүүнчлэл хуваалцдаггүй тул
-- registry.users-ийн person_isolation түүнийг нуудаг.
CREATE FUNCTION registry.conversation_citizen_name(p_conversation uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT u.name::text FROM registry.conversations c JOIN registry.users u ON u.id = c.citizen_id
     WHERE c.id = p_conversation AND registry.may_read_conversation(p_conversation)
$$;

-- Байгууллагын нэрээр хариулсан ажилтны нэр: иргэн түүнийг байгууллагын
-- нэрийн доор жижгээр уншина. person_isolation иргэнээс ажилтныг нуудаг тул
-- definer; зөвхөн уншиж болох ярианы as_tenant мессежид.
CREATE FUNCTION registry.message_staff_name(p_message uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT u.name::text FROM registry.messages m JOIN registry.users u ON u.id = m.sender_id
     WHERE m.id = p_message AND m.as_tenant AND registry.may_read_conversation(m.conversation_id)
$$;

-- Шинэ мессежийг хэнд мэдэгдэх вэ, тус бүрийн уншсан тэмдэгтэй (мэдэгдлийн
-- түлхүүр түүгээр давхардлаа арилгана). Бичигч өөрөө орохгүй.
--   staff: идэвхтэй оролцогчид;
--   org, иргэн бичвэл: holds_message_reply (may_read-тэй нэг дүрэм);
--   org, ажилтан бичвэл: иргэн.
CREATE FUNCTION registry.conversation_recipients(p_conversation uuid)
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
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.open_org_conversation(text), registry.open_staff_conversation(uuid[], text),
    registry.add_conversation_members(uuid, uuid[]), registry.leave_conversation(uuid),
    registry.block_conversation(uuid, boolean), registry.mark_conversation_read(uuid),
    registry.conversation_citizen_name(uuid), registry.message_staff_name(uuid), registry.conversation_recipients(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.open_org_conversation(text), registry.open_staff_conversation(uuid[], text),
    registry.add_conversation_members(uuid, uuid[]), registry.leave_conversation(uuid),
    registry.block_conversation(uuid, boolean), registry.mark_conversation_read(uuid),
    registry.conversation_citizen_name(uuid), registry.message_staff_name(uuid), registry.conversation_recipients(uuid)
    TO gerege_nexus_api, gerege_nexus_tenant;

ALTER TABLE registry.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.conversations FORCE ROW LEVEL SECURITY;
CREATE POLICY conversation_party ON registry.conversations FOR SELECT TO gerege_nexus_tenant
    USING (registry.may_read_conversation(id));
CREATE POLICY platform_path ON registry.conversations TO gerege_nexus_api USING (true) WITH CHECK (true);

ALTER TABLE registry.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.conversation_participants FORCE ROW LEVEL SECURITY;
CREATE POLICY conversation_party ON registry.conversation_participants FOR SELECT TO gerege_nexus_tenant
    USING (registry.may_read_conversation(conversation_id));
CREATE POLICY platform_path ON registry.conversation_participants TO gerege_nexus_api USING (true) WITH CHECK (true);

ALTER TABLE registry.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.messages FORCE ROW LEVEL SECURITY;
CREATE POLICY conversation_party ON registry.messages FOR SELECT TO gerege_nexus_tenant
    USING (registry.may_read_conversation(conversation_id));
CREATE POLICY platform_path ON registry.messages TO gerege_nexus_api USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON registry.conversations, registry.conversation_participants, registry.messages
    TO gerege_nexus_api;
GRANT SELECT ON registry.conversations, registry.conversation_participants, registry.messages TO gerege_nexus_tenant;

INSERT INTO registry.permissions (code, name, description)
VALUES ('messages.reply', 'Reply as the organisation', 'Read and answer citizens'' messages to this organisation')
ON CONFLICT DO NOTHING;

INSERT INTO workspace.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM workspace.roles r
  JOIN registry.permissions p ON p.code = 'messages.reply'
 WHERE r.code = 'manager'
ON CONFLICT DO NOTHING;

-- 00194-ийнхтэй ижил, зөвхөн manager нь `messages.reply`-г нэрээр нь авна:
-- энэ код `*.read`, `*.manage`-ийн аль нь ч биш.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.seed_tenant_access_roles() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.kind = 'personal' THEN
        -- Гишүүнчлэлийн trigger нь яг үүнийг хайдаг. Энэ мөрийг нэрлэхдээ
        -- өөрчилвөл гэрийн эзэн эрхгүй үлдэнэ — хоёр trigger нэг мөрөөр
        -- холбогдож байгааг санах хэрэгтэй.
        INSERT INTO roles (tenant_id, code, name, description, is_system)
        VALUES (NEW.id, 'user', 'User', 'Standard read access and self-service actions', TRUE)
        ON CONFLICT (tenant_id, code) DO NOTHING;

        INSERT INTO role_permissions (role_id, permission_id)
        SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
        WHERE r.tenant_id = NEW.id AND r.code = 'user' AND p.code LIKE '%.read' AND NOT p.root_only
        ON CONFLICT DO NOTHING;

        RETURN NEW;
    END IF;

    INSERT INTO roles (tenant_id, code, name, description, is_system)
    VALUES
        (NEW.id, 'admin', 'Administrator', 'Full access to this organisation', TRUE),
        (NEW.id, 'manager', 'Manager', 'Operational access to installed apps', TRUE),
        (NEW.id, 'user', 'User', 'Standard read access and self-service actions', TRUE)
    ON CONFLICT (tenant_id, code) DO NOTHING;

    INSERT INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
    WHERE r.tenant_id = NEW.id AND NOT p.root_only AND (
        r.code = 'admin'
        OR (r.code = 'manager' AND (p.code LIKE '%.read' OR p.code LIKE '%.manage' OR p.code = 'messages.reply'))
        OR (r.code = 'user' AND p.code LIKE '%.read')
    ) ON CONFLICT DO NOTHING;
    RETURN NEW;
END;
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.seed_tenant_access_roles() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.kind = 'personal' THEN
        -- Гишүүнчлэлийн trigger нь яг үүнийг хайдаг. Энэ мөрийг нэрлэхдээ
        -- өөрчилвөл гэрийн эзэн эрхгүй үлдэнэ — хоёр trigger нэг мөрөөр
        -- холбогдож байгааг санах хэрэгтэй.
        INSERT INTO roles (tenant_id, code, name, description, is_system)
        VALUES (NEW.id, 'user', 'User', 'Standard read access and self-service actions', TRUE)
        ON CONFLICT (tenant_id, code) DO NOTHING;

        INSERT INTO role_permissions (role_id, permission_id)
        SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
        WHERE r.tenant_id = NEW.id AND r.code = 'user' AND p.code LIKE '%.read' AND NOT p.root_only
        ON CONFLICT DO NOTHING;

        RETURN NEW;
    END IF;

    INSERT INTO roles (tenant_id, code, name, description, is_system)
    VALUES
        (NEW.id, 'admin', 'Administrator', 'Full access to this organisation', TRUE),
        (NEW.id, 'manager', 'Manager', 'Operational access to installed apps', TRUE),
        (NEW.id, 'user', 'User', 'Standard read access and self-service actions', TRUE)
    ON CONFLICT (tenant_id, code) DO NOTHING;

    INSERT INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
    WHERE r.tenant_id = NEW.id AND NOT p.root_only AND (
        r.code = 'admin'
        OR (r.code = 'manager' AND (p.code LIKE '%.read' OR p.code LIKE '%.manage'))
        OR (r.code = 'user' AND p.code LIKE '%.read')
    ) ON CONFLICT DO NOTHING;
    RETURN NEW;
END;
$$;
-- +goose StatementEnd

DELETE FROM workspace.role_permissions
 WHERE permission_id = (SELECT id FROM registry.permissions WHERE code = 'messages.reply');
DELETE FROM registry.permissions WHERE code = 'messages.reply';
DROP FUNCTION registry.conversation_recipients(uuid);
DROP FUNCTION registry.message_staff_name(uuid);
DROP FUNCTION registry.conversation_citizen_name(uuid);
DROP FUNCTION registry.mark_conversation_read(uuid);
DROP FUNCTION registry.block_conversation(uuid, boolean);
DROP FUNCTION registry.leave_conversation(uuid);
DROP FUNCTION registry.add_conversation_members(uuid, uuid[]);
DROP FUNCTION registry.open_staff_conversation(uuid[], text);
DROP FUNCTION registry.open_org_conversation(text);
DROP FUNCTION registry.post_message(uuid, text);
DROP TABLE registry.messages;
DROP TABLE registry.conversation_participants;
DROP TABLE registry.conversations;
DROP FUNCTION registry.may_read_conversation(uuid);
DROP FUNCTION registry.holds_message_reply(uuid);
