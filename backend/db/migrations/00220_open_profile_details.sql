-- Open details («нээлттэй мэдээлэл», the user's rule 2026-11-14): what an ID card or an organisation's public
-- address shows, nothing secret. Partners show each other these by being partners; they are never asked for in
-- the chat. One place holds them (profile_fields.open); bundles and requests leave them out, and a request left
-- with nothing is withdrawn. registry.partner_open_profile reads a partner's open details without a share.

-- +goose Up
ALTER TABLE registry.profile_fields ADD COLUMN open BOOLEAN NOT NULL DEFAULT false;
UPDATE registry.profile_fields SET open = true WHERE code IN ('person.surname','person.given_name','person.reg_number','person.civil_id','person.birth_date','person.gender','org.legal_name','org.name','org.registration_number','org.phone','org.email','org.address.province','org.address.district','org.address.khoroo','org.address.line','org.address.admin_code');

UPDATE registry.profile_bundles b
   SET fields = coalesce((SELECT array_agg(c ORDER BY array_position(b.fields, c)) FROM unnest(b.fields) c
                           WHERE c NOT IN (SELECT code FROM registry.profile_fields WHERE open)), '{}');

-- A request asked only open details: withdrawn (its fields stay, the check wants one).
UPDATE registry.profile_shares s SET status = 'revoked', decided_at = coalesce(decided_at, now())
 WHERE status IN ('pending', 'approved')
   AND NOT EXISTS (SELECT 1 FROM unnest(s.fields) c WHERE c NOT IN (SELECT code FROM registry.profile_fields WHERE open));
UPDATE registry.profile_shares s
   SET fields = (SELECT array_agg(c ORDER BY array_position(s.fields, c)) FROM unnest(s.fields) c
                  WHERE c NOT IN (SELECT code FROM registry.profile_fields WHERE open)),
       shared = coalesce((SELECT array_agg(c ORDER BY array_position(s.shared, c)) FROM unnest(s.shared) c
                           WHERE c NOT IN (SELECT code FROM registry.profile_fields WHERE open)), '{}')
 WHERE EXISTS (SELECT 1 FROM unnest(s.fields) c WHERE c NOT IN (SELECT code FROM registry.profile_fields WHERE open));

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.request_profile_share(p_owner uuid, p_bundle text, p_fields text[], p_purpose text, p_days int)
    RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me     uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    mine   uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    owner_kind text;
    wanted text[];
    id     uuid;
BEGIN
    IF me IS NULL OR mine IS NULL OR NOT registry.acts_for_partner(mine, 'partners.manage') THEN
        RAISE EXCEPTION 'request_profile_share: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT registry.are_partners(mine, p_owner) THEN
        RAISE EXCEPTION 'request_profile_share: ask a partner' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT CASE WHEN t.kind = 'personal' THEN 'person' ELSE 'organisation' END INTO owner_kind FROM registry.tenants t WHERE t.id = p_owner;
    -- The bundle's and the named fields, those that are the owner's kind, in the catalogue's order.
    SELECT array_agg(f.code ORDER BY f.category, f.ordinal) INTO wanted
      FROM registry.profile_fields f
     WHERE f.party = owner_kind AND NOT f.open
       AND (f.code = ANY (coalesce(p_fields, '{}'))
            OR f.code = ANY (coalesce((SELECT b.fields FROM registry.profile_bundles b WHERE b.code = p_bundle), '{}')));
    -- Open details are never asked for: partners see them by being partners (registry.partner_open_profile).
    IF coalesce(cardinality(wanted), 0) = 0 THEN
        RAISE EXCEPTION 'request_profile_share: name what you need' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    -- ponytail: two requests racing at 19 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.profile_shares
         WHERE requester_id = mine AND created_at > now() - interval '1 hour') >= 20 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;
    INSERT INTO registry.profile_shares (requester_id, owner_id, bundle, fields, purpose, expires_at, requested_by)
    VALUES (mine, p_owner, coalesce(p_bundle, ''), wanted, btrim(coalesce(p_purpose, '')),
            now() + make_interval(days => least(greatest(coalesce(p_days, 90), 1), 365)), me)
    RETURNING profile_shares.id INTO id;
    RETURN id;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- The other side's open details, for this side of an active partnership: no share, no log (they are open).
CREATE FUNCTION registry.partner_open_profile(p_partnership uuid)
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid AS t),
    other AS (
        SELECT CASE WHEN p.requester_id = me.t THEN p.addressee_id ELSE p.requester_id END AS id
          FROM registry.partnerships p CROSS JOIN me
         WHERE p.id = p_partnership AND p.status = 'active' AND me.t IN (p.requester_id, p.addressee_id)
           AND registry.acts_for_partner(me.t, 'partners.read')
    )
    SELECT v.code, v.value, v.verified, v.source
      FROM other CROSS JOIN LATERAL registry.profile_of(other.id) v
      JOIN registry.profile_fields f ON f.code = v.code AND f.open
     WHERE btrim(v.value) <> ''
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.partner_open_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.partner_open_profile(uuid) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.partner_open_profile(uuid);
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.request_profile_share(p_owner uuid, p_bundle text, p_fields text[], p_purpose text, p_days int)
    RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    me     uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
    mine   uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    owner_kind text;
    wanted text[];
    id     uuid;
BEGIN
    IF me IS NULL OR mine IS NULL OR NOT registry.acts_for_partner(mine, 'partners.manage') THEN
        RAISE EXCEPTION 'request_profile_share: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT registry.are_partners(mine, p_owner) THEN
        RAISE EXCEPTION 'request_profile_share: ask a partner' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT CASE WHEN t.kind = 'personal' THEN 'person' ELSE 'organisation' END INTO owner_kind FROM registry.tenants t WHERE t.id = p_owner;
    -- The bundle's and the named fields, those that are the owner's kind, in the catalogue's order.
    SELECT array_agg(f.code ORDER BY f.category, f.ordinal) INTO wanted
      FROM registry.profile_fields f
     WHERE f.party = owner_kind
       AND (f.code = ANY (coalesce(p_fields, '{}'))
            OR f.code = ANY (coalesce((SELECT b.fields FROM registry.profile_bundles b WHERE b.code = p_bundle), '{}')));
    IF coalesce(cardinality(wanted), 0) = 0 THEN
        RAISE EXCEPTION 'request_profile_share: name what you need' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    -- ponytail: two requests racing at 19 both pass; a soft limit, not a quota.
    IF (SELECT count(*) FROM registry.profile_shares
         WHERE requester_id = mine AND created_at > now() - interval '1 hour') >= 20 THEN
        RAISE EXCEPTION 'rate' USING ERRCODE = '54000';
    END IF;
    INSERT INTO registry.profile_shares (requester_id, owner_id, bundle, fields, purpose, expires_at, requested_by)
    VALUES (mine, p_owner, coalesce(p_bundle, ''), wanted, btrim(coalesce(p_purpose, '')),
            now() + make_interval(days => least(greatest(coalesce(p_days, 90), 1), 365)), me)
    RETURNING profile_shares.id INTO id;
    RETURN id;
END
$$;
-- +goose StatementEnd

ALTER TABLE registry.profile_fields DROP COLUMN open;
