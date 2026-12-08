-- Консол хүний бүртгэлийг удирдана (2026-12-08): идэвхгүй/идэвхтэй болгох, 2FA-г цэвэрлэх,
-- passkey устгах, нэвтрэх зам (e-ID / SSO) салгах, device grant-ийг цуцлах, бүртгэл устгалд
-- товлох/болиулах (internal/console/support/accounts.go).
--
-- Оператор роль 00049-өөс хойш registry.users-ийн хоёр баганыг л бичдэг байсан; одоо active ба
-- deletion_scheduled_at нэмэгдэнэ — нууц үг, имэйл хэвээр хаалттай. user_totp-ийн secret,
-- device_grants-ийн token_hash зэрэг нууцыг уншихгүй: SELECT нь зөвхөн шүүлтэд хэрэгтэй багана.
-- schedule_account_deletion нь «зөвхөн өөрийнхөө» шалгалтаас консолын ролийг чөлөөлнө — консол
-- өөрийн хүсэлтээр бус, хүний хүсэлтээр (шалтгаантай, аудиттай) товлодог.

-- +goose Up
GRANT UPDATE (active, deletion_scheduled_at) ON registry.users TO gerege_nexus_operator;

GRANT SELECT (user_id, confirmed_at), DELETE ON registry.user_totp TO gerege_nexus_operator;
GRANT SELECT (user_id), DELETE ON registry.user_recovery_codes TO gerege_nexus_operator;
GRANT SELECT (id, user_id, name, created_at, last_used_at), DELETE ON registry.user_passkeys TO gerege_nexus_operator;
GRANT SELECT (user_id, expires_at, revoked_at), UPDATE (revoked_at) ON registry.device_grants TO gerege_nexus_operator;

GRANT DELETE ON registry.user_eid_identities TO gerege_nexus_operator;
GRANT DELETE ON registry.user_sso_identities TO gerege_nexus_operator;
CREATE POLICY console_unlinks_eid_identities ON registry.user_eid_identities
    FOR DELETE TO gerege_nexus_operator USING (true);
CREATE POLICY console_unlinks_sso_identities ON registry.user_sso_identities
    FOR DELETE TO gerege_nexus_operator USING (true);

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.schedule_account_deletion(p_user_id uuid) RETURNS timestamp with time zone
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    due TIMESTAMPTZ;
    held TEXT;
BEGIN
    IF coalesce(current_setting('role', true), 'none') NOT IN ('none', 'gerege_nexus_operator')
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
GRANT EXECUTE ON FUNCTION registry.schedule_account_deletion(uuid) TO gerege_nexus_operator;

-- +goose Down
REVOKE EXECUTE ON FUNCTION registry.schedule_account_deletion(uuid) FROM gerege_nexus_operator;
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
DROP POLICY console_unlinks_sso_identities ON registry.user_sso_identities;
DROP POLICY console_unlinks_eid_identities ON registry.user_eid_identities;
REVOKE DELETE ON registry.user_sso_identities FROM gerege_nexus_operator;
REVOKE DELETE ON registry.user_eid_identities FROM gerege_nexus_operator;
REVOKE ALL ON registry.device_grants FROM gerege_nexus_operator;
REVOKE ALL ON registry.user_passkeys FROM gerege_nexus_operator;
REVOKE ALL ON registry.user_recovery_codes FROM gerege_nexus_operator;
REVOKE ALL ON registry.user_totp FROM gerege_nexus_operator;
REVOKE UPDATE (active, deletion_scheduled_at) ON registry.users FROM gerege_nexus_operator;
