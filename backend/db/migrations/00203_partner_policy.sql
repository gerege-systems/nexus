-- Түншлэлийн хүсэлтийг хэрхэн зөвшөөрөх: байгууллагын тохиргоо («Байгууллагын тохиргоо» › «Түншлэл»).
--
-- Зөвхөн түншлэлийн хүсэлтэд хамаарна: «Харилцаа»-ны элсэх, үйлчилгээний хүсэлтэд хамаагүй.
-- Slack Connect-ийн «итгэмжлэгдсэн байгууллагаас автоматаар» шиг гурван сонголт:
--
--   * `manual` (анхдагч): `partners.manage` эзэмшигч (админ, менежер) хүсэлт бүрийг зөвшөөрнө.
--   * `organisations`: байгууллагаас ирснийг автоматаар, хувь хүнийхийг админ, менежер зөвшөөрнө.
--   * `auto`: бүгдийг автоматаар.
--
-- Автоматаар зөвшөөрөгдсөн хүсэлт шууд `active`. Ажилтан түнш биш, хурдны хязгаар — 00200-ийн дүрэм хэвээр.
-- Хүний гэрт тохиргоо байхгүй: хүн өөрөө зөвшөөрнө. Тохируулах: `registry.set_partner_policy`
-- (`partners.manage`), унших: `registry.partner_policy()`.

-- +goose Up
ALTER TABLE registry.tenants ADD COLUMN partner_policy VARCHAR(16) NOT NULL DEFAULT 'manual'
    CHECK (partner_policy IN ('manual', 'organisations', 'auto'));

-- +goose StatementBegin
-- Does the target take a request from the requester without anyone deciding.
CREATE FUNCTION registry.partner_accepts(p_target uuid, p_requester uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT t.kind = 'organisation'
       AND (t.partner_policy = 'auto'
            OR (t.partner_policy = 'organisations'
                AND EXISTS (SELECT 1 FROM registry.tenants r WHERE r.id = p_requester AND r.kind = 'organisation')))
      FROM registry.tenants t WHERE t.id = p_target
$$;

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
    -- A target that accepts this request on its own (partner_policy, 00203) is a partner at once.
    INSERT INTO registry.partnerships (requester_id, addressee_id, note, requested_by, requester_shares, addressee_shares,
                                       status, responded_at)
    VALUES (mine, target, btrim(coalesce(p_note, '')), me,
            (SELECT kind = 'organisation' FROM registry.tenants WHERE id = mine),
            (SELECT kind = 'organisation' FROM registry.tenants WHERE id = target),
            CASE WHEN registry.partner_accepts(target, mine) THEN 'active' ELSE 'pending' END,
            CASE WHEN registry.partner_accepts(target, mine) THEN now() END)
    RETURNING * INTO found;
    RETURN QUERY SELECT found.id, found.status::text, true;
END
$$;


CREATE FUNCTION registry.partner_policy() RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT t.partner_policy::text FROM registry.tenants t
     WHERE t.id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
       AND registry.acts_for_partner(t.id, 'partners.read')
$$;

CREATE FUNCTION registry.set_partner_policy(p_policy text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
BEGIN
    IF here IS NULL OR NOT registry.acts_for_partner(here, 'partners.manage') THEN
        RAISE EXCEPTION 'set_partner_policy: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF p_policy NOT IN ('manual', 'organisations', 'auto') THEN
        RAISE EXCEPTION 'set_partner_policy: manual, organisations or auto' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM registry.tenants WHERE id = here AND kind = 'organisation') THEN
        RAISE EXCEPTION 'set_partner_policy: an organisation''s setting' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.tenants SET partner_policy = p_policy WHERE id = here;
END
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.partner_policy(), registry.set_partner_policy(text), registry.partner_accepts(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.partner_policy(), registry.set_partner_policy(text) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.set_partner_policy(text);
DROP FUNCTION registry.partner_policy();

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

DROP FUNCTION registry.partner_accepts(uuid, uuid);
ALTER TABLE registry.tenants DROP COLUMN partner_policy;
