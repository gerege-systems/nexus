-- «Чат устгах» (the user's ask 2026-11-14), as Messenger's «Delete conversation»: for the reader only. Their
-- history up to now is gone from their side and the conversation leaves their list; the other side keeps it all.
-- A new message brings it back, with what came after. A partner's chat is not the partnership: deleting it ends
-- nothing («Харилцагч цуцлах» does).

-- +goose Up
-- cleared_at: the reader sees what came after; hidden: off their list until a new message, or they open it again.
ALTER TABLE registry.conversation_participants ADD COLUMN cleared_at TIMESTAMPTZ,
    ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT false;

-- +goose StatementBegin
CREATE FUNCTION registry.clear_conversation(p_conversation uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
BEGIN
    IF NOT registry.may_read_conversation(p_conversation) THEN
        RAISE EXCEPTION 'clear_conversation: no such conversation' USING ERRCODE = 'no_data_found';
    END IF;
    -- As mark_conversation_read: on a citizen's or a partner's thread only ever the reader's own mark, never a
    -- membership (a staff conversation's row is there already). Read too, so other devices drop it (live_read).
    INSERT INTO registry.conversation_participants (conversation_id, user_id, last_read_at, cleared_at, hidden)
    VALUES (p_conversation, NULLIF(current_setting('app.current_user', true), '')::uuid, now(), now(), true)
    ON CONFLICT (conversation_id, user_id) DO UPDATE
        SET last_read_at = greatest(conversation_participants.last_read_at, now()), cleared_at = now(), hidden = true;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- Opened again on purpose (a partner picked, «Мессеж бичих»): back on the list, empty of what was deleted.
CREATE FUNCTION registry.show_conversation(p_conversation uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    UPDATE registry.conversation_participants SET hidden = false
     WHERE conversation_id = p_conversation AND hidden
       AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid;
$$;
-- +goose StatementEnd

-- An app's open work between two workspaces (contract.mn: a contract in draft or signing) keeps their conversation
-- listed the same way. The app writes a row while it is open and deletes it when done; the core reads only the
-- pair. tenant_a < tenant_b, so a pair is one row however it is named.
CREATE TABLE registry.conversation_keeps (
    app        VARCHAR(200) NOT NULL,
    ref        VARCHAR(200) NOT NULL,
    tenant_a   UUID NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    tenant_b   UUID NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (app, ref, tenant_a, tenant_b),
    CHECK (tenant_a < tenant_b)
);
CREATE INDEX idx_conversation_keeps_pair ON registry.conversation_keeps (tenant_a, tenant_b);
CREATE INDEX idx_conversation_keeps_tenant_b ON registry.conversation_keeps (tenant_b);
ALTER TABLE registry.conversation_keeps ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.conversation_keeps FORCE ROW LEVEL SECURITY;
CREATE POLICY platform_path ON registry.conversation_keeps TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, DELETE ON registry.conversation_keeps TO gerege_nexus_api;

-- +goose StatementBegin
-- What is not finished is never deleted (the user's rule): a request for details still waiting on either side
-- or an app's open work (conversation_keeps) keeps its conversation on the list; share cards are not messages,
-- deleting leaves them.
CREATE FUNCTION registry.conversation_waits(p_conversation uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid AS t),
    others AS (
        SELECT x.id FROM registry.conversations c
         CROSS JOIN LATERAL (SELECT c.tenant_id UNION SELECT c.peer_tenant_id
                             UNION SELECT m.tenant_id FROM workspace.memberships m
                                     JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'personal'
                                    WHERE m.user_id = c.citizen_id) x(id)
         WHERE c.id = p_conversation AND x.id IS NOT NULL
    )
    SELECT registry.may_read_conversation(p_conversation) AND (EXISTS (
        SELECT 1 FROM registry.profile_shares s CROSS JOIN me
         WHERE s.status = 'pending' AND s.reciprocal_of IS NULL
           AND ((s.requester_id = me.t AND s.owner_id IN (SELECT id FROM others) AND s.owner_id <> me.t)
             OR (s.owner_id = me.t AND s.requester_id IN (SELECT id FROM others) AND s.requester_id <> me.t)))
     OR EXISTS (
        SELECT 1 FROM registry.conversation_keeps k CROSS JOIN me JOIN others o ON o.id <> me.t
         WHERE k.tenant_a = least(me.t, o.id) AND k.tenant_b = greatest(me.t, o.id)));
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.clear_conversation(uuid), registry.show_conversation(uuid),
    registry.conversation_waits(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.clear_conversation(uuid), registry.show_conversation(uuid),
    registry.conversation_waits(uuid) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.conversation_waits(uuid);
DROP TABLE registry.conversation_keeps;
DROP FUNCTION registry.show_conversation(uuid);
DROP FUNCTION registry.clear_conversation(uuid);
ALTER TABLE registry.conversation_participants DROP COLUMN hidden, DROP COLUMN cleared_at;
