-- Өөрчлөлт болсон агшинд нээлттэй хуудсанд хэлнэ (2026-11-14): харилцагч болох, хүсэлт, мессеж, мэдэгдэл.
-- Хуудас хугацаагаар асуухын оронд (30 секунд тутам) сошиал аппын адил өөрчлөлт болмогц дахин уншина.
-- Триггер бүр "nexus_live" сувагт сэдэв (partners, messages, notifications) ба хамаарах хэрэглэгчдийг
-- pg_notify-аар илгээнэ; backend нэг холболтоор LISTEN хийж тухайн хэрэглэгчийн SSE урсгалд дамжуулна
-- (internal/platform/live, GET /api/v1/me/live). Мэдэгдэл өгөгдөл агуулахгүй, зөвхөн сэдэв.

-- +goose Up

-- +goose StatementBegin
-- The people who see a workspace's partners and messages: a person's home's owner; an organisation's
-- active members.
CREATE FUNCTION registry.live_users_of(p_tenants uuid[]) RETURNS uuid[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT coalesce(array_agg(DISTINCT u), '{}') FROM (
        SELECT t.owner_user_id AS u FROM registry.tenants t
         WHERE t.id = ANY (p_tenants) AND t.kind = 'personal' AND t.owner_user_id IS NOT NULL
        UNION
        SELECT m.user_id FROM workspace.memberships m WHERE m.tenant_id = ANY (p_tenants) AND m.active
    ) x WHERE u IS NOT NULL
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE FUNCTION registry.live_send(p_topic text, p_users uuid[]) RETURNS void
    LANGUAGE sql VOLATILE
    SET search_path = pg_catalog, pg_temp
    AS $$
    SELECT pg_notify('nexus_live', json_build_object('t', p_topic, 'u', p_users)::text)
    WHERE cardinality(p_users) > 0
$$;
-- +goose StatementEnd

-- Only the triggers below (as the owner) call these.
REVOKE ALL ON FUNCTION registry.live_users_of(uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.live_send(text, uuid[]) FROM PUBLIC;

-- +goose StatementBegin
-- A partnership asked, answered, labelled or ended: both sides' «Харилцагчид» and «Хүсэлт».
CREATE FUNCTION registry.live_partnerships() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE r registry.partnerships;
BEGIN
    r := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    PERFORM registry.live_send('partners', registry.live_users_of(ARRAY[r.requester_id, r.addressee_id]));
    RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER live_partnerships AFTER INSERT OR UPDATE OR DELETE ON registry.partnerships
    FOR EACH ROW EXECUTE FUNCTION registry.live_partnerships();

-- +goose StatementBegin
-- What a partner shares asked, given or taken back: the partner cards on both sides.
CREATE FUNCTION registry.live_profile_shares() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE r registry.profile_shares;
BEGIN
    r := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    PERFORM registry.live_send('partners', registry.live_users_of(ARRAY[r.requester_id, r.owner_id]));
    RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER live_profile_shares AFTER INSERT OR UPDATE OR DELETE ON registry.profile_shares
    FOR EACH ROW EXECUTE FUNCTION registry.live_profile_shares();

-- +goose StatementBegin
-- A message: everyone in its conversation — the workspace's people, the partner's, the citizen, the
-- staff conversation's participants.
CREATE FUNCTION registry.live_messages() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE c registry.conversations;
BEGIN
    SELECT * INTO c FROM registry.conversations WHERE id = NEW.conversation_id;
    IF NOT FOUND THEN RETURN NULL; END IF;
    PERFORM registry.live_send('messages', ARRAY(
        SELECT DISTINCT u FROM (
            SELECT unnest(registry.live_users_of(ARRAY[c.tenant_id, c.peer_tenant_id])) AS u
            UNION SELECT c.citizen_id
            UNION SELECT p.user_id FROM registry.conversation_participants p WHERE p.conversation_id = c.id
        ) x WHERE u IS NOT NULL));
    RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER live_messages AFTER INSERT ON registry.messages
    FOR EACH ROW EXECUTE FUNCTION registry.live_messages();

-- +goose StatementBegin
-- Read on one device: the unread marks on the person's others.
CREATE FUNCTION registry.live_read() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    PERFORM registry.live_send('messages', ARRAY[NEW.user_id]);
    RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER live_read AFTER UPDATE OF last_read_at ON registry.conversation_participants
    FOR EACH ROW EXECUTE FUNCTION registry.live_read();

-- +goose StatementBegin
-- A notification (a request among them), or one read: the bell and «Хүсэлт».
CREATE FUNCTION registry.live_notifications() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    PERFORM registry.live_send('notifications', ARRAY[NEW.user_id]);
    RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER live_notifications AFTER INSERT OR UPDATE OF read_at ON registry.notifications
    FOR EACH ROW EXECUTE FUNCTION registry.live_notifications();

-- +goose Down
DROP TRIGGER IF EXISTS live_notifications ON registry.notifications;
DROP TRIGGER IF EXISTS live_read ON registry.conversation_participants;
DROP TRIGGER IF EXISTS live_messages ON registry.messages;
DROP TRIGGER IF EXISTS live_profile_shares ON registry.profile_shares;
DROP TRIGGER IF EXISTS live_partnerships ON registry.partnerships;
DROP FUNCTION IF EXISTS registry.live_notifications();
DROP FUNCTION IF EXISTS registry.live_read();
DROP FUNCTION IF EXISTS registry.live_messages();
DROP FUNCTION IF EXISTS registry.live_profile_shares();
DROP FUNCTION IF EXISTS registry.live_partnerships();
DROP FUNCTION IF EXISTS registry.live_send(text, uuid[]);
DROP FUNCTION IF EXISTS registry.live_users_of(uuid[]);
