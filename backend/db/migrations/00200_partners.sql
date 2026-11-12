-- Түнш: хоёр талын (байгууллага эсвэл хувь хүн) харилцан зөвшөөрсөн холбоо.
--
--   * Тал бүр нь tenant: байгууллага (`kind = 'organisation'`) эсвэл хүний гэр
--     (`kind = 'personal'`). Тиймээс org↔org, org↔хүн, хүн↔хүн бүгд нэг мөр.
--   * Явц нь LinkedIn-ий холбоос шиг: нэг тал хүсэлт илгээнэ (`pending`), нөгөө
--     тал зөвшөөрнө (`active`) эсвэл татгалзана (`declined`). Аль ч тал дуусгаж
--     болно (`ended`). Нэг хосод амьд (pending/active) мөр нэг л байна.
--     Хоёр тал зэрэг хүсэлт илгээвэл хоёр дахь нь эхнийхийг зөвшөөрнө.
--   * Дагагч (follow) байхгүй: хаалттай платформд олон нийтэд нийтлэх зүйл алга.
--   * Ажилтан ба түнш: ажилтан нь байгууллагын хананы дотор (гишүүнчлэл, эрх),
--     түнш нь гадна (эрх, өгөгдөлд хандахгүй). Хүн өөрийн идэвхтэй гишүүнчлэлтэй
--     байгууллагын түнш болохгүй — хүсэлт ба зөвшөөрөл хоёуланд нь шалгана.
--   * Хүнийг нэрээр хайхгүй: зөвхөн яг `username` эсвэл баталгаажсан утсаар.
--     Байгууллагыг /me/directory/organisations-ийн жагсаалтын дүрмээр slug-аар.
--   * Шошго (`*_label`) нь тал бүрийн өөрийнх: нөгөө тал харахгүй.
--   * Холбоо барих мэдээлэл (LinkedIn-ий «Contact info» шиг): түншлэл идэвхтэй
--     үед л, тал бүр хуваалцахаа өөрөө сонгоно (`*_shares`). Байгууллага анхдагчаар
--     хуваалцана (профайлын хаяг, утас, имэйл, вэб — бизнесийн холбоо барих мэдээлэл),
--     хүн анхдагчаар хуваалцахгүй (баталгаажсан утас, жинхэнэ имэйл). Хуурамч
--     имэйл (`@identity.invalid`, GeID-ийн `@gemail.com`) хэзээ ч гарахгүй.
--   * Эрх: `partners.read` (жагсаалт), `partners.manage` (илгээх, хариулах,
--     дуусгах, шошго). Гэрийн эзэн өөрийн гэрт хоёуланг нь эзэмшинэ; админ бүгдийг.
--   * Мессежийн (00197) хэлбэрээр: бичилт бүр definer функцээр, тус бүр сессийг
--     өөрөө шалгана; tenant role хүснэгтэд шууд бичихгүй.

-- +goose Up
CREATE TABLE registry.partnerships (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id    UUID         NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    addressee_id    UUID         NOT NULL REFERENCES registry.tenants(id) ON DELETE CASCADE,
    status          VARCHAR(10)  NOT NULL DEFAULT 'pending'
                                 CHECK (status IN ('pending', 'active', 'declined', 'ended')),
    note            VARCHAR(500) NOT NULL DEFAULT '',
    requester_label VARCHAR(60)  NOT NULL DEFAULT '',
    addressee_label VARCHAR(60)  NOT NULL DEFAULT '',
    requester_shares BOOLEAN     NOT NULL DEFAULT false,
    addressee_shares BOOLEAN     NOT NULL DEFAULT false,
    requested_by    UUID         REFERENCES registry.users(id) ON DELETE SET NULL,
    responded_by    UUID         REFERENCES registry.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    responded_at    TIMESTAMPTZ,
    ended_at        TIMESTAMPTZ,
    CHECK (requester_id <> addressee_id)
);
CREATE UNIQUE INDEX uq_partnerships_live_pair
    ON registry.partnerships (least(requester_id, addressee_id), greatest(requester_id, addressee_id))
    WHERE status IN ('pending', 'active');
