-- Дээд байгууллага ба харьяа байгууллагын холбоос хоёр талтай болно.
--
-- Өмнө нь: харьяа байгууллагын админ `workspace.tenant_profiles.parent_tenant_id`-г тавьдаг,
-- дээд байгууллагаас хэн ч зөвшөөрдөггүй байв. Одоо тэр нь зөвхөн **мэдүүлэг**; дээд байгууллагын
-- админ баталсны дараа л холбоос болно.
--
--   * `parent_confirmed_at`, `parent_confirmed_by` — дээд байгууллага ОДООГИЙН `parent_tenant_id`-г
--     баталсан цаг (өгөгдлийн сангийн цаг) ба хүн. Хоёулаа NULL бол хүлээгдэж буй. Энэ миграцаас өмнөх
--     холбоос бүр баталгаажаагүй (хүлээгдэж буй) эхэлнэ — backfill байхгүй.
--   * `parent_tenant_id` өөрчлөгдөх, арилах бүрд баталгаа мөн тэр мөрийн өгүүлбэрт арилна (trigger):
--     профайлын хадгалалт, доорх функцүүд, дээд байгууллага устахад FK-ийн `ON DELETE SET NULL` —
--     бичигч бүрд. Баталгаа нь хуучин дээд байгууллагын тухай байсан.
--   * Харьяа байгууллага өөрийн мөрийг (`tenant_isolation`) бичиж чаддаг тул холбоосын гурван баганыг
--     (`parent_tenant_id`, `parent_confirmed_at`, `parent_confirmed_by`) tenant role болон operator role
--     шууд өөрчилж чадахгүй (мөн тэр trigger): холбоосыг зөвхөн доорх функцүүд (эзэмшигчээр) бичнэ.
--     Тиймээс тойрог, «танихгүй байгууллага», цоожны шалгалтыг шууд UPDATE-ээр алгасах боломжгүй.
--   * Эрх мэдэл: байгууллагын админ зөвхөн (1) өөрийн байгууллага, (2) түүний ШУУД харьяа
--     байгууллагын холбоосыг удирдана — дээд байгууллагаа, зэрэгцээ харьяа байгууллагыг, харьяагийн
--     харьяаг, хамааралгүй байгууллагыг хэзээ ч биш. Функц бүр үүнийг өөрөө шалгана.
--   * Сесстэй холбогдсон (00124-ийн хэв маяг, `organisation_inbox`, `found_organisation`-тай адил):
--     дуудагч сесстэй холбогдсон role (`current_setting('role')` нь 'none' биш — dbguard-ийн tenant
--     role) бол аргумент дахь хүн нь `app.current_user`, үйлдэж буй байгууллага нь
--     `app.current_tenant` байх ёстой — эс бөгөөс 42501. Үйлдэж буй байгууллага нь мэдүүлэгт харьяа
--     байгууллага, бусад гуравт дээд байгууллага. Тиймээс харьяагийн сесс өөрийн мэдүүлгийг дээд
--     байгууллагын админы id-г аргументаар өгөөд баталж чадахгүй, гуравдагч байгууллага өөр
--     байгууллагын харьяаг жагсааж чадахгүй. Платформын зам (role 'none', login role) шалгахгүй —
--     бусад сесстэй холбогдсон функцийн адил.
--       - `claim_parent_link(харьяа, дээд, хэн)` — мэдүүлэг тавих / буцаах: зөвхөн харьяагийн админ,
--         харьяагийн сессээс. Өөрийгөө дээд байгууллага болгохгүй; тойрог (A нь B-ийн доор, B нь шууд
--         эсвэл дээд байгууллагуудаараа A-ийн доор) үүсгэх мэдүүлгийг нэг хязгаартай рекурсив
--         асуулгаар татгалзана. Өмнөх дээд байгууллагыг буцаана (тэр талын audit-д).
--       - `confirm_parent_link(харьяа, дээд, хэн)` — батлах: зөвхөн харьяагийн мөрд нэрлэгдсэн
--         дээд байгууллагын админ, дээд байгууллагын сессээс.
--       - `remove_child_link(харьяа, дээд, хэн)` — татгалзах (хүлээгдэж буй) / хасах (баталгаажсан):
--         мөн тэр админ, мөн тэр сессээс; мэдүүлгийг арилгана.
--       - `child_links(дээд, хэн)` — дээд байгууллагын админд, тэр байгууллагын сессээс, шууд харьяа
--         байгууллагуудын жагсаалт.
--   * Хоёр байгууллагын аль алиных нь админ болох нэг хүн мэдүүлж, баталж болно — тэр хоёулангийнх нь
--     нэрийн өмнөөс хууль ёсоор ярьдаг. Гэхдээ хоёр өөр сессээс: мэдүүлгийг харьяагийн, баталгааг
--     дээд байгууллагын сессээс.
--   * Энэ нь ХОЛБООСЫН удирдлага. Дээд байгууллагын админд харьяа байгууллагын ДОТОР ямар ч
--     гишүүнчлэл, үүрэг, эрх, өгөгдлийн хандалт өгөхгүй; `tenant_isolation` өөрчлөгдөөгүй.
--
-- Амьд сан дээр: хоёр багана NULL-тай, анхдагч утгагүй (хүснэгт дахин бичигдэхгүй); индекс нь
-- байгууллага бүрд нэг мөртэй хүснэгт дээр, үүсэх мөчид хоосон; одоо байгаа мөр зөрчих хязгаарлалт үгүй.

