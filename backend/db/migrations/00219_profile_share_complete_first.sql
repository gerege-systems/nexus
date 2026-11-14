-- A request for details is approved only once everything it asked is filled in (the user's rule, 2026-11-14):
-- the owner fills in what is missing in the chat's card, then approves it all at once; an empty detail is never
-- shared nor counted as shared. respond_profile_share refuses an approval with something empty;
-- share_profile_fields skips empty codes.

-- +goose Up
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
    -- Approved only once everything asked is filled in: nothing empty is shared, nor counted as shared.
    IF p_accept AND EXISTS (SELECT 1 FROM unnest(s.fields) f
                             WHERE NOT EXISTS (SELECT 1 FROM registry.profile_of(s.owner_id) p
                                                WHERE p.code = f AND btrim(p.value) <> '')) THEN
        RAISE EXCEPTION 'respond_profile_share: fill in all that was asked' USING ERRCODE = 'invalid_parameter_value';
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

-- +goose StatementBegin
-- The owner shares some of what was asked; all of it shared, the request is approved (respond_profile_share).
CREATE OR REPLACE FUNCTION registry.share_profile_fields(p_id uuid, p_codes text[]) RETURNS void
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
     WHERE (f = ANY (s.shared) OR f = ANY (coalesce(p_codes, '{}')))
       -- An empty detail is not shared.
       AND EXISTS (SELECT 1 FROM registry.profile_of(s.owner_id) p WHERE p.code = f AND btrim(p.value) <> '');
    IF cardinality(now_shared) = cardinality(s.fields) THEN
        PERFORM registry.respond_profile_share(p_id, true);
    ELSE
        UPDATE registry.profile_shares SET shared = now_shared WHERE id = p_id;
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

-- +goose StatementBegin
-- The owner shares some of what was asked; all of it shared, the request is approved (respond_profile_share).
CREATE OR REPLACE FUNCTION registry.share_profile_fields(p_id uuid, p_codes text[]) RETURNS void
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
