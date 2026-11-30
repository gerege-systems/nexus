-- «Уншсан» нөгөө талд (docs/MESSAGES.md, 6-р шат): ярианы нөгөө тал хамгийн сүүлд хэзээ уншсан. Иргэнд
-- байгууллагын аль ч ажилтан уншсан нь «байгууллага уншсан»; ажилтанд иргэн; бүлэгт хэн нэг нь; түншид нөгөө
-- ажлын орчны хүн. Хэн уншсаныг бус, хэзээ гэдгийг л хэлнэ. Уншсан тэмдэг нөгөө талд ч live-аар хүрнэ.

-- +goose Up
-- +goose StatementBegin
CREATE FUNCTION registry.conversation_seen_at(p_conversation uuid) RETURNS timestamptz
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (
        SELECT NULLIF(current_setting('app.current_user', true), '')::uuid AS id,
               NULLIF(current_setting('app.current_tenant', true), '')::uuid AS here
    ), c AS (
        SELECT c.* FROM registry.conversations c WHERE c.id = p_conversation AND registry.may_read_conversation(p_conversation)
    )
    SELECT max(p.last_read_at) FROM c CROSS JOIN me
      JOIN registry.conversation_participants p ON p.conversation_id = c.id AND p.user_id <> me.id
     WHERE p.last_read_at > 'epoch'
       AND CASE c.kind
             -- The citizen reads the organisation's side; the organisation's side reads the citizen.
             WHEN 'org' THEN (me.id = c.citizen_id) <> (p.user_id = c.citizen_id)
             -- A partner: the other workspace's people, not my colleagues.
             WHEN 'partner' THEN NOT EXISTS (SELECT 1 FROM workspace.memberships m
                                               WHERE m.tenant_id = me.here AND m.user_id = p.user_id AND m.active)
                             AND NOT EXISTS (SELECT 1 FROM registry.tenants t
                                               WHERE t.id = me.here AND t.owner_user_id = p.user_id)
             ELSE true
           END
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.conversation_seen_at(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.conversation_seen_at(uuid) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose StatementBegin
-- Read: the reader's other devices, and the conversation's other participants (their «Уншсан»).
CREATE OR REPLACE FUNCTION registry.live_read() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    PERFORM registry.live_send('messages', ARRAY(
        SELECT p.user_id FROM registry.conversation_participants p WHERE p.conversation_id = NEW.conversation_id
        UNION SELECT NEW.user_id));
    RETURN NULL;
END $$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.live_read() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    PERFORM registry.live_send('messages', ARRAY[NEW.user_id]);
    RETURN NULL;
END $$;
-- +goose StatementEnd
DROP FUNCTION registry.conversation_seen_at(uuid);
