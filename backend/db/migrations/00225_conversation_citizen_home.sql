-- +goose Up
-- An organisation's conversation with a person (kind 'org') read on the organisation's side names the person's own
-- workspace when the two are partners: the messenger draws the partner and the conversation as one row (the
-- partner's party_id is that workspace), not the conversation and, again, «a partner yet to be written to».
-- Definer: person_isolation hides a person's workspace from an organisation; only a partner's, only to whom may
-- read the conversation, only on the organisation's side.
CREATE FUNCTION registry.conversation_citizen_home(p_conversation uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT h.id FROM registry.conversations c
      JOIN registry.tenants h ON h.owner_user_id = c.citizen_id AND h.kind = 'personal'
     WHERE c.id = p_conversation AND c.kind = 'org'
       AND c.tenant_id::text = current_setting('app.current_tenant', true)
       AND registry.may_read_conversation(p_conversation)
       AND EXISTS (SELECT 1 FROM registry.partnerships p
                    WHERE p.status IN ('pending', 'active')
                      AND least(p.requester_id, p.addressee_id) = least(h.id, c.tenant_id)
                      AND greatest(p.requester_id, p.addressee_id) = greatest(h.id, c.tenant_id))
     ORDER BY h.created_at LIMIT 1
$$;
REVOKE ALL ON FUNCTION registry.conversation_citizen_home(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.conversation_citizen_home(uuid) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION IF EXISTS registry.conversation_citizen_home(uuid);
