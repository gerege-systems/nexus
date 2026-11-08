-- Байгууллага бүр нэг «root»-тэй: eID-ээр түүнийг үүсгэсэн захирал (registry.tenants.founded_by).
--
--   * `registry.permissions.root_only` — модуль PermissionDefinition.RootOnly гэж
--     зарласан эрх. Зөвхөн байгууллагын `root` үүрэгт олгогдоно: admin, manager,
--     user-д ч, Access control-оор гараар ч олгогдохгүй.
--   * `seed_tenant_access_roles` — шинэ байгууллагын admin/manager/user-д root_only
--     эрх өгөхгүй (бусад нь яг хэвээр).
--   * `found_organisation` — үүсгэгч зөвхөн `root` (is_system) үүрэг авна (admin биш);
--     анхны админуудыг root eID урилгаар томилно (`workspace.admin_invitations`).
--   * Байгаа байгууллага: үүсгэгч нь идэвхтэй гишүүн хэвээр бол root болно;
--     одоо байгаа admin эрх нь хэвээр үлдэнэ.
--     Үүсгэгчгүй (консолоор нээсэн) болон sandbox байгууллагад root байхгүй.
--   * Нэг байгууллагад root ганц гишүүнд (`one_root_per_organisation`).
--     Root-ыг шилжүүлэх нь энэ ажлын хүрээнээс гадуур.

-- +goose Up
ALTER TABLE registry.permissions ADD COLUMN root_only BOOLEAN NOT NULL DEFAULT FALSE;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.seed_tenant_access_roles() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.kind = 'personal' THEN
        -- Гишүүнчлэлийн trigger нь яг үүнийг хайдаг. Энэ мөрийг нэрлэхдээ
        -- өөрчилвөл гэрийн эзэн эрхгүй үлдэнэ — хоёр trigger нэг мөрөөр
        -- холбогдож байгааг санах хэрэгтэй.
        INSERT INTO roles (tenant_id, code, name, description, is_system)
        VALUES (NEW.id, 'user', 'User', 'Standard read access and self-service actions', TRUE)
        ON CONFLICT (tenant_id, code) DO NOTHING;

        INSERT INTO role_permissions (role_id, permission_id)
        SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
        WHERE r.tenant_id = NEW.id AND r.code = 'user' AND p.code LIKE '%.read' AND NOT p.root_only
        ON CONFLICT DO NOTHING;

        RETURN NEW;
    END IF;

    INSERT INTO roles (tenant_id, code, name, description, is_system)
    VALUES
        (NEW.id, 'admin', 'Administrator', 'Full access to this organisation', TRUE),
        (NEW.id, 'manager', 'Manager', 'Operational access to installed apps', TRUE),
        (NEW.id, 'user', 'User', 'Standard read access and self-service actions', TRUE)
    ON CONFLICT (tenant_id, code) DO NOTHING;

    INSERT INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
    WHERE r.tenant_id = NEW.id AND NOT p.root_only AND (
        r.code = 'admin'
        OR (r.code = 'manager' AND (p.code LIKE '%.read' OR p.code LIKE '%.manage'))
        OR (r.code = 'user' AND p.code LIKE '%.read')
    ) ON CONFLICT DO NOTHING;
    RETURN NEW;
END;
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.found_organisation(p_user_id uuid, p_slug text, p_name text, p_register text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    new_tenant UUID;
    membership UUID;
    root_role  UUID;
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

    INSERT INTO registry.tenants (slug, name, founded_by) VALUES (p_slug, btrim(p_name), p_user_id)
    RETURNING id INTO new_tenant;
    INSERT INTO workspace.tenant_profiles (tenant_id, legal_name, registration_number)
    VALUES (new_tenant, btrim(p_name), btrim(p_register))
    ON CONFLICT (tenant_id) DO UPDATE
       SET legal_name = EXCLUDED.legal_name, registration_number = EXCLUDED.registration_number;

    INSERT INTO workspace.memberships (tenant_id, user_id) VALUES (new_tenant, p_user_id)
    RETURNING id INTO membership;
    -- Үүсгэсэн захирал нь байгууллагын root: ганц хүн, root_only эрхүүд зөвхөн түүнд.
    -- Admin автоматаар биш: root анхны админуудаа eID урилгаар томилно
    -- (internal/workspace/access/root_admins.go), өөрийгөө ч болно.
    INSERT INTO workspace.roles (tenant_id, code, name, description, is_system)
    VALUES (new_tenant, 'root', 'Root', 'The director who founded this organisation through eID; held by one person', TRUE)
    RETURNING id INTO root_role;
    INSERT INTO workspace.role_permissions (role_id, permission_id)
    SELECT root_role, p.id FROM registry.permissions p WHERE p.root_only;
    INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES (membership, root_role);

    INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
    VALUES (new_tenant, p_user_id::text, 'tenant.self_founded', 'tenant',
            jsonb_build_object('register', btrim(p_register), 'slug', p_slug));

    RETURN new_tenant;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE FUNCTION workspace.one_root_per_organisation() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, workspace, pg_temp
    AS $$
BEGIN
    -- DEFINER: RLS-ийн цаана байгаа бусад гишүүний мөрийг ч харах ёстой.
    IF NOT EXISTS (SELECT 1 FROM workspace.roles WHERE id = NEW.role_id AND code = 'root') THEN
        RETURN NEW;
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('one_root_per_organisation:' || NEW.role_id::text));
    IF EXISTS (SELECT 1 FROM workspace.membership_roles
                WHERE role_id = NEW.role_id AND membership_id <> NEW.membership_id) THEN
        RAISE EXCEPTION 'an organisation has one root'
            USING ERRCODE = 'unique_violation', HINT = 'root';
    END IF;
    RETURN NEW;
