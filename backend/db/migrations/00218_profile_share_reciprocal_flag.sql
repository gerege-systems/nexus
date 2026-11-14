-- A request's card says whether it was asked or given back (migration 00215: who asks gives theirs): the one
-- shared back is not «Мэдээлэл хүссэн» on either side. And only what the asker has filled in is given back: an
-- empty detail is not shared (none filled in, nothing is given back).

-- +goose Up
DROP FUNCTION registry.my_profile_shares();
-- +goose StatementBegin
CREATE FUNCTION registry.my_profile_shares()
    RETURNS TABLE (id uuid, incoming boolean, party_id uuid, party_name text, party_kind text, bundle text, fields text[],
                   shared text[], purpose text, status text, expires_at timestamptz, created_at timestamptz,
                   decided_at timestamptz, reads bigint, reciprocal boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid AS t)
    SELECT s.id, s.owner_id = me.t, o.id, o.name::text, o.kind::text, s.bundle::text, s.fields, s.shared, s.purpose::text,
           CASE WHEN s.status = 'approved' AND s.expires_at <= now() THEN 'expired' ELSE s.status::text END,
           s.expires_at, s.created_at, s.decided_at,
           (SELECT count(*) FROM registry.profile_access_log l WHERE l.share_id = s.id),
           s.reciprocal_of IS NOT NULL
      FROM registry.profile_shares s CROSS JOIN me
      JOIN registry.tenants o ON o.id = CASE WHEN s.owner_id = me.t THEN s.requester_id ELSE s.owner_id END
     WHERE (s.owner_id = me.t AND registry.manages_profile(me.t))
        OR (s.requester_id = me.t AND registry.acts_for_partner(me.t, 'partners.read'))
     ORDER BY s.created_at DESC
     LIMIT 500
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.my_profile_shares() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.my_profile_shares() TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.respond_profile_share(p_id uuid, p_accept boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
    give text[];
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL OR NOT registry.manages_profile(s.owner_id) THEN
        RAISE EXCEPTION 'respond_profile_share: no such request here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status <> 'pending' THEN
        RAISE EXCEPTION 'respond_profile_share: already answered' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF p_accept AND NOT registry.are_partners(s.requester_id, s.owner_id) THEN
        RAISE EXCEPTION 'respond_profile_share: no longer partners' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.profile_shares
       SET status = CASE WHEN p_accept THEN 'approved' ELSE 'declined' END,
           shared = CASE WHEN p_accept THEN fields ELSE '{}' END,
           decided_by = NULLIF(current_setting('app.current_user', true), '')::uuid, decided_at = now()
     WHERE id = p_id;
    IF p_accept AND s.reciprocal_of IS NULL THEN
        SELECT registry.profile_counterparts(s.fields, CASE WHEN t.kind = 'personal' THEN 'person' ELSE 'organisation' END)
          INTO give FROM registry.tenants t WHERE t.id = s.requester_id;
        -- Only what the asker has filled in: an empty detail is not shared.
        SELECT array_agg(g ORDER BY array_position(give, g)) INTO give
          FROM unnest(give) g
         WHERE EXISTS (SELECT 1 FROM registry.profile_of(s.requester_id) p WHERE p.code = g AND btrim(p.value) <> '');
        -- The requester agreed by asking: theirs is shared back, approved, for as long.
        IF coalesce(cardinality(give), 0) > 0 THEN
            INSERT INTO registry.profile_shares (requester_id, owner_id, bundle, fields, shared, purpose, status, expires_at,
                                                 requested_by, decided_by, decided_at, reciprocal_of)
            VALUES (s.owner_id, s.requester_id, s.bundle, give, give, left(s.purpose, 300), 'approved', s.expires_at,
                    s.requested_by, s.requested_by, now(), s.id)
            ON CONFLICT DO NOTHING;
        END IF;
    END IF;
END
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.respond_profile_share(p_id uuid, p_accept boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
    give text[];
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL OR NOT registry.manages_profile(s.owner_id) THEN
        RAISE EXCEPTION 'respond_profile_share: no such request here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status <> 'pending' THEN
        RAISE EXCEPTION 'respond_profile_share: already answered' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF p_accept AND NOT registry.are_partners(s.requester_id, s.owner_id) THEN
        RAISE EXCEPTION 'respond_profile_share: no longer partners' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.profile_shares
       SET status = CASE WHEN p_accept THEN 'approved' ELSE 'declined' END,
           shared = CASE WHEN p_accept THEN fields ELSE '{}' END,
           decided_by = NULLIF(current_setting('app.current_user', true), '')::uuid, decided_at = now()
     WHERE id = p_id;
    IF p_accept AND s.reciprocal_of IS NULL THEN
        SELECT registry.profile_counterparts(s.fields, CASE WHEN t.kind = 'personal' THEN 'person' ELSE 'organisation' END)
          INTO give FROM registry.tenants t WHERE t.id = s.requester_id;
        -- The requester agreed by asking: theirs is shared back, approved, for as long.
        IF coalesce(cardinality(give), 0) > 0 THEN
            INSERT INTO registry.profile_shares (requester_id, owner_id, bundle, fields, shared, purpose, status, expires_at,
                                                 requested_by, decided_by, decided_at, reciprocal_of)
            VALUES (s.owner_id, s.requester_id, s.bundle, give, give, left(s.purpose, 300), 'approved', s.expires_at,
                    s.requested_by, s.requested_by, now(), s.id)
            ON CONFLICT DO NOTHING;
        END IF;
    END IF;
END
$$;
-- +goose StatementEnd
DROP FUNCTION registry.my_profile_shares();
-- +goose StatementBegin
CREATE FUNCTION registry.my_profile_shares()
    RETURNS TABLE (id uuid, incoming boolean, party_id uuid, party_name text, party_kind text, bundle text, fields text[],
                   shared text[], purpose text, status text, expires_at timestamptz, created_at timestamptz,
                   decided_at timestamptz, reads bigint)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid AS t)
    SELECT s.id, s.owner_id = me.t, o.id, o.name::text, o.kind::text, s.bundle::text, s.fields, s.shared, s.purpose::text,
           CASE WHEN s.status = 'approved' AND s.expires_at <= now() THEN 'expired' ELSE s.status::text END,
           s.expires_at, s.created_at, s.decided_at,
           (SELECT count(*) FROM registry.profile_access_log l WHERE l.share_id = s.id)
      FROM registry.profile_shares s CROSS JOIN me
      JOIN registry.tenants o ON o.id = CASE WHEN s.owner_id = me.t THEN s.requester_id ELSE s.owner_id END
     WHERE (s.owner_id = me.t AND registry.manages_profile(me.t))
        OR (s.requester_id = me.t AND registry.acts_for_partner(me.t, 'partners.read'))
     ORDER BY s.created_at DESC
     LIMIT 500
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.my_profile_shares() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.my_profile_shares() TO gerege_nexus_api, gerege_nexus_tenant;