CREATE INDEX idx_partnerships_requester ON registry.partnerships (requester_id, created_at DESC);
CREATE INDEX idx_partnerships_addressee ON registry.partnerships (addressee_id, created_at DESC);
CREATE INDEX idx_partnerships_requested_by ON registry.partnerships (requested_by);
CREATE INDEX idx_partnerships_responded_by ON registry.partnerships (responded_by);

-- +goose StatementBegin
-- Сессийн хэрэглэгч p_tenant-ийн нэрээр p_code-ийг хийж чадах уу: тэр нь
-- сессийн идэвхтэй tenant байх ёстой; гэрийн эзэн бол тийм; байгууллагад
-- идэвхтэй гишүүн, admin эсвэл p_code эрхтэй (holds_message_reply-тэй нэг хэлбэр).
CREATE FUNCTION registry.acts_for_partner(p_tenant uuid, p_code text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT p_tenant = NULLIF(current_setting('app.current_tenant', true), '')::uuid
       AND (
            EXISTS (SELECT 1 FROM registry.tenants t
                     WHERE t.id = p_tenant AND t.kind = 'personal'
                       AND t.owner_user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
         OR EXISTS (
            SELECT 1 FROM workspace.memberships m
              JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation'
             WHERE m.tenant_id = p_tenant AND m.active
               AND m.user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
               AND (
                    EXISTS (SELECT 1 FROM workspace.membership_roles mr
                              JOIN workspace.roles r ON r.id = mr.role_id
                             WHERE mr.membership_id = m.id AND r.tenant_id = m.tenant_id
                               AND r.code = 'admin' AND r.active)
                    OR EXISTS (SELECT 1 FROM workspace.membership_roles mr
                                 JOIN workspace.role_permissions rp ON rp.role_id = mr.role_id
                                 JOIN registry.permissions pm ON pm.id = rp.permission_id
                                 JOIN workspace.roles r ON r.id = mr.role_id AND r.tenant_id = m.tenant_id AND r.active
                                WHERE mr.membership_id = m.id AND pm.code = p_code)))
       )
$$;

CREATE FUNCTION registry.may_see_partnership(p_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM registry.partnerships p
         WHERE p.id = p_id
           AND (registry.acts_for_partner(p.requester_id, 'partners.read')
             OR registry.acts_for_partner(p.addressee_id, 'partners.read'))
    )
$$;

-- Хүн ба байгууллагын аль нэг нь нөгөөгийнхөө ажилтан уу: тийм бол тэд түнш биш.
CREATE FUNCTION registry.partner_is_staff(p_a uuid, p_b uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM registry.tenants h
          JOIN registry.tenants o ON o.kind = 'organisation'
          JOIN workspace.memberships m ON m.tenant_id = o.id AND m.user_id = h.owner_user_id AND m.active
         WHERE h.kind = 'personal'
           AND ((h.id = p_a AND o.id = p_b) OR (h.id = p_b AND o.id = p_a))
    )
$$;

-- Хүсэлт илгээх. Байгууллагыг slug-аар, хүнийг username эсвэл баталгаажсан
-- утсаар. Нөгөө тал аль хэдийн надад хүсэлт илгээсэн бол түүнийг зөвшөөрнө.
CREATE FUNCTION registry.request_partnership(p_slug text, p_handle text, p_note text)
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

-- Ирсэн хүсэлтэд хариулах: зөвхөн хүлээн авагч тал.
CREATE FUNCTION registry.respond_partnership(p_id uuid, p_accept boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    p registry.partnerships;
BEGIN
    IF NOT registry.may_see_partnership(p_id) THEN
        RAISE EXCEPTION 'respond_partnership: no such partnership' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT * INTO p FROM registry.partnerships WHERE id = p_id FOR UPDATE;
    IF p.status <> 'pending' THEN
        RAISE EXCEPTION 'respond_partnership: not waiting for an answer' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF NOT registry.acts_for_partner(p.addressee_id, 'partners.manage') THEN
        RAISE EXCEPTION 'respond_partnership: only the addressee answers' USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- A request sent before somebody joined the organisation is not accepted after.
    IF p_accept AND registry.partner_is_staff(p.requester_id, p.addressee_id) THEN
        RAISE EXCEPTION 'staff' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    UPDATE registry.partnerships
       SET status = CASE WHEN p_accept THEN 'active' ELSE 'declined' END,
           responded_by = NULLIF(current_setting('app.current_user', true), '')::uuid,
           responded_at = now()
     WHERE id = p_id;
END
$$;

-- Дуусгах: идэвхтэй түншлэлийг аль ч тал, хүлээгдэж буй хүсэлтийг аль ч тал (илгээгч нь буцаана).
CREATE FUNCTION registry.end_partnership(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    p registry.partnerships;
BEGIN
    IF NOT registry.may_see_partnership(p_id) THEN
        RAISE EXCEPTION 'end_partnership: no such partnership' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT * INTO p FROM registry.partnerships WHERE id = p_id FOR UPDATE;
    IF p.status NOT IN ('pending', 'active') THEN
        RAISE EXCEPTION 'end_partnership: already over' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF NOT (registry.acts_for_partner(p.requester_id, 'partners.manage')
         OR registry.acts_for_partner(p.addressee_id, 'partners.manage')) THEN
        RAISE EXCEPTION 'end_partnership: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    UPDATE registry.partnerships SET status = 'ended', ended_at = now() WHERE id = p_id;
END
$$;

-- Өөрийн талын шошго: нөгөө тал харахгүй.
CREATE FUNCTION registry.label_partnership(p_id uuid, p_label text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    p registry.partnerships;
BEGIN
    IF NOT registry.may_see_partnership(p_id) THEN
        RAISE EXCEPTION 'label_partnership: no such partnership' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT * INTO p FROM registry.partnerships WHERE id = p_id;
    IF registry.acts_for_partner(p.requester_id, 'partners.manage') THEN
        UPDATE registry.partnerships SET requester_label = btrim(coalesce(p_label, '')) WHERE id = p_id;
    ELSIF registry.acts_for_partner(p.addressee_id, 'partners.manage') THEN
        UPDATE registry.partnerships SET addressee_label = btrim(coalesce(p_label, '')) WHERE id = p_id;
    ELSE
        RAISE EXCEPTION 'label_partnership: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
END
$$;

-- Сессийн tenant-ийн амьд (pending, active) түншлэлүүд, нөгөө талын нэр ба
-- төрөлтэй. Хүний гэрийн нэрийг person_isolation бусдаас нуудаг тул definer.
CREATE FUNCTION registry.my_partnerships()
    RETURNS TABLE (id uuid, status text, outgoing boolean, party_id uuid, party_name text, party_kind text,
                   note text, label text, created_at timestamptz, responded_at timestamptz,
                   shares boolean, they_share boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid AS t)
    SELECT p.id, p.status::text, p.requester_id = me.t,
           o.id, o.name::text, o.kind::text,
           p.note::text,
           (CASE WHEN p.requester_id = me.t THEN p.requester_label ELSE p.addressee_label END)::text,
           p.created_at, p.responded_at,
           CASE WHEN p.requester_id = me.t THEN p.requester_shares ELSE p.addressee_shares END,
           CASE WHEN p.requester_id = me.t THEN p.addressee_shares ELSE p.requester_shares END
      FROM registry.partnerships p
      CROSS JOIN me
      JOIN registry.tenants o ON o.id = CASE WHEN p.requester_id = me.t THEN p.addressee_id ELSE p.requester_id END
     WHERE me.t IN (p.requester_id, p.addressee_id)
       AND p.status IN ('pending', 'active')
       AND registry.acts_for_partner(me.t, 'partners.read')
     ORDER BY o.name, p.id
     LIMIT 1000
$$;

-- Өөрийн талын холбоо барих мэдээллийг энэ түншид хуваалцах эсэх.
CREATE FUNCTION registry.share_partnership(p_id uuid, p_share boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    p registry.partnerships;
BEGIN
    IF NOT registry.may_see_partnership(p_id) THEN
        RAISE EXCEPTION 'share_partnership: no such partnership' USING ERRCODE = 'no_data_found';
    END IF;
    SELECT * INTO p FROM registry.partnerships WHERE id = p_id;
    IF registry.acts_for_partner(p.requester_id, 'partners.manage') THEN
        UPDATE registry.partnerships SET requester_shares = p_share WHERE id = p_id;
    ELSIF registry.acts_for_partner(p.addressee_id, 'partners.manage') THEN
        UPDATE registry.partnerships SET addressee_shares = p_share WHERE id = p_id;
    ELSE
        RAISE EXCEPTION 'share_partnership: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
END
$$;

-- Нөгөө талын холбоо барих мэдээлэл: түншлэл идэвхтэй, нөгөө тал хуваалцсан үед л;
-- үгүй бол мөр буцаахгүй. Байгууллагынх нь профайлаас, хүнийх нь баталгаажсан утас
-- ба хуурамч биш имэйл. person_isolation, tenant_isolation хоёр нуудаг тул definer.
CREATE FUNCTION registry.partner_contact(p_id uuid)
    RETURNS TABLE (legal_name text, registration_number text, address text,
                   phone text, email text, website text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH me AS (SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid AS t),
    other AS (
        SELECT CASE WHEN p.requester_id = me.t THEN p.addressee_id ELSE p.requester_id END AS id
          FROM registry.partnerships p CROSS JOIN me
         WHERE p.id = p_id AND p.status = 'active' AND me.t IN (p.requester_id, p.addressee_id)
           AND registry.acts_for_partner(me.t, 'partners.read')
           AND CASE WHEN p.requester_id = me.t THEN p.addressee_shares ELSE p.requester_shares END
    )
    SELECT coalesce(nullif(tp.legal_name, ''), t.name)::text, coalesce(tp.registration_number, '')::text,
           concat_ws(', ', nullif(tp.address_line, ''), nullif(tp.khoroo, ''), nullif(tp.district, ''), nullif(tp.province, ''))::text,
           coalesce(tp.phone, '')::text, coalesce(tp.email, '')::text, coalesce(tp.website, '')::text
      FROM other JOIN registry.tenants t ON t.id = other.id AND t.kind = 'organisation'
      LEFT JOIN workspace.tenant_profiles tp ON tp.tenant_id = t.id
    UNION ALL
    SELECT u.name::text, '', '',
           CASE WHEN u.phone_verified_at IS NOT NULL THEN u.phone ELSE '' END::text,
           CASE WHEN u.email ILIKE '%@identity.invalid' OR u.email ILIKE '%@gemail.com' THEN '' ELSE u.email END::text,
           ''
      FROM other JOIN registry.tenants t ON t.id = other.id AND t.kind = 'personal'
      JOIN registry.users u ON u.id = t.owner_user_id
$$;

-- Хэнд мэдэгдэх вэ: хүсэлт ба зөвшөөрөл нь нөгөө талын шийдвэр гаргагчдад —
-- гэрийн эзэн, эсвэл байгууллагын идэвхтэй admin / partners.manage эзэмшигчид,
-- тус бүр өөрийн ажлын орчинтой (мэдэгдлийн холбоос түүнийг нэрлэнэ).
CREATE FUNCTION registry.partnership_recipients(p_id uuid)
    RETURNS TABLE (user_id uuid, workspace_id uuid)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH p AS (
        SELECT CASE WHEN p.requester_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
                    THEN p.addressee_id ELSE p.requester_id END AS other
          FROM registry.partnerships p
         WHERE p.id = p_id AND registry.may_see_partnership(p_id)
    )
    SELECT t.owner_user_id, t.id FROM p JOIN registry.tenants t ON t.id = p.other AND t.kind = 'personal'
    UNION
    SELECT m.user_id, m.tenant_id FROM p
      JOIN registry.tenants t ON t.id = p.other AND t.kind = 'organisation'
      JOIN workspace.memberships m ON m.tenant_id = t.id AND m.active
     WHERE EXISTS (SELECT 1 FROM workspace.membership_roles mr
                     JOIN workspace.roles r ON r.id = mr.role_id
                    WHERE mr.membership_id = m.id AND r.tenant_id = m.tenant_id AND r.active
                      AND (r.code = 'admin'
                           OR EXISTS (SELECT 1 FROM workspace.role_permissions rp
                                        JOIN registry.permissions pm ON pm.id = rp.permission_id
                                       WHERE rp.role_id = r.id AND pm.code = 'partners.manage')))
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.acts_for_partner(uuid, text), registry.partner_is_staff(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.may_see_partnership(uuid), registry.request_partnership(text, text, text),
    registry.respond_partnership(uuid, boolean), registry.end_partnership(uuid),
    registry.label_partnership(uuid, text), registry.my_partnerships(), registry.partnership_recipients(uuid),
    registry.share_partnership(uuid, boolean), registry.partner_contact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.may_see_partnership(uuid), registry.request_partnership(text, text, text),
    registry.respond_partnership(uuid, boolean), registry.end_partnership(uuid),
    registry.label_partnership(uuid, text), registry.my_partnerships(), registry.partnership_recipients(uuid),
    registry.share_partnership(uuid, boolean), registry.partner_contact(uuid)
    TO gerege_nexus_api, gerege_nexus_tenant;

ALTER TABLE registry.partnerships ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.partnerships FORCE ROW LEVEL SECURITY;
CREATE POLICY partnership_party ON registry.partnerships FOR SELECT TO gerege_nexus_tenant
    USING (registry.may_see_partnership(id));
CREATE POLICY platform_path ON registry.partnerships TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.partnerships TO gerege_nexus_api;
GRANT SELECT ON registry.partnerships TO gerege_nexus_tenant;

-- `partners.read` нь `%.read` тул user, manager-т; `partners.manage` нь `%.manage`
-- тул manager-т — seed_tenant_access_roles шинэ байгууллагад өөрөө олгоно.
-- Одоо байгаа үүргүүдэд энд олгоно.
INSERT INTO registry.permissions (code, name, description) VALUES
    ('partners.read', 'See partners', 'See this organisation''s partners and partnership requests'),
    ('partners.manage', 'Manage partners', 'Send, answer and end partnership requests as this organisation')
ON CONFLICT DO NOTHING;

INSERT INTO workspace.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM workspace.roles r
  JOIN registry.permissions p ON (p.code = 'partners.read' AND r.code IN ('user', 'manager'))
                              OR (p.code = 'partners.manage' AND r.code = 'manager')
ON CONFLICT DO NOTHING;

-- +goose Down
DELETE FROM workspace.role_permissions
 WHERE permission_id IN (SELECT id FROM registry.permissions WHERE code IN ('partners.read', 'partners.manage'));
DELETE FROM registry.permissions WHERE code IN ('partners.read', 'partners.manage');
DROP FUNCTION registry.partner_contact(uuid);
DROP FUNCTION registry.share_partnership(uuid, boolean);
DROP FUNCTION registry.partnership_recipients(uuid);
DROP FUNCTION registry.my_partnerships();
DROP FUNCTION registry.label_partnership(uuid, text);
DROP FUNCTION registry.end_partnership(uuid);
DROP FUNCTION registry.respond_partnership(uuid, boolean);
DROP FUNCTION registry.request_partnership(text, text, text);
DROP TABLE registry.partnerships;
DROP FUNCTION registry.partner_is_staff(uuid, uuid);
DROP FUNCTION registry.may_see_partnership(uuid);
DROP FUNCTION registry.acts_for_partner(uuid, text);