END
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION workspace.one_root_per_organisation() FROM PUBLIC;
CREATE TRIGGER one_root_per_organisation BEFORE INSERT OR UPDATE ON workspace.membership_roles
    FOR EACH ROW EXECUTE FUNCTION workspace.one_root_per_organisation();

-- Байгууллагын өөрөө үүсгэсэн «root» нэртэй үүрэг (хэрэв байвал) нэрээ чөлөөлнө.
UPDATE workspace.roles SET code = 'root_legacy' WHERE code = 'root' AND NOT is_system;

INSERT INTO workspace.roles (tenant_id, code, name, description, is_system)
SELECT t.id, 'root', 'Root', 'The director who founded this organisation through eID; held by one person', TRUE
  FROM registry.tenants t
  JOIN workspace.memberships m ON m.tenant_id = t.id AND m.user_id = t.founded_by AND m.active
 WHERE t.kind = 'organisation' AND NOT t.sandbox
ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO workspace.membership_roles (membership_id, role_id)
SELECT m.id, r.id
  FROM registry.tenants t
  JOIN workspace.memberships m ON m.tenant_id = t.id AND m.user_id = t.founded_by AND m.active
  JOIN workspace.roles r ON r.tenant_id = t.id AND r.code = 'root'
 WHERE t.kind = 'organisation' AND NOT t.sandbox
ON CONFLICT DO NOTHING;

-- Root-ын илгээсэн «админ болох» eID урилга: session нь энэ байгууллагынх,
-- зөвхөн урьсан регистрээр баталгаажсан хүн admin болно.
CREATE TABLE workspace.admin_invitations (
    session_id   VARCHAR(128) PRIMARY KEY,
    tenant_id    UUID         NOT NULL REFERENCES registry.tenants (id) ON DELETE CASCADE,
    reg_number   VARCHAR(16)  NOT NULL,
    invited_by   UUID         NOT NULL REFERENCES registry.users (id) ON DELETE CASCADE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    user_id      UUID         REFERENCES registry.users (id) ON DELETE SET NULL
);
CREATE INDEX idx_admin_invitations_tenant ON workspace.admin_invitations (tenant_id, created_at DESC);
CREATE INDEX idx_admin_invitations_invited_by ON workspace.admin_invitations (invited_by);
CREATE INDEX idx_admin_invitations_user_id ON workspace.admin_invitations (user_id);
ALTER TABLE workspace.admin_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace.admin_invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON workspace.admin_invitations TO gerege_nexus_tenant
    USING (tenant_id = ANY (COALESCE(NULLIF(current_setting('app.allowed_tenants', true), '')::uuid[],
                                     ARRAY[NULLIF(current_setting('app.current_tenant', true), '')::uuid])))
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);
CREATE POLICY platform_path ON workspace.admin_invitations TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE ON workspace.admin_invitations TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON workspace.admin_invitations TO gerege_nexus_api;

