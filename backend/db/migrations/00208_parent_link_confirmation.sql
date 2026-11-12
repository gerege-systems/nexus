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
--   * Харьяа байгууллага өөрийн мөрийг (`tenant_isolation`) бичиж чаддаг тул баталгааны хоёр баганыг
--     tenant role шууд бөглөж чадахгүй (мөн тэр trigger): баталгааг зөвхөн `confirm_parent_link` бичнэ.
--   * Эрх мэдэл: байгууллагын админ зөвхөн (1) өөрийн байгууллага, (2) түүний ШУУД харьяа
--     байгууллагын холбоосыг удирдана — дээд байгууллагаа, зэрэгцээ харьяа байгууллагыг, харьяагийн
--     харьяаг, хамааралгүй байгууллагыг хэзээ ч биш. Функц бүр үүнийг өөрөө шалгана: дуудагчийн
--     tenant ба хэрэглэгч нь аргумент (сессээс Go тал өгнө), GUC-д тулгуурлахгүй.
--       - `claim_parent_link(харьяа, дээд, хэн)` — мэдүүлэг тавих / буцаах: зөвхөн харьяагийн админ.
--         Өөрийгөө дээд байгууллага болгохгүй; тойрог (A нь B-ийн доор, B нь шууд эсвэл дээд
--         байгууллагуудаараа A-ийн доор) үүсгэх мэдүүлгийг нэг хязгаартай рекурсив асуулгаар татгалзана.
--       - `confirm_parent_link(харьяа, дээд, хэн)` — батлах: зөвхөн харьяагийн мөрд нэрлэгдсэн
--         дээд байгууллагын админ.
--       - `remove_child_link(харьяа, дээд, хэн)` — татгалзах (хүлээгдэж буй) / хасах (баталгаажсан):
--         мөн тэр админ; мэдүүлгийг арилгана.
--       - `child_links(дээд, хэн)` — дээд байгууллагын админд шууд харьяа байгууллагуудын жагсаалт.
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
-- Мэдүүлэг солигдвол баталгаа арилна; tenant role баталгааг өөрөө бөглөхгүй.
CREATE FUNCTION workspace.parent_link_confirmation_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog, pg_temp
    AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.parent_tenant_id IS DISTINCT FROM OLD.parent_tenant_id THEN
            NEW.parent_confirmed_at := NULL;
            NEW.parent_confirmed_by := NULL;
            RETURN NEW;
        END IF;
        IF NEW.parent_confirmed_at IS NOT DISTINCT FROM OLD.parent_confirmed_at
           AND NEW.parent_confirmed_by IS NOT DISTINCT FROM OLD.parent_confirmed_by THEN
            RETURN NEW;
        END IF;
    END IF;
    -- An organisation writes its own profile row, so the confirmation could otherwise be written by
    -- the organisation it is about. Clearing it is always allowed; setting it is the definer's.
    IF current_user = 'gerege_nexus_tenant'
       AND (NEW.parent_confirmed_at IS NOT NULL OR NEW.parent_confirmed_by IS NOT NULL) THEN
        RAISE EXCEPTION 'tenant_profiles: a parent link is confirmed by the parent organisation'
            USING ERRCODE = 'insufficient_privilege';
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

-- Мэдүүлэг тавих (p_parent) эсвэл буцаах (p_parent NULL): зөвхөн p_child-ийн админ. Мэдүүлэг
-- өөрчлөгдсөн эсэхийг буцаана. Татгалзлын шалтгаан нь мессеж: self, stranger (дээд байгууллагынхаа
-- идэвхтэй гишүүн биш — байхгүй байгууллагатай нэг хариу), cycle, depth.
CREATE FUNCTION workspace.claim_parent_link(p_child uuid, p_parent uuid, p_actor uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    -- How many organisations up a chain is read. A guard against a loop, not a limit a real group meets.
    max_depth CONSTANT integer := 32;
    previous  uuid;
    loops     boolean;
    deepest   integer;
BEGIN
    IF NOT workspace.administers_organisation(p_child, p_actor) THEN
        RAISE EXCEPTION 'claim_parent_link: only an administrator of the organisation names its parent'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT tp.parent_tenant_id INTO previous
      FROM workspace.tenant_profiles tp
     WHERE tp.tenant_id = p_child
       FOR UPDATE;
    -- Sending what is already recorded changes nothing, and keeps a confirmation that was given.
    IF previous IS NOT DISTINCT FROM p_parent THEN
        RETURN false;
    END IF;
    IF p_parent IS NULL THEN
        UPDATE workspace.tenant_profiles SET parent_tenant_id = NULL, updated_at = now()
         WHERE tenant_id = p_child;
        RETURN true;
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
    RETURN true;
END
$$;

-- Батлах: p_actor нь p_parent-ийн админ, p_child-ийн мөр яг p_parent-ийг нэрлэсэн байх ёстой.
-- Нэрлээгүй (эсвэл байхгүй) харьяа нь мөн адил «эрхгүй»: аль нь болохыг хариу хэлэхгүй.
-- Одоо баталсан бол true; аль хэдийн баталгаажсан бол false (анхны баталгаа хэвээр).
CREATE FUNCTION workspace.confirm_parent_link(p_child uuid, p_parent uuid, p_actor uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    named     uuid;
    confirmed timestamptz;
BEGIN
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

-- Татгалзах эсвэл хасах: мэдүүлгийг арилгана (баталгааг trigger). Баталгаажсан байсан эсэхийг буцаана.
CREATE FUNCTION workspace.remove_child_link(p_child uuid, p_parent uuid, p_actor uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    named     uuid;
    confirmed timestamptz;
BEGIN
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

-- Дээд байгууллагын админд: түүнийг нэрлэсэн шууд харьяа байгууллагууд — хүлээгдэж буй
-- (confirmed_at NULL) ба баталгаажсан. Зөвхөн id, нэр, баталсан цаг; профайлын өөр талбар үгүй.
CREATE FUNCTION workspace.child_links(p_parent uuid, p_actor uuid)
    RETURNS TABLE (child_id uuid, child_name text, confirmed_at timestamptz)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
BEGIN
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

REVOKE ALL ON FUNCTION workspace.administers_organisation(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION workspace.claim_parent_link(uuid, uuid, uuid), workspace.confirm_parent_link(uuid, uuid, uuid),
    workspace.remove_child_link(uuid, uuid, uuid), workspace.child_links(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION workspace.claim_parent_link(uuid, uuid, uuid), workspace.confirm_parent_link(uuid, uuid, uuid),
    workspace.remove_child_link(uuid, uuid, uuid), workspace.child_links(uuid, uuid)
    TO gerege_nexus_api, gerege_nexus_tenant;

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
