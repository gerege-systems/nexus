-- Төлөөлөгч аль байгууллага нь аль хэдийн бүртгэлтэйг харна; нээлтийн audit
-- мөр шинэ байгууллагад бичигдэнэ.
--
-- 00154-ийн дараа хоёр зүйл дутуу байв:
--
--   * Нүүрний карт eID-ийн жагсаалтыг шууд харуулж, платформд аль хэдийн
--     бүртгэлтэй байгууллагад ч «Бүртгүүлэх» товч зурдаг, дарахад 409. Хүний
--     session өөрийн гэрт уясан тул бусад байгууллагын профайлыг RLS
--     харуулахгүй — тиймээс асуулт SECURITY DEFINER функцээр явна.
--     Хариулт нь зөвхөн «бүртгэлтэй эсэх» ба «та гишүүн эсэх»; гишүүн биш
--     бол байгууллагын id-г өгөхгүй.
--
--   * Go-оос бичсэн `tenant.self_founded` audit мөрийг RLS татгалзсан:
--     session гэртээ уясан, мөр шинэ байгууллагынх. Функц өөрөө бичнэ.

-- +goose Up

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.registered_organisations(p_user_id UUID, p_registers TEXT[])
RETURNS TABLE (register TEXT, workspace_id UUID)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'registered_organisations: a session asks only for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- workspace_id нь зөвхөн гишүүнд; бусдад NULL — «бүртгэлтэй» гэдэг л.
    RETURN QUERY
    SELECT DISTINCT ON (btrim(p.registration_number))
           btrim(p.registration_number)::text,
           (SELECT m.tenant_id FROM workspace.memberships m
             WHERE m.tenant_id = t.id AND m.user_id = p_user_id)
      FROM workspace.tenant_profiles p
      JOIN registry.tenants t ON t.id = p.tenant_id AND t.kind = 'organisation'
     WHERE btrim(p.registration_number) = ANY (p_registers)
     ORDER BY btrim(p.registration_number),
              EXISTS (SELECT 1 FROM workspace.memberships m
                       WHERE m.tenant_id = t.id AND m.user_id = p_user_id) DESC;
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION registry.registered_organisations(UUID, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.registered_organisations(UUID, TEXT[]) TO gerege_nexus_tenant;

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
    INSERT INTO workspace.tenant_profiles (tenant_id, legal_name, registration_number)
    VALUES (new_tenant, btrim(p_name), btrim(p_register))
    ON CONFLICT (tenant_id) DO UPDATE
       SET legal_name = EXCLUDED.legal_name, registration_number = EXCLUDED.registration_number;

    INSERT INTO workspace.memberships (tenant_id, user_id) VALUES (new_tenant, p_user_id)
    RETURNING id INTO membership;
    SELECT id INTO admin_role FROM workspace.roles WHERE tenant_id = new_tenant AND code = 'admin';
    IF admin_role IS NULL THEN
        INSERT INTO workspace.roles (tenant_id, code, name) VALUES (new_tenant, 'admin', 'Tenant Admin')
        RETURNING id INTO admin_role;
    END IF;
    INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES (membership, admin_role);

    -- Шинэ байгууллагын өөрийн audit-д: дараагийн админууд нь хэрхэн үүссэнийг
    -- эндээс уншина.
    INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
    VALUES (new_tenant, p_user_id::text, 'tenant.self_founded', 'tenant',
            jsonb_build_object('register', btrim(p_register), 'slug', p_slug));

    RETURN new_tenant;
END
$fn$;
-- +goose StatementEnd

-- +goose Down
DROP FUNCTION IF EXISTS registry.registered_organisations(UUID, TEXT[]);