-- Root нь бүртгэлээ устгаж байгууллагыг root-гүй үлдээхгүй.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.schedule_account_deletion(p_user_id uuid) RETURNS timestamp with time zone
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    due TIMESTAMPTZ;
    held TEXT;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'schedule_account_deletion: a session acts only for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- Ганц админ нь, эсвэл root нь (шилжүүлэх боломжгүй) байгаа, устгалд
    -- товлогдоогүй байгууллага.
    SELECT string_agg(DISTINCT t.name, ', ' ORDER BY t.name) INTO held
      FROM registry.tenants t
      JOIN workspace.memberships m ON m.tenant_id = t.id AND m.user_id = p_user_id AND m.active
      JOIN workspace.membership_roles mr ON mr.membership_id = m.id
      JOIN workspace.roles r ON r.id = mr.role_id AND r.code IN ('admin', 'root')
     WHERE t.kind = 'organisation' AND t.deletion_scheduled_at IS NULL
       AND (r.code = 'root' OR NOT EXISTS (
           SELECT 1 FROM workspace.memberships o
             JOIN workspace.membership_roles omr ON omr.membership_id = o.id
             JOIN workspace.roles orr ON orr.id = omr.role_id AND orr.code = 'admin'
            WHERE o.tenant_id = t.id AND o.user_id <> p_user_id AND o.active));
    IF held IS NOT NULL THEN
        RAISE EXCEPTION 'schedule_account_deletion: the only admin of %', held
            USING ERRCODE = 'object_not_in_prerequisite_state', HINT = held;
    END IF;

    UPDATE registry.users SET deletion_scheduled_at = NOW() + INTERVAL '30 days'
     WHERE id = p_user_id RETURNING deletion_scheduled_at INTO due;
    UPDATE workspace.sessions SET revoked_at = NOW()
     WHERE user_id = p_user_id AND revoked_at IS NULL;
    RETURN due;
END
$$;
-- +goose StatementEnd

-- Үүсгэгч root нь admin биш байсан ч байгууллагаа устгаж чадна.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.schedule_organisation_deletion(p_user_id uuid, p_tenant_id uuid) RETURNS timestamp with time zone
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    due TIMESTAMPTZ;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'schedule_organisation_deletion: a session acts only for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- Үүсгэгч бөгөөд одоо ч идэвхтэй админ эсвэл root.
    IF NOT EXISTS (
        SELECT 1 FROM registry.tenants t
          JOIN workspace.memberships m ON m.tenant_id = t.id AND m.user_id = p_user_id AND m.active
          JOIN workspace.membership_roles mr ON mr.membership_id = m.id
          JOIN workspace.roles r ON r.id = mr.role_id AND r.code IN ('admin', 'root')
         WHERE t.id = p_tenant_id AND t.founded_by = p_user_id AND t.kind = 'organisation') THEN
        RAISE EXCEPTION 'schedule_organisation_deletion: only its founder, still its admin, may delete it'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    UPDATE registry.tenants
       SET deletion_scheduled_at = NOW() + INTERVAL '30 days',
           suspended_at = COALESCE(suspended_at, NOW()),
           suspension_reason = 'deleted by its founder'
     WHERE id = p_tenant_id AND deletion_scheduled_at IS NULL
    RETURNING deletion_scheduled_at INTO due;
    IF due IS NULL THEN
        RAISE EXCEPTION 'schedule_organisation_deletion: already scheduled'
            USING ERRCODE = 'object_not_in_prerequisite_state';
    END IF;

    UPDATE workspace.sessions SET revoked_at = NOW()
     WHERE tenant_id = p_tenant_id AND revoked_at IS NULL AND expires_at > NOW();
    INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
    VALUES (p_tenant_id, p_user_id::text, 'tenant.deletion.founder_scheduled', 'tenant',
            jsonb_build_object('due', due));
    RETURN due;
END
$$;
-- +goose StatementEnd

