-- Бусдын мэдээллийг авах бол өөрийнхөө мэдээллийг өгнө (2026-11-14). Эзэн нь хүсэлтийг зөвшөөрөхөд хүсэгч
-- тал ижил төрлийн өөрийн мэдээллээ хариуд нь хуваалцана: адилхан код (person.phone ↔ person.phone), нөгөө
-- төрлийн ижил нэртэй нь (person.address.line ↔ org.address.line, person.bank.account ↔ org.bank.account),
-- нэр ба регистр нь (person.surname, given_name ↔ org.legal_name; person.reg_number ↔ org.registration_number).
-- Хариу хуваалцалт хүсэлттэй ижил хугацаатай; аль нэгийг нь цуцлахад нөгөө нь хамт цуцлагдана.

-- +goose Up
ALTER TABLE registry.profile_shares
    ADD COLUMN reciprocal_of UUID REFERENCES registry.profile_shares(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX idx_profile_shares_reciprocal_of ON registry.profile_shares (reciprocal_of) WHERE reciprocal_of IS NOT NULL;

-- +goose StatementBegin
-- The asked codes' counterparts of a party's kind ('person' or 'organisation'), in the catalogue's order.
CREATE FUNCTION registry.profile_counterparts(p_fields text[], p_party text) RETURNS text[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH asked AS (SELECT unnest(coalesce(p_fields, '{}')) AS code),
    pairs (a, b) AS (VALUES
        ('person.reg_number', 'org.registration_number'), ('org.registration_number', 'person.reg_number'),
        ('person.surname', 'org.legal_name'), ('person.given_name', 'org.legal_name'),
        ('org.legal_name', 'person.surname'), ('org.legal_name', 'person.given_name'),
        ('org.name', 'person.surname'), ('org.name', 'person.given_name')),
    wanted AS (
        SELECT code FROM asked
        UNION
        SELECT (CASE WHEN p_party = 'person' THEN 'person.' ELSE 'org.' END) || substr(code, strpos(code, '.') + 1)
          FROM asked WHERE code ~ '^(person|org)\.'
        UNION
        SELECT b FROM asked JOIN pairs ON a = code)
    SELECT array_agg(f.code ORDER BY f.category, f.ordinal)
      FROM registry.profile_fields f
     WHERE f.party = p_party AND f.code IN (SELECT code FROM wanted)
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- Эзэн нь хүсэлтэд хариулна; зөвшөөрвөл хүсэгчийн ижил мэдээлэл эзэнд хариу хуваалцагдана.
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
        -- The requester agreed by asking: theirs is shared back, approved, for as long.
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

-- +goose StatementBegin
-- Эзэн нь цуцална, эсвэл хүсэгч хүлээгдэж буйгаа буцаана; харилцан хуваалцалтын нөгөө тал хамт цуцлагдана.
CREATE OR REPLACE FUNCTION registry.end_profile_share(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL OR NOT (registry.manages_profile(s.owner_id)
                            OR (s.status = 'pending' AND registry.acts_for_partner(s.requester_id, 'partners.manage'))) THEN
        RAISE EXCEPTION 'end_profile_share: no such share here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status NOT IN ('pending', 'approved') THEN
        RAISE EXCEPTION 'end_profile_share: already over' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.profile_shares SET status = 'revoked', decided_at = coalesce(decided_at, now())
     WHERE status IN ('pending', 'approved')
       AND (id = p_id OR reciprocal_of = p_id OR id = s.reciprocal_of);
END
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.profile_counterparts(text[], text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.profile_counterparts(text[], text) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.respond_profile_share(p_id uuid, p_accept boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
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
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- Эзэн нь цуцална, эсвэл хүсэгч хүлээгдэж буйгаа буцаана.
CREATE OR REPLACE FUNCTION registry.end_profile_share(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    s registry.profile_shares;
BEGIN
    SELECT * INTO s FROM registry.profile_shares WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL OR NOT (registry.manages_profile(s.owner_id)
                            OR (s.status = 'pending' AND registry.acts_for_partner(s.requester_id, 'partners.manage'))) THEN
        RAISE EXCEPTION 'end_profile_share: no such share here' USING ERRCODE = 'no_data_found';
    END IF;
    IF s.status NOT IN ('pending', 'approved') THEN
        RAISE EXCEPTION 'end_profile_share: already over' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.profile_shares SET status = 'revoked', decided_at = coalesce(decided_at, now()) WHERE id = p_id;
END
$$;
-- +goose StatementEnd
DROP FUNCTION registry.profile_counterparts(text[], text);
DROP INDEX registry.idx_profile_shares_reciprocal_of;
ALTER TABLE registry.profile_shares DROP COLUMN reciprocal_of;
