-- Үүсгэгч байгууллагаа, хүн өөрийн бүртгэлээ устгана — 30 хоногийн дараа.
--
-- Байгууллага: операторын ScheduleDeletion-той ижил хэлбэр
-- (`deletion_scheduled_at`, түдгэлзүүлэх, session хаах) бөгөөд цагийн хуваарьт
-- sweep (internal/operator/tenants) устгана. Зөвхөн үүсгэгч: `founded_by`
-- шинэ багана, found_organisation бичнэ. Үүсгэгч өөрийн товлосныг л буцаана —
-- `suspension_reason` нь ялгана; операторын товлосныг тэр хөндөхгүй.
--
-- Бүртгэл: `registry.users.deletion_scheduled_at`. Товлоход бүх session хаагдана;
-- 30 хоногт дахин нэвтэрвэл (sessions-д мөр нэмэгдэх) цуцлагдана — нэвтрэх зам
-- олон тул trigger нэг цэг болно. Ганц админ нь байгаа байгууллага (устгалд
-- товлогдоогүй) байвал татгалзана.
--
-- `access_change_events.actor_user_id` RESTRICT байсан нь эрх өөрчилж байсан
-- хүнийг хэзээ ч устгуулахгүй байв. Мөр нь үлдэж, хэн гэдэг нь NULL болно.
--
-- Backfill: audit-ийн `tenant.self_founded`; 1.47.0–1.47.2-д нээгдсэнд тэр мөр
-- байхгүй тул нэг transaction-д (created_at тэнцүү) үүссэн ганц админ гишүүн.

-- +goose Up

ALTER TABLE registry.tenants
    ADD COLUMN IF NOT EXISTS founded_by UUID REFERENCES registry.users(id) ON DELETE SET NULL;
ALTER TABLE registry.users
    ADD COLUMN IF NOT EXISTS deletion_scheduled_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_tenants_founded_by ON registry.tenants (founded_by);
GRANT SELECT (deletion_scheduled_at) ON registry.users TO gerege_nexus_tenant;

ALTER TABLE workspace.access_change_events ALTER COLUMN actor_user_id DROP NOT NULL;
ALTER TABLE workspace.access_change_events
    DROP CONSTRAINT IF EXISTS access_change_events_actor_user_id_fkey;
ALTER TABLE workspace.access_change_events
    ADD CONSTRAINT access_change_events_actor_user_id_fkey
    FOREIGN KEY (actor_user_id) REFERENCES registry.users(id) ON DELETE SET NULL;

UPDATE registry.tenants t
   SET founded_by = a.user_id::uuid
  FROM workspace.audit_events a
 WHERE a.tenant_id = t.id AND a.action = 'tenant.self_founded' AND t.founded_by IS NULL;

UPDATE registry.tenants t
   SET founded_by = m.user_id
  FROM workspace.memberships m
 WHERE t.founded_by IS NULL AND t.kind = 'organisation'
   AND t.created_at >= '2026-10-22' AND m.tenant_id = t.id AND m.created_at = t.created_at
   AND (SELECT count(*) FROM workspace.memberships x
         WHERE x.tenant_id = t.id AND x.created_at = t.created_at) = 1
   AND EXISTS (SELECT 1 FROM workspace.membership_roles mr JOIN workspace.roles r ON r.id = mr.role_id
                WHERE mr.membership_id = m.id AND r.code = 'admin');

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
$fn$;
-- +goose StatementEnd

-- Үүсгэгчийн байгууллагууд ба устгалын төлөв.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.founded_organisations(p_user_id UUID)
RETURNS TABLE (id UUID, name TEXT, slug TEXT, deletion_scheduled_at TIMESTAMPTZ, restorable BOOLEAN)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, registry, pg_temp AS $fn$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'founded_organisations: a session asks only for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN QUERY
    SELECT t.id, t.name::text, t.slug::text, t.deletion_scheduled_at,
           t.deletion_scheduled_at IS NOT NULL AND t.suspension_reason = 'deleted by its founder'
      FROM registry.tenants t
     WHERE t.founded_by = p_user_id AND t.kind = 'organisation'
     ORDER BY t.created_at;
END
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.schedule_organisation_deletion(p_user_id UUID, p_tenant_id UUID)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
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
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.cancel_organisation_deletion(p_user_id UUID, p_tenant_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'cancel_organisation_deletion: a session acts only for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- Зөвхөн үүсгэгчийн өөрөө товлосныг; операторынх энд буцахгүй.
    UPDATE registry.tenants
       SET deletion_scheduled_at = NULL, suspended_at = NULL, suspension_reason = ''
     WHERE id = p_tenant_id AND founded_by = p_user_id
       AND deletion_scheduled_at IS NOT NULL AND suspension_reason = 'deleted by its founder';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'cancel_organisation_deletion: nothing of yours to restore'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
    VALUES (p_tenant_id, p_user_id::text, 'tenant.deletion.founder_cancelled', 'tenant', '{}'::jsonb);
END
$fn$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.schedule_account_deletion(p_user_id UUID)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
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
$fn$;
-- +goose StatementEnd

-- Дахин нэвтрэх нь устгалыг цуцална: session бүр энд орж ирдэг.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.sign_in_keeps_the_account() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, registry, pg_temp AS $fn$
BEGIN
    UPDATE registry.users SET deletion_scheduled_at = NULL
     WHERE id = NEW.user_id AND deletion_scheduled_at IS NOT NULL;
    RETURN NULL;
END
$fn$;
-- +goose StatementEnd
DROP TRIGGER IF EXISTS sign_in_keeps_the_account ON workspace.sessions;
CREATE TRIGGER sign_in_keeps_the_account AFTER INSERT ON workspace.sessions
    FOR EACH ROW EXECUTE FUNCTION registry.sign_in_keeps_the_account();

REVOKE ALL ON FUNCTION registry.founded_organisations(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.schedule_organisation_deletion(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.cancel_organisation_deletion(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.schedule_account_deletion(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION registry.sign_in_keeps_the_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.founded_organisations(UUID) TO gerege_nexus_tenant;
GRANT EXECUTE ON FUNCTION registry.schedule_organisation_deletion(UUID, UUID) TO gerege_nexus_tenant;
GRANT EXECUTE ON FUNCTION registry.cancel_organisation_deletion(UUID, UUID) TO gerege_nexus_tenant;
GRANT EXECUTE ON FUNCTION registry.schedule_account_deletion(UUID) TO gerege_nexus_tenant;

-- +goose Down
DROP TRIGGER IF EXISTS sign_in_keeps_the_account ON workspace.sessions;
DROP FUNCTION IF EXISTS registry.sign_in_keeps_the_account();
DROP FUNCTION IF EXISTS registry.schedule_account_deletion(UUID);
DROP FUNCTION IF EXISTS registry.cancel_organisation_deletion(UUID, UUID);
DROP FUNCTION IF EXISTS registry.schedule_organisation_deletion(UUID, UUID);
DROP FUNCTION IF EXISTS registry.founded_organisations(UUID);
ALTER TABLE registry.users DROP COLUMN IF EXISTS deletion_scheduled_at;
DROP INDEX IF EXISTS registry.idx_tenants_founded_by;
ALTER TABLE registry.tenants DROP COLUMN IF EXISTS founded_by;