-- +goose Up
ALTER TABLE workspace.tenant_profiles
    ADD COLUMN parent_confirmed_at TIMESTAMPTZ,
    ADD COLUMN parent_confirmed_by UUID REFERENCES registry.users (id) ON DELETE SET NULL;
CREATE INDEX idx_tenant_profiles_parent_confirmed_by ON workspace.tenant_profiles (parent_confirmed_by)
    WHERE parent_confirmed_by IS NOT NULL;

-- +goose StatementBegin
-- Холбоосын баганыг tenant/operator role шууд бичихгүй; мэдүүлэг солигдвол баталгаа арилна.
CREATE FUNCTION workspace.parent_link_confirmation_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog, pg_temp
    AS $$
DECLARE
    touched boolean;
BEGIN
    IF TG_OP = 'INSERT' THEN
        touched := NEW.parent_tenant_id IS NOT NULL OR NEW.parent_confirmed_at IS NOT NULL
                   OR NEW.parent_confirmed_by IS NOT NULL;
    ELSE
        touched := NEW.parent_tenant_id IS DISTINCT FROM OLD.parent_tenant_id
                   OR NEW.parent_confirmed_at IS DISTINCT FROM OLD.parent_confirmed_at
                   OR NEW.parent_confirmed_by IS DISTINCT FROM OLD.parent_confirmed_by;
    END IF;
    -- An organisation writes its own profile row, and the console may write any; neither writes the
    -- link. It is the four functions below, which run as the owner (current_user is theirs, not the
    -- session's), so the self, stranger, cycle and lock checks in them cannot be stepped round with a
    -- plain UPDATE. The foreign keys' ON DELETE SET NULL runs as the table's owner too.
    IF touched AND current_user IN ('gerege_nexus_tenant', 'gerege_nexus_operator') THEN
        RAISE EXCEPTION 'tenant_profiles: the parent link is claimed by the organisation and confirmed by the parent organisation, through workspace.claim_parent_link and workspace.confirm_parent_link'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- A confirmation is of one parent: naming another, or none, makes it a claim again.
    IF TG_OP = 'UPDATE' AND NEW.parent_tenant_id IS DISTINCT FROM OLD.parent_tenant_id THEN
        NEW.parent_confirmed_at := NULL;
        NEW.parent_confirmed_by := NULL;
    END IF;
    RETURN NEW;
END
$$;

-- p_user нь p_tenant-ийн идэвхтэй админ уу: auth.HoldsAdminSQL-ийн тодорхойлолт (идэвхтэй гишүүнчлэл,
-- тухайн байгууллагын идэвхтэй `admin` үүрэг). Хэнд ч олгохгүй: доорх функцүүд л дуудна.
CREATE FUNCTION workspace.administers_organisation(p_tenant uuid, p_user uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM workspace.memberships m
         WHERE m.tenant_id = p_tenant AND m.user_id = p_user AND m.active
           AND EXISTS (SELECT 1 FROM workspace.membership_roles mr
                         JOIN workspace.roles r ON r.id = mr.role_id
                        WHERE mr.membership_id = m.id AND r.tenant_id = m.tenant_id
                          AND r.code = 'admin' AND r.active))
$$;

-- Мэдүүлэг тавих (p_parent) эсвэл буцаах (p_parent NULL): зөвхөн p_child-ийн админ, p_child-ийн
-- сессээс. Мэдүүлэг өөрчлөгдсөн эсэх (changed) ба өмнө нэрлэсэн дээд байгууллагыг (previous_parent —
-- тэр талын audit-д) буцаана. Татгалзлын шалтгаан нь мессеж: self, stranger (дээд байгууллагынхаа
-- идэвхтэй гишүүн биш — байхгүй байгууллагатай нэг хариу), cycle, depth.
CREATE FUNCTION workspace.claim_parent_link(p_child uuid, p_parent uuid, p_actor uuid,
                                            OUT changed boolean, OUT previous_parent uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    -- How many organisations up a chain is read. A guard against a loop, not a limit a real group meets.
    max_depth CONSTANT integer := 32;
    loops     boolean;
    deepest   integer;
BEGIN
    -- The session's own organisation and person, not whatever it passed: a session bound to one
    -- organisation does not claim for another, nor in somebody else's name.
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND (p_child IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid
            OR p_actor IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid) THEN
        RAISE EXCEPTION 'claim_parent_link: a session claims only for the organisation it acts in, as its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT workspace.administers_organisation(p_child, p_actor) THEN
        RAISE EXCEPTION 'claim_parent_link: only an administrator of the organisation names its parent'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT tp.parent_tenant_id INTO previous_parent
      FROM workspace.tenant_profiles tp
     WHERE tp.tenant_id = p_child
       FOR UPDATE;
    -- Sending what is already recorded changes nothing, and keeps a confirmation that was given.
    IF previous_parent IS NOT DISTINCT FROM p_parent THEN
        changed := false;
        RETURN;
    END IF;
    IF p_parent IS NULL THEN
        UPDATE workspace.tenant_profiles SET parent_tenant_id = NULL, updated_at = now()
         WHERE tenant_id = p_child;
        changed := true;
        RETURN;
    END IF;
    IF p_parent = p_child THEN
        RAISE EXCEPTION 'self' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM workspace.memberships m
                    WHERE m.tenant_id = p_parent AND m.user_id = p_actor AND m.active) THEN
        RAISE EXCEPTION 'stranger' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    -- One claim at a time, so that two written at once cannot each pass the walk and close a loop together.
    PERFORM pg_advisory_xact_lock(hashtextextended('workspace.tenant_profiles.parent_tenant_id', 0));
    WITH RECURSIVE above (id, depth) AS (
        SELECT p_parent, 1
        UNION ALL
        SELECT tp.parent_tenant_id, above.depth + 1
          FROM above
          JOIN workspace.tenant_profiles tp ON tp.tenant_id = above.id
         WHERE tp.parent_tenant_id IS NOT NULL AND above.depth < max_depth
    )
    SELECT coalesce(bool_or(above.id = p_child), false), coalesce(max(above.depth), 0)
      INTO loops, deepest
      FROM above;
    IF loops THEN
        RAISE EXCEPTION 'cycle' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF deepest >= max_depth THEN
        RAISE EXCEPTION 'depth' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    UPDATE workspace.tenant_profiles SET parent_tenant_id = p_parent, updated_at = now()
     WHERE tenant_id = p_child;
    changed := true;
END
$$;

-- Батлах: p_actor нь p_parent-ийн админ, p_parent-ийн сессээс; p_child-ийн мөр яг p_parent-ийг
-- нэрлэсэн байх ёстой. Нэрлээгүй (эсвэл байхгүй) харьяа нь мөн адил «эрхгүй»: аль нь болохыг хариу
-- хэлэхгүй. Одоо баталсан бол true; аль хэдийн баталгаажсан бол false (анхны баталгаа хэвээр).
-- Хоёулангийнх нь админ болох нэг хүн өөрийн мэдүүлгийг баталж болно: тэр дээд байгууллагын
-- нэрийн өмнөөс ч ярьдаг — гэхдээ дээд байгууллагын сессээс.
CREATE FUNCTION workspace.confirm_parent_link(p_child uuid, p_parent uuid, p_actor uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    named     uuid;
    confirmed timestamptz;
BEGIN
    -- The parent's session, as its own person: the child's session cannot hand in the parent and
    -- the parent's administrator and so confirm its own claim.
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND (p_parent IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid
            OR p_actor IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid) THEN
        RAISE EXCEPTION 'confirm_parent_link: a session confirms only for the organisation it acts in, as its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT workspace.administers_organisation(p_parent, p_actor) THEN
        RAISE EXCEPTION 'confirm_parent_link: only an administrator of the parent organisation confirms'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT tp.parent_tenant_id, tp.parent_confirmed_at INTO named, confirmed
      FROM workspace.tenant_profiles tp
     WHERE tp.tenant_id = p_child
       FOR UPDATE;
    IF named IS DISTINCT FROM p_parent THEN
        RAISE EXCEPTION 'confirm_parent_link: not a direct child of this organisation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF confirmed IS NOT NULL THEN
        RETURN false;
    END IF;
    UPDATE workspace.tenant_profiles
       SET parent_confirmed_at = clock_timestamp(), parent_confirmed_by = p_actor
     WHERE tenant_id = p_child AND parent_tenant_id = p_parent;
    RETURN true;
END
$$;

-- Татгалзах эсвэл хасах: p_parent-ийн админ, p_parent-ийн сессээс; мэдүүлгийг арилгана (баталгааг
-- trigger). Баталгаажсан байсан эсэхийг буцаана.
CREATE FUNCTION workspace.remove_child_link(p_child uuid, p_parent uuid, p_actor uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    named     uuid;
    confirmed timestamptz;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND (p_parent IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid
            OR p_actor IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid) THEN
        RAISE EXCEPTION 'remove_child_link: a session removes only for the organisation it acts in, as its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT workspace.administers_organisation(p_parent, p_actor) THEN
        RAISE EXCEPTION 'remove_child_link: only an administrator of the parent organisation removes'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT tp.parent_tenant_id, tp.parent_confirmed_at INTO named, confirmed
      FROM workspace.tenant_profiles tp
     WHERE tp.tenant_id = p_child
       FOR UPDATE;
    IF named IS DISTINCT FROM p_parent THEN
        RAISE EXCEPTION 'remove_child_link: not a direct child of this organisation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    UPDATE workspace.tenant_profiles SET parent_tenant_id = NULL, updated_at = now()
     WHERE tenant_id = p_child AND parent_tenant_id = p_parent;
    RETURN confirmed IS NOT NULL;
END
$$;

-- Дээд байгууллагын админд, тэр байгууллагын сессээс: түүнийг нэрлэсэн шууд харьяа байгууллагууд —
-- хүлээгдэж буй (confirmed_at NULL) ба баталгаажсан. Зөвхөн id, нэр, баталсан цаг; профайлын өөр
-- талбар үгүй.
CREATE FUNCTION workspace.child_links(p_parent uuid, p_actor uuid)
    RETURNS TABLE (child_id uuid, child_name text, confirmed_at timestamptz)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND (p_parent IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid
            OR p_actor IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid) THEN
        RAISE EXCEPTION 'child_links: a session lists only the organisation it acts in, as its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT workspace.administers_organisation(p_parent, p_actor) THEN
        RAISE EXCEPTION 'child_links: only an administrator of the organisation lists its children'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY
    SELECT t.id, t.name::text, tp.parent_confirmed_at
      FROM workspace.tenant_profiles tp
      JOIN registry.tenants t ON t.id = tp.tenant_id
     WHERE tp.parent_tenant_id = p_parent
     ORDER BY t.name, t.id
     LIMIT 500;
END
$$;
-- +goose StatementEnd

CREATE TRIGGER parent_link_confirmation_guard BEFORE INSERT OR UPDATE ON workspace.tenant_profiles
    FOR EACH ROW EXECUTE FUNCTION workspace.parent_link_confirmation_guard();

-- From PUBLIC and from gerege_nexus_api: 00169's ALTER DEFAULT PRIVILEGES gives that login role EXECUTE on
-- every new workspace function, and it runs with role 'none', which the session check lets through.
REVOKE ALL ON FUNCTION workspace.administers_organisation(uuid, uuid) FROM PUBLIC, gerege_nexus_api;
REVOKE ALL ON FUNCTION workspace.claim_parent_link(uuid, uuid, uuid), workspace.confirm_parent_link(uuid, uuid, uuid),
    workspace.remove_child_link(uuid, uuid, uuid), workspace.child_links(uuid, uuid) FROM PUBLIC, gerege_nexus_api;
-- Only the role that calls them: the profile's handlers, which dbguard binds to gerege_nexus_tenant.
-- The SDK's OrganisationGroup reads the confirmed link with its own query on the platform path and
-- calls none of these.
GRANT EXECUTE ON FUNCTION workspace.claim_parent_link(uuid, uuid, uuid), workspace.confirm_parent_link(uuid, uuid, uuid),
    workspace.remove_child_link(uuid, uuid, uuid), workspace.child_links(uuid, uuid)
    TO gerege_nexus_tenant;

-- +goose Down
DROP TRIGGER parent_link_confirmation_guard ON workspace.tenant_profiles;
DROP FUNCTION workspace.child_links(uuid, uuid);
DROP FUNCTION workspace.remove_child_link(uuid, uuid, uuid);
DROP FUNCTION workspace.confirm_parent_link(uuid, uuid, uuid);
DROP FUNCTION workspace.claim_parent_link(uuid, uuid, uuid);
DROP FUNCTION workspace.administers_organisation(uuid, uuid);
DROP FUNCTION workspace.parent_link_confirmation_guard();
DROP INDEX workspace.idx_tenant_profiles_parent_confirmed_by;
ALTER TABLE workspace.tenant_profiles DROP COLUMN parent_confirmed_by, DROP COLUMN parent_confirmed_at;
