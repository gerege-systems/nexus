-- An organisation's own «Хүсэлт»: what citizens asked of it, and what it asked of them.
--
-- A request has two copies (docs/REQUESTS.md). The citizen's is
-- registry.person_items, which names the organisation that has it
-- (provider_tenant_id) — every app's requests, the join among them. What an
-- organisation asks of a citizen is a notification whose kind is "ask" or
-- "ask.…" (nexus.KindAsk), which names the organisation that sent it
-- (sender_tenant_id). Both tables are the person's under row-level security,
-- so the organisation reads its side through these two functions: a bound
-- session reads only the organisation it acts in, as join_request_askers does.

-- +goose Up
-- +goose StatementBegin
CREATE FUNCTION registry.organisation_inbox(p_tenant uuid)
    RETURNS TABLE(id uuid, source_app text, source_ref text, code text, status text, answer text, updated_at timestamptz,
                  requester_name text, requester_email text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_tenant IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid THEN
        RAISE EXCEPTION 'organisation_inbox: a session reads only the organisation it acts in'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY
    SELECT i.id, i.source_app::text, i.source_ref::text, i.code::text, i.status::text, i.answer::text, i.updated_at,
           u.name::text, u.email::text
      FROM registry.person_items i
      JOIN registry.users u ON u.id = i.user_id
     WHERE i.provider_tenant_id = p_tenant
     ORDER BY i.updated_at DESC
     LIMIT 500;
END
$$;

CREATE FUNCTION registry.organisation_outbox(p_tenant uuid, p_locale text)
    RETURNS TABLE(id uuid, app_id text, title text, link text, created_at timestamptz, read_at timestamptz,
                  recipient_name text, recipient_email text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_tenant IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid THEN
        RAISE EXCEPTION 'organisation_outbox: a session reads only the organisation it acts in'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY
    SELECT n.id, n.app_id::text, coalesce(n.title->>p_locale, n.title->>'mn'), n.link::text, n.created_at, n.read_at,
           u.name::text, u.email::text
      FROM registry.notifications n
      JOIN registry.users u ON u.id = n.user_id
     WHERE n.sender_tenant_id = p_tenant AND (n.kind = 'ask' OR n.kind LIKE 'ask.%')
     ORDER BY n.created_at DESC
     LIMIT 500;
END
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.organisation_inbox(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.organisation_inbox(uuid) TO gerege_nexus_api, gerege_nexus_tenant;
REVOKE ALL ON FUNCTION registry.organisation_outbox(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.organisation_outbox(uuid, text) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.organisation_outbox(uuid, text);
DROP FUNCTION registry.organisation_inbox(uuid);
