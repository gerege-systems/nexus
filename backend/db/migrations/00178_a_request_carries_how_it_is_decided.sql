-- A request carries how it is decided (docs/REQUESTS.md).
--
-- Each citizen's copy of a request (registry.person_items) may now name two
-- places in its app: screen, the app's own page for this one request — where
-- it is read and decided — and decide, the app's API that takes a simple
-- decision ({"status", "answer"}) so the organisation can finish it straight
-- from its «Хүсэлт» list. Either may be empty: a request decided only on its
-- screen has no decide; one whose app has no page for it has neither. Both are
-- paths on this site.
--
-- publish_person_item gains the two arguments as a new signature; the old one
-- stays, writing neither, so a module built against an older core keeps
-- publishing. organisation_inbox returns them.

-- +goose Up
ALTER TABLE registry.person_items
    ADD COLUMN screen VARCHAR(255) NOT NULL DEFAULT ''
        CONSTRAINT person_items_screen_is_a_site_path CHECK (screen = '' OR (screen LIKE '/%' AND screen NOT LIKE '//%')),
    ADD COLUMN decide VARCHAR(255) NOT NULL DEFAULT ''
        CONSTRAINT person_items_decide_is_a_site_path CHECK (decide = '' OR (decide LIKE '/api/%' AND decide NOT LIKE '//%'));

-- +goose StatementBegin
CREATE FUNCTION registry.publish_person_item(p_user_id uuid, p_provider_tenant_id uuid, p_source_app text, p_source_ref text, p_code text, p_status text, p_answer text, p_screen text, p_decide text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    session_bound  BOOLEAN := coalesce(current_setting('role', true), 'none') <> 'none';
    session_person UUID    := NULLIF(current_setting('app.current_user', true), '')::uuid;
    session_tenant UUID    := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    written        INTEGER;
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'publish_person_item: a person is required'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;
    IF coalesce(p_source_app, '') = '' OR coalesce(p_source_ref, '') = '' THEN
        RAISE EXCEPTION 'publish_person_item: source_app and source_ref are required'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;

    -- (a) a person writing their own list, or (b) an organisation writing in
    -- its own name or in nobody's. See the header for why (b) does not narrow
    -- the person.
    IF session_bound
       AND p_user_id IS DISTINCT FROM session_person
       AND NOT (session_tenant IS NOT NULL
                AND (p_provider_tenant_id IS NULL OR p_provider_tenant_id = session_tenant)) THEN
        RAISE EXCEPTION 'publish_person_item: a session publishes to its own person or in its own organisation''s name'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    INSERT INTO registry.person_items AS existing
        (user_id, provider_tenant_id, source_app, source_ref, code, status, answer, screen, decide)
    VALUES
        (p_user_id, p_provider_tenant_id, p_source_app, p_source_ref, p_code, p_status, coalesce(p_answer, ''),
         coalesce(p_screen, ''), coalesce(p_decide, ''))
    ON CONFLICT (user_id, source_app, source_ref) DO UPDATE
       SET code       = EXCLUDED.code,
           status     = EXCLUDED.status,
           answer     = EXCLUDED.answer,
           screen     = EXCLUDED.screen,
           decide     = EXCLUDED.decide,
           provider_tenant_id = EXCLUDED.provider_tenant_id,
           updated_at = NOW()
     -- An item another organisation already answers for is not rewritten
     -- under a second name. One nobody has picked up (NULL) may be.
     WHERE NOT session_bound
        OR existing.provider_tenant_id IS NULL
        OR existing.provider_tenant_id = EXCLUDED.provider_tenant_id;

    GET DIAGNOSTICS written = ROW_COUNT;
    IF written = 0 THEN
        RAISE EXCEPTION 'publish_person_item: that item belongs to another organisation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
END
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.publish_person_item(uuid, uuid, text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.publish_person_item(uuid, uuid, text, text, text, text, text, text, text) TO gerege_nexus_api, gerege_nexus_tenant;

DROP FUNCTION registry.organisation_inbox(uuid);
-- +goose StatementBegin
CREATE FUNCTION registry.organisation_inbox(p_tenant uuid)
    RETURNS TABLE(id uuid, source_app text, source_ref text, code text, status text, answer text, updated_at timestamptz,
                  requester_name text, requester_email text, screen text, decide text)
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
           u.name::text, u.email::text, i.screen::text, i.decide::text
      FROM registry.person_items i
      JOIN registry.users u ON u.id = i.user_id
     WHERE i.provider_tenant_id = p_tenant
     ORDER BY i.updated_at DESC
     LIMIT 500;
END
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.organisation_inbox(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.organisation_inbox(uuid) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.organisation_inbox(uuid);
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
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.organisation_inbox(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.organisation_inbox(uuid) TO gerege_nexus_api, gerege_nexus_tenant;
DROP FUNCTION registry.publish_person_item(uuid, uuid, text, text, text, text, text, text, text);
ALTER TABLE registry.person_items DROP COLUMN decide, DROP COLUMN screen;