-- +goose Down
DROP TABLE IF EXISTS workspace.admin_invitations;
DROP TRIGGER IF EXISTS one_root_per_organisation ON workspace.membership_roles;
DROP FUNCTION IF EXISTS workspace.one_root_per_organisation();
DELETE FROM workspace.roles WHERE code = 'root' AND is_system;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.found_organisation(p_user_id uuid, p_slug text, p_name text, p_register text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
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

    INSERT INTO registry.tenants (slug, name, founded_by) VALUES (p_slug, btrim(p_name), p_user_id)
    RETURNING id INTO new_tenant;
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

    INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
    VALUES (new_tenant, p_user_id::text, 'tenant.self_founded', 'tenant',
            jsonb_build_object('register', btrim(p_register), 'slug', p_slug));

    RETURN new_tenant;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.seed_tenant_access_roles() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.kind = 'personal' THEN
        -- Гишүүнчлэлийн trigger нь яг үүнийг хайдаг. Энэ мөрийг нэрлэхдээ
        -- өөрчилвөл гэрийн эзэн эрхгүй үлдэнэ — хоёр trigger нэг мөрөөр
        -- холбогдож байгааг санах хэрэгтэй.
        INSERT INTO roles (tenant_id, code, name, description, is_system)
        VALUES (NEW.id, 'user', 'User', 'Standard read access and self-service actions', TRUE)
        ON CONFLICT (tenant_id, code) DO NOTHING;

        INSERT INTO role_permissions (role_id, permission_id)
        SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
        WHERE r.tenant_id = NEW.id AND r.code = 'user' AND p.code LIKE '%.read'
        ON CONFLICT DO NOTHING;

        RETURN NEW;
    END IF;

    INSERT INTO roles (tenant_id, code, name, description, is_system)
    VALUES
        (NEW.id, 'admin', 'Administrator', 'Full access to this organisation', TRUE),
        (NEW.id, 'manager', 'Manager', 'Operational access to installed apps', TRUE),
        (NEW.id, 'user', 'User', 'Standard read access and self-service actions', TRUE)
    ON CONFLICT (tenant_id, code) DO NOTHING;

    INSERT INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
    WHERE r.tenant_id = NEW.id AND (
        r.code = 'admin'
        OR (r.code = 'manager' AND (p.code LIKE '%.read' OR p.code LIKE '%.manage'))
        OR (r.code = 'user' AND p.code LIKE '%.read')
    ) ON CONFLICT DO NOTHING;
    RETURN NEW;
END;
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.schedule_account_deletion(p_user_id uuid) RETURNS timestamp with time zone
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
DECLARE
    due TIMESTAMPTZ;
    held TEXT;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'schedule_account_deletion: a session acts only for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- Ганц админ нь байгаа, устгалд товлогдоогүй байгууллага.
    SELECT string_agg(t.name, ', ' ORDER BY t.name) INTO held
      FROM registry.tenants t
      JOIN workspace.memberships m ON m.tenant_id = t.id AND m.user_id = p_user_id AND m.active
      JOIN workspace.membership_roles mr ON mr.membership_id = m.id
      JOIN workspace.roles r ON r.id = mr.role_id AND r.code = 'admin'
     WHERE t.kind = 'organisation' AND t.deletion_scheduled_at IS NULL
       AND NOT EXISTS (
           SELECT 1 FROM workspace.memberships o
             JOIN workspace.membership_roles omr ON omr.membership_id = o.id
             JOIN workspace.roles orr ON orr.id = omr.role_id AND orr.code = 'admin'
            WHERE o.tenant_id = t.id AND o.user_id <> p_user_id AND o.active);
    IF held IS NOT NULL THEN
        RAISE EXCEPTION 'schedule_account_deletion: the only admin of %', held
            USING ERRCODE = 'object_not_in_prerequisite_state', HINT = held;
    END IF;

    UPDATE registry.users SET deletion_scheduled_at = NOW() + INTERVAL '30 days'
     WHERE id = p_user_id RETURNING deletion_scheduled_at INTO due;
    UPDATE workspace.sessions SET revoked_at = NOW()
     WHERE user_id = p_user_id AND revoked_at IS NULL;
    RETURN due;
END
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.schedule_organisation_deletion(p_user_id uuid, p_tenant_id uuid) RETURNS timestamp with time zone
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
DECLARE
    due TIMESTAMPTZ;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'schedule_organisation_deletion: a session acts only for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- Үүсгэгч бөгөөд одоо ч идэвхтэй админ.
    IF NOT EXISTS (
        SELECT 1 FROM registry.tenants t
          JOIN workspace.memberships m ON m.tenant_id = t.id AND m.user_id = p_user_id AND m.active
          JOIN workspace.membership_roles mr ON mr.membership_id = m.id
          JOIN workspace.roles r ON r.id = mr.role_id AND r.code = 'admin'
         WHERE t.id = p_tenant_id AND t.founded_by = p_user_id AND t.kind = 'organisation') THEN
        RAISE EXCEPTION 'schedule_organisation_deletion: only its founder, still its admin, may delete it'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    UPDATE registry.tenants
       SET deletion_scheduled_at = NOW() + INTERVAL '30 days',
           suspended_at = COALESCE(suspended_at, NOW()),
           suspension_reason = 'deleted by its founder'
     WHERE id = p_tenant_id AND deletion_scheduled_at IS NULL
    RETURNING deletion_scheduled_at INTO due;
    IF due IS NULL THEN
        RAISE EXCEPTION 'schedule_organisation_deletion: already scheduled'
            USING ERRCODE = 'object_not_in_prerequisite_state';
    END IF;

    UPDATE workspace.sessions SET revoked_at = NOW()
     WHERE tenant_id = p_tenant_id AND revoked_at IS NULL AND expires_at > NOW();
    INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
    VALUES (p_tenant_id, p_user_id::text, 'tenant.deletion.founder_scheduled', 'tenant',
            jsonb_build_object('due', due));
    RETURN due;
END
$$;
-- +goose StatementEnd

ALTER TABLE registry.permissions DROP COLUMN IF EXISTS root_only;
