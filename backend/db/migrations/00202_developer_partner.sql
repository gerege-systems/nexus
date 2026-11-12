-- Хөгжүүлэгч байгууллагад (root tenant, 00195) түншлэлийн хүсэлт илгээх.
--
-- Хөгжүүлэгч байгууллага нь платформыг бүтээж, ажиллуулдаг тал: түүнтэй түнш болох нь хэрэглэгч,
-- байгууллагын хувьд дэмжлэг, хамтын ажиллагааны ердийн зам. Тиймээс `join_policy = 'closed'`
-- (лавлахаас нуугдсан) байсан ч root руу хүсэлт илгээж болно. Бусад бүх дүрэм 00200-ийнх хэвээр:
-- зөвшөөрөл, ажилтан түнш биш, хурдны хязгаар.

-- +goose Up
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.request_partnership(p_slug text, p_handle text, p_note text)
    RETURNS TABLE (partnership_id uuid, status text, created boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me     uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    mine   uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    handle text := lower(btrim(coalesce(p_handle, ''), ' @'));
    target uuid;
    found  registry.partnerships;
BEGIN
    IF me IS NULL OR mine IS NULL OR NOT registry.acts_for_partner(mine, 'partners.manage') THEN
        RAISE EXCEPTION 'request_partnership: not allowed to act for this workspace'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF btrim(coalesce(p_slug, '')) <> '' THEN
        SELECT t.id INTO target FROM registry.tenants t
         WHERE t.slug = btrim(p_slug) AND t.kind = 'organisation' AND t.suspended_at IS NULL
           AND t.deletion_scheduled_at IS NULL AND (t.join_policy <> 'closed' OR t.root) AND NOT t.sandbox;
    ELSIF handle <> '' THEN
        SELECT h.id INTO target FROM registry.users u
          JOIN registry.tenants h ON h.owner_user_id = u.id AND h.kind = 'personal'
         WHERE u.username = handle OR (u.phone = btrim(p_handle) AND u.phone_verified_at IS NOT NULL)
         ORDER BY h.created_at
         LIMIT 1;
    END IF;
    IF target IS NULL THEN
        RAISE EXCEPTION 'request_partnership: nobody found' USING ERRCODE = 'no_data_found';
    END IF;
    IF target = mine THEN
        RAISE EXCEPTION 'request_partnership: not with yourself' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF registry.partner_is_staff(mine, target) THEN
        RAISE EXCEPTION 'staff' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(least(mine, target)::text || greatest(mine, target)::text, 0));
    SELECT * INTO found FROM registry.partnerships p
     WHERE least(p.requester_id, p.addressee_id) = least(mine, target)
       AND greatest(p.requester_id, p.addressee_id) = greatest(mine, target)
       AND p.status IN ('pending', 'active');
    IF found.id IS NOT NULL THEN
        IF found.status = 'pending' AND found.addressee_id = mine THEN
            UPDATE registry.partnerships
               SET status = 'active', responded_by = me, responded_at = now()
             WHERE id = found.id;
            RETURN QUERY SELECT found.id, 'active'::text, false;
            RETURN;
        END IF;
        RETURN QUERY SELECT found.id, found.status::text, false;
        RETURN;
    END IF;

    -- ponytail: two requests racing at 19 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.partnerships
         WHERE requester_id = mine AND created_at > now() - interval '1 hour') >= 20 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;

    -- An organisation shares its business contacts by default; a person does not.
    INSERT INTO registry.partnerships (requester_id, addressee_id, note, requested_by, requester_shares, addressee_shares)
    VALUES (mine, target, btrim(coalesce(p_note, '')), me,
            (SELECT kind = 'organisation' FROM registry.tenants WHERE id = mine),
            (SELECT kind = 'organisation' FROM registry.tenants WHERE id = target))
    RETURNING * INTO found;
    RETURN QUERY SELECT found.id, found.status::text, true;
END
$$;

-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.request_partnership(p_slug text, p_handle text, p_note text)
    RETURNS TABLE (partnership_id uuid, status text, created boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me     uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    mine   uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    handle text := lower(btrim(coalesce(p_handle, ''), ' @'));
    target uuid;
    found  registry.partnerships;
BEGIN
    IF me IS NULL OR mine IS NULL OR NOT registry.acts_for_partner(mine, 'partners.manage') THEN
        RAISE EXCEPTION 'request_partnership: not allowed to act for this workspace'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF btrim(coalesce(p_slug, '')) <> '' THEN
        SELECT t.id INTO target FROM registry.tenants t
         WHERE t.slug = btrim(p_slug) AND t.kind = 'organisation' AND t.suspended_at IS NULL
           AND t.deletion_scheduled_at IS NULL AND t.join_policy <> 'closed' AND NOT t.sandbox;
    ELSIF handle <> '' THEN
        SELECT h.id INTO target FROM registry.users u
          JOIN registry.tenants h ON h.owner_user_id = u.id AND h.kind = 'personal'
         WHERE u.username = handle OR (u.phone = btrim(p_handle) AND u.phone_verified_at IS NOT NULL)
         ORDER BY h.created_at
         LIMIT 1;
    END IF;
    IF target IS NULL THEN
        RAISE EXCEPTION 'request_partnership: nobody found' USING ERRCODE = 'no_data_found';
    END IF;
    IF target = mine THEN
        RAISE EXCEPTION 'request_partnership: not with yourself' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF registry.partner_is_staff(mine, target) THEN
        RAISE EXCEPTION 'staff' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(least(mine, target)::text || greatest(mine, target)::text, 0));
    SELECT * INTO found FROM registry.partnerships p
     WHERE least(p.requester_id, p.addressee_id) = least(mine, target)
       AND greatest(p.requester_id, p.addressee_id) = greatest(mine, target)
       AND p.status IN ('pending', 'active');
    IF found.id IS NOT NULL THEN
        IF found.status = 'pending' AND found.addressee_id = mine THEN
            UPDATE registry.partnerships
               SET status = 'active', responded_by = me, responded_at = now()
             WHERE id = found.id;
            RETURN QUERY SELECT found.id, 'active'::text, false;
            RETURN;
        END IF;
        RETURN QUERY SELECT found.id, found.status::text, false;
        RETURN;
    END IF;

    -- ponytail: two requests racing at 19 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.partnerships
         WHERE requester_id = mine AND created_at > now() - interval '1 hour') >= 20 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;

    -- An organisation shares its business contacts by default; a person does not.
    INSERT INTO registry.partnerships (requester_id, addressee_id, note, requested_by, requester_shares, addressee_shares)
    VALUES (mine, target, btrim(coalesce(p_note, '')), me,
            (SELECT kind = 'organisation' FROM registry.tenants WHERE id = mine),
            (SELECT kind = 'organisation' FROM registry.tenants WHERE id = target))
    RETURNING * INTO found;
    RETURN QUERY SELECT found.id, found.status::text, true;
END
$$;

-- +goose StatementEnd
