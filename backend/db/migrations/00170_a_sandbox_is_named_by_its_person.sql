-- Хүний sandbox байгууллагын нэр нь хүний нэр л байна: « · Sandbox» дагавар арилна.
--
-- Дагавар нь англи үг монгол дэлгэц дээр гаргаж, сэлгэгчид мөрийн доорх шошготой
-- давхардаж байв. Tenant бүр нэр + slug-аар ижил харагдана (docs/plans/2026-10-30-nexus-one-tenant-design.md).
-- Нэр `registry.tenants.name`-д хадгалагддаг тул шинэ нь `found_sandbox`-оор, байгаа нь
-- UPDATE-ээр солигдоно — зөвхөн дагавар нь хэвээр мөрүүд; хүн нэрээ өөрчилсөн бол хөндөхгүй.

-- +goose Up
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.found_sandbox(p_user_id UUID, p_name TEXT)
RETURNS TABLE (id UUID, created BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
#variable_conflict use_column
DECLARE
    new_tenant UUID;
    membership UUID;
    admin_role UUID;
    new_slug   TEXT;
    sandbox_name TEXT;
    alphabet   CONSTANT TEXT := 'abcdefghijklmnopqrstuvwxyz234567';
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'found_sandbox: a session may only open a sandbox for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- Нэр өгөөгүй бол хүний өөрийн нэр (эсвэл имэйлийн эхний хэсэг).
    SELECT coalesce(NULLIF(btrim(p_name), ''), NULLIF(btrim(u.name), ''), split_part(u.email, '@', 1))
      INTO sandbox_name FROM registry.users u WHERE u.id = p_user_id;
    IF coalesce(sandbox_name, '') = '' THEN
        RAISE EXCEPTION 'found_sandbox: no such person'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('found_sandbox:' || p_user_id::text));
    SELECT t.id INTO new_tenant FROM registry.tenants t WHERE t.founded_by = p_user_id AND t.sandbox;
    IF new_tenant IS NOT NULL THEN
        RETURN QUERY SELECT new_tenant, false;
        RETURN;
    END IF;

    -- 32^10 хаягаас давхцал бараг гарахгүй ч, гарвал дахин сугалъя.
    LOOP
        SELECT 'sbx-' || string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '')
          INTO new_slug FROM generate_series(1, 10);
        EXIT WHEN NOT EXISTS (SELECT 1 FROM registry.tenants t WHERE t.slug = new_slug);
    END LOOP;

    INSERT INTO registry.tenants (slug, name, founded_by, sandbox)
    VALUES (new_slug, left(sandbox_name, 200), p_user_id, true)
    RETURNING id INTO new_tenant;
    INSERT INTO workspace.tenant_profiles (tenant_id) VALUES (new_tenant) ON CONFLICT (tenant_id) DO NOTHING;

    INSERT INTO workspace.memberships (tenant_id, user_id) VALUES (new_tenant, p_user_id)
    RETURNING id INTO membership;
    SELECT r.id INTO admin_role FROM workspace.roles r WHERE r.tenant_id = new_tenant AND r.code = 'admin';
    IF admin_role IS NULL THEN
        INSERT INTO workspace.roles (tenant_id, code, name) VALUES (new_tenant, 'admin', 'Tenant Admin')
        RETURNING id INTO admin_role;
    END IF;
    INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES (membership, admin_role);

    INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
    VALUES (new_tenant, p_user_id::text, 'tenant.sandbox_founded', 'tenant',
            jsonb_build_object('slug', new_slug));

    RETURN QUERY SELECT new_tenant, true;
END
$fn$;
-- +goose StatementEnd

UPDATE registry.tenants SET name = left(name, length(name) - length(' · Sandbox'))
 WHERE sandbox AND name LIKE '% · Sandbox';

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.found_sandbox(p_user_id UUID, p_name TEXT)
RETURNS TABLE (id UUID, created BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
#variable_conflict use_column
DECLARE
    new_tenant UUID;
    membership UUID;
    admin_role UUID;
    new_slug   TEXT;
    sandbox_name TEXT;
    alphabet   CONSTANT TEXT := 'abcdefghijklmnopqrstuvwxyz234567';
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'found_sandbox: a session may only open a sandbox for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- Нэр өгөөгүй бол хүний өөрийн нэр (эсвэл имэйлийн эхний хэсэг).
    SELECT coalesce(NULLIF(btrim(p_name), ''), NULLIF(btrim(u.name), ''), split_part(u.email, '@', 1))
      INTO sandbox_name FROM registry.users u WHERE u.id = p_user_id;
    IF coalesce(sandbox_name, '') = '' THEN
        RAISE EXCEPTION 'found_sandbox: no such person'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('found_sandbox:' || p_user_id::text));
    SELECT t.id INTO new_tenant FROM registry.tenants t WHERE t.founded_by = p_user_id AND t.sandbox;
    IF new_tenant IS NOT NULL THEN
        RETURN QUERY SELECT new_tenant, false;
        RETURN;
    END IF;

    -- 32^10 хаягаас давхцал бараг гарахгүй ч, гарвал дахин сугалъя.
    LOOP
        SELECT 'sbx-' || string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '')
          INTO new_slug FROM generate_series(1, 10);
        EXIT WHEN NOT EXISTS (SELECT 1 FROM registry.tenants t WHERE t.slug = new_slug);
    END LOOP;

    INSERT INTO registry.tenants (slug, name, founded_by, sandbox)
    VALUES (new_slug, left(sandbox_name, 200) || ' · Sandbox', p_user_id, true)
    RETURNING id INTO new_tenant;
    INSERT INTO workspace.tenant_profiles (tenant_id) VALUES (new_tenant) ON CONFLICT (tenant_id) DO NOTHING;

    INSERT INTO workspace.memberships (tenant_id, user_id) VALUES (new_tenant, p_user_id)
    RETURNING id INTO membership;
    SELECT r.id INTO admin_role FROM workspace.roles r WHERE r.tenant_id = new_tenant AND r.code = 'admin';
    IF admin_role IS NULL THEN
        INSERT INTO workspace.roles (tenant_id, code, name) VALUES (new_tenant, 'admin', 'Tenant Admin')
        RETURNING id INTO admin_role;
    END IF;
    INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES (membership, admin_role);

    INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
    VALUES (new_tenant, p_user_id::text, 'tenant.sandbox_founded', 'tenant',
            jsonb_build_object('slug', new_slug));

    RETURN QUERY SELECT new_tenant, true;
END
$fn$;
-- +goose StatementEnd

UPDATE registry.tenants SET name = name || ' · Sandbox' WHERE sandbox AND name NOT LIKE '% · Sandbox';
