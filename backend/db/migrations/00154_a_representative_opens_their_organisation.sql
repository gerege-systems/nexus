-- Байгууллагын төлөөлөгч байгууллагаа өөрөө нээнэ.
--
-- Өнөөг хүртэл байгууллага зөвхөн консолоос (оператор) эсвэл анхны
-- суулгацын команд (bootstrap)-аар үүсдэг байв. eID нь иргэн аль
-- байгууллагыг төлөөлөх эрхтэйг аль хэдийн хэлдэг
-- (`/organization/representations`) — байгууллагын нэрийн өмнөөс гарын үсэг
-- зурах зам үүнийг ашигладаг. Тэр нотолгоо байгууллагыг нээхэд ч хүрэлцэнэ:
-- оператор гараар хийх байсан шалгалтыг улсын бүртгэл хийчихсэн.
--
-- Нотолгоог Go шалгана (internal/person/found.go): eID-ийн хариу энэ функцэд
-- ирэхгүй, ирүүлж ч болохгүй — SQL гадаад сервис дуудахгүй. Энэ функц бичих
-- хэсгийг л хийнэ, request_to_join шиг session-ий хүнээр хязгаарлагдана.
--
-- Регистрийн дугаарт unique index тавиагүй: консолоор үүссэн байгууллагууд
-- давхардсан эсвэл буруу дугаартай байж болох ба index production дээр
-- миграцыг унагана. Оронд нь функц advisory lock дор шалгана — өөрөө нээх
-- замаар нэг регистр хоёр удаа нээгдэхгүй.

-- +goose Up

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.found_organisation(
    p_user_id  UUID,
    p_slug     TEXT,
    p_name     TEXT,
    p_register TEXT
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
DECLARE
    new_tenant UUID;
    membership UUID;
    admin_role UUID;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'found_organisation: a session may only found for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF coalesce(btrim(p_register), '') = '' OR coalesce(btrim(p_name), '') = '' THEN
        RAISE EXCEPTION 'found_organisation: a name and a register are required'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    -- Нэг регистрийг хоёр таб зэрэг нээхгүй.
    PERFORM pg_advisory_xact_lock(hashtext('found_organisation:' || btrim(p_register)));
    IF EXISTS (SELECT 1 FROM workspace.tenant_profiles p
                 JOIN registry.tenants t ON t.id = p.tenant_id
                WHERE t.kind = 'organisation' AND btrim(p.registration_number) = btrim(p_register)) THEN
        RAISE EXCEPTION 'found_organisation: register % already has an organisation', p_register
            USING ERRCODE = 'unique_violation', HINT = 'register';
    END IF;
    IF EXISTS (SELECT 1 FROM registry.tenants WHERE slug = p_slug) THEN
        RAISE EXCEPTION 'found_organisation: slug % is taken', p_slug
            USING ERRCODE = 'unique_violation', HINT = 'slug';
    END IF;

    INSERT INTO registry.tenants (slug, name) VALUES (p_slug, btrim(p_name)) RETURNING id INTO new_tenant;
    -- 00034-ийн trigger profile мөрийг аль хэдийн үүсгэсэн.
    INSERT INTO workspace.tenant_profiles (tenant_id, legal_name, registration_number)
    VALUES (new_tenant, btrim(p_name), btrim(p_register))
    ON CONFLICT (tenant_id) DO UPDATE
       SET legal_name = EXCLUDED.legal_name, registration_number = EXCLUDED.registration_number;

    INSERT INTO workspace.memberships (tenant_id, user_id) VALUES (new_tenant, p_user_id)
    RETURNING id INTO membership;
    -- 00008-ийн trigger `admin` үүргийг аль хэдийн үүсгэсэн.
    SELECT id INTO admin_role FROM workspace.roles WHERE tenant_id = new_tenant AND code = 'admin';
    IF admin_role IS NULL THEN
        INSERT INTO workspace.roles (tenant_id, code, name) VALUES (new_tenant, 'admin', 'Tenant Admin')
        RETURNING id INTO admin_role;
    END IF;
    INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES (membership, admin_role);

    RETURN new_tenant;
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.found_organisation(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.found_organisation(UUID, TEXT, TEXT, TEXT) TO gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION IF EXISTS registry.found_organisation(UUID, TEXT, TEXT, TEXT);
