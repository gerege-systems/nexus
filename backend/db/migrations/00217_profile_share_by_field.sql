-- A request for details is answered field by field, in the chat's card: what the owner has filled in is
-- shared with a press, what is missing is filled in there and shared with the same press («3-аас 2»). The
-- request is approved once every field it asked for is shared. `shared` is what the asker may read now;
-- an approved request shares all it asked for, as before.

-- +goose Up
ALTER TABLE registry.profile_shares ADD COLUMN shared TEXT[] NOT NULL DEFAULT '{}';
UPDATE registry.profile_shares SET shared = fields WHERE status = 'approved';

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

-- +goose StatementBegin
-- The owner shares some of what was asked; all of it shared, the request is approved (respond_profile_share).
CREATE FUNCTION registry.share_profile_fields(p_id uuid, p_codes text[]) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
    now_shared text[];
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL OR NOT registry.manages_profile(s.owner_id) THEN
        RAISE EXCEPTION 'share_profile_fields: no such request here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status <> 'pending' THEN
        RAISE EXCEPTION 'share_profile_fields: already answered' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF NOT registry.are_partners(s.requester_id, s.owner_id) THEN
        RAISE EXCEPTION 'share_profile_fields: no longer partners' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    SELECT coalesce(array_agg(f ORDER BY array_position(s.fields, f)), '{}') INTO now_shared
      FROM unnest(s.fields) f
     WHERE f = ANY (s.shared) OR f = ANY (coalesce(p_codes, '{}'));
    IF cardinality(now_shared) = cardinality(s.fields) THEN
        PERFORM registry.respond_profile_share(p_id, true);
    ELSE
        UPDATE registry.profile_shares SET shared = now_shared WHERE id = p_id;
    END IF;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- What was shared, read now and logged: a pending request's fields shared so far, an approved one's all.
CREATE OR REPLACE FUNCTION registry.shared_profile(p_id uuid)
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
    n int;
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE profile_shares.id = p_id;
    IF s.id IS NULL OR NOT registry.acts_for_partner(s.requester_id, 'partners.read') THEN
        RAISE EXCEPTION 'shared_profile: no such share here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status NOT IN ('pending', 'approved') OR cardinality(s.shared) = 0 OR s.expires_at <= now()
       OR NOT registry.are_partners(s.requester_id, s.owner_id) THEN
        RAISE EXCEPTION 'shared_profile: not shared now' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY SELECT p.code, p.value, p.verified, p.source FROM registry.profile_of(s.owner_id) p WHERE p.code = ANY (s.shared);
    GET DIAGNOSTICS n = ROW_COUNT;
    INSERT INTO registry.profile_access_log (share_id, reader_user, fields)
    VALUES (p_id, NULLIF(current_setting('app.current_user', true), '')::uuid, n);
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

REVOKE ALL ON FUNCTION registry.my_profile_shares(), registry.share_profile_fields(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.my_profile_shares(), registry.share_profile_fields(uuid, text[]) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.my_profile_shares();
-- +goose StatementBegin
CREATE FUNCTION registry.my_profile_shares()
    RETURNS TABLE (id uuid, incoming boolean, party_id uuid, party_name text, party_kind text, bundle text, fields text[],
                   purpose text, status text, expires_at timestamptz, created_at timestamptz, decided_at timestamptz, reads bigint)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid AS t)
    SELECT s.id, s.owner_id = me.t, o.id, o.name::text, o.kind::text, s.bundle::text, s.fields, s.purpose::text,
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
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.shared_profile(p_id uuid)
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
    n int;
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE profile_shares.id = p_id;
    IF s.id IS NULL OR NOT registry.acts_for_partner(s.requester_id, 'partners.read') THEN
        RAISE EXCEPTION 'shared_profile: no such share here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status <> 'approved' OR s.expires_at <= now() OR NOT registry.are_partners(s.requester_id, s.owner_id) THEN
        RAISE EXCEPTION 'shared_profile: not shared now' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY SELECT p.code, p.value, p.verified, p.source FROM registry.profile_of(s.owner_id) p WHERE p.code = ANY (s.fields);
    GET DIAGNOSTICS n = ROW_COUNT;
    INSERT INTO registry.profile_access_log (share_id, reader_user, fields)
    VALUES (p_id, NULLIF(current_setting('app.current_user', true), '')::uuid, n);
END
$$;
-- +goose StatementEnd
DROP FUNCTION registry.share_profile_fields(uuid, text[]);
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
           decided_by = NULLIF(current_setting('app.current_user', true), '')::uuid, decided_at = now()
     WHERE id = p_id;
    IF p_accept AND s.reciprocal_of IS NULL THEN
        SELECT registry.profile_counterparts(s.fields, CASE WHEN t.kind = 'personal' THEN 'person' ELSE 'organisation' END)
          INTO give FROM registry.tenants t WHERE t.id = s.requester_id;
        IF coalesce(cardinality(give), 0) > 0 THEN
            INSERT INTO registry.profile_shares (requester_id, owner_id, bundle, fields, purpose, status, expires_at,
                                                 requested_by, decided_by, decided_at, reciprocal_of)
            VALUES (s.owner_id, s.requester_id, s.bundle, give, left(s.purpose, 300), 'approved', s.expires_at,
                    s.requested_by, s.requested_by, now(), s.id)
            ON CONFLICT DO NOTHING;
        END IF;
    END IF;
END
$$;
-- +goose StatementEnd
ALTER TABLE registry.profile_shares DROP COLUMN shared;
