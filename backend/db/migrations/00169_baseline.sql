-- Суурь: 00001–00169-ийн migration-уудын эцсийн үр дүн, нэг файлд (2026-10-30).
--
-- 168 файлыг (00113 зориуд хоосон) энэ нэгээр солив. Production 00169 хүртэл аль
-- хэдийн ажилласан тул goose энэ файлыг алгасна — юу ч дахин ажиллахгүй. Шинэ өгөгдлийн
-- санд энэ нэг файл бүх schema, анхны өгөгдөл (registry.apps, registry.permissions,
-- workspace.ai_prompts), role, эрхийг үүсгэнэ. 00170-аас хойшхи migration ердийнх шигээ.
--
-- Хэрхэн үүсгэсэн: хоосон өгөгдлийн санд хуучин 168 файлыг ажиллуулж, `pg_dump --no-owner
-- --column-inserts`-ээр (goose_db_version-гүй) авсан; role-ууд ба өгөгдлийн сангийн тохиргоо
-- (search_path, CONNECT) pg_dump-д ордоггүй тул дээд хэсэгт гараар. Үр дүн хуучин файлуудаас
-- үүссэн өгөгдлийн сантай pg_dump-аар ижил (scripts/check-migration-baseline.sh).
-- Нэг бүрчлэн шалтгаан, түүх — энэ файлаас өмнөх git түүхэд (`git log -- backend/db/migrations`).

-- +goose Up
-- +goose StatementBegin
-- Roles are cluster-wide: created when missing, and given the attributes the
-- migrations they come from gave them when they already exist.
DO $roles$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_tenant') THEN
        CREATE ROLE gerege_nexus_tenant NOLOGIN NOINHERIT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_operator') THEN
        CREATE ROLE gerege_nexus_operator NOLOGIN NOINHERIT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_public') THEN
        CREATE ROLE gerege_nexus_public NOLOGIN NOINHERIT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_dwh_reader') THEN
        CREATE ROLE gerege_nexus_dwh_reader NOLOGIN NOINHERIT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
        CREATE ROLE gerege_nexus_api LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
        RAISE NOTICE 'created role "gerege_nexus_api" with no password; set one with ALTER ROLE before pointing DATABASE_URL at it';
    ELSE
        ALTER ROLE gerege_nexus_api LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'monitoring') THEN
        CREATE ROLE monitoring LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
        RAISE NOTICE 'created role "monitoring" with no password; set one with ALTER ROLE before starting postgres_exporter';
    END IF;
    -- Every database this platform runs in gets the same settings on its roles.
    ALTER ROLE gerege_nexus_tenant SET search_path = workspace, registry;
    ALTER ROLE gerege_nexus_operator SET search_path = operator, registry, workspace;
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO monitoring, gerege_nexus_api', current_database());
    EXECUTE format('ALTER DATABASE %I SET search_path = workspace, registry, operator', current_database());
END
$roles$;

GRANT pg_monitor TO monitoring;
GRANT gerege_nexus_tenant, gerege_nexus_operator, gerege_nexus_public, gerege_nexus_dwh_reader TO gerege_nexus_api;

--
-- PostgreSQL database dump
--


-- Dumped from database version 16.14
-- Dumped by pg_dump version 16.14

SET LOCAL statement_timeout = 0;
SET LOCAL lock_timeout = 0;
SET LOCAL idle_in_transaction_session_timeout = 0;
SET LOCAL client_encoding = 'UTF8';
SET LOCAL standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', true);
SET LOCAL check_function_bodies = false;
SET LOCAL xmloption = content;
SET LOCAL client_min_messages = warning;
SET LOCAL row_security = off;

--
-- Name: dwh; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA dwh;


--
-- Name: operator; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA operator;


--
-- Name: registry; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA registry;


--
-- Name: workspace; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA workspace;


--
-- Name: pg_trgm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;


--
-- Name: EXTENSION pg_trgm; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_trgm IS 'text similarity measurement and index searching based on trigrams';


--
-- Name: assign_default_membership_role(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assign_default_membership_role() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    INSERT INTO membership_roles (membership_id, role_id)
    SELECT NEW.id, r.id FROM roles r
    WHERE r.tenant_id = NEW.tenant_id AND r.code = 'user' AND r.active
    ON CONFLICT DO NOTHING;
    RETURN NEW;
END;
$$;


--
-- Name: create_tenant_profile(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_tenant_profile() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'workspace', 'registry', 'pg_temp'
    AS $$
BEGIN
    INSERT INTO workspace.tenant_profiles (tenant_id, legal_name)
    VALUES (NEW.id, CASE WHEN NEW.sandbox THEN '' ELSE NEW.name END)
    ON CONFLICT (tenant_id) DO NOTHING;
    RETURN NEW;
END
$$;


--
-- Name: enforce_membership_role_tenant(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enforce_membership_role_tenant() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM memberships m
        JOIN roles r ON r.id = NEW.role_id
        WHERE m.id = NEW.membership_id AND m.tenant_id = r.tenant_id
    ) THEN
        RAISE EXCEPTION 'membership and role must belong to the same tenant';
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: gov_reject_published_workflow_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.gov_reject_published_workflow_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_version UUID;
    v_status TEXT;
BEGIN
    v_version := COALESCE(NEW.version_id, OLD.version_id);
    SELECT status INTO v_status FROM gov_workflow_versions WHERE id = v_version;
    IF v_status = 'PUBLISHED' THEN
        RAISE EXCEPTION 'workflow version % is published and immutable', v_version
            USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$;


--
-- Name: operator_audit_is_append_only(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.operator_audit_is_append_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION 'operator_audit is append-only: % is not allowed', TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$;


--
-- Name: seed_tenant_access_roles(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.seed_tenant_access_roles() RETURNS trigger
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


--
-- Name: answer_join_request(uuid, uuid, jsonb); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.answer_join_request(p_user_id uuid, p_request_id uuid, p_answers jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'answer_join_request: a session may only answer for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    UPDATE workspace.join_requests
       SET answers = coalesce(p_answers, '{}'::jsonb)
     WHERE id = p_request_id AND user_id = p_user_id;
END
$$;


--
-- Name: cancel_organisation_deletion(uuid, uuid); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.cancel_organisation_deletion(p_user_id uuid, p_tenant_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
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
$$;


--
-- Name: eid_flow_check(character varying, character varying); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.eid_flow_check(p_session character varying, p_token_hash character varying) RETURNS character varying
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
    SELECT CASE
        WHEN f.session_id IS NULL THEN 'unbound'
        WHEN f.consumed_at IS NOT NULL THEN 'spent'
        WHEN f.expires_at > clock_timestamp() THEN 'held'
        ELSE 'unbound'
    END::varchar(16)
      FROM (SELECT 1) AS one
      LEFT JOIN registry.eid_flows f
        ON f.session_id = p_session AND f.token_hash = p_token_hash
$$;


--
-- Name: eid_flow_consume(character varying, character varying); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.eid_flow_consume(p_session character varying, p_token_hash character varying) RETURNS character varying
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
    UPDATE registry.eid_flows SET consumed_at = clock_timestamp()
     WHERE session_id = p_session AND token_hash = p_token_hash
       AND consumed_at IS NULL AND expires_at > clock_timestamp();
    IF FOUND THEN
        RETURN 'ok';
    END IF;
    IF EXISTS (SELECT 1 FROM registry.eid_flows
                WHERE session_id = p_session AND token_hash = p_token_hash
                  AND consumed_at IS NOT NULL) THEN
        RETURN 'spent';
    END IF;
    RETURN 'unbound';
END
$$;


--
-- Name: eid_flow_open(character varying, character varying, timestamp with time zone); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.eid_flow_open(p_session character varying, p_token_hash character varying, p_expires timestamp with time zone) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
    INSERT INTO registry.eid_flows (session_id, token_hash, expires_at)
    VALUES (p_session, p_token_hash, p_expires)
    ON CONFLICT (session_id) DO NOTHING;
    RETURN FOUND;
END
$$;


--
-- Name: eid_flow_reopen(character varying, character varying); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.eid_flow_reopen(p_session character varying, p_token_hash character varying) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
    UPDATE registry.eid_flows SET consumed_at = NULL
     WHERE session_id = p_session AND token_hash = p_token_hash
       AND consumed_at IS NOT NULL AND expires_at > clock_timestamp();
    RETURN FOUND;
END
$$;


--
-- Name: eid_rp_pending_get(character varying); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.eid_rp_pending_get(p_session character varying) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
    SELECT record FROM registry.eid_rp_pending WHERE session_id = p_session AND expires_at > now()
$$;


--
-- Name: eid_rp_pending_put(character varying, jsonb, timestamp with time zone); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.eid_rp_pending_put(p_session character varying, p_record jsonb, p_expires timestamp with time zone) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE
    written INTEGER;
BEGIN
    INSERT INTO registry.eid_rp_pending AS existing (session_id, record, expires_at)
    VALUES (p_session, p_record, p_expires)
    ON CONFLICT (session_id) DO UPDATE SET record = EXCLUDED.record, expires_at = EXCLUDED.expires_at
     -- A bound session replaces only a record that is already dead. The
     -- platform path ('none') is outside every policy and is left as it was.
     WHERE coalesce(current_setting('role', true), 'none') = 'none'
        OR existing.expires_at <= now();

    GET DIAGNOSTICS written = ROW_COUNT;
    IF written = 0 THEN
        RAISE EXCEPTION 'eid_rp_pending_put: a session may not replace a live eID record'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
END
$$;


--
-- Name: found_organisation(uuid, text, text, text); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.found_organisation(p_user_id uuid, p_slug text, p_name text, p_register text) RETURNS uuid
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


--
-- Name: found_sandbox(uuid, text); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.found_sandbox(p_user_id uuid, p_name text) RETURNS TABLE(id uuid, created boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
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
$$;


--
-- Name: founded_organisations(uuid); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.founded_organisations(p_user_id uuid) RETURNS TABLE(id uuid, name text, slug text, deletion_scheduled_at timestamp with time zone, restorable boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'pg_temp'
    AS $$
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
$$;


--
-- Name: join_request_askers(uuid); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.join_request_askers(p_tenant uuid) RETURNS TABLE(id uuid, name character varying, email character varying)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_tenant IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid THEN
        RAISE EXCEPTION 'join_request_askers: a session reads only the queue of the organisation it acts in'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    RETURN QUERY
    SELECT u.id, u.name::varchar, u.email::varchar
      FROM registry.users u
     WHERE EXISTS (SELECT 1 FROM workspace.join_requests j
                    WHERE j.tenant_id = p_tenant
                      AND j.user_id = u.id
                      AND j.status = 'PENDING');
END
$$;


--
-- Name: leaving_ends_the_device_grants(); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.leaving_ends_the_device_grants() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'pg_temp'
    AS $$
BEGIN
    UPDATE registry.device_grants SET revoked_at = NOW()
     WHERE user_id = NEW.id AND revoked_at IS NULL;
    RETURN NULL;
END
$$;


--
-- Name: link_eid_identity(uuid, character varying, character varying, character varying, character varying, character varying, jsonb); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.link_eid_identity(p_user uuid, p_civil_id character varying, p_reg_number character varying, p_person_etsi character varying, p_given_name character varying, p_surname character varying, p_claims jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE
    written INTEGER;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'link_eid_identity: a session links an eID only to its own account'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- writeEIDLink-ийн бичлэг, үгчлэн: eID энэ удаа буцаагаагүй утгыг хоосноор
    -- дарахгүй, claims ба person_etsi-ийг үргэлж шинэчилнэ. WHERE нь «нэг
    -- иргэн» дүрэм — байгаа мөрийг шинэчилнэ, өөр иргэн рүү заалгахгүй; 0 мөр
    -- гэдэг нь Go-д ErrEIDAlreadyLinkedToAnotherCitizen.
    INSERT INTO registry.user_eid_identities AS existing
        (user_id, civil_id, reg_number, person_etsi, given_name, surname, claims, last_seen_at)
    VALUES (p_user, NULLIF(p_civil_id, ''), NULLIF(p_reg_number, ''), p_person_etsi,
            NULLIF(p_given_name, ''), NULLIF(p_surname, ''), p_claims, now())
    ON CONFLICT (user_id) DO UPDATE SET
        civil_id     = COALESCE(EXCLUDED.civil_id, existing.civil_id),
        reg_number   = COALESCE(EXCLUDED.reg_number, existing.reg_number),
        person_etsi  = EXCLUDED.person_etsi,
        given_name   = COALESCE(EXCLUDED.given_name, existing.given_name),
        surname      = COALESCE(EXCLUDED.surname, existing.surname),
        claims       = EXCLUDED.claims,
        last_seen_at = now()
      WHERE (existing.person_etsi = EXCLUDED.person_etsi
             OR existing.civil_id = EXCLUDED.civil_id
             OR existing.reg_number = EXCLUDED.reg_number
             OR existing.person_etsi = 'PNOMN-' || EXCLUDED.reg_number)
        AND (existing.civil_id IS NULL OR EXCLUDED.civil_id IS NULL
             OR existing.civil_id = EXCLUDED.civil_id);

    GET DIAGNOSTICS written = ROW_COUNT;
    RETURN written;
END
$$;


--
-- Name: notify(uuid, text, text, text, jsonb, jsonb, text); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.notify(p_user_id uuid, p_app_id text, p_key text, p_kind text, p_title jsonb, p_body jsonb, p_link text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
DECLARE
    session_bound  BOOLEAN := coalesce(current_setting('role', true), 'none') <> 'none';
    session_person UUID    := NULLIF(current_setting('app.current_user', true), '')::uuid;
    session_tenant UUID    := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    mail           BOOLEAN;
    written        INTEGER;
BEGIN
    IF session_bound AND session_tenant IS NULL AND p_user_id IS DISTINCT FROM session_person THEN
        RAISE EXCEPTION 'notify: a session without an organisation notifies only its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT u.active
           AND (EXISTS (SELECT 1 FROM registry.user_sso_identities i
                         WHERE i.user_id = u.id AND lower(i.email) = lower(u.email)
                           AND i.claims->>'email_verified' = 'true')
                OR EXISTS (SELECT 1 FROM workspace.email_verifications v
                            WHERE lower(v.email) = lower(u.email) AND v.status = 'VERIFIED'))
           AND NOT EXISTS (SELECT 1 FROM registry.notification_email_mutes m
                            WHERE m.user_id = u.id AND m.kind = p_kind)
      INTO mail
      FROM registry.users u WHERE u.id = p_user_id;

    INSERT INTO registry.notifications
        (user_id, sender_tenant_id, app_id, key, kind, title, body, link, email_state)
    VALUES
        (p_user_id, CASE WHEN session_bound THEN session_tenant END, p_app_id, p_key, p_kind,
         p_title, p_body, coalesce(p_link, ''),
         CASE WHEN coalesce(mail, false) THEN 'pending' ELSE 'none' END)
    ON CONFLICT (user_id, app_id, key) DO NOTHING;
    GET DIAGNOSTICS written = ROW_COUNT;
    RETURN written > 0;
END
$$;


--
-- Name: oauth2_signing_keys_public(); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.oauth2_signing_keys_public() RETURNS TABLE(kid character varying, algorithm character varying, public_key_pem character varying, active boolean, created_at timestamp with time zone, retired_at timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
    SELECT k.kid, k.algorithm, k.public_key_pem, k.active, k.created_at, k.retired_at
      FROM registry.oauth2_signing_keys k
     ORDER BY k.active DESC, k.created_at DESC
$$;


--
-- Name: own_eid_identity(uuid); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.own_eid_identity(p_user uuid) RETURNS TABLE(civil_id character varying, reg_number character varying, person_etsi character varying, document_number character varying, given_name character varying, surname character varying, claims jsonb, linked_at timestamp with time zone, last_seen_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'own_eid_identity: a session reads only its own eID identity'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    RETURN QUERY
    SELECT i.civil_id::varchar, i.reg_number::varchar, i.person_etsi::varchar, i.document_number::varchar,
           i.given_name::varchar, i.surname::varchar, i.claims, i.linked_at, i.last_seen_at
      FROM registry.user_eid_identities i
     WHERE i.user_id = p_user;
END
$$;


--
-- Name: own_password(uuid); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.own_password(p_user uuid) RETURNS TABLE(password_hash character varying, password_set boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'own_password: a session reads only its own password'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    RETURN QUERY
    SELECT u.password_hash::varchar, u.password_set_at IS NOT NULL
      FROM registry.users u
     WHERE u.id = p_user;
END
$$;


--
-- Name: publish_person_item(uuid, uuid, text, text, text, text, text); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.publish_person_item(p_user_id uuid, p_provider_tenant_id uuid, p_source_app text, p_source_ref text, p_code text, p_status text, p_answer text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
DECLARE
    session_bound  BOOLEAN := coalesce(current_setting('role', true), 'none') <> 'none';
    session_person UUID    := NULLIF(current_setting('app.current_user', true), '')::uuid;
    session_tenant UUID    := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    written        INTEGER;
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'publish_person_item: a person is required'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;
    IF coalesce(p_source_app, '') = '' OR coalesce(p_source_ref, '') = '' THEN
        RAISE EXCEPTION 'publish_person_item: source_app and source_ref are required'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;

    -- (a) a person writing their own list, or (b) an organisation writing in
    -- its own name or in nobody's. See the header for why (b) does not narrow
    -- the person.
    IF session_bound
       AND p_user_id IS DISTINCT FROM session_person
       AND NOT (session_tenant IS NOT NULL
                AND (p_provider_tenant_id IS NULL OR p_provider_tenant_id = session_tenant)) THEN
        RAISE EXCEPTION 'publish_person_item: a session publishes to its own person or in its own organisation''s name'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    INSERT INTO registry.person_items AS existing
        (user_id, provider_tenant_id, source_app, source_ref, code, status, answer)
    VALUES
        (p_user_id, p_provider_tenant_id, p_source_app, p_source_ref, p_code, p_status, coalesce(p_answer, ''))
    ON CONFLICT (user_id, source_app, source_ref) DO UPDATE
       SET code       = EXCLUDED.code,
           status     = EXCLUDED.status,
           answer     = EXCLUDED.answer,
           provider_tenant_id = EXCLUDED.provider_tenant_id,
           updated_at = NOW()
     -- An item another organisation already answers for is not rewritten
     -- under a second name. One nobody has picked up (NULL) may be.
     WHERE NOT session_bound
        OR existing.provider_tenant_id IS NULL
        OR existing.provider_tenant_id = EXCLUDED.provider_tenant_id;

    GET DIAGNOSTICS written = ROW_COUNT;
    IF written = 0 THEN
        RAISE EXCEPTION 'publish_person_item: that item belongs to another organisation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
END
$$;


--
-- Name: registered_organisations(uuid, text[]); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.registered_organisations(p_user_id uuid, p_registers text[]) RETURNS TABLE(register text, workspace_id uuid)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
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
$$;


--
-- Name: request_to_join(uuid, text, text); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.request_to_join(p_user_id uuid, p_slug text, p_message text) RETURNS TABLE(request_id uuid, workspace_id uuid, workspace_name text, joined boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
DECLARE
    target registry.tenants%ROWTYPE;
    found  UUID;
    admitted BOOLEAN := FALSE;
BEGIN
    -- A bound session asks for its own person and nobody else. The platform
    -- path ('none') is outside every policy already and is left as it was.
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'request_to_join: a session may only ask for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT * INTO target FROM registry.tenants
     WHERE slug = p_slug AND kind = 'organisation';
    IF target.id IS NULL THEN
        RAISE EXCEPTION 'request_to_join: no organisation with slug %', p_slug
            USING ERRCODE = 'no_data_found';
    END IF;
    IF target.suspended_at IS NOT NULL OR target.deletion_scheduled_at IS NOT NULL THEN
        RAISE EXCEPTION 'request_to_join: % is not accepting members', p_slug
            USING ERRCODE = 'object_not_in_prerequisite_state';
    END IF;
    IF EXISTS (SELECT 1 FROM workspace.memberships
                WHERE tenant_id = target.id AND user_id = p_user_id) THEN
        RAISE EXCEPTION 'request_to_join: already a member of %', p_slug
            USING ERRCODE = 'unique_violation';
    END IF;

    IF target.join_policy = 'open' THEN
        INSERT INTO workspace.memberships (tenant_id, user_id)
        VALUES (target.id, p_user_id);

        SELECT j.id INTO found FROM workspace.join_requests j
         WHERE j.tenant_id = target.id AND j.user_id = p_user_id AND j.status = 'PENDING';
        IF found IS NULL THEN
            INSERT INTO workspace.join_requests
                   (tenant_id, user_id, message, status, decided_at)
            VALUES (target.id, p_user_id, coalesce(left(p_message, 500), ''),
                    'ACCEPTED', NOW())
            RETURNING id INTO found;
        ELSE
            UPDATE workspace.join_requests
               SET status = 'ACCEPTED', decided_at = NOW()
             WHERE id = found;
        END IF;

        admitted := TRUE;
    ELSE
        SELECT j.id INTO found FROM workspace.join_requests j
         WHERE j.tenant_id = target.id AND j.user_id = p_user_id AND j.status = 'PENDING';
        IF found IS NULL THEN
            INSERT INTO workspace.join_requests (tenant_id, user_id, message)
            VALUES (target.id, p_user_id, coalesce(left(p_message, 500), ''))
            RETURNING id INTO found;
        END IF;
    END IF;

    RETURN QUERY SELECT found, target.id, target.name::text, admitted;
END
$$;


--
-- Name: sandbox_stays_a_sandbox(); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.sandbox_stays_a_sandbox() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'registry', 'pg_temp'
    AS $$
BEGIN
    IF NEW.sandbox IS DISTINCT FROM OLD.sandbox THEN
        RAISE EXCEPTION 'a sandbox stays a sandbox, and an organisation never becomes one'
            USING ERRCODE = 'check_violation', HINT = 'sandbox_tenant';
    END IF;
    RETURN NEW;
END
$$;


--
-- Name: schedule_account_deletion(uuid); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.schedule_account_deletion(p_user_id uuid) RETURNS timestamp with time zone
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


--
-- Name: schedule_organisation_deletion(uuid, uuid); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.schedule_organisation_deletion(p_user_id uuid, p_tenant_id uuid) RETURNS timestamp with time zone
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


--
-- Name: sign_in_keeps_the_account(); Type: FUNCTION; Schema: registry; Owner: -
--

CREATE FUNCTION registry.sign_in_keeps_the_account() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'registry', 'pg_temp'
    AS $$
BEGIN
    UPDATE registry.users SET deletion_scheduled_at = NULL
     WHERE id = NEW.user_id AND deletion_scheduled_at IS NOT NULL;
    RETURN NULL;
END
$$;


--
-- Name: audit_chain_verify(uuid); Type: FUNCTION; Schema: workspace; Owner: -
--

CREATE FUNCTION workspace.audit_chain_verify(p_tenant uuid) RETURNS TABLE(event_id uuid, chain_seq bigint, reason character varying)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    SET row_security TO 'off'
    AS $$
DECLARE
    r         record;
    want_seq  bigint := 1;
    want_prev bytea  := NULL;
BEGIN
    FOR r IN
        SELECT a.id, a.tenant_id, a.user_id, a.action, a.resource, a.details,
               a.created_at, a.chain_seq AS seq, a.prev_hash, a.hash
          FROM workspace.audit_events a
         WHERE a.tenant_id IS NOT DISTINCT FROM p_tenant AND a.chain_seq IS NOT NULL
         ORDER BY a.chain_seq
    LOOP
        IF r.seq <> want_seq THEN
            event_id := r.id; chain_seq := r.seq; reason := 'sequence gap';
            RETURN NEXT; RETURN;
        END IF;
        IF r.prev_hash IS DISTINCT FROM want_prev THEN
            event_id := r.id; chain_seq := r.seq; reason := 'previous hash mismatch';
            RETURN NEXT; RETURN;
        END IF;
        IF r.hash IS DISTINCT FROM workspace.audit_event_digest(r.prev_hash, r.id, r.tenant_id,
               r.user_id, r.action, r.resource, r.details, r.created_at, r.seq) THEN
            event_id := r.id; chain_seq := r.seq; reason := 'hash mismatch';
            RETURN NEXT; RETURN;
        END IF;
        want_seq  := r.seq + 1;
        want_prev := r.hash;
    END LOOP;
END;
$$;


--
-- Name: audit_event_digest(bytea, uuid, uuid, character varying, character varying, character varying, jsonb, timestamp with time zone, bigint); Type: FUNCTION; Schema: workspace; Owner: -
--

CREATE FUNCTION workspace.audit_event_digest(p_prev bytea, p_id uuid, p_tenant uuid, p_user character varying, p_action character varying, p_resource character varying, p_details jsonb, p_created timestamp with time zone, p_seq bigint) RETURNS bytea
    LANGUAGE sql STABLE
    SET search_path TO 'pg_catalog', 'public'
    AS $$
    SELECT sha256(coalesce(p_prev, '\x'::bytea) || convert_to(jsonb_build_array(
        p_id::text, p_tenant::text, p_user, p_action, p_resource, p_details,
        to_char(p_created AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        p_seq::text)::text, 'UTF8'))
$$;


--
-- Name: audit_events_chain(); Type: FUNCTION; Schema: workspace; Owner: -
--

CREATE FUNCTION workspace.audit_events_chain() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    SET row_security TO 'off'
    AS $$
DECLARE
    last_seq  bigint;
    last_hash bytea;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(
        'workspace.audit_events:' || coalesce(NEW.tenant_id::text, 'platform'), 0));

    IF NEW.tenant_id IS NULL THEN
        SELECT chain_seq, hash INTO last_seq, last_hash
          FROM workspace.audit_events
         WHERE tenant_id IS NULL AND chain_seq IS NOT NULL
         ORDER BY chain_seq DESC LIMIT 1;
    ELSE
        SELECT chain_seq, hash INTO last_seq, last_hash
          FROM workspace.audit_events
         WHERE tenant_id = NEW.tenant_id AND chain_seq IS NOT NULL
         ORDER BY chain_seq DESC LIMIT 1;
    END IF;

    NEW.chain_seq  := coalesce(last_seq, 0) + 1;
    NEW.prev_hash  := last_hash;
    NEW.created_at := clock_timestamp();
    NEW.hash := workspace.audit_event_digest(NEW.prev_hash, NEW.id, NEW.tenant_id, NEW.user_id,
        NEW.action, NEW.resource, NEW.details, NEW.created_at, NEW.chain_seq);
    RETURN NEW;
END;
$$;


--
-- Name: audit_events_is_append_only(); Type: FUNCTION; Schema: workspace; Owner: -
--

CREATE FUNCTION workspace.audit_events_is_append_only() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public'
    AS $$
BEGIN
    IF TG_OP = 'DELETE' AND OLD.tenant_id IS NOT NULL
       AND NOT workspace.audit_events_tenant_exists(OLD.tenant_id) THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'audit_events is append-only: % is not allowed', TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$;


--
-- Name: audit_events_tenant_exists(uuid); Type: FUNCTION; Schema: workspace; Owner: -
--

CREATE FUNCTION workspace.audit_events_tenant_exists(p_tenant uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    SET row_security TO 'off'
    AS $$
    SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE id = p_tenant)
$$;


--
-- Name: files_are_append_only(); Type: FUNCTION; Schema: workspace; Owner: -
--

CREATE FUNCTION workspace.files_are_append_only() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public'
    AS $$
BEGIN
    IF TG_OP = 'DELETE' AND NOT workspace.audit_events_tenant_exists(OLD.tenant_id) THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'workspace.files is append-only: % is not allowed', TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$;


--
-- Name: register_push_token(uuid, uuid, text, text, text, text); Type: FUNCTION; Schema: workspace; Owner: -
--

CREATE FUNCTION workspace.register_push_token(p_tenant uuid, p_user uuid, p_provider text, p_token_hash text, p_ciphertext text, p_app_id text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND (p_tenant IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid
            OR p_user IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid) THEN
        RAISE EXCEPTION 'register_push_token: a session registers only for its own organisation and person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    INSERT INTO workspace.push_tokens (tenant_id, user_id, provider, token_hash, token_ciphertext, app_id)
    VALUES (p_tenant, p_user, p_provider, p_token_hash, p_ciphertext, p_app_id)
    ON CONFLICT (token_hash) DO UPDATE SET
        tenant_id        = EXCLUDED.tenant_id,
        user_id          = EXCLUDED.user_id,
        provider         = EXCLUDED.provider,
        token_ciphertext = EXCLUDED.token_ciphertext,
        app_id           = EXCLUDED.app_id,
        updated_at       = now();
END
$$;


--
-- Name: sandbox_has_no_legal_identity(); Type: FUNCTION; Schema: workspace; Owner: -
--

CREATE FUNCTION workspace.sandbox_has_no_legal_identity() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
BEGIN
    IF (btrim(NEW.legal_name) <> '' OR btrim(NEW.registration_number) <> '' OR btrim(NEW.tax_number) <> '')
       AND EXISTS (SELECT 1 FROM registry.tenants t WHERE t.id = NEW.tenant_id AND t.sandbox) THEN
        RAISE EXCEPTION 'a sandbox has no legal name, register or tax number'
            USING ERRCODE = 'check_violation', HINT = 'sandbox_tenant';
    END IF;
    RETURN NEW;
END
$$;


SET LOCAL default_tablespace = '';

SET LOCAL default_table_access_method = heap;

--
-- Name: dim_organisation; Type: TABLE; Schema: dwh; Owner: -
--

CREATE TABLE dwh.dim_organisation (
    organisation_id uuid NOT NULL,
    slug character varying(64) NOT NULL,
    name character varying(255) NOT NULL,
    kind character varying(32) NOT NULL,
    sandbox boolean NOT NULL,
    suspended boolean NOT NULL,
    created_on date NOT NULL,
    members integer NOT NULL
);


--
-- Name: fact_activity_daily; Type: TABLE; Schema: dwh; Owner: -
--

CREATE TABLE dwh.fact_activity_daily (
    day date NOT NULL,
    organisation_id uuid NOT NULL,
    action character varying(255) NOT NULL,
    events bigint NOT NULL
);


--
-- Name: fact_growth_daily; Type: TABLE; Schema: dwh; Owner: -
--

CREATE TABLE dwh.fact_growth_daily (
    day date NOT NULL,
    new_people integer NOT NULL,
    new_memberships integer NOT NULL,
    new_organisations integer NOT NULL
);


--
-- Name: fact_usage_daily; Type: TABLE; Schema: dwh; Owner: -
--

CREATE TABLE dwh.fact_usage_daily (
    day date NOT NULL,
    organisation_id uuid NOT NULL,
    metric character varying(64) NOT NULL,
    value bigint NOT NULL
);


--
-- Name: loads; Type: TABLE; Schema: dwh; Owner: -
--

CREATE TABLE dwh.loads (
    mart character varying(64) NOT NULL,
    loaded_at timestamp with time zone NOT NULL,
    rows bigint NOT NULL,
    took_ms integer NOT NULL
);


--
-- Name: console_apps; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.console_apps (
    app_id character varying(128) NOT NULL,
    installed_version character varying(32) NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    installed_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: module_jobs; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.module_jobs (
    job character varying(160) NOT NULL,
    last_started_at timestamp with time zone NOT NULL,
    last_finished_at timestamp with time zone,
    last_status character varying(16) NOT NULL,
    last_error character varying(2000) DEFAULT ''::character varying NOT NULL,
    last_duration_ms bigint DEFAULT 0 NOT NULL,
    CONSTRAINT module_jobs_status_known CHECK (((last_status)::text = ANY ((ARRAY['RUNNING'::character varying, 'OK'::character varying, 'FAILED'::character varying, 'TIMEOUT'::character varying, 'PANIC'::character varying])::text[])))
);


--
-- Name: operator_accounts; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.operator_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(320) NOT NULL,
    name character varying(200) NOT NULL,
    role character varying(32) NOT NULL,
    password_hash character varying(255) NOT NULL,
    totp_secret character varying(128) DEFAULT ''::text NOT NULL,
    totp_confirmed_at timestamp with time zone,
    totp_last_step bigint DEFAULT 0 NOT NULL,
    failed_login_attempts integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    disabled_at timestamp with time zone,
    last_login_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    break_glass boolean DEFAULT false NOT NULL,
    eid_person_etsi character varying(64),
    CONSTRAINT operator_accounts_failed_login_attempts_check CHECK ((failed_login_attempts >= 0)),
    CONSTRAINT operator_accounts_role_check CHECK (((role)::text = ANY (ARRAY['superadmin'::text, 'operator'::text, 'support'::text, 'auditor'::text])))
);


--
-- Name: operator_audit; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.operator_audit (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    operator_id uuid NOT NULL,
    operator_email character varying(320) DEFAULT ''::text NOT NULL,
    action character varying(100) NOT NULL,
    target_type character varying(64) DEFAULT ''::text NOT NULL,
    target_id character varying(200) DEFAULT ''::text NOT NULL,
    reason character varying(4000) DEFAULT ''::text NOT NULL,
    before jsonb DEFAULT '{}'::jsonb NOT NULL,
    after jsonb DEFAULT '{}'::jsonb NOT NULL,
    ip character varying(64) DEFAULT ''::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: operator_sessions; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.operator_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token_hash character(64) NOT NULL,
    operator_id uuid NOT NULL,
    user_agent character varying(512) DEFAULT ''::text NOT NULL,
    ip_address character varying(64) DEFAULT ''::character varying NOT NULL,
    stepped_up_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone
);


--
-- Name: packages; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.packages (
    app_id character varying(255) NOT NULL,
    slug character varying(64) NOT NULL,
    wanted boolean DEFAULT true NOT NULL,
    desired_version character varying(64) NOT NULL,
    desired_manifest jsonb NOT NULL,
    approved_version character varying(64) DEFAULT ''::character varying NOT NULL,
    running_version character varying(64) DEFAULT ''::character varying NOT NULL,
    running_image character varying(512) DEFAULT ''::character varying NOT NULL,
    endpoint character varying(512) DEFAULT ''::character varying NOT NULL,
    status character varying(16) DEFAULT 'PENDING'::character varying NOT NULL,
    failed_version character varying(64) DEFAULT ''::character varying NOT NULL,
    last_error character varying(2000) DEFAULT ''::character varying NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT packages_status_known CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'RUNNING'::character varying, 'HELD'::character varying, 'FAILED'::character varying, 'STOPPED'::character varying])::text[])))
);


--
-- Name: platform_backups; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.platform_backups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    kind character varying(32) NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    size_bytes bigint,
    ok boolean DEFAULT true NOT NULL,
    detail character varying(4000) DEFAULT ''::text NOT NULL,
    recorded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT platform_backups_kind_check CHECK (((kind)::text = ANY (ARRAY['backup'::text, 'restore_test'::text])))
);


--
-- Name: platform_credentials; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.platform_credentials (
    name character varying(128) NOT NULL,
    ciphertext bytea NOT NULL,
    hint character varying(200) DEFAULT ''::text NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: platform_settings_history; Type: TABLE; Schema: operator; Owner: -
--

CREATE TABLE operator.platform_settings_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key character varying(200) NOT NULL,
    previous_value character varying(8192),
    new_value character varying(8192) NOT NULL,
    reason character varying(4000) DEFAULT ''::text NOT NULL,
    changed_by uuid,
    changed_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: announcements; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid,
    kind character varying(32) DEFAULT 'info'::text NOT NULL,
    title character varying(200) NOT NULL,
    body character varying(20000) DEFAULT ''::text NOT NULL,
    starts_at timestamp with time zone DEFAULT now() NOT NULL,
    ends_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT announcements_kind_check CHECK (((kind)::text = ANY (ARRAY['info'::text, 'warning'::text, 'maintenance'::text])))
);

ALTER TABLE ONLY registry.announcements FORCE ROW LEVEL SECURITY;


--
-- Name: app_dependencies; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.app_dependencies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    app_version_id uuid NOT NULL,
    dependency_app_id character varying(128) NOT NULL,
    version_constraint character varying(128) NOT NULL
);


--
-- Name: app_versions; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.app_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    app_id character varying(128) NOT NULL,
    version character varying(32) NOT NULL,
    platform_constraint character varying(128) DEFAULT '>=0.1.0'::character varying NOT NULL,
    manifest jsonb NOT NULL,
    package_url character varying(2048),
    package_sha256 character varying(128),
    published_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: apps; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.apps (
    id character varying(128) NOT NULL,
    slug character varying(64) NOT NULL,
    name character varying(255) NOT NULL,
    description character varying(4000) DEFAULT ''::text NOT NULL,
    icon_url character varying(2048) DEFAULT ''::text NOT NULL,
    category character varying(64) DEFAULT 'General'::character varying NOT NULL,
    visibility character varying(32) DEFAULT 'public'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: credential_grants; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.credential_grants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    purpose character varying(200) NOT NULL,
    token_hash character(64) NOT NULL,
    issued_by_operator uuid,
    expires_at timestamp with time zone NOT NULL,
    redeemed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    verification_id uuid,
    CONSTRAINT credential_grants_purpose_check CHECK (((purpose)::text = ANY (ARRAY['invite'::text, 'reset'::text])))
);


--
-- Name: device_grants; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.device_grants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    family_id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    device_name character varying(64) DEFAULT ''::character varying NOT NULL,
    auth_method character varying(32) NOT NULL,
    user_agent character varying(512) DEFAULT ''::character varying NOT NULL,
    ip_address character varying(64) DEFAULT ''::character varying NOT NULL,
    family_started_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    revoked_at timestamp with time zone
);


--
-- Name: eid_flows; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.eid_flows (
    session_id character varying(64) NOT NULL,
    token_hash character varying(64) NOT NULL,
    consumed_at timestamp with time zone,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: eid_rp_pending; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.eid_rp_pending (
    session_id character varying(64) NOT NULL,
    record jsonb NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: eid_sign_state; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.eid_sign_state (
    key character varying(200) NOT NULL,
    value text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    CONSTRAINT eid_sign_state_value_size CHECK ((octet_length(value) <= 16777216))
);


--
-- Name: feature_flag_overrides; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.feature_flag_overrides (
    flag_key character varying(200) NOT NULL,
    tenant_id uuid NOT NULL,
    enabled boolean NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY registry.feature_flag_overrides FORCE ROW LEVEL SECURITY;


--
-- Name: feature_flags; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.feature_flags (
    key character varying(200) NOT NULL,
    description character varying(4000) DEFAULT ''::text NOT NULL,
    owner character varying(200) DEFAULT ''::text NOT NULL,
    kind character varying(32) DEFAULT 'release'::text NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    rollout integer DEFAULT 100 NOT NULL,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT feature_flags_kind_check CHECK (((kind)::text = ANY (ARRAY['release'::text, 'kill_switch'::text, 'experiment'::text]))),
    CONSTRAINT feature_flags_rollout_check CHECK (((rollout >= 0) AND (rollout <= 100)))
);


--
-- Name: identity_binding_sessions; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.identity_binding_sessions (
    token_hash character(64) NOT NULL,
    issuer character varying(255) NOT NULL,
    subject character varying(255) NOT NULL,
    email character varying(320),
    name character varying(200),
    claims jsonb DEFAULT '{}'::jsonb NOT NULL,
    consented_at timestamp with time zone,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: login_challenges; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.login_challenges (
    token_hash character varying(64) NOT NULL,
    user_id uuid NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notification_email_mutes; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.notification_email_mutes (
    user_id uuid NOT NULL,
    kind character varying(64) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY registry.notification_email_mutes FORCE ROW LEVEL SECURITY;


--
-- Name: notifications; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    sender_tenant_id uuid,
    app_id character varying(64) NOT NULL,
    key character varying(200) NOT NULL,
    kind character varying(64) NOT NULL,
    title jsonb NOT NULL,
    body jsonb NOT NULL,
    link character varying(2048) DEFAULT ''::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    read_at timestamp with time zone,
    email_state character varying(16) DEFAULT 'none'::character varying NOT NULL,
    email_sent_at timestamp with time zone,
    push_state character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    push_sent_at timestamp with time zone,
    CONSTRAINT notifications_body_check CHECK (((body ? 'mn'::text) AND (length((body)::text) <= 60000))),
    CONSTRAINT notifications_email_state_check CHECK (((email_state)::text = ANY ((ARRAY['none'::character varying, 'pending'::character varying, 'claimed'::character varying, 'sent'::character varying, 'failed'::character varying])::text[]))),
    CONSTRAINT notifications_link_check CHECK ((((link)::text = ''::text) OR (((link)::text ~~ '/%'::text) AND ((link)::text !~~ '//%'::text) AND (POSITION(('\'::text) IN (link)) = 0)))),
    CONSTRAINT notifications_push_state_check CHECK (((push_state)::text = ANY ((ARRAY['none'::character varying, 'pending'::character varying, 'claimed'::character varying, 'sent'::character varying, 'failed'::character varying])::text[]))),
    CONSTRAINT notifications_title_check CHECK (((title ? 'mn'::text) AND (length((title)::text) <= 8000)))
);

ALTER TABLE ONLY registry.notifications FORCE ROW LEVEL SECURITY;


--
-- Name: oauth2_signing_keys; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.oauth2_signing_keys (
    kid character varying(64) NOT NULL,
    algorithm character varying(16) DEFAULT 'RS256'::character varying NOT NULL,
    private_key_pem character varying(8192) NOT NULL,
    public_key_pem character varying(8192) NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    retired_at timestamp with time zone
);


--
-- Name: operator_impersonations; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.operator_impersonations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    operator_id uuid NOT NULL,
    operator_email character varying(320) DEFAULT ''::text NOT NULL,
    tenant_id uuid NOT NULL,
    user_id uuid NOT NULL,
    reason character varying(4000) NOT NULL,
    handover_hash character(64) NOT NULL,
    handover_expires_at timestamp with time zone NOT NULL,
    redeemed_at timestamp with time zone,
    ends_at timestamp with time zone NOT NULL,
    ended_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY registry.operator_impersonations FORCE ROW LEVEL SECURITY;


--
-- Name: passkey_ceremonies; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.passkey_ceremonies (
    token_hash character varying(64) NOT NULL,
    user_id uuid,
    purpose character varying(16) NOT NULL,
    session jsonb NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    CONSTRAINT passkey_ceremonies_purpose_check CHECK (((purpose)::text = ANY ((ARRAY['register'::character varying, 'login'::character varying])::text[])))
);


--
-- Name: permissions; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(128) NOT NULL,
    name character varying(255) NOT NULL,
    description character varying(4000) DEFAULT ''::text NOT NULL
);


--
-- Name: person_items; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.person_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider_tenant_id uuid,
    source_app character varying(200) NOT NULL,
    source_ref character varying(200) NOT NULL,
    code character varying(200) NOT NULL,
    status character varying(32) NOT NULL,
    answer character varying(2000) DEFAULT ''::text NOT NULL,
    opened_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    user_id uuid NOT NULL,
    CONSTRAINT person_items_answer_is_not_a_document CHECK ((length((answer)::text) <= 2000))
);

ALTER TABLE ONLY registry.person_items FORCE ROW LEVEL SECURITY;


--
-- Name: platform_settings; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.platform_settings (
    key character varying(200) NOT NULL,
    value character varying(8192) NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: rp_applications; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.rp_applications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    application_no character varying(16) DEFAULT ('RP-'::text || upper(substr(md5((gen_random_uuid())::text), 1, 10))) NOT NULL,
    user_id uuid NOT NULL,
    org_name character varying(255) NOT NULL,
    org_register character varying(64) NOT NULL,
    contact_name character varying(255) NOT NULL,
    contact_email character varying(320) NOT NULL,
    contact_phone character varying(32) DEFAULT ''::character varying NOT NULL,
    website character varying(2048) DEFAULT ''::character varying NOT NULL,
    purpose character varying(16) NOT NULL,
    callback_hosts character varying(2000) DEFAULT ''::character varying NOT NULL,
    cert_subject character varying(500) DEFAULT ''::character varying NOT NULL,
    note character varying(2000) DEFAULT ''::character varying NOT NULL,
    status character varying(16) DEFAULT 'PENDING'::character varying NOT NULL,
    review_note character varying(2000) DEFAULT ''::character varying NOT NULL,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rp_applications_contact_email_check CHECK (((contact_email)::text <> ''::text)),
    CONSTRAINT rp_applications_contact_name_check CHECK (((contact_name)::text <> ''::text)),
    CONSTRAINT rp_applications_org_name_check CHECK (((org_name)::text <> ''::text)),
    CONSTRAINT rp_applications_org_register_check CHECK (((org_register)::text <> ''::text)),
    CONSTRAINT rp_applications_purpose_check CHECK (((purpose)::text = ANY ((ARRAY['AUTH'::character varying, 'SIGN'::character varying, 'AUTH,SIGN'::character varying])::text[]))),
    CONSTRAINT rp_applications_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))
);

ALTER TABLE ONLY registry.rp_applications FORCE ROW LEVEL SECURITY;


--
-- Name: service_directory; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.service_directory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    code character varying(128) NOT NULL,
    title character varying(200) DEFAULT ''::text NOT NULL,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    published_by uuid,
    CONSTRAINT service_directory_code_is_a_code CHECK ((((code)::text <> ''::text) AND (length((code)::text) <= 128) AND ((title)::text = btrim((title)::text)))),
    CONSTRAINT service_directory_no_local_namespace CHECK (((code)::text !~~ 'local.%'::text))
);

ALTER TABLE ONLY registry.service_directory FORCE ROW LEVEL SECURITY;


--
-- Name: store_app_versions; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.store_app_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    app_id character varying(128) NOT NULL,
    version character varying(32) NOT NULL,
    channel character varying(16) DEFAULT 'stable'::character varying NOT NULL,
    min_platform character varying(128) DEFAULT '>=0.1.0'::character varying NOT NULL,
    manifest jsonb NOT NULL,
    release_notes jsonb,
    authors jsonb DEFAULT '[]'::jsonb NOT NULL,
    package_url character varying(2048),
    package_sha256 character varying(128),
    status character varying(16) DEFAULT 'in_review'::character varying NOT NULL,
    submitted_by character varying(128) DEFAULT ''::character varying NOT NULL,
    review_note character varying(4000) DEFAULT ''::text NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: tenant_app_access; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.tenant_app_access (
    tenant_id uuid NOT NULL,
    app_ids character varying(255)[] DEFAULT '{}'::character varying[] NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by character varying(255) DEFAULT ''::character varying NOT NULL
);

ALTER TABLE ONLY registry.tenant_app_access FORCE ROW LEVEL SECURITY;


--
-- Name: tenant_quotas; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.tenant_quotas (
    tenant_id uuid NOT NULL,
    max_users integer,
    max_storage_mb integer,
    max_ai_calls_monthly integer,
    enforcement character varying(32) DEFAULT 'soft'::text NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT tenant_quotas_enforcement_check CHECK (((enforcement)::text = ANY (ARRAY['soft'::text, 'hard'::text]))),
    CONSTRAINT tenant_quotas_max_ai_calls_monthly_check CHECK (((max_ai_calls_monthly IS NULL) OR (max_ai_calls_monthly >= 0))),
    CONSTRAINT tenant_quotas_max_storage_mb_check CHECK (((max_storage_mb IS NULL) OR (max_storage_mb >= 0))),
    CONSTRAINT tenant_quotas_max_users_check CHECK (((max_users IS NULL) OR (max_users >= 0)))
);

ALTER TABLE ONLY registry.tenant_quotas FORCE ROW LEVEL SECURITY;


--
-- Name: tenants; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.tenants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(64) NOT NULL,
    name character varying(255) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    suspended_at timestamp with time zone,
    suspension_reason character varying(200) DEFAULT ''::text NOT NULL,
    deletion_scheduled_at timestamp with time zone,
    maintenance_at timestamp with time zone,
    maintenance_message character varying(200) DEFAULT ''::text NOT NULL,
    kind character varying(32) DEFAULT 'organisation'::text NOT NULL,
    owner_user_id uuid,
    join_policy character varying(16) DEFAULT 'on_request'::character varying NOT NULL,
    join_fields jsonb DEFAULT '[]'::jsonb NOT NULL,
    founded_by uuid,
    landing_app character varying(255),
    sandbox boolean DEFAULT false NOT NULL,
    CONSTRAINT tenants_home_has_an_owner CHECK ((((kind)::text = 'personal'::text) = (owner_user_id IS NOT NULL))),
    CONSTRAINT tenants_join_fields_is_a_list CHECK ((jsonb_typeof(join_fields) = 'array'::text)),
    CONSTRAINT tenants_join_policy_known CHECK (((join_policy)::text = ANY ((ARRAY['on_request'::character varying, 'open'::character varying])::text[]))),
    CONSTRAINT tenants_kind_known CHECK (((kind)::text = ANY (ARRAY['organisation'::text, 'personal'::text]))),
    CONSTRAINT tenants_sandbox_is_an_organisation CHECK (((NOT sandbox) OR ((kind)::text = 'organisation'::text)))
);

ALTER TABLE ONLY registry.tenants FORCE ROW LEVEL SECURITY;


--
-- Name: usage_events; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.usage_events (
    tenant_id uuid NOT NULL,
    day date NOT NULL,
    metric character varying(100) NOT NULL,
    value bigint DEFAULT 0 NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY registry.usage_events FORCE ROW LEVEL SECURITY;


--
-- Name: user_eid_identities; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.user_eid_identities (
    user_id uuid NOT NULL,
    civil_id character varying(32),
    reg_number character varying(32),
    person_etsi character varying(64) NOT NULL,
    document_number character varying(64),
    given_name character varying(255),
    surname character varying(255),
    linked_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    claims jsonb DEFAULT '{}'::jsonb NOT NULL
);

ALTER TABLE ONLY registry.user_eid_identities FORCE ROW LEVEL SECURITY;


--
-- Name: user_passkeys; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.user_passkeys (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    credential_id bytea NOT NULL,
    credential jsonb NOT NULL,
    name character varying(64) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone
);


--
-- Name: user_recovery_codes; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.user_recovery_codes (
    user_id uuid NOT NULL,
    code_hash character varying(64) NOT NULL,
    used_at timestamp with time zone
);


--
-- Name: user_sso_identities; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.user_sso_identities (
    user_id uuid NOT NULL,
    issuer character varying(255) NOT NULL,
    subject character varying(255) NOT NULL,
    email character varying(320),
    name character varying(200),
    linked_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    claims jsonb DEFAULT '{}'::jsonb NOT NULL
);

ALTER TABLE ONLY registry.user_sso_identities FORCE ROW LEVEL SECURITY;


--
-- Name: user_totp; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.user_totp (
    user_id uuid NOT NULL,
    secret character varying(128) NOT NULL,
    confirmed_at timestamp with time zone,
    last_step bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: registry; Owner: -
--

CREATE TABLE registry.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    failed_login_attempts integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    phone character varying(64) DEFAULT ''::character varying NOT NULL,
    locale character varying(8) DEFAULT ''::character varying NOT NULL,
    timezone character varying(64) DEFAULT ''::character varying NOT NULL,
    active boolean DEFAULT true NOT NULL,
    ge_id bigint,
    username character varying(32),
    password_set_at timestamp with time zone,
    deletion_scheduled_at timestamp with time zone,
    CONSTRAINT users_failed_login_attempts_nonnegative CHECK ((failed_login_attempts >= 0)),
    CONSTRAINT users_username_shape CHECK (((username IS NULL) OR ((username)::text ~ '^[a-z0-9][a-z0-9._-]{2,31}$'::text)))
);

ALTER TABLE ONLY registry.users FORCE ROW LEVEL SECURITY;


--
-- Name: access_change_events; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.access_change_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    actor_user_id uuid,
    action character varying(96) NOT NULL,
    resource_type character varying(64) NOT NULL,
    resource_id uuid,
    before_state jsonb,
    after_state jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY workspace.access_change_events FORCE ROW LEVEL SECURITY;


--
-- Name: ai_knowledge; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.ai_knowledge (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid,
    title character varying(255) NOT NULL,
    content character varying(100000) NOT NULL,
    source_url character varying(2048) DEFAULT ''::text NOT NULL,
    embedding jsonb,
    embedding_model character varying(128) DEFAULT ''::character varying NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY workspace.ai_knowledge FORCE ROW LEVEL SECURITY;


--
-- Name: ai_prompts; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.ai_prompts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid,
    prompt_key character varying(64) NOT NULL,
    content character varying(20000) NOT NULL,
    active boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY workspace.ai_prompts FORCE ROW LEVEL SECURITY;


--
-- Name: app_installations; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.app_installations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    app_id character varying(128) NOT NULL,
    installed_version character varying(32) NOT NULL,
    status character varying(32) DEFAULT 'installed'::character varying NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    installed_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    auto_update boolean DEFAULT true NOT NULL,
    pinned_version character varying(32)
);

ALTER TABLE ONLY workspace.app_installations FORCE ROW LEVEL SECURITY;


--
-- Name: audit_events; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.audit_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid,
    user_id character varying(64),
    action character varying(100) NOT NULL,
    resource character varying(200) NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    chain_seq bigint,
    prev_hash bytea,
    hash bytea,
    CONSTRAINT audit_events_hash_is_sha256 CHECK (((hash IS NULL) OR (octet_length(hash) = 32))),
    CONSTRAINT audit_events_prev_hash_is_sha256 CHECK (((prev_hash IS NULL) OR (octet_length(prev_hash) = 32)))
);

ALTER TABLE ONLY workspace.audit_events FORCE ROW LEVEL SECURITY;


--
-- Name: email_verifications; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.email_verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    source character varying(128) DEFAULT ''::character varying NOT NULL,
    purpose character varying(64) DEFAULT ''::character varying NOT NULL,
    email character varying(320) NOT NULL,
    token_hash character(64) NOT NULL,
    redirect_url character varying(2048) DEFAULT ''::text NOT NULL,
    status character varying(16) DEFAULT 'PENDING'::character varying NOT NULL,
    requested_ip character varying(64) DEFAULT ''::character varying NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    verified_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    provider_request_id character varying(128),
    attempts integer DEFAULT 0 NOT NULL,
    CONSTRAINT email_verifications_status_known CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'VERIFIED'::character varying, 'EXPIRED'::character varying])::text[])))
);

ALTER TABLE ONLY workspace.email_verifications FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN email_verifications.token_hash; Type: COMMENT; Schema: workspace; Owner: -
--

COMMENT ON COLUMN workspace.email_verifications.token_hash IS 'SHA-256 of the single-use reference carried in the return address given to the verification service.';


--
-- Name: esign_batch_items; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.esign_batch_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    batch_id uuid NOT NULL,
    document_id uuid NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    status character varying(16) DEFAULT 'PENDING'::character varying NOT NULL,
    session_id character(32),
    error character varying(4000),
    signed_at timestamp with time zone,
    CONSTRAINT esign_batch_items_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'RUNNING'::character varying, 'SIGNED'::character varying, 'FAILED'::character varying, 'SKIPPED'::character varying])::text[])))
);

ALTER TABLE ONLY workspace.esign_batch_items FORCE ROW LEVEL SECURITY;


--
-- Name: esign_batches; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.esign_batches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    provider character varying(16) DEFAULT 'EID'::character varying NOT NULL,
    status character varying(16) DEFAULT 'DRAFT'::character varying NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    started_at timestamp with time zone,
    finished_at timestamp with time zone,
    CONSTRAINT esign_batches_status_check CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'RUNNING'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying, 'CANCELLED'::character varying])::text[])))
);

ALTER TABLE ONLY workspace.esign_batches FORCE ROW LEVEL SECURITY;


--
-- Name: esign_documents; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.esign_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    file_name character varying(255) DEFAULT 'document.pdf'::character varying NOT NULL,
    status character varying(32) DEFAULT 'PENDING'::character varying NOT NULL,
    page_count integer DEFAULT 1 NOT NULL,
    original_pdf bytea NOT NULL,
    signed_pdf bytea,
    signature_image bytea,
    signer_name character varying(255),
    signer_reg_no character varying(64),
    signer_phone character varying(32),
    signed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    checksum character(64),
    byte_size bigint DEFAULT 0 NOT NULL,
    uploaded_by uuid,
    provider character varying(16) DEFAULT 'HSM'::character varying NOT NULL,
    signer_etsi character varying(64),
    on_behalf_of_etsi character varying(64),
    on_behalf_of_name character varying(255),
    certificate_level character varying(16),
    deleted_at timestamp with time zone
);

ALTER TABLE ONLY workspace.esign_documents FORCE ROW LEVEL SECURITY;


--
-- Name: esign_settings; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.esign_settings (
    tenant_id uuid NOT NULL,
    placement jsonb DEFAULT '{}'::jsonb NOT NULL,
    hsm jsonb DEFAULT '{}'::jsonb NOT NULL,
    policy jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY workspace.esign_settings FORCE ROW LEVEL SECURITY;


--
-- Name: esign_sign_sessions; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.esign_sign_sessions (
    id character(32) NOT NULL,
    tenant_id uuid NOT NULL,
    document_id uuid,
    provider character varying(16) DEFAULT 'EID'::character varying NOT NULL,
    eid_session_id character varying(128),
    state character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    failure_reason character varying(64),
    file_name character varying(255) NOT NULL,
    document_hash character(64) NOT NULL,
    verification_code character varying(8),
    signer_user_id uuid,
    signer_etsi character varying(64),
    signer_name character varying(255),
    on_behalf_of_etsi character varying(64),
    on_behalf_of_name character varying(255),
    certificate_level character varying(16),
    signature_algorithm character varying(64),
    original_pdf bytea,
    signed_pdf bytea,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    expires_at timestamp with time zone NOT NULL,
    stamp_attempts smallint DEFAULT 0 NOT NULL,
    stamp_next_at timestamp with time zone,
    CONSTRAINT esign_sign_sessions_stamp_attempts_check CHECK ((stamp_attempts >= 0)),
    CONSTRAINT esign_sign_sessions_state_check CHECK (((state)::text = ANY ((ARRAY['pending'::character varying, 'stamping'::character varying, 'completed'::character varying, 'failed'::character varying, 'expired'::character varying, 'rejected'::character varying])::text[])))
);

ALTER TABLE ONLY workspace.esign_sign_sessions FORCE ROW LEVEL SECURITY;


--
-- Name: esign_signature_logs; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.esign_signature_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    document_id uuid,
    reg_no character varying(64),
    phone_no character varying(32),
    first_name character varying(255),
    last_name character varying(255),
    action character varying(32) DEFAULT 'CERT_CHECK'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    provider character varying(16) DEFAULT 'HSM'::character varying NOT NULL,
    outcome character varying(16) DEFAULT 'OK'::character varying NOT NULL,
    session_id character(32),
    actor_user_id uuid,
    document_title character varying(255),
    detail character varying(4000)
);

ALTER TABLE ONLY workspace.esign_signature_logs FORCE ROW LEVEL SECURITY;


--
-- Name: files; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    app_id character varying(64),
    name character varying(255) NOT NULL,
    content_type character varying(127) NOT NULL,
    size bigint NOT NULL,
    sha256 character varying(64) NOT NULL,
    content bytea NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT files_sha256_is_hex CHECK (((sha256)::text ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT files_size_bounded CHECK (((size > 0) AND (size <= 104857600))),
    CONSTRAINT files_size_is_content CHECK ((size = octet_length(content)))
);

ALTER TABLE ONLY workspace.files FORCE ROW LEVEL SECURITY;


--
-- Name: installation_events; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.installation_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    installation_id uuid NOT NULL,
    event_type character varying(64) NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY workspace.installation_events FORCE ROW LEVEL SECURITY;


--
-- Name: integration_deliveries; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.integration_deliveries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    integration_id uuid NOT NULL,
    kind character varying(32) NOT NULL,
    reference character varying(255) DEFAULT ''::character varying NOT NULL,
    outcome character varying(16) NOT NULL,
    detail character varying(2000) DEFAULT ''::character varying NOT NULL,
    external_id character varying(255) DEFAULT ''::character varying NOT NULL,
    external_url character varying(2048) DEFAULT ''::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT integration_deliveries_outcome_known CHECK (((outcome)::text = ANY ((ARRAY['OK'::character varying, 'FAILED'::character varying])::text[])))
);

ALTER TABLE ONLY workspace.integration_deliveries FORCE ROW LEVEL SECURITY;


--
-- Name: integration_oauth_states; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.integration_oauth_states (
    state character varying(64) NOT NULL,
    tenant_id uuid NOT NULL,
    integration_id uuid NOT NULL,
    user_id uuid NOT NULL,
    redirect_uri character varying(2048) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY workspace.integration_oauth_states FORCE ROW LEVEL SECURITY;


--
-- Name: integrations; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.integrations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    provider character varying(32) NOT NULL,
    name character varying(255) NOT NULL,
    target_url character varying(2048) DEFAULT ''::character varying NOT NULL,
    status character varying(16) DEFAULT 'ACTIVE'::character varying NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    secret_ciphertext bytea,
    oauth_ciphertext bytea,
    account_label character varying(255) DEFAULT ''::character varying NOT NULL,
    connected_at timestamp with time zone,
    last_ping_at timestamp with time zone,
    last_error character varying(2000) DEFAULT ''::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT integrations_provider_known CHECK (((provider)::text = ANY ((ARRAY['webhook'::character varying, 'government'::character varying, 'payment'::character varying, 'custom_rest'::character varying, 'google_drive'::character varying, 'dropbox'::character varying, 'google_meet'::character varying])::text[]))),
    CONSTRAINT integrations_status_known CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'INACTIVE'::character varying])::text[])))
);

ALTER TABLE ONLY workspace.integrations FORCE ROW LEVEL SECURITY;


--
-- Name: join_requests; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.join_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    user_id uuid NOT NULL,
    message character varying(500) DEFAULT ''::text NOT NULL,
    status character varying(32) DEFAULT 'PENDING'::text NOT NULL,
    decided_by uuid,
    decided_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    answers jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT join_requests_answers_is_an_object CHECK ((jsonb_typeof(answers) = 'object'::text)),
    CONSTRAINT join_requests_decision_is_whole CHECK ((((status)::text = 'PENDING'::text) = (decided_at IS NULL))),
    CONSTRAINT join_requests_message_is_short CHECK ((length((message)::text) <= 500)),
    CONSTRAINT join_requests_status_known CHECK (((status)::text = ANY (ARRAY['PENDING'::text, 'ACCEPTED'::text, 'DECLINED'::text])))
);

ALTER TABLE ONLY workspace.join_requests FORCE ROW LEVEL SECURITY;


--
-- Name: membership_roles; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.membership_roles (
    membership_id uuid NOT NULL,
    role_id uuid NOT NULL
);

ALTER TABLE ONLY workspace.membership_roles FORCE ROW LEVEL SECURITY;


--
-- Name: memberships; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.memberships (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    active boolean DEFAULT true NOT NULL,
    deactivated_at timestamp with time zone
);

ALTER TABLE ONLY workspace.memberships FORCE ROW LEVEL SECURITY;


--
-- Name: oauth2_access_tokens; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.oauth2_access_tokens (
    token_hash character(64) NOT NULL,
    client_id character varying(128) NOT NULL,
    subject character varying(255) NOT NULL,
    scope character varying(1000) DEFAULT ''::text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY workspace.oauth2_access_tokens FORCE ROW LEVEL SECURITY;


--
-- Name: oauth2_authorization_codes; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.oauth2_authorization_codes (
    code_hash character(64) NOT NULL,
    client_id character varying(64) NOT NULL,
    tenant_id uuid NOT NULL,
    user_id uuid NOT NULL,
    redirect_uri character varying(2048) NOT NULL,
    scopes text[] DEFAULT '{}'::text[] NOT NULL,
    code_challenge character varying(128) NOT NULL,
    code_challenge_method character varying(8) DEFAULT 'S256'::character varying NOT NULL,
    nonce character varying(512) DEFAULT ''::text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    auth_time timestamp with time zone
);

ALTER TABLE ONLY workspace.oauth2_authorization_codes FORCE ROW LEVEL SECURITY;


--
-- Name: oauth2_clients; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.oauth2_clients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid,
    client_id character varying(128) NOT NULL,
    client_secret_hash character(64),
    client_name character varying(255) NOT NULL,
    redirect_uris text[] DEFAULT '{}'::text[] NOT NULL,
    grant_types text[] DEFAULT '{}'::text[] NOT NULL,
    scopes text[] DEFAULT '{}'::text[] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    client_type character varying(16) DEFAULT 'confidential'::character varying NOT NULL,
    client_uri character varying(2048) DEFAULT ''::text NOT NULL,
    logo_uri character varying(2048) DEFAULT ''::text NOT NULL,
    disabled boolean DEFAULT false NOT NULL,
    created_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    secret_rotated_at timestamp with time zone,
    last_used_at timestamp with time zone,
    post_logout_redirect_uris text[] DEFAULT '{}'::text[] NOT NULL,
    app_id character varying(255),
    CONSTRAINT oauth2_clients_one_owner CHECK (((tenant_id IS NULL) <> (app_id IS NULL))),
    CONSTRAINT oauth2_clients_secret_matches_type CHECK ((((client_type)::text = 'confidential'::text) = (client_secret_hash IS NOT NULL))),
    CONSTRAINT oauth2_clients_type_check CHECK (((client_type)::text = ANY ((ARRAY['confidential'::character varying, 'public'::character varying])::text[])))
);

ALTER TABLE ONLY workspace.oauth2_clients FORCE ROW LEVEL SECURITY;


--
-- Name: oauth2_consents; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.oauth2_consents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    client_id character varying(64) NOT NULL,
    tenant_id uuid NOT NULL,
    scopes text[] DEFAULT '{}'::text[] NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY workspace.oauth2_consents FORCE ROW LEVEL SECURITY;


--
-- Name: oauth2_tokens; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.oauth2_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token_hash character(64) NOT NULL,
    token_type character varying(16) NOT NULL,
    client_id character varying(64) NOT NULL,
    tenant_id uuid NOT NULL,
    user_id uuid,
    scopes text[] DEFAULT '{}'::text[] NOT NULL,
    parent_id uuid,
    auth_code_hash character(64),
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    auth_time timestamp with time zone,
    CONSTRAINT oauth2_tokens_type_check CHECK (((token_type)::text = ANY ((ARRAY['access'::character varying, 'refresh'::character varying])::text[])))
);

ALTER TABLE ONLY workspace.oauth2_tokens FORCE ROW LEVEL SECURITY;


--
-- Name: person_app_installations; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.person_app_installations (
    user_id uuid NOT NULL,
    app_id character varying(128) NOT NULL,
    installed_version character varying(32) NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    installed_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY workspace.person_app_installations FORCE ROW LEVEL SECURITY;


--
-- Name: push_tokens; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.push_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    user_id uuid NOT NULL,
    provider character varying(32) NOT NULL,
    token_hash character varying(128) NOT NULL,
    token_ciphertext character varying(4096) NOT NULL,
    app_id character varying(128) DEFAULT 'mn.gerege.nexus'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT push_tokens_provider_check CHECK (((provider)::text = ANY (ARRAY['APNS'::text, 'FCM'::text])))
);

ALTER TABLE ONLY workspace.push_tokens FORCE ROW LEVEL SECURITY;


--
-- Name: report_grants; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.report_grants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    grantor_tenant_id uuid NOT NULL,
    grantee_tenant_id uuid NOT NULL,
    report_key character varying(200) NOT NULL,
    scope character varying(1000) DEFAULT 'counterparty'::text NOT NULL,
    counterparty_ref character varying(200) DEFAULT ''::text NOT NULL,
    valid_from timestamp with time zone DEFAULT now() NOT NULL,
    valid_until timestamp with time zone,
    revoked_at timestamp with time zone,
    created_by uuid,
    accepted_by uuid,
    accepted_at timestamp with time zone,
    note character varying(4000) DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT report_grants_not_self CHECK ((grantor_tenant_id <> grantee_tenant_id)),
    CONSTRAINT report_grants_scope_check CHECK (((scope)::text = ANY (ARRAY['counterparty'::text, 'full'::text])))
);

ALTER TABLE ONLY workspace.report_grants FORCE ROW LEVEL SECURITY;


--
-- Name: report_schedules; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.report_schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    report_key character varying(200) NOT NULL,
    name character varying(200) DEFAULT ''::text NOT NULL,
    params jsonb DEFAULT '{}'::jsonb NOT NULL,
    cron character varying(100) NOT NULL,
    format character varying(16) DEFAULT 'xlsx'::text NOT NULL,
    recipients text[] DEFAULT '{}'::text[] NOT NULL,
    active boolean DEFAULT true NOT NULL,
    last_run_at timestamp with time zone,
    last_status character varying(32) DEFAULT ''::text NOT NULL,
    last_error character varying(4000) DEFAULT ''::text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT report_schedules_format_check CHECK (((format)::text = ANY (ARRAY['xlsx'::text, 'csv'::text])))
);

ALTER TABLE ONLY workspace.report_schedules FORCE ROW LEVEL SECURITY;


--
-- Name: role_permissions; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.role_permissions (
    role_id uuid NOT NULL,
    permission_id uuid NOT NULL
);

ALTER TABLE ONLY workspace.role_permissions FORCE ROW LEVEL SECURITY;


--
-- Name: roles; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id uuid NOT NULL,
    code character varying(64) NOT NULL,
    name character varying(255) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    description character varying(4000) DEFAULT ''::text NOT NULL,
    active boolean DEFAULT true NOT NULL,
    is_system boolean DEFAULT false NOT NULL
);

ALTER TABLE ONLY workspace.roles FORCE ROW LEVEL SECURITY;


--
-- Name: sessions; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token_hash character(64) NOT NULL,
    user_id uuid NOT NULL,
    tenant_id uuid,
    auth_method character varying(64) DEFAULT 'password'::character varying NOT NULL,
    user_agent character varying(512) DEFAULT ''::text NOT NULL,
    ip_address character varying(64) DEFAULT ''::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    allowed_tenant_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    impersonated_by uuid
);

ALTER TABLE ONLY workspace.sessions FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN sessions.allowed_tenant_ids; Type: COMMENT; Schema: workspace; Owner: -
--

COMMENT ON COLUMN workspace.sessions.allowed_tenant_ids IS 'Organisations this session reads across. Empty means only tenant_id, which is what every session started as. tenant_id is always the one it writes into.';


--
-- Name: tenant_profiles; Type: TABLE; Schema: workspace; Owner: -
--

CREATE TABLE workspace.tenant_profiles (
    tenant_id uuid NOT NULL,
    legal_name character varying(255) DEFAULT ''::character varying NOT NULL,
    registration_number character varying(64) DEFAULT ''::character varying NOT NULL,
    tax_number character varying(64) DEFAULT ''::character varying NOT NULL,
    country_code character(2) DEFAULT 'MN'::bpchar NOT NULL,
    province character varying(128) DEFAULT ''::character varying NOT NULL,
    district character varying(128) DEFAULT ''::character varying NOT NULL,
    khoroo character varying(128) DEFAULT ''::character varying NOT NULL,
    address_line character varying(255) DEFAULT ''::character varying NOT NULL,
    postal_code character varying(16) DEFAULT ''::character varying NOT NULL,
    phone character varying(64) DEFAULT ''::character varying NOT NULL,
    email character varying(255) DEFAULT ''::character varying NOT NULL,
    website character varying(255) DEFAULT ''::character varying NOT NULL,
    logo_url character varying(2048) DEFAULT ''::text NOT NULL,
    timezone character varying(64) DEFAULT 'Asia/Ulaanbaatar'::character varying NOT NULL,
    locale character varying(8) DEFAULT 'mn'::character varying NOT NULL,
    currency character(3) DEFAULT 'MNT'::bpchar NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    parent_tenant_id uuid,
    CONSTRAINT tenant_profiles_not_own_parent CHECK (((parent_tenant_id IS NULL) OR (parent_tenant_id <> tenant_id)))
);

ALTER TABLE ONLY workspace.tenant_profiles FORCE ROW LEVEL SECURITY;


--
-- Data for Name: dim_organisation; Type: TABLE DATA; Schema: dwh; Owner: -
--



--
-- Data for Name: fact_activity_daily; Type: TABLE DATA; Schema: dwh; Owner: -
--



--
-- Data for Name: fact_growth_daily; Type: TABLE DATA; Schema: dwh; Owner: -
--



--
-- Data for Name: fact_usage_daily; Type: TABLE DATA; Schema: dwh; Owner: -
--



--
-- Data for Name: loads; Type: TABLE DATA; Schema: dwh; Owner: -
--



--
-- Data for Name: console_apps; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: module_jobs; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: operator_accounts; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: operator_audit; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: operator_sessions; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: packages; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: platform_backups; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: platform_credentials; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: platform_settings_history; Type: TABLE DATA; Schema: operator; Owner: -
--



--
-- Data for Name: announcements; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: app_dependencies; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: app_versions; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: apps; Type: TABLE DATA; Schema: registry; Owner: -
--

INSERT INTO registry.apps (id, slug, name, description, icon_url, category, visibility, created_at) VALUES
	('io.gerege.nexus.billing', 'billing', 'Public Billing & e-Barimt', 'State fee invoicing, public service payments, and e-Barimt tax receipts.', '/icons/billing.png', 'Finance', 'public', '2026-10-30 03:49:26.715353+00'),
	('io.gerege.nexus.documents', 'documents', 'Digital Documents & Signatures', 'Enterprise document routing, digital signatures, and approval workflows.', '/icons/documents.png', 'Productivity', 'public', '2026-10-30 03:49:26.715353+00'),
	('io.gerege.nexus.gov_services', 'gov-services', 'State Services', 'Service passport registry, citizen applications, appointments and the officer queue.', '/icons/gov_services.png', 'Public Service', 'public', '2026-10-30 03:49:26.737115+00'),
	('io.gerege.nexus.sso_clients', 'sso-clients', 'Developer Portal & OAuth2 SSO', 'OAuth2 / OpenID Connect client application management and API credentials.', '/icons/sso-clients.png', 'Developer Tools', 'public', '2026-10-30 03:49:26.715353+00');


--
-- Data for Name: credential_grants; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: device_grants; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: eid_flows; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: eid_rp_pending; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: eid_sign_state; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: feature_flag_overrides; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: feature_flags; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: identity_binding_sessions; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: login_challenges; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: notification_email_mutes; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: notifications; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: oauth2_signing_keys; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: operator_impersonations; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: passkey_ceremonies; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: permissions; Type: TABLE DATA; Schema: registry; Owner: -
--

INSERT INTO registry.permissions (id, code, name, description) VALUES
	('e3dd66f3-9de4-4478-b7ab-d0e814bee33e', 'documents.sign', 'Sign Documents', 'Apply an E-ID / DAN digital signature or reject a document'),
	('5e3ee514-5f96-4ce2-bf36-65d9c7a5f51f', 'documents.read', 'Read Documents', 'View documents, uploaded PDFs, signature status and the signature log'),
	('d7bac5f4-4804-4e5e-a99b-aad294de2aa0', 'documents.manage', 'Manage Documents', 'Create documents, upload PDFs, route them for approval, run signing batches, and configure templates, approval chains, signature policies, signing rails, stamp placement and retention rules'),
	('9049cb04-e938-46da-b663-2c315d6cff8c', 'organisation.read', 'Read Organisation', 'View the organisation profile, its departments and its people'),
	('dc0712e3-8973-4eac-9ae9-00893532aaa2', 'organisation.manage', 'Manage Organisation', 'Edit the organisation profile, its departments and its people'),
	('efc20238-95e9-4cbf-9653-dc4158c4bb84', 'join_requests.manage', 'Decide join requests', 'Accept or decline people asking to join this organisation');


--
-- Data for Name: person_items; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: platform_settings; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: rp_applications; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: service_directory; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: store_app_versions; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: tenant_app_access; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: tenant_quotas; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: tenants; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: usage_events; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: user_eid_identities; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: user_passkeys; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: user_recovery_codes; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: user_sso_identities; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: user_totp; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: users; Type: TABLE DATA; Schema: registry; Owner: -
--



--
-- Data for Name: access_change_events; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: ai_knowledge; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: ai_prompts; Type: TABLE DATA; Schema: workspace; Owner: -
--

INSERT INTO workspace.ai_prompts (id, tenant_id, prompt_key, content, active, updated_at) VALUES
	('6ced5b77-4be0-4f1a-b3c3-6c4abb12c9f4', NULL, 'instructions', 'Be concise and practical. Reply in the requested language. Use tools whenever a question depends on live platform data.', true, '2026-10-30 03:49:26.854707+00'),
	('1c7b0e60-e93d-44f4-a102-89aef675a596', NULL, 'scope', 'You are {brand} AI Copilot. Answer only about platform operations and the information returned by approved tools. Never invent database values or expose another tenant''s data.', true, '2026-10-30 03:49:27.264335+00');


--
-- Data for Name: app_installations; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: audit_events; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: email_verifications; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: esign_batch_items; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: esign_batches; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: esign_documents; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: esign_settings; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: esign_sign_sessions; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: esign_signature_logs; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: files; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: installation_events; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: integration_deliveries; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: integration_oauth_states; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: integrations; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: join_requests; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: membership_roles; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: memberships; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: oauth2_access_tokens; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: oauth2_authorization_codes; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: oauth2_clients; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: oauth2_consents; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: oauth2_tokens; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: person_app_installations; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: push_tokens; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: report_grants; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: report_schedules; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: roles; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: sessions; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Data for Name: tenant_profiles; Type: TABLE DATA; Schema: workspace; Owner: -
--



--
-- Name: dim_organisation dim_organisation_pkey; Type: CONSTRAINT; Schema: dwh; Owner: -
--

ALTER TABLE ONLY dwh.dim_organisation
    ADD CONSTRAINT dim_organisation_pkey PRIMARY KEY (organisation_id);


--
-- Name: fact_activity_daily fact_activity_daily_pkey; Type: CONSTRAINT; Schema: dwh; Owner: -
--

ALTER TABLE ONLY dwh.fact_activity_daily
    ADD CONSTRAINT fact_activity_daily_pkey PRIMARY KEY (day, organisation_id, action);


--
-- Name: fact_growth_daily fact_growth_daily_pkey; Type: CONSTRAINT; Schema: dwh; Owner: -
--

ALTER TABLE ONLY dwh.fact_growth_daily
    ADD CONSTRAINT fact_growth_daily_pkey PRIMARY KEY (day);


--
-- Name: fact_usage_daily fact_usage_daily_pkey; Type: CONSTRAINT; Schema: dwh; Owner: -
--

ALTER TABLE ONLY dwh.fact_usage_daily
    ADD CONSTRAINT fact_usage_daily_pkey PRIMARY KEY (day, organisation_id, metric);


--
-- Name: loads loads_pkey; Type: CONSTRAINT; Schema: dwh; Owner: -
--

ALTER TABLE ONLY dwh.loads
    ADD CONSTRAINT loads_pkey PRIMARY KEY (mart);


--
-- Name: console_apps console_apps_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.console_apps
    ADD CONSTRAINT console_apps_pkey PRIMARY KEY (app_id);


--
-- Name: module_jobs module_jobs_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.module_jobs
    ADD CONSTRAINT module_jobs_pkey PRIMARY KEY (job);


--
-- Name: operator_accounts operator_accounts_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.operator_accounts
    ADD CONSTRAINT operator_accounts_pkey PRIMARY KEY (id);


--
-- Name: operator_audit operator_audit_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.operator_audit
    ADD CONSTRAINT operator_audit_pkey PRIMARY KEY (id);


--
-- Name: operator_sessions operator_sessions_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.operator_sessions
    ADD CONSTRAINT operator_sessions_pkey PRIMARY KEY (id);


--
-- Name: operator_sessions operator_sessions_token_hash_key; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.operator_sessions
    ADD CONSTRAINT operator_sessions_token_hash_key UNIQUE (token_hash);


--
-- Name: packages packages_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.packages
    ADD CONSTRAINT packages_pkey PRIMARY KEY (app_id);


--
-- Name: packages packages_slug_key; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.packages
    ADD CONSTRAINT packages_slug_key UNIQUE (slug);


--
-- Name: platform_backups platform_backups_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.platform_backups
    ADD CONSTRAINT platform_backups_pkey PRIMARY KEY (id);


--
-- Name: platform_credentials platform_credentials_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.platform_credentials
    ADD CONSTRAINT platform_credentials_pkey PRIMARY KEY (name);


--
-- Name: platform_settings_history platform_settings_history_pkey; Type: CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.platform_settings_history
    ADD CONSTRAINT platform_settings_history_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: app_dependencies app_dependencies_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.app_dependencies
    ADD CONSTRAINT app_dependencies_pkey PRIMARY KEY (id);


--
-- Name: app_versions app_versions_app_id_version_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.app_versions
    ADD CONSTRAINT app_versions_app_id_version_key UNIQUE (app_id, version);


--
-- Name: app_versions app_versions_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.app_versions
    ADD CONSTRAINT app_versions_pkey PRIMARY KEY (id);


--
-- Name: apps apps_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.apps
    ADD CONSTRAINT apps_pkey PRIMARY KEY (id);


--
-- Name: apps apps_slug_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.apps
    ADD CONSTRAINT apps_slug_key UNIQUE (slug);


--
-- Name: credential_grants credential_grants_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.credential_grants
    ADD CONSTRAINT credential_grants_pkey PRIMARY KEY (id);


--
-- Name: credential_grants credential_grants_token_hash_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.credential_grants
    ADD CONSTRAINT credential_grants_token_hash_key UNIQUE (token_hash);


--
-- Name: device_grants device_grants_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.device_grants
    ADD CONSTRAINT device_grants_pkey PRIMARY KEY (id);


--
-- Name: device_grants device_grants_token_hash_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.device_grants
    ADD CONSTRAINT device_grants_token_hash_key UNIQUE (token_hash);


--
-- Name: eid_flows eid_flows_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.eid_flows
    ADD CONSTRAINT eid_flows_pkey PRIMARY KEY (session_id);


--
-- Name: eid_rp_pending eid_rp_pending_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.eid_rp_pending
    ADD CONSTRAINT eid_rp_pending_pkey PRIMARY KEY (session_id);


--
-- Name: eid_sign_state eid_sign_state_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.eid_sign_state
    ADD CONSTRAINT eid_sign_state_pkey PRIMARY KEY (key);


--
-- Name: feature_flag_overrides feature_flag_overrides_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.feature_flag_overrides
    ADD CONSTRAINT feature_flag_overrides_pkey PRIMARY KEY (flag_key, tenant_id);


--
-- Name: feature_flags feature_flags_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.feature_flags
    ADD CONSTRAINT feature_flags_pkey PRIMARY KEY (key);


--
-- Name: identity_binding_sessions identity_binding_sessions_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.identity_binding_sessions
    ADD CONSTRAINT identity_binding_sessions_pkey PRIMARY KEY (token_hash);


--
-- Name: login_challenges login_challenges_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.login_challenges
    ADD CONSTRAINT login_challenges_pkey PRIMARY KEY (token_hash);


--
-- Name: notification_email_mutes notification_email_mutes_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.notification_email_mutes
    ADD CONSTRAINT notification_email_mutes_pkey PRIMARY KEY (user_id, kind);


--
-- Name: notifications notifications_key_uniq; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.notifications
    ADD CONSTRAINT notifications_key_uniq UNIQUE (user_id, app_id, key);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: oauth2_signing_keys oauth2_signing_keys_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.oauth2_signing_keys
    ADD CONSTRAINT oauth2_signing_keys_pkey PRIMARY KEY (kid);


--
-- Name: operator_impersonations operator_impersonations_handover_hash_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.operator_impersonations
    ADD CONSTRAINT operator_impersonations_handover_hash_key UNIQUE (handover_hash);


--
-- Name: operator_impersonations operator_impersonations_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.operator_impersonations
    ADD CONSTRAINT operator_impersonations_pkey PRIMARY KEY (id);


--
-- Name: passkey_ceremonies passkey_ceremonies_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.passkey_ceremonies
    ADD CONSTRAINT passkey_ceremonies_pkey PRIMARY KEY (token_hash);


--
-- Name: permissions permissions_code_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.permissions
    ADD CONSTRAINT permissions_code_key UNIQUE (code);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: person_items person_items_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.person_items
    ADD CONSTRAINT person_items_pkey PRIMARY KEY (id);


--
-- Name: person_items person_items_source_uniq; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.person_items
    ADD CONSTRAINT person_items_source_uniq UNIQUE (user_id, source_app, source_ref);


--
-- Name: platform_settings platform_settings_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.platform_settings
    ADD CONSTRAINT platform_settings_pkey PRIMARY KEY (key);


--
-- Name: rp_applications rp_applications_application_no_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.rp_applications
    ADD CONSTRAINT rp_applications_application_no_key UNIQUE (application_no);


--
-- Name: rp_applications rp_applications_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.rp_applications
    ADD CONSTRAINT rp_applications_pkey PRIMARY KEY (id);


--
-- Name: service_directory service_directory_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.service_directory
    ADD CONSTRAINT service_directory_pkey PRIMARY KEY (id);


--
-- Name: service_directory service_directory_unique; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.service_directory
    ADD CONSTRAINT service_directory_unique UNIQUE (tenant_id, code);


--
-- Name: store_app_versions store_app_versions_app_id_version_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.store_app_versions
    ADD CONSTRAINT store_app_versions_app_id_version_key UNIQUE (app_id, version);


--
-- Name: store_app_versions store_app_versions_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.store_app_versions
    ADD CONSTRAINT store_app_versions_pkey PRIMARY KEY (id);


--
-- Name: tenant_app_access tenant_app_access_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.tenant_app_access
    ADD CONSTRAINT tenant_app_access_pkey PRIMARY KEY (tenant_id);


--
-- Name: tenant_quotas tenant_quotas_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.tenant_quotas
    ADD CONSTRAINT tenant_quotas_pkey PRIMARY KEY (tenant_id);


--
-- Name: tenants tenants_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.tenants
    ADD CONSTRAINT tenants_pkey PRIMARY KEY (id);


--
-- Name: tenants tenants_slug_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.tenants
    ADD CONSTRAINT tenants_slug_key UNIQUE (slug);


--
-- Name: usage_events usage_events_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.usage_events
    ADD CONSTRAINT usage_events_pkey PRIMARY KEY (tenant_id, day, metric);


--
-- Name: user_eid_identities user_eid_identities_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_eid_identities
    ADD CONSTRAINT user_eid_identities_pkey PRIMARY KEY (user_id);


--
-- Name: user_passkeys user_passkeys_credential_id_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_passkeys
    ADD CONSTRAINT user_passkeys_credential_id_key UNIQUE (credential_id);


--
-- Name: user_passkeys user_passkeys_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_passkeys
    ADD CONSTRAINT user_passkeys_pkey PRIMARY KEY (id);


--
-- Name: user_recovery_codes user_recovery_codes_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_recovery_codes
    ADD CONSTRAINT user_recovery_codes_pkey PRIMARY KEY (user_id, code_hash);


--
-- Name: user_sso_identities user_sso_identities_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_sso_identities
    ADD CONSTRAINT user_sso_identities_pkey PRIMARY KEY (issuer, subject);


--
-- Name: user_totp user_totp_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_totp
    ADD CONSTRAINT user_totp_pkey PRIMARY KEY (user_id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: access_change_events access_change_events_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.access_change_events
    ADD CONSTRAINT access_change_events_pkey PRIMARY KEY (id);


--
-- Name: ai_knowledge ai_knowledge_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.ai_knowledge
    ADD CONSTRAINT ai_knowledge_pkey PRIMARY KEY (id);


--
-- Name: ai_prompts ai_prompts_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.ai_prompts
    ADD CONSTRAINT ai_prompts_pkey PRIMARY KEY (id);


--
-- Name: ai_prompts ai_prompts_tenant_id_prompt_key_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.ai_prompts
    ADD CONSTRAINT ai_prompts_tenant_id_prompt_key_key UNIQUE (tenant_id, prompt_key);


--
-- Name: app_installations app_installations_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.app_installations
    ADD CONSTRAINT app_installations_pkey PRIMARY KEY (id);


--
-- Name: app_installations app_installations_tenant_id_app_id_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.app_installations
    ADD CONSTRAINT app_installations_tenant_id_app_id_key UNIQUE (tenant_id, app_id);


--
-- Name: audit_events audit_events_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.audit_events
    ADD CONSTRAINT audit_events_pkey PRIMARY KEY (id);


--
-- Name: email_verifications email_verifications_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.email_verifications
    ADD CONSTRAINT email_verifications_pkey PRIMARY KEY (id);


--
-- Name: email_verifications email_verifications_token_hash_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.email_verifications
    ADD CONSTRAINT email_verifications_token_hash_key UNIQUE (token_hash);


--
-- Name: esign_batch_items esign_batch_items_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_batch_items
    ADD CONSTRAINT esign_batch_items_pkey PRIMARY KEY (id);


--
-- Name: esign_batch_items esign_batch_items_unique; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_batch_items
    ADD CONSTRAINT esign_batch_items_unique UNIQUE (batch_id, document_id);


--
-- Name: esign_batches esign_batches_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_batches
    ADD CONSTRAINT esign_batches_pkey PRIMARY KEY (id);


--
-- Name: esign_documents esign_documents_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_documents
    ADD CONSTRAINT esign_documents_pkey PRIMARY KEY (id);


--
-- Name: esign_settings esign_settings_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_settings
    ADD CONSTRAINT esign_settings_pkey PRIMARY KEY (tenant_id);


--
-- Name: esign_sign_sessions esign_sign_sessions_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_sign_sessions
    ADD CONSTRAINT esign_sign_sessions_pkey PRIMARY KEY (id);


--
-- Name: esign_signature_logs esign_signature_logs_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_signature_logs
    ADD CONSTRAINT esign_signature_logs_pkey PRIMARY KEY (id);


--
-- Name: files files_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.files
    ADD CONSTRAINT files_pkey PRIMARY KEY (id);


--
-- Name: installation_events installation_events_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.installation_events
    ADD CONSTRAINT installation_events_pkey PRIMARY KEY (id);


--
-- Name: integration_deliveries integration_deliveries_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integration_deliveries
    ADD CONSTRAINT integration_deliveries_pkey PRIMARY KEY (id);


--
-- Name: integration_oauth_states integration_oauth_states_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integration_oauth_states
    ADD CONSTRAINT integration_oauth_states_pkey PRIMARY KEY (state);


--
-- Name: integrations integrations_name_unique_per_tenant; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integrations
    ADD CONSTRAINT integrations_name_unique_per_tenant UNIQUE (tenant_id, name);


--
-- Name: integrations integrations_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integrations
    ADD CONSTRAINT integrations_pkey PRIMARY KEY (id);


--
-- Name: integrations integrations_tenant_id_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integrations
    ADD CONSTRAINT integrations_tenant_id_key UNIQUE (tenant_id, id);


--
-- Name: join_requests join_requests_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.join_requests
    ADD CONSTRAINT join_requests_pkey PRIMARY KEY (id);


--
-- Name: membership_roles membership_roles_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.membership_roles
    ADD CONSTRAINT membership_roles_pkey PRIMARY KEY (membership_id, role_id);


--
-- Name: memberships memberships_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.memberships
    ADD CONSTRAINT memberships_pkey PRIMARY KEY (id);


--
-- Name: memberships memberships_tenant_id_user_id_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.memberships
    ADD CONSTRAINT memberships_tenant_id_user_id_key UNIQUE (tenant_id, user_id);


--
-- Name: memberships memberships_tenant_uniq; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.memberships
    ADD CONSTRAINT memberships_tenant_uniq UNIQUE (id, tenant_id);


--
-- Name: oauth2_access_tokens oauth2_access_tokens_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_access_tokens
    ADD CONSTRAINT oauth2_access_tokens_pkey PRIMARY KEY (token_hash);


--
-- Name: oauth2_authorization_codes oauth2_authorization_codes_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_authorization_codes
    ADD CONSTRAINT oauth2_authorization_codes_pkey PRIMARY KEY (code_hash);


--
-- Name: oauth2_clients oauth2_clients_client_id_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_clients
    ADD CONSTRAINT oauth2_clients_client_id_key UNIQUE (client_id);


--
-- Name: oauth2_clients oauth2_clients_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_clients
    ADD CONSTRAINT oauth2_clients_pkey PRIMARY KEY (id);


--
-- Name: oauth2_consents oauth2_consents_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_consents
    ADD CONSTRAINT oauth2_consents_pkey PRIMARY KEY (id);


--
-- Name: oauth2_consents oauth2_consents_tenant_user_client_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_consents
    ADD CONSTRAINT oauth2_consents_tenant_user_client_key UNIQUE (tenant_id, user_id, client_id);


--
-- Name: oauth2_tokens oauth2_tokens_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_tokens
    ADD CONSTRAINT oauth2_tokens_pkey PRIMARY KEY (id);


--
-- Name: oauth2_tokens oauth2_tokens_token_hash_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_tokens
    ADD CONSTRAINT oauth2_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: person_app_installations person_app_installations_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.person_app_installations
    ADD CONSTRAINT person_app_installations_pkey PRIMARY KEY (user_id, app_id);


--
-- Name: push_tokens push_tokens_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.push_tokens
    ADD CONSTRAINT push_tokens_pkey PRIMARY KEY (id);


--
-- Name: push_tokens push_tokens_token_hash_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.push_tokens
    ADD CONSTRAINT push_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: report_grants report_grants_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.report_grants
    ADD CONSTRAINT report_grants_pkey PRIMARY KEY (id);


--
-- Name: report_schedules report_schedules_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.report_schedules
    ADD CONSTRAINT report_schedules_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission_id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: roles roles_tenant_id_code_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.roles
    ADD CONSTRAINT roles_tenant_id_code_key UNIQUE (tenant_id, code);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_token_hash_key; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.sessions
    ADD CONSTRAINT sessions_token_hash_key UNIQUE (token_hash);


--
-- Name: tenant_profiles tenant_profiles_pkey; Type: CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.tenant_profiles
    ADD CONSTRAINT tenant_profiles_pkey PRIMARY KEY (tenant_id);


--
-- Name: idx_operator_accounts_eid; Type: INDEX; Schema: operator; Owner: -
--

CREATE UNIQUE INDEX idx_operator_accounts_eid ON operator.operator_accounts USING btree (eid_person_etsi) WHERE (eid_person_etsi IS NOT NULL);


--
-- Name: idx_operator_accounts_email; Type: INDEX; Schema: operator; Owner: -
--

CREATE UNIQUE INDEX idx_operator_accounts_email ON operator.operator_accounts USING btree (lower((email)::text));


--
-- Name: idx_operator_accounts_one_break_glass; Type: INDEX; Schema: operator; Owner: -
--

CREATE UNIQUE INDEX idx_operator_accounts_one_break_glass ON operator.operator_accounts USING btree (break_glass) WHERE break_glass;


--
-- Name: idx_operator_audit_operator_time; Type: INDEX; Schema: operator; Owner: -
--

CREATE INDEX idx_operator_audit_operator_time ON operator.operator_audit USING btree (operator_id, created_at DESC);


--
-- Name: idx_operator_audit_target; Type: INDEX; Schema: operator; Owner: -
--

CREATE INDEX idx_operator_audit_target ON operator.operator_audit USING btree (target_type, target_id, created_at DESC);


--
-- Name: idx_operator_audit_time; Type: INDEX; Schema: operator; Owner: -
--

CREATE INDEX idx_operator_audit_time ON operator.operator_audit USING btree (created_at DESC);


--
-- Name: idx_operator_sessions_expires; Type: INDEX; Schema: operator; Owner: -
--

CREATE INDEX idx_operator_sessions_expires ON operator.operator_sessions USING btree (expires_at);


--
-- Name: idx_operator_sessions_operator; Type: INDEX; Schema: operator; Owner: -
--

CREATE INDEX idx_operator_sessions_operator ON operator.operator_sessions USING btree (operator_id);


--
-- Name: idx_platform_backups_kind_time; Type: INDEX; Schema: operator; Owner: -
--

CREATE INDEX idx_platform_backups_kind_time ON operator.platform_backups USING btree (kind, started_at DESC);


--
-- Name: idx_platform_settings_history_key; Type: INDEX; Schema: operator; Owner: -
--

CREATE INDEX idx_platform_settings_history_key ON operator.platform_settings_history USING btree (key, changed_at DESC);


--
-- Name: idx_announcements_live; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_announcements_live ON registry.announcements USING btree (starts_at DESC);


--
-- Name: idx_announcements_tenant; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_announcements_tenant ON registry.announcements USING btree (tenant_id);


--
-- Name: idx_app_dependencies_app_version; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_app_dependencies_app_version ON registry.app_dependencies USING btree (app_version_id);


--
-- Name: idx_app_versions_app; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_app_versions_app ON registry.app_versions USING btree (app_id);


--
-- Name: idx_credential_grants_user; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_credential_grants_user ON registry.credential_grants USING btree (user_id, created_at DESC);


--
-- Name: idx_credential_grants_verification_id; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_credential_grants_verification_id ON registry.credential_grants USING btree (verification_id);


--
-- Name: idx_device_grants_expiry; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_device_grants_expiry ON registry.device_grants USING btree (expires_at);


--
-- Name: idx_device_grants_family; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_device_grants_family ON registry.device_grants USING btree (family_id);


--
-- Name: idx_device_grants_user; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_device_grants_user ON registry.device_grants USING btree (user_id);


--
-- Name: idx_eid_flows_expiry; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_eid_flows_expiry ON registry.eid_flows USING btree (expires_at);


--
-- Name: idx_eid_rp_pending_expiry; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_eid_rp_pending_expiry ON registry.eid_rp_pending USING btree (expires_at);


--
-- Name: idx_eid_sign_state_expiry; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_eid_sign_state_expiry ON registry.eid_sign_state USING btree (expires_at);


--
-- Name: idx_feature_flag_overrides_tenant; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_feature_flag_overrides_tenant ON registry.feature_flag_overrides USING btree (tenant_id);


--
-- Name: idx_identity_binding_expiry; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_identity_binding_expiry ON registry.identity_binding_sessions USING btree (expires_at);


--
-- Name: idx_login_challenges_expiry; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_login_challenges_expiry ON registry.login_challenges USING btree (expires_at);


--
-- Name: idx_login_challenges_user; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_login_challenges_user ON registry.login_challenges USING btree (user_id);


--
-- Name: idx_notifications_mail_pending; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_notifications_mail_pending ON registry.notifications USING btree (created_at) WHERE ((email_state)::text = 'pending'::text);


--
-- Name: idx_notifications_person; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_notifications_person ON registry.notifications USING btree (user_id, created_at DESC, id DESC);


--
-- Name: idx_notifications_push_pending; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_notifications_push_pending ON registry.notifications USING btree (created_at) WHERE ((push_state)::text = 'pending'::text);


--
-- Name: idx_notifications_sender; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_notifications_sender ON registry.notifications USING btree (sender_tenant_id);


--
-- Name: idx_notifications_unread; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_notifications_unread ON registry.notifications USING btree (user_id) WHERE (read_at IS NULL);


--
-- Name: idx_oauth2_signing_keys_one_active; Type: INDEX; Schema: registry; Owner: -
--

CREATE UNIQUE INDEX idx_oauth2_signing_keys_one_active ON registry.oauth2_signing_keys USING btree (active) WHERE active;


--
-- Name: idx_operator_impersonations_tenant; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_operator_impersonations_tenant ON registry.operator_impersonations USING btree (tenant_id, created_at DESC);


--
-- Name: idx_operator_impersonations_user; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_operator_impersonations_user ON registry.operator_impersonations USING btree (user_id);


--
-- Name: idx_passkey_ceremonies_expiry; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_passkey_ceremonies_expiry ON registry.passkey_ceremonies USING btree (expires_at);


--
-- Name: idx_passkey_ceremonies_user; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_passkey_ceremonies_user ON registry.passkey_ceremonies USING btree (user_id);


--
-- Name: idx_person_items_person; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_person_items_person ON registry.person_items USING btree (user_id, updated_at DESC);


--
-- Name: idx_person_items_provider_tenant; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_person_items_provider_tenant ON registry.person_items USING btree (provider_tenant_id);


--
-- Name: idx_rp_applications_person; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_rp_applications_person ON registry.rp_applications USING btree (user_id, created_at DESC);


--
-- Name: idx_rp_applications_queue; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_rp_applications_queue ON registry.rp_applications USING btree (status, created_at DESC);


--
-- Name: idx_service_directory_code; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_service_directory_code ON registry.service_directory USING btree (code);


--
-- Name: idx_service_directory_published_by; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_service_directory_published_by ON registry.service_directory USING btree (published_by);


--
-- Name: idx_store_app_versions_app; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_store_app_versions_app ON registry.store_app_versions USING btree (app_id);


--
-- Name: idx_store_app_versions_chronicle; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_store_app_versions_chronicle ON registry.store_app_versions USING btree (app_id, published_at DESC) WHERE ((status)::text = 'published'::text);


--
-- Name: idx_store_app_versions_status; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_store_app_versions_status ON registry.store_app_versions USING btree (status);


--
-- Name: idx_tenants_deletion_scheduled; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_tenants_deletion_scheduled ON registry.tenants USING btree (deletion_scheduled_at) WHERE (deletion_scheduled_at IS NOT NULL);


--
-- Name: idx_tenants_founded_by; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_tenants_founded_by ON registry.tenants USING btree (founded_by);


--
-- Name: idx_usage_events_metric_day; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_usage_events_metric_day ON registry.usage_events USING btree (metric, day DESC);


--
-- Name: idx_user_eid_identities_etsi; Type: INDEX; Schema: registry; Owner: -
--

CREATE UNIQUE INDEX idx_user_eid_identities_etsi ON registry.user_eid_identities USING btree (person_etsi);


--
-- Name: idx_user_passkeys_user; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_user_passkeys_user ON registry.user_passkeys USING btree (user_id);


--
-- Name: idx_user_sso_identities_user; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_user_sso_identities_user ON registry.user_sso_identities USING btree (user_id);


--
-- Name: idx_users_created_id; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_users_created_id ON registry.users USING btree (created_at DESC, id DESC);


--
-- Name: idx_users_email_trgm; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_users_email_trgm ON registry.users USING gin (email public.gin_trgm_ops);


--
-- Name: idx_users_ge_id; Type: INDEX; Schema: registry; Owner: -
--

CREATE UNIQUE INDEX idx_users_ge_id ON registry.users USING btree (ge_id) WHERE (ge_id IS NOT NULL);


--
-- Name: idx_users_locked_until; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_users_locked_until ON registry.users USING btree (locked_until) WHERE (locked_until IS NOT NULL);


--
-- Name: idx_users_name_trgm; Type: INDEX; Schema: registry; Owner: -
--

CREATE INDEX idx_users_name_trgm ON registry.users USING gin (name public.gin_trgm_ops);


--
-- Name: tenants_one_home_per_person; Type: INDEX; Schema: registry; Owner: -
--

CREATE UNIQUE INDEX tenants_one_home_per_person ON registry.tenants USING btree (owner_user_id) WHERE ((kind)::text = 'personal'::text);


--
-- Name: tenants_one_sandbox_per_person; Type: INDEX; Schema: registry; Owner: -
--

CREATE UNIQUE INDEX tenants_one_sandbox_per_person ON registry.tenants USING btree (founded_by) WHERE sandbox;


--
-- Name: users_email_lower_key; Type: INDEX; Schema: registry; Owner: -
--

CREATE UNIQUE INDEX users_email_lower_key ON registry.users USING btree (lower((email)::text));


--
-- Name: users_username_key; Type: INDEX; Schema: registry; Owner: -
--

CREATE UNIQUE INDEX users_username_key ON registry.users USING btree (username) WHERE (username IS NOT NULL);


--
-- Name: ai_prompts_one_shared_per_key; Type: INDEX; Schema: workspace; Owner: -
--

CREATE UNIQUE INDEX ai_prompts_one_shared_per_key ON workspace.ai_prompts USING btree (prompt_key) WHERE (tenant_id IS NULL);


--
-- Name: idx_access_change_events_actor_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_access_change_events_actor_user ON workspace.access_change_events USING btree (actor_user_id);


--
-- Name: idx_access_events_tenant_created; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_access_events_tenant_created ON workspace.access_change_events USING btree (tenant_id, created_at DESC);


--
-- Name: idx_ai_knowledge_search; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_ai_knowledge_search ON workspace.ai_knowledge USING gin (to_tsvector('simple'::regconfig, (((title)::text || ' '::text) || (content)::text)));


--
-- Name: idx_ai_knowledge_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_ai_knowledge_tenant ON workspace.ai_knowledge USING btree (tenant_id);


--
-- Name: idx_app_installations_app; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_app_installations_app ON workspace.app_installations USING btree (app_id);


--
-- Name: idx_app_installations_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_app_installations_tenant ON workspace.app_installations USING btree (tenant_id);


--
-- Name: idx_audit_events_action_time; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_audit_events_action_time ON workspace.audit_events USING btree (action, created_at DESC);


--
-- Name: idx_audit_events_chain; Type: INDEX; Schema: workspace; Owner: -
--

CREATE UNIQUE INDEX idx_audit_events_chain ON workspace.audit_events USING btree (tenant_id, chain_seq) NULLS NOT DISTINCT WHERE (chain_seq IS NOT NULL);


--
-- Name: idx_audit_events_tenant_time; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_audit_events_tenant_time ON workspace.audit_events USING btree (tenant_id, created_at DESC);


--
-- Name: idx_audit_events_user_time; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_audit_events_user_time ON workspace.audit_events USING btree (user_id, created_at DESC);


--
-- Name: idx_email_verifications_pending_expiry; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_email_verifications_pending_expiry ON workspace.email_verifications USING btree (expires_at) WHERE ((status)::text = 'PENDING'::text);


--
-- Name: idx_email_verifications_recipient; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_email_verifications_recipient ON workspace.email_verifications USING btree (tenant_id, email, created_at DESC);


--
-- Name: idx_email_verifications_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_email_verifications_tenant ON workspace.email_verifications USING btree (tenant_id, created_at DESC);


--
-- Name: idx_esign_batch_items_batch; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_batch_items_batch ON workspace.esign_batch_items USING btree (batch_id, "position");


--
-- Name: idx_esign_batch_items_document; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_batch_items_document ON workspace.esign_batch_items USING btree (document_id);


--
-- Name: idx_esign_batch_items_session; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_batch_items_session ON workspace.esign_batch_items USING btree (session_id);


--
-- Name: idx_esign_batches_created_by; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_batches_created_by ON workspace.esign_batches USING btree (created_by);


--
-- Name: idx_esign_batches_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_batches_tenant ON workspace.esign_batches USING btree (tenant_id, created_at DESC);


--
-- Name: idx_esign_documents_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_documents_tenant ON workspace.esign_documents USING btree (tenant_id);


--
-- Name: idx_esign_documents_tenant_live; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_documents_tenant_live ON workspace.esign_documents USING btree (tenant_id, created_at DESC) WHERE (deleted_at IS NULL);


--
-- Name: idx_esign_documents_uploaded_by; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_documents_uploaded_by ON workspace.esign_documents USING btree (uploaded_by);


--
-- Name: idx_esign_settings_updated_by; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_settings_updated_by ON workspace.esign_settings USING btree (updated_by);


--
-- Name: idx_esign_sign_sessions_document; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_sign_sessions_document ON workspace.esign_sign_sessions USING btree (document_id);


--
-- Name: idx_esign_sign_sessions_pending; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_sign_sessions_pending ON workspace.esign_sign_sessions USING btree (expires_at) WHERE ((state)::text = 'pending'::text);


--
-- Name: idx_esign_sign_sessions_signer_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_sign_sessions_signer_user ON workspace.esign_sign_sessions USING btree (signer_user_id);


--
-- Name: idx_esign_sign_sessions_stamping; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_sign_sessions_stamping ON workspace.esign_sign_sessions USING btree (expires_at) WHERE ((state)::text = 'stamping'::text);


--
-- Name: idx_esign_sign_sessions_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_sign_sessions_tenant ON workspace.esign_sign_sessions USING btree (tenant_id, created_at DESC);


--
-- Name: idx_esign_signature_logs_actor_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_signature_logs_actor_user ON workspace.esign_signature_logs USING btree (actor_user_id);


--
-- Name: idx_esign_signature_logs_document; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_signature_logs_document ON workspace.esign_signature_logs USING btree (document_id) WHERE (document_id IS NOT NULL);


--
-- Name: idx_esign_signature_logs_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_signature_logs_tenant ON workspace.esign_signature_logs USING btree (tenant_id);


--
-- Name: idx_esign_signature_logs_tenant_time; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_esign_signature_logs_tenant_time ON workspace.esign_signature_logs USING btree (tenant_id, created_at DESC);


--
-- Name: idx_files_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_files_tenant ON workspace.files USING btree (tenant_id, created_at DESC);


--
-- Name: idx_installation_events_installation; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_installation_events_installation ON workspace.installation_events USING btree (installation_id);


--
-- Name: idx_integration_deliveries_created; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_integration_deliveries_created ON workspace.integration_deliveries USING btree (created_at);


--
-- Name: idx_integration_deliveries_integration; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_integration_deliveries_integration ON workspace.integration_deliveries USING btree (tenant_id, integration_id);


--
-- Name: idx_integration_deliveries_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_integration_deliveries_tenant ON workspace.integration_deliveries USING btree (tenant_id, created_at DESC);


--
-- Name: idx_integration_oauth_states_expiry; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_integration_oauth_states_expiry ON workspace.integration_oauth_states USING btree (expires_at);


--
-- Name: idx_integration_oauth_states_integration; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_integration_oauth_states_integration ON workspace.integration_oauth_states USING btree (tenant_id, integration_id);


--
-- Name: idx_integration_oauth_states_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_integration_oauth_states_user ON workspace.integration_oauth_states USING btree (user_id);


--
-- Name: idx_integrations_dispatch; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_integrations_dispatch ON workspace.integrations USING btree (tenant_id) WHERE (((provider)::text = 'webhook'::text) AND ((status)::text = 'ACTIVE'::text));


--
-- Name: idx_integrations_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_integrations_tenant ON workspace.integrations USING btree (tenant_id, provider);


--
-- Name: idx_join_requests_decided_by; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_join_requests_decided_by ON workspace.join_requests USING btree (decided_by);


--
-- Name: idx_join_requests_queue; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_join_requests_queue ON workspace.join_requests USING btree (tenant_id, created_at DESC) WHERE ((status)::text = 'PENDING'::text);


--
-- Name: idx_join_requests_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_join_requests_user ON workspace.join_requests USING btree (user_id);


--
-- Name: idx_membership_roles_role; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_membership_roles_role ON workspace.membership_roles USING btree (role_id);


--
-- Name: idx_memberships_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_memberships_tenant ON workspace.memberships USING btree (tenant_id);


--
-- Name: idx_memberships_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_memberships_user ON workspace.memberships USING btree (user_id);


--
-- Name: idx_oauth2_access_tokens_client; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_access_tokens_client ON workspace.oauth2_access_tokens USING btree (client_id);


--
-- Name: idx_oauth2_authorization_codes_client; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_authorization_codes_client ON workspace.oauth2_authorization_codes USING btree (client_id);


--
-- Name: idx_oauth2_authorization_codes_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_authorization_codes_tenant ON workspace.oauth2_authorization_codes USING btree (tenant_id);


--
-- Name: idx_oauth2_authorization_codes_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_authorization_codes_user ON workspace.oauth2_authorization_codes USING btree (user_id);


--
-- Name: idx_oauth2_clients_created_by; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_clients_created_by ON workspace.oauth2_clients USING btree (created_by);


--
-- Name: idx_oauth2_clients_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_clients_tenant ON workspace.oauth2_clients USING btree (tenant_id, created_at DESC);


--
-- Name: idx_oauth2_codes_expiry; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_codes_expiry ON workspace.oauth2_authorization_codes USING btree (expires_at);


--
-- Name: idx_oauth2_consents_client; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_consents_client ON workspace.oauth2_consents USING btree (client_id);


--
-- Name: idx_oauth2_consents_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_consents_tenant ON workspace.oauth2_consents USING btree (tenant_id);


--
-- Name: idx_oauth2_consents_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_consents_user ON workspace.oauth2_consents USING btree (user_id, client_id);


--
-- Name: idx_oauth2_tokens_auth_code; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_tokens_auth_code ON workspace.oauth2_tokens USING btree (auth_code_hash) WHERE (auth_code_hash IS NOT NULL);


--
-- Name: idx_oauth2_tokens_client; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_tokens_client ON workspace.oauth2_tokens USING btree (client_id, created_at DESC);


--
-- Name: idx_oauth2_tokens_expires; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_tokens_expires ON workspace.oauth2_access_tokens USING btree (expires_at);


--
-- Name: idx_oauth2_tokens_expiry; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_tokens_expiry ON workspace.oauth2_tokens USING btree (expires_at) WHERE (revoked_at IS NULL);


--
-- Name: idx_oauth2_tokens_parent; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_tokens_parent ON workspace.oauth2_tokens USING btree (parent_id);


--
-- Name: idx_oauth2_tokens_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_tokens_tenant ON workspace.oauth2_tokens USING btree (tenant_id);


--
-- Name: idx_oauth2_tokens_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_oauth2_tokens_user ON workspace.oauth2_tokens USING btree (user_id);


--
-- Name: idx_push_tokens_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_push_tokens_tenant ON workspace.push_tokens USING btree (tenant_id);


--
-- Name: idx_push_tokens_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_push_tokens_user ON workspace.push_tokens USING btree (user_id);


--
-- Name: idx_report_grants_accepted_by; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_report_grants_accepted_by ON workspace.report_grants USING btree (accepted_by);


--
-- Name: idx_report_grants_created_by; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_report_grants_created_by ON workspace.report_grants USING btree (created_by);


--
-- Name: idx_report_grants_grantee; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_report_grants_grantee ON workspace.report_grants USING btree (grantee_tenant_id, report_key) WHERE (revoked_at IS NULL);


--
-- Name: idx_report_grants_grantor; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_report_grants_grantor ON workspace.report_grants USING btree (grantor_tenant_id) WHERE (revoked_at IS NULL);


--
-- Name: idx_report_grants_live; Type: INDEX; Schema: workspace; Owner: -
--

CREATE UNIQUE INDEX idx_report_grants_live ON workspace.report_grants USING btree (grantor_tenant_id, grantee_tenant_id, report_key) WHERE (revoked_at IS NULL);


--
-- Name: idx_report_schedules_active; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_report_schedules_active ON workspace.report_schedules USING btree (active, last_run_at) WHERE active;


--
-- Name: idx_report_schedules_created_by; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_report_schedules_created_by ON workspace.report_schedules USING btree (created_by);


--
-- Name: idx_report_schedules_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_report_schedules_tenant ON workspace.report_schedules USING btree (tenant_id, report_key);


--
-- Name: idx_role_permissions_permission; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_role_permissions_permission ON workspace.role_permissions USING btree (permission_id);


--
-- Name: idx_roles_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_roles_tenant ON workspace.roles USING btree (tenant_id);


--
-- Name: idx_sessions_expires; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_sessions_expires ON workspace.sessions USING btree (expires_at);


--
-- Name: idx_sessions_last_seen; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_sessions_last_seen ON workspace.sessions USING btree (last_seen_at) WHERE (revoked_at IS NULL);


--
-- Name: idx_sessions_tenant; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_sessions_tenant ON workspace.sessions USING btree (tenant_id);


--
-- Name: idx_sessions_user; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_sessions_user ON workspace.sessions USING btree (user_id);


--
-- Name: idx_tenant_profiles_parent; Type: INDEX; Schema: workspace; Owner: -
--

CREATE INDEX idx_tenant_profiles_parent ON workspace.tenant_profiles USING btree (parent_tenant_id) WHERE (parent_tenant_id IS NOT NULL);


--
-- Name: join_requests_one_open_per_pair; Type: INDEX; Schema: workspace; Owner: -
--

CREATE UNIQUE INDEX join_requests_one_open_per_pair ON workspace.join_requests USING btree (tenant_id, user_id) WHERE ((status)::text = 'PENDING'::text);


--
-- Name: operator_audit operator_audit_append_only; Type: TRIGGER; Schema: operator; Owner: -
--

CREATE TRIGGER operator_audit_append_only BEFORE DELETE OR UPDATE ON operator.operator_audit FOR EACH ROW EXECUTE FUNCTION public.operator_audit_is_append_only();


--
-- Name: users leaving_ends_the_device_grants; Type: TRIGGER; Schema: registry; Owner: -
--

CREATE TRIGGER leaving_ends_the_device_grants AFTER UPDATE OF deletion_scheduled_at ON registry.users FOR EACH ROW WHEN (((new.deletion_scheduled_at IS NOT NULL) AND (old.deletion_scheduled_at IS NULL))) EXECUTE FUNCTION registry.leaving_ends_the_device_grants();


--
-- Name: tenants sandbox_stays_a_sandbox; Type: TRIGGER; Schema: registry; Owner: -
--

CREATE TRIGGER sandbox_stays_a_sandbox BEFORE UPDATE OF sandbox ON registry.tenants FOR EACH ROW EXECUTE FUNCTION registry.sandbox_stays_a_sandbox();


--
-- Name: tenants tenant_access_role_seed; Type: TRIGGER; Schema: registry; Owner: -
--

CREATE TRIGGER tenant_access_role_seed AFTER INSERT ON registry.tenants FOR EACH ROW EXECUTE FUNCTION public.seed_tenant_access_roles();


--
-- Name: tenants tenants_create_profile; Type: TRIGGER; Schema: registry; Owner: -
--

CREATE TRIGGER tenants_create_profile AFTER INSERT ON registry.tenants FOR EACH ROW EXECUTE FUNCTION public.create_tenant_profile();


--
-- Name: audit_events audit_events_append_only; Type: TRIGGER; Schema: workspace; Owner: -
--

CREATE TRIGGER audit_events_append_only BEFORE DELETE OR UPDATE ON workspace.audit_events FOR EACH ROW EXECUTE FUNCTION workspace.audit_events_is_append_only();


--
-- Name: audit_events audit_events_chain; Type: TRIGGER; Schema: workspace; Owner: -
--

CREATE TRIGGER audit_events_chain BEFORE INSERT ON workspace.audit_events FOR EACH ROW EXECUTE FUNCTION workspace.audit_events_chain();


--
-- Name: files files_append_only; Type: TRIGGER; Schema: workspace; Owner: -
--

CREATE TRIGGER files_append_only BEFORE DELETE OR UPDATE ON workspace.files FOR EACH ROW EXECUTE FUNCTION workspace.files_are_append_only();


--
-- Name: memberships membership_default_role; Type: TRIGGER; Schema: workspace; Owner: -
--

CREATE TRIGGER membership_default_role AFTER INSERT ON workspace.memberships FOR EACH ROW EXECUTE FUNCTION public.assign_default_membership_role();


--
-- Name: membership_roles membership_role_tenant_guard; Type: TRIGGER; Schema: workspace; Owner: -
--

CREATE TRIGGER membership_role_tenant_guard BEFORE INSERT OR UPDATE ON workspace.membership_roles FOR EACH ROW EXECUTE FUNCTION public.enforce_membership_role_tenant();


--
-- Name: tenant_profiles sandbox_has_no_legal_identity; Type: TRIGGER; Schema: workspace; Owner: -
--

CREATE TRIGGER sandbox_has_no_legal_identity BEFORE INSERT OR UPDATE OF legal_name, registration_number, tax_number ON workspace.tenant_profiles FOR EACH ROW EXECUTE FUNCTION workspace.sandbox_has_no_legal_identity();


--
-- Name: sessions sign_in_keeps_the_account; Type: TRIGGER; Schema: workspace; Owner: -
--

CREATE TRIGGER sign_in_keeps_the_account AFTER INSERT ON workspace.sessions FOR EACH ROW EXECUTE FUNCTION registry.sign_in_keeps_the_account();


--
-- Name: operator_sessions operator_sessions_operator_id_fkey; Type: FK CONSTRAINT; Schema: operator; Owner: -
--

ALTER TABLE ONLY operator.operator_sessions
    ADD CONSTRAINT operator_sessions_operator_id_fkey FOREIGN KEY (operator_id) REFERENCES operator.operator_accounts(id) ON DELETE CASCADE;


--
-- Name: announcements announcements_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.announcements
    ADD CONSTRAINT announcements_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: app_dependencies app_dependencies_app_version_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.app_dependencies
    ADD CONSTRAINT app_dependencies_app_version_id_fkey FOREIGN KEY (app_version_id) REFERENCES registry.app_versions(id) ON DELETE CASCADE;


--
-- Name: app_versions app_versions_app_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.app_versions
    ADD CONSTRAINT app_versions_app_id_fkey FOREIGN KEY (app_id) REFERENCES registry.apps(id) ON DELETE CASCADE;


--
-- Name: credential_grants credential_grants_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.credential_grants
    ADD CONSTRAINT credential_grants_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: credential_grants credential_grants_verification_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.credential_grants
    ADD CONSTRAINT credential_grants_verification_id_fkey FOREIGN KEY (verification_id) REFERENCES workspace.email_verifications(id) ON DELETE SET NULL;


--
-- Name: device_grants device_grants_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.device_grants
    ADD CONSTRAINT device_grants_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: feature_flag_overrides feature_flag_overrides_flag_key_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.feature_flag_overrides
    ADD CONSTRAINT feature_flag_overrides_flag_key_fkey FOREIGN KEY (flag_key) REFERENCES registry.feature_flags(key) ON DELETE CASCADE;


--
-- Name: feature_flag_overrides feature_flag_overrides_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.feature_flag_overrides
    ADD CONSTRAINT feature_flag_overrides_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: login_challenges login_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.login_challenges
    ADD CONSTRAINT login_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: notification_email_mutes notification_email_mutes_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.notification_email_mutes
    ADD CONSTRAINT notification_email_mutes_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_sender_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.notifications
    ADD CONSTRAINT notifications_sender_tenant_id_fkey FOREIGN KEY (sender_tenant_id) REFERENCES registry.tenants(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: operator_impersonations operator_impersonations_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.operator_impersonations
    ADD CONSTRAINT operator_impersonations_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: operator_impersonations operator_impersonations_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.operator_impersonations
    ADD CONSTRAINT operator_impersonations_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: passkey_ceremonies passkey_ceremonies_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.passkey_ceremonies
    ADD CONSTRAINT passkey_ceremonies_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: person_items person_items_provider_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.person_items
    ADD CONSTRAINT person_items_provider_tenant_id_fkey FOREIGN KEY (provider_tenant_id) REFERENCES registry.tenants(id) ON DELETE SET NULL;


--
-- Name: person_items person_items_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.person_items
    ADD CONSTRAINT person_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: rp_applications rp_applications_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.rp_applications
    ADD CONSTRAINT rp_applications_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: service_directory service_directory_published_by_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.service_directory
    ADD CONSTRAINT service_directory_published_by_fkey FOREIGN KEY (published_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: service_directory service_directory_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.service_directory
    ADD CONSTRAINT service_directory_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: tenant_app_access tenant_app_access_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.tenant_app_access
    ADD CONSTRAINT tenant_app_access_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: tenant_quotas tenant_quotas_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.tenant_quotas
    ADD CONSTRAINT tenant_quotas_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: tenants tenants_founded_by_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.tenants
    ADD CONSTRAINT tenants_founded_by_fkey FOREIGN KEY (founded_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: tenants tenants_owner_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.tenants
    ADD CONSTRAINT tenants_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: usage_events usage_events_tenant_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.usage_events
    ADD CONSTRAINT usage_events_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: user_eid_identities user_eid_identities_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_eid_identities
    ADD CONSTRAINT user_eid_identities_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: user_passkeys user_passkeys_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_passkeys
    ADD CONSTRAINT user_passkeys_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: user_recovery_codes user_recovery_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_recovery_codes
    ADD CONSTRAINT user_recovery_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: user_sso_identities user_sso_identities_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_sso_identities
    ADD CONSTRAINT user_sso_identities_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: user_totp user_totp_user_id_fkey; Type: FK CONSTRAINT; Schema: registry; Owner: -
--

ALTER TABLE ONLY registry.user_totp
    ADD CONSTRAINT user_totp_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: access_change_events access_change_events_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.access_change_events
    ADD CONSTRAINT access_change_events_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: access_change_events access_change_events_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.access_change_events
    ADD CONSTRAINT access_change_events_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: ai_knowledge ai_knowledge_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.ai_knowledge
    ADD CONSTRAINT ai_knowledge_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: ai_prompts ai_prompts_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.ai_prompts
    ADD CONSTRAINT ai_prompts_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: app_installations app_installations_app_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.app_installations
    ADD CONSTRAINT app_installations_app_id_fkey FOREIGN KEY (app_id) REFERENCES registry.apps(id) ON DELETE CASCADE;


--
-- Name: app_installations app_installations_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.app_installations
    ADD CONSTRAINT app_installations_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: audit_events audit_events_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.audit_events
    ADD CONSTRAINT audit_events_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: email_verifications email_verifications_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.email_verifications
    ADD CONSTRAINT email_verifications_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: esign_batch_items esign_batch_items_batch_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_batch_items
    ADD CONSTRAINT esign_batch_items_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES workspace.esign_batches(id) ON DELETE CASCADE;


--
-- Name: esign_batch_items esign_batch_items_document_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_batch_items
    ADD CONSTRAINT esign_batch_items_document_id_fkey FOREIGN KEY (document_id) REFERENCES workspace.esign_documents(id) ON DELETE CASCADE;


--
-- Name: esign_batch_items esign_batch_items_session_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_batch_items
    ADD CONSTRAINT esign_batch_items_session_id_fkey FOREIGN KEY (session_id) REFERENCES workspace.esign_sign_sessions(id) ON DELETE SET NULL;


--
-- Name: esign_batches esign_batches_created_by_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_batches
    ADD CONSTRAINT esign_batches_created_by_fkey FOREIGN KEY (created_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: esign_batches esign_batches_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_batches
    ADD CONSTRAINT esign_batches_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: esign_documents esign_documents_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_documents
    ADD CONSTRAINT esign_documents_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: esign_documents esign_documents_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_documents
    ADD CONSTRAINT esign_documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: esign_settings esign_settings_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_settings
    ADD CONSTRAINT esign_settings_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: esign_settings esign_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_settings
    ADD CONSTRAINT esign_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: esign_sign_sessions esign_sign_sessions_document_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_sign_sessions
    ADD CONSTRAINT esign_sign_sessions_document_id_fkey FOREIGN KEY (document_id) REFERENCES workspace.esign_documents(id) ON DELETE SET NULL;


--
-- Name: esign_sign_sessions esign_sign_sessions_signer_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_sign_sessions
    ADD CONSTRAINT esign_sign_sessions_signer_user_id_fkey FOREIGN KEY (signer_user_id) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: esign_sign_sessions esign_sign_sessions_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_sign_sessions
    ADD CONSTRAINT esign_sign_sessions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: esign_signature_logs esign_signature_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_signature_logs
    ADD CONSTRAINT esign_signature_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: esign_signature_logs esign_signature_logs_document_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_signature_logs
    ADD CONSTRAINT esign_signature_logs_document_id_fkey FOREIGN KEY (document_id) REFERENCES workspace.esign_documents(id) ON DELETE SET NULL;


--
-- Name: esign_signature_logs esign_signature_logs_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.esign_signature_logs
    ADD CONSTRAINT esign_signature_logs_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: files files_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.files
    ADD CONSTRAINT files_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: installation_events installation_events_installation_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.installation_events
    ADD CONSTRAINT installation_events_installation_id_fkey FOREIGN KEY (installation_id) REFERENCES workspace.app_installations(id) ON DELETE CASCADE;


--
-- Name: integration_deliveries integration_deliveries_tenant_id_integration_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integration_deliveries
    ADD CONSTRAINT integration_deliveries_tenant_id_integration_id_fkey FOREIGN KEY (tenant_id, integration_id) REFERENCES workspace.integrations(tenant_id, id) ON DELETE CASCADE;


--
-- Name: integration_oauth_states integration_oauth_states_tenant_id_integration_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integration_oauth_states
    ADD CONSTRAINT integration_oauth_states_tenant_id_integration_id_fkey FOREIGN KEY (tenant_id, integration_id) REFERENCES workspace.integrations(tenant_id, id) ON DELETE CASCADE;


--
-- Name: integration_oauth_states integration_oauth_states_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integration_oauth_states
    ADD CONSTRAINT integration_oauth_states_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: integrations integrations_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.integrations
    ADD CONSTRAINT integrations_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: join_requests join_requests_decided_by_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.join_requests
    ADD CONSTRAINT join_requests_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: join_requests join_requests_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.join_requests
    ADD CONSTRAINT join_requests_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: join_requests join_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.join_requests
    ADD CONSTRAINT join_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: membership_roles membership_roles_membership_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.membership_roles
    ADD CONSTRAINT membership_roles_membership_id_fkey FOREIGN KEY (membership_id) REFERENCES workspace.memberships(id) ON DELETE CASCADE;


--
-- Name: membership_roles membership_roles_role_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.membership_roles
    ADD CONSTRAINT membership_roles_role_id_fkey FOREIGN KEY (role_id) REFERENCES workspace.roles(id) ON DELETE CASCADE;


--
-- Name: memberships memberships_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.memberships
    ADD CONSTRAINT memberships_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: memberships memberships_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.memberships
    ADD CONSTRAINT memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: oauth2_access_tokens oauth2_access_tokens_client_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_access_tokens
    ADD CONSTRAINT oauth2_access_tokens_client_id_fkey FOREIGN KEY (client_id) REFERENCES workspace.oauth2_clients(client_id) ON DELETE CASCADE;


--
-- Name: oauth2_authorization_codes oauth2_authorization_codes_client_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_authorization_codes
    ADD CONSTRAINT oauth2_authorization_codes_client_id_fkey FOREIGN KEY (client_id) REFERENCES workspace.oauth2_clients(client_id) ON DELETE CASCADE;


--
-- Name: oauth2_authorization_codes oauth2_authorization_codes_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_authorization_codes
    ADD CONSTRAINT oauth2_authorization_codes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: oauth2_authorization_codes oauth2_authorization_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_authorization_codes
    ADD CONSTRAINT oauth2_authorization_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: oauth2_clients oauth2_clients_created_by_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_clients
    ADD CONSTRAINT oauth2_clients_created_by_fkey FOREIGN KEY (created_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: oauth2_clients oauth2_clients_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_clients
    ADD CONSTRAINT oauth2_clients_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: oauth2_consents oauth2_consents_client_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_consents
    ADD CONSTRAINT oauth2_consents_client_id_fkey FOREIGN KEY (client_id) REFERENCES workspace.oauth2_clients(client_id) ON DELETE CASCADE;


--
-- Name: oauth2_consents oauth2_consents_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_consents
    ADD CONSTRAINT oauth2_consents_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: oauth2_consents oauth2_consents_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_consents
    ADD CONSTRAINT oauth2_consents_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: oauth2_tokens oauth2_tokens_client_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_tokens
    ADD CONSTRAINT oauth2_tokens_client_id_fkey FOREIGN KEY (client_id) REFERENCES workspace.oauth2_clients(client_id) ON DELETE CASCADE;


--
-- Name: oauth2_tokens oauth2_tokens_parent_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_tokens
    ADD CONSTRAINT oauth2_tokens_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES workspace.oauth2_tokens(id) ON DELETE CASCADE;


--
-- Name: oauth2_tokens oauth2_tokens_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_tokens
    ADD CONSTRAINT oauth2_tokens_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: oauth2_tokens oauth2_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.oauth2_tokens
    ADD CONSTRAINT oauth2_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: push_tokens push_tokens_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.push_tokens
    ADD CONSTRAINT push_tokens_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: push_tokens push_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.push_tokens
    ADD CONSTRAINT push_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: report_grants report_grants_accepted_by_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.report_grants
    ADD CONSTRAINT report_grants_accepted_by_fkey FOREIGN KEY (accepted_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: report_grants report_grants_created_by_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.report_grants
    ADD CONSTRAINT report_grants_created_by_fkey FOREIGN KEY (created_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: report_grants report_grants_grantee_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.report_grants
    ADD CONSTRAINT report_grants_grantee_tenant_id_fkey FOREIGN KEY (grantee_tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: report_grants report_grants_grantor_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.report_grants
    ADD CONSTRAINT report_grants_grantor_tenant_id_fkey FOREIGN KEY (grantor_tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: report_schedules report_schedules_created_by_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.report_schedules
    ADD CONSTRAINT report_schedules_created_by_fkey FOREIGN KEY (created_by) REFERENCES registry.users(id) ON DELETE SET NULL;


--
-- Name: report_schedules report_schedules_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.report_schedules
    ADD CONSTRAINT report_schedules_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES registry.permissions(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES workspace.roles(id) ON DELETE CASCADE;


--
-- Name: roles roles_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.roles
    ADD CONSTRAINT roles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_membership_fk; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.sessions
    ADD CONSTRAINT sessions_membership_fk FOREIGN KEY (tenant_id, user_id) REFERENCES workspace.memberships(tenant_id, user_id) ON DELETE CASCADE;


--
-- Name: sessions sessions_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.sessions
    ADD CONSTRAINT sessions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.sessions
    ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES registry.users(id) ON DELETE CASCADE;


--
-- Name: tenant_profiles tenant_profiles_parent_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.tenant_profiles
    ADD CONSTRAINT tenant_profiles_parent_tenant_id_fkey FOREIGN KEY (parent_tenant_id) REFERENCES registry.tenants(id) ON DELETE SET NULL;


--
-- Name: tenant_profiles tenant_profiles_tenant_id_fkey; Type: FK CONSTRAINT; Schema: workspace; Owner: -
--

ALTER TABLE ONLY workspace.tenant_profiles
    ADD CONSTRAINT tenant_profiles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES registry.tenants(id) ON DELETE CASCADE;


--
-- Name: tenants an_organisation_is_changed_by_its_own; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY an_organisation_is_changed_by_its_own ON registry.tenants FOR UPDATE TO gerege_nexus_tenant USING ((id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid)) WITH CHECK ((id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: announcements; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.announcements ENABLE ROW LEVEL SECURITY;

--
-- Name: users console_invites_people; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY console_invites_people ON registry.users FOR INSERT TO gerege_nexus_operator WITH CHECK (true);


--
-- Name: user_eid_identities console_reads_eid_identities; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY console_reads_eid_identities ON registry.user_eid_identities FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: users console_reads_people; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY console_reads_people ON registry.users FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: user_sso_identities console_reads_sso_identities; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY console_reads_sso_identities ON registry.user_sso_identities FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: users console_unlocks_people; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY console_unlocks_people ON registry.users FOR UPDATE TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: service_directory directory_is_public; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY directory_is_public ON registry.service_directory FOR SELECT TO gerege_nexus_tenant USING (true);


--
-- Name: service_directory directory_is_public_to_the_console; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY directory_is_public_to_the_console ON registry.service_directory FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: service_directory directory_is_published_by_its_owner; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY directory_is_published_by_its_owner ON registry.service_directory FOR INSERT TO gerege_nexus_tenant WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: service_directory directory_is_renamed_by_its_owner; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY directory_is_renamed_by_its_owner ON registry.service_directory FOR UPDATE TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid)) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: service_directory directory_is_withdrawn_by_its_owner; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY directory_is_withdrawn_by_its_owner ON registry.service_directory FOR DELETE TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: feature_flag_overrides; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.feature_flag_overrides ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_email_mutes; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.notification_email_mutes ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: operator_impersonations; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.operator_impersonations ENABLE ROW LEVEL SECURITY;

--
-- Name: usage_events operator_read; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY operator_read ON registry.usage_events FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: announcements operator_write; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY operator_write ON registry.announcements TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: feature_flag_overrides operator_write; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY operator_write ON registry.feature_flag_overrides TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: operator_impersonations operator_write; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY operator_write ON registry.operator_impersonations TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: rp_applications operator_write; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY operator_write ON registry.rp_applications TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: tenant_app_access operator_write; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY operator_write ON registry.tenant_app_access TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: tenant_quotas operator_write; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY operator_write ON registry.tenant_quotas TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: tenants organisations_are_read_across; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY organisations_are_read_across ON registry.tenants FOR SELECT TO gerege_nexus_tenant USING (true);


--
-- Name: user_eid_identities person_deletes_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_deletes_self ON registry.user_eid_identities FOR DELETE TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: user_sso_identities person_deletes_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_deletes_self ON registry.user_sso_identities FOR DELETE TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: users person_deletes_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_deletes_self ON registry.users FOR DELETE TO gerege_nexus_tenant USING ((id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: user_eid_identities person_inserts_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_inserts_self ON registry.user_eid_identities FOR INSERT TO gerege_nexus_tenant WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: user_sso_identities person_inserts_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_inserts_self ON registry.user_sso_identities FOR INSERT TO gerege_nexus_tenant WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: users person_inserts_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_inserts_self ON registry.users FOR INSERT TO gerege_nexus_tenant WITH CHECK ((id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: notification_email_mutes person_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_isolation ON registry.notification_email_mutes TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)) WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: notifications person_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_isolation ON registry.notifications TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)) WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: person_items person_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_isolation ON registry.person_items TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)) WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: rp_applications person_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_isolation ON registry.rp_applications TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)) WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: user_eid_identities person_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_isolation ON registry.user_eid_identities FOR SELECT TO gerege_nexus_tenant USING (((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid) OR (EXISTS ( SELECT 1
   FROM workspace.memberships m
  WHERE (m.user_id = user_eid_identities.user_id)))));


--
-- Name: user_sso_identities person_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_isolation ON registry.user_sso_identities FOR SELECT TO gerege_nexus_tenant USING (((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid) OR (EXISTS ( SELECT 1
   FROM workspace.memberships m
  WHERE (m.user_id = user_sso_identities.user_id)))));


--
-- Name: users person_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_isolation ON registry.users FOR SELECT TO gerege_nexus_tenant USING (((id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid) OR (EXISTS ( SELECT 1
   FROM workspace.memberships m
  WHERE (m.user_id = users.id)))));


--
-- Name: person_items; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.person_items ENABLE ROW LEVEL SECURITY;

--
-- Name: user_eid_identities person_updates_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_updates_self ON registry.user_eid_identities FOR UPDATE TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)) WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: user_sso_identities person_updates_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_updates_self ON registry.user_sso_identities FOR UPDATE TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)) WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: users person_updates_self; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY person_updates_self ON registry.users FOR UPDATE TO gerege_nexus_tenant USING ((id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)) WITH CHECK ((id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: announcements platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.announcements TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: feature_flag_overrides platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.feature_flag_overrides TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: notification_email_mutes platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.notification_email_mutes TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: notifications platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.notifications TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: operator_impersonations platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.operator_impersonations TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: person_items platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.person_items TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: rp_applications platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.rp_applications TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: service_directory platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.service_directory TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: tenant_app_access platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.tenant_app_access TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: tenant_quotas platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.tenant_quotas TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: tenants platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.tenants TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: usage_events platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.usage_events TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: user_eid_identities platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.user_eid_identities TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: user_sso_identities platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.user_sso_identities TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: users platform_path; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY platform_path ON registry.users TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: rp_applications; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.rp_applications ENABLE ROW LEVEL SECURITY;

--
-- Name: service_directory; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.service_directory ENABLE ROW LEVEL SECURITY;

--
-- Name: tenant_app_access; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.tenant_app_access ENABLE ROW LEVEL SECURITY;

--
-- Name: announcements tenant_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY tenant_isolation ON registry.announcements FOR SELECT TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid)));


--
-- Name: feature_flag_overrides tenant_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY tenant_isolation ON registry.feature_flag_overrides FOR SELECT TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: operator_impersonations tenant_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY tenant_isolation ON registry.operator_impersonations FOR SELECT TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: tenant_app_access tenant_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY tenant_isolation ON registry.tenant_app_access FOR SELECT TO gerege_nexus_tenant USING ((tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))));


--
-- Name: tenant_quotas tenant_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY tenant_isolation ON registry.tenant_quotas FOR SELECT TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: usage_events tenant_isolation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY tenant_isolation ON registry.usage_events FOR SELECT TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: tenant_quotas; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.tenant_quotas ENABLE ROW LEVEL SECURITY;

--
-- Name: tenants; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.tenants ENABLE ROW LEVEL SECURITY;

--
-- Name: tenants the_console_sees_every_organisation; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY the_console_sees_every_organisation ON registry.tenants TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: tenants the_door_is_public; Type: POLICY; Schema: registry; Owner: -
--

CREATE POLICY the_door_is_public ON registry.tenants FOR SELECT TO gerege_nexus_public USING (((kind)::text = 'organisation'::text));


--
-- Name: usage_events; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.usage_events ENABLE ROW LEVEL SECURITY;

--
-- Name: user_eid_identities; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.user_eid_identities ENABLE ROW LEVEL SECURITY;

--
-- Name: user_sso_identities; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.user_sso_identities ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: registry; Owner: -
--

ALTER TABLE registry.users ENABLE ROW LEVEL SECURITY;

--
-- Name: access_change_events; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.access_change_events ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_knowledge; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.ai_knowledge ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_prompts; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.ai_prompts ENABLE ROW LEVEL SECURITY;

--
-- Name: app_installations; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.app_installations ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_events; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.audit_events ENABLE ROW LEVEL SECURITY;

--
-- Name: email_verifications; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.email_verifications ENABLE ROW LEVEL SECURITY;

--
-- Name: esign_batch_items; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.esign_batch_items ENABLE ROW LEVEL SECURITY;

--
-- Name: esign_batches; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.esign_batches ENABLE ROW LEVEL SECURITY;

--
-- Name: esign_documents; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.esign_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: esign_settings; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.esign_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: esign_sign_sessions; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.esign_sign_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: esign_signature_logs; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.esign_signature_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: files; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.files ENABLE ROW LEVEL SECURITY;

--
-- Name: installation_events; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.installation_events ENABLE ROW LEVEL SECURITY;

--
-- Name: integration_deliveries; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.integration_deliveries ENABLE ROW LEVEL SECURITY;

--
-- Name: integration_oauth_states; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.integration_oauth_states ENABLE ROW LEVEL SECURITY;

--
-- Name: integrations; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.integrations ENABLE ROW LEVEL SECURITY;

--
-- Name: join_requests; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.join_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: membership_roles; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.membership_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: memberships; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.memberships ENABLE ROW LEVEL SECURITY;

--
-- Name: oauth2_access_tokens; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.oauth2_access_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: oauth2_authorization_codes; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.oauth2_authorization_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: oauth2_clients; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.oauth2_clients ENABLE ROW LEVEL SECURITY;

--
-- Name: oauth2_consents; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.oauth2_consents ENABLE ROW LEVEL SECURITY;

--
-- Name: oauth2_tokens; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.oauth2_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: app_installations operator_read; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_read ON workspace.app_installations FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: audit_events operator_read; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_read ON workspace.audit_events FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: email_verifications operator_read; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_read ON workspace.email_verifications FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: memberships operator_read; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_read ON workspace.memberships FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: report_schedules operator_read; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_read ON workspace.report_schedules FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: roles operator_read; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_read ON workspace.roles FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: sessions operator_read; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_read ON workspace.sessions FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: tenant_profiles operator_read; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_read ON workspace.tenant_profiles FOR SELECT TO gerege_nexus_operator USING (true);


--
-- Name: ai_knowledge operator_shared; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_shared ON workspace.ai_knowledge TO gerege_nexus_operator USING ((tenant_id IS NULL)) WITH CHECK ((tenant_id IS NULL));


--
-- Name: ai_prompts operator_shared; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_shared ON workspace.ai_prompts TO gerege_nexus_operator USING ((tenant_id IS NULL)) WITH CHECK ((tenant_id IS NULL));


--
-- Name: audit_events operator_write; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_write ON workspace.audit_events FOR INSERT TO gerege_nexus_operator WITH CHECK (true);


--
-- Name: memberships operator_write; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_write ON workspace.memberships TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: roles operator_write; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_write ON workspace.roles TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: sessions operator_write; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_write ON workspace.sessions TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: tenant_profiles operator_write; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY operator_write ON workspace.tenant_profiles TO gerege_nexus_operator USING (true) WITH CHECK (true);


--
-- Name: esign_batch_items parent_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY parent_isolation ON workspace.esign_batch_items TO gerege_nexus_operator, gerege_nexus_tenant USING ((EXISTS ( SELECT 1
   FROM workspace.esign_batches p
  WHERE (p.id = esign_batch_items.batch_id)))) WITH CHECK ((EXISTS ( SELECT 1
   FROM workspace.esign_batches p
  WHERE (p.id = esign_batch_items.batch_id))));


--
-- Name: installation_events parent_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY parent_isolation ON workspace.installation_events TO gerege_nexus_operator, gerege_nexus_tenant USING ((EXISTS ( SELECT 1
   FROM workspace.app_installations p
  WHERE (p.id = installation_events.installation_id)))) WITH CHECK ((EXISTS ( SELECT 1
   FROM workspace.app_installations p
  WHERE (p.id = installation_events.installation_id))));


--
-- Name: membership_roles parent_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY parent_isolation ON workspace.membership_roles TO gerege_nexus_operator, gerege_nexus_tenant USING ((EXISTS ( SELECT 1
   FROM workspace.memberships p
  WHERE (p.id = membership_roles.membership_id)))) WITH CHECK ((EXISTS ( SELECT 1
   FROM workspace.memberships p
  WHERE (p.id = membership_roles.membership_id))));


--
-- Name: oauth2_access_tokens parent_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY parent_isolation ON workspace.oauth2_access_tokens TO gerege_nexus_operator, gerege_nexus_tenant USING ((EXISTS ( SELECT 1
   FROM workspace.oauth2_clients p
  WHERE ((p.client_id)::text = (oauth2_access_tokens.client_id)::text)))) WITH CHECK ((EXISTS ( SELECT 1
   FROM workspace.oauth2_clients p
  WHERE ((p.client_id)::text = (oauth2_access_tokens.client_id)::text))));


--
-- Name: role_permissions parent_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY parent_isolation ON workspace.role_permissions TO gerege_nexus_operator, gerege_nexus_tenant USING ((EXISTS ( SELECT 1
   FROM workspace.roles p
  WHERE (p.id = role_permissions.role_id)))) WITH CHECK ((EXISTS ( SELECT 1
   FROM workspace.roles p
  WHERE (p.id = role_permissions.role_id))));


--
-- Name: person_app_installations; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.person_app_installations ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_events person_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY person_isolation ON workspace.audit_events TO gerege_nexus_tenant USING (((tenant_id IS NULL) AND ((user_id)::text = NULLIF(current_setting('app.current_user'::text, true), ''::text)))) WITH CHECK (((tenant_id IS NULL) AND ((user_id)::text = NULLIF(current_setting('app.current_user'::text, true), ''::text))));


--
-- Name: person_app_installations person_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY person_isolation ON workspace.person_app_installations TO gerege_nexus_tenant USING ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)) WITH CHECK ((user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid));


--
-- Name: access_change_events platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.access_change_events TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: ai_knowledge platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.ai_knowledge TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: ai_prompts platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.ai_prompts TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: app_installations platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.app_installations TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: audit_events platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.audit_events TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: email_verifications platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.email_verifications TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: esign_batch_items platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.esign_batch_items TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: esign_batches platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.esign_batches TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: esign_documents platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.esign_documents TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: esign_settings platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.esign_settings TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: esign_sign_sessions platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.esign_sign_sessions TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: esign_signature_logs platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.esign_signature_logs TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: files platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.files TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: installation_events platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.installation_events TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: integration_deliveries platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.integration_deliveries TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: integration_oauth_states platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.integration_oauth_states TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: integrations platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.integrations TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: join_requests platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.join_requests TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: membership_roles platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.membership_roles TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: memberships platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.memberships TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: oauth2_access_tokens platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.oauth2_access_tokens TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: oauth2_authorization_codes platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.oauth2_authorization_codes TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: oauth2_clients platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.oauth2_clients TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: oauth2_consents platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.oauth2_consents TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: oauth2_tokens platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.oauth2_tokens TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: person_app_installations platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.person_app_installations TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: push_tokens platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.push_tokens TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: report_grants platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.report_grants TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: report_schedules platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.report_schedules TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: role_permissions platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.role_permissions TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: roles platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.roles TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: sessions platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.sessions TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: tenant_profiles platform_path; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY platform_path ON workspace.tenant_profiles TO gerege_nexus_api USING (true) WITH CHECK (true);


--
-- Name: push_tokens; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.push_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: report_grants report_grant_answer; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY report_grant_answer ON workspace.report_grants FOR UPDATE TO gerege_nexus_tenant USING (((grantor_tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid) OR (grantee_tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid))) WITH CHECK (((grantor_tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid) OR ((grantee_tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid) AND ((accepted_at IS NULL) OR (revoked_at IS NOT NULL)))));


--
-- Name: report_grants report_grant_request; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY report_grant_request ON workspace.report_grants FOR INSERT TO gerege_nexus_tenant WITH CHECK (((grantee_tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid) AND (accepted_at IS NULL) AND (accepted_by IS NULL) AND (revoked_at IS NULL)));


--
-- Name: report_grants; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.report_grants ENABLE ROW LEVEL SECURITY;

--
-- Name: report_schedules; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.report_schedules ENABLE ROW LEVEL SECURITY;

--
-- Name: role_permissions; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.role_permissions ENABLE ROW LEVEL SECURITY;

--
-- Name: roles; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.roles ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: access_change_events tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.access_change_events TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: ai_knowledge tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.ai_knowledge TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: ai_prompts tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.ai_prompts TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: app_installations tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.app_installations TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: audit_events tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.audit_events TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid)) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: email_verifications tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.email_verifications TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: esign_batches tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.esign_batches TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: esign_documents tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.esign_documents TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: esign_settings tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.esign_settings TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: esign_sign_sessions tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.esign_sign_sessions TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: esign_signature_logs tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.esign_signature_logs TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: files tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.files TO gerege_nexus_tenant USING ((tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid])))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: integration_deliveries tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.integration_deliveries TO gerege_nexus_tenant USING ((tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid])))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: integration_oauth_states tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.integration_oauth_states TO gerege_nexus_tenant USING ((tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid])))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: integrations tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.integrations TO gerege_nexus_tenant USING ((tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid])))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: join_requests tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.join_requests TO gerege_nexus_tenant USING ((tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid])))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: memberships tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.memberships TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: oauth2_authorization_codes tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.oauth2_authorization_codes TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: oauth2_clients tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.oauth2_clients TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: oauth2_consents tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.oauth2_consents TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: oauth2_tokens tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.oauth2_tokens TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: push_tokens tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.push_tokens TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid)) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: report_grants tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.report_grants FOR SELECT TO gerege_nexus_tenant USING (((grantor_tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid) OR (grantee_tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid)));


--
-- Name: report_schedules tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.report_schedules TO gerege_nexus_tenant USING ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid)) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: roles tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.roles TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: sessions tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.sessions TO gerege_nexus_tenant USING (
CASE
    WHEN (tenant_id IS NULL) THEN (user_id = (NULLIF(current_setting('app.current_user'::text, true), ''::text))::uuid)
    ELSE (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid])))
END);


--
-- Name: tenant_profiles tenant_isolation; Type: POLICY; Schema: workspace; Owner: -
--

CREATE POLICY tenant_isolation ON workspace.tenant_profiles TO gerege_nexus_tenant USING (((tenant_id IS NULL) OR (tenant_id = ANY (COALESCE((NULLIF(current_setting('app.allowed_tenants'::text, true), ''::text))::uuid[], ARRAY[(NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid]))))) WITH CHECK ((tenant_id = (NULLIF(current_setting('app.current_tenant'::text, true), ''::text))::uuid));


--
-- Name: tenant_profiles; Type: ROW SECURITY; Schema: workspace; Owner: -
--

ALTER TABLE workspace.tenant_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA dwh; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA dwh TO gerege_nexus_api;
GRANT USAGE ON SCHEMA dwh TO gerege_nexus_operator;
GRANT USAGE ON SCHEMA dwh TO gerege_nexus_dwh_reader;


--
-- Name: SCHEMA operator; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA operator TO gerege_nexus_operator;
GRANT USAGE ON SCHEMA operator TO gerege_nexus_api;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO monitoring;
GRANT USAGE ON SCHEMA public TO gerege_nexus_operator;
GRANT USAGE ON SCHEMA public TO gerege_nexus_tenant;
GRANT USAGE ON SCHEMA public TO gerege_nexus_api;


--
-- Name: SCHEMA registry; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA registry TO gerege_nexus_tenant;
GRANT USAGE ON SCHEMA registry TO gerege_nexus_operator;
GRANT USAGE ON SCHEMA registry TO gerege_nexus_api;
GRANT USAGE ON SCHEMA registry TO gerege_nexus_public;


--
-- Name: SCHEMA workspace; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA workspace TO gerege_nexus_tenant;
GRANT USAGE ON SCHEMA workspace TO gerege_nexus_operator;
GRANT USAGE ON SCHEMA workspace TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_in(cstring); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_in(cstring) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_out(public.gtrgm); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_out(public.gtrgm) TO gerege_nexus_api;


--
-- Name: FUNCTION assign_default_membership_role(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.assign_default_membership_role() TO gerege_nexus_api;


--
-- Name: FUNCTION create_tenant_profile(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.create_tenant_profile() TO gerege_nexus_api;


--
-- Name: FUNCTION enforce_membership_role_tenant(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.enforce_membership_role_tenant() TO gerege_nexus_api;


--
-- Name: FUNCTION gin_extract_query_trgm(text, internal, smallint, internal, internal, internal, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gin_extract_query_trgm(text, internal, smallint, internal, internal, internal, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gin_extract_value_trgm(text, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gin_extract_value_trgm(text, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gin_trgm_consistent(internal, smallint, text, integer, internal, internal, internal, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gin_trgm_consistent(internal, smallint, text, integer, internal, internal, internal, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gin_trgm_triconsistent(internal, smallint, text, integer, internal, internal, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gin_trgm_triconsistent(internal, smallint, text, integer, internal, internal, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gov_reject_published_workflow_change(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gov_reject_published_workflow_change() TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_compress(internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_compress(internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_consistent(internal, text, smallint, oid, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_consistent(internal, text, smallint, oid, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_decompress(internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_decompress(internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_distance(internal, text, smallint, oid, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_distance(internal, text, smallint, oid, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_options(internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_options(internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_penalty(internal, internal, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_penalty(internal, internal, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_picksplit(internal, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_picksplit(internal, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_same(public.gtrgm, public.gtrgm, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_same(public.gtrgm, public.gtrgm, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION gtrgm_union(internal, internal); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.gtrgm_union(internal, internal) TO gerege_nexus_api;


--
-- Name: FUNCTION operator_audit_is_append_only(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.operator_audit_is_append_only() TO gerege_nexus_api;


--
-- Name: FUNCTION seed_tenant_access_roles(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.seed_tenant_access_roles() TO gerege_nexus_api;


--
-- Name: FUNCTION set_limit(real); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.set_limit(real) TO gerege_nexus_api;


--
-- Name: FUNCTION show_limit(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.show_limit() TO gerege_nexus_api;


--
-- Name: FUNCTION show_trgm(text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.show_trgm(text) TO gerege_nexus_api;


--
-- Name: FUNCTION similarity(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.similarity(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION similarity_dist(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.similarity_dist(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION similarity_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.similarity_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION strict_word_similarity(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.strict_word_similarity(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION strict_word_similarity_commutator_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.strict_word_similarity_commutator_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION strict_word_similarity_dist_commutator_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.strict_word_similarity_dist_commutator_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION strict_word_similarity_dist_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.strict_word_similarity_dist_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION strict_word_similarity_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.strict_word_similarity_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION word_similarity(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.word_similarity(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION word_similarity_commutator_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.word_similarity_commutator_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION word_similarity_dist_commutator_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.word_similarity_dist_commutator_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION word_similarity_dist_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.word_similarity_dist_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION word_similarity_op(text, text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.word_similarity_op(text, text) TO gerege_nexus_api;


--
-- Name: FUNCTION answer_join_request(p_user_id uuid, p_request_id uuid, p_answers jsonb); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.answer_join_request(p_user_id uuid, p_request_id uuid, p_answers jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.answer_join_request(p_user_id uuid, p_request_id uuid, p_answers jsonb) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.answer_join_request(p_user_id uuid, p_request_id uuid, p_answers jsonb) TO gerege_nexus_tenant;


--
-- Name: FUNCTION cancel_organisation_deletion(p_user_id uuid, p_tenant_id uuid); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.cancel_organisation_deletion(p_user_id uuid, p_tenant_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.cancel_organisation_deletion(p_user_id uuid, p_tenant_id uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.cancel_organisation_deletion(p_user_id uuid, p_tenant_id uuid) TO gerege_nexus_tenant;


--
-- Name: FUNCTION eid_flow_check(p_session character varying, p_token_hash character varying); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.eid_flow_check(p_session character varying, p_token_hash character varying) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.eid_flow_check(p_session character varying, p_token_hash character varying) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.eid_flow_check(p_session character varying, p_token_hash character varying) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.eid_flow_check(p_session character varying, p_token_hash character varying) TO gerege_nexus_operator;


--
-- Name: FUNCTION eid_flow_consume(p_session character varying, p_token_hash character varying); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.eid_flow_consume(p_session character varying, p_token_hash character varying) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.eid_flow_consume(p_session character varying, p_token_hash character varying) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.eid_flow_consume(p_session character varying, p_token_hash character varying) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.eid_flow_consume(p_session character varying, p_token_hash character varying) TO gerege_nexus_operator;


--
-- Name: FUNCTION eid_flow_open(p_session character varying, p_token_hash character varying, p_expires timestamp with time zone); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.eid_flow_open(p_session character varying, p_token_hash character varying, p_expires timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.eid_flow_open(p_session character varying, p_token_hash character varying, p_expires timestamp with time zone) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.eid_flow_open(p_session character varying, p_token_hash character varying, p_expires timestamp with time zone) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.eid_flow_open(p_session character varying, p_token_hash character varying, p_expires timestamp with time zone) TO gerege_nexus_operator;


--
-- Name: FUNCTION eid_flow_reopen(p_session character varying, p_token_hash character varying); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.eid_flow_reopen(p_session character varying, p_token_hash character varying) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.eid_flow_reopen(p_session character varying, p_token_hash character varying) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.eid_flow_reopen(p_session character varying, p_token_hash character varying) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.eid_flow_reopen(p_session character varying, p_token_hash character varying) TO gerege_nexus_operator;


--
-- Name: FUNCTION eid_rp_pending_get(p_session character varying); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.eid_rp_pending_get(p_session character varying) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.eid_rp_pending_get(p_session character varying) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.eid_rp_pending_get(p_session character varying) TO gerege_nexus_operator;
GRANT ALL ON FUNCTION registry.eid_rp_pending_get(p_session character varying) TO gerege_nexus_api;


--
-- Name: FUNCTION eid_rp_pending_put(p_session character varying, p_record jsonb, p_expires timestamp with time zone); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.eid_rp_pending_put(p_session character varying, p_record jsonb, p_expires timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.eid_rp_pending_put(p_session character varying, p_record jsonb, p_expires timestamp with time zone) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.eid_rp_pending_put(p_session character varying, p_record jsonb, p_expires timestamp with time zone) TO gerege_nexus_operator;
GRANT ALL ON FUNCTION registry.eid_rp_pending_put(p_session character varying, p_record jsonb, p_expires timestamp with time zone) TO gerege_nexus_api;


--
-- Name: FUNCTION found_organisation(p_user_id uuid, p_slug text, p_name text, p_register text); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.found_organisation(p_user_id uuid, p_slug text, p_name text, p_register text) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.found_organisation(p_user_id uuid, p_slug text, p_name text, p_register text) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.found_organisation(p_user_id uuid, p_slug text, p_name text, p_register text) TO gerege_nexus_tenant;


--
-- Name: FUNCTION found_sandbox(p_user_id uuid, p_name text); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.found_sandbox(p_user_id uuid, p_name text) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.found_sandbox(p_user_id uuid, p_name text) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.found_sandbox(p_user_id uuid, p_name text) TO gerege_nexus_tenant;


--
-- Name: FUNCTION founded_organisations(p_user_id uuid); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.founded_organisations(p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.founded_organisations(p_user_id uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.founded_organisations(p_user_id uuid) TO gerege_nexus_tenant;


--
-- Name: FUNCTION join_request_askers(p_tenant uuid); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.join_request_askers(p_tenant uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.join_request_askers(p_tenant uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.join_request_askers(p_tenant uuid) TO gerege_nexus_tenant;


--
-- Name: FUNCTION leaving_ends_the_device_grants(); Type: ACL; Schema: registry; Owner: -
--

GRANT ALL ON FUNCTION registry.leaving_ends_the_device_grants() TO gerege_nexus_api;


--
-- Name: FUNCTION link_eid_identity(p_user uuid, p_civil_id character varying, p_reg_number character varying, p_person_etsi character varying, p_given_name character varying, p_surname character varying, p_claims jsonb); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.link_eid_identity(p_user uuid, p_civil_id character varying, p_reg_number character varying, p_person_etsi character varying, p_given_name character varying, p_surname character varying, p_claims jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.link_eid_identity(p_user uuid, p_civil_id character varying, p_reg_number character varying, p_person_etsi character varying, p_given_name character varying, p_surname character varying, p_claims jsonb) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.link_eid_identity(p_user uuid, p_civil_id character varying, p_reg_number character varying, p_person_etsi character varying, p_given_name character varying, p_surname character varying, p_claims jsonb) TO gerege_nexus_tenant;


--
-- Name: FUNCTION notify(p_user_id uuid, p_app_id text, p_key text, p_kind text, p_title jsonb, p_body jsonb, p_link text); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.notify(p_user_id uuid, p_app_id text, p_key text, p_kind text, p_title jsonb, p_body jsonb, p_link text) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.notify(p_user_id uuid, p_app_id text, p_key text, p_kind text, p_title jsonb, p_body jsonb, p_link text) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.notify(p_user_id uuid, p_app_id text, p_key text, p_kind text, p_title jsonb, p_body jsonb, p_link text) TO gerege_nexus_tenant;


--
-- Name: FUNCTION oauth2_signing_keys_public(); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.oauth2_signing_keys_public() FROM PUBLIC;
GRANT ALL ON FUNCTION registry.oauth2_signing_keys_public() TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.oauth2_signing_keys_public() TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.oauth2_signing_keys_public() TO gerege_nexus_operator;


--
-- Name: FUNCTION own_eid_identity(p_user uuid); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.own_eid_identity(p_user uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.own_eid_identity(p_user uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.own_eid_identity(p_user uuid) TO gerege_nexus_tenant;


--
-- Name: FUNCTION own_password(p_user uuid); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.own_password(p_user uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.own_password(p_user uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.own_password(p_user uuid) TO gerege_nexus_tenant;


--
-- Name: FUNCTION publish_person_item(p_user_id uuid, p_provider_tenant_id uuid, p_source_app text, p_source_ref text, p_code text, p_status text, p_answer text); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.publish_person_item(p_user_id uuid, p_provider_tenant_id uuid, p_source_app text, p_source_ref text, p_code text, p_status text, p_answer text) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.publish_person_item(p_user_id uuid, p_provider_tenant_id uuid, p_source_app text, p_source_ref text, p_code text, p_status text, p_answer text) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.publish_person_item(p_user_id uuid, p_provider_tenant_id uuid, p_source_app text, p_source_ref text, p_code text, p_status text, p_answer text) TO gerege_nexus_api;


--
-- Name: FUNCTION registered_organisations(p_user_id uuid, p_registers text[]); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.registered_organisations(p_user_id uuid, p_registers text[]) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.registered_organisations(p_user_id uuid, p_registers text[]) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.registered_organisations(p_user_id uuid, p_registers text[]) TO gerege_nexus_tenant;


--
-- Name: FUNCTION request_to_join(p_user_id uuid, p_slug text, p_message text); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.request_to_join(p_user_id uuid, p_slug text, p_message text) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.request_to_join(p_user_id uuid, p_slug text, p_message text) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION registry.request_to_join(p_user_id uuid, p_slug text, p_message text) TO gerege_nexus_api;


--
-- Name: FUNCTION sandbox_stays_a_sandbox(); Type: ACL; Schema: registry; Owner: -
--

GRANT ALL ON FUNCTION registry.sandbox_stays_a_sandbox() TO gerege_nexus_api;


--
-- Name: FUNCTION schedule_account_deletion(p_user_id uuid); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.schedule_account_deletion(p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.schedule_account_deletion(p_user_id uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.schedule_account_deletion(p_user_id uuid) TO gerege_nexus_tenant;


--
-- Name: FUNCTION schedule_organisation_deletion(p_user_id uuid, p_tenant_id uuid); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.schedule_organisation_deletion(p_user_id uuid, p_tenant_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION registry.schedule_organisation_deletion(p_user_id uuid, p_tenant_id uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION registry.schedule_organisation_deletion(p_user_id uuid, p_tenant_id uuid) TO gerege_nexus_tenant;


--
-- Name: FUNCTION sign_in_keeps_the_account(); Type: ACL; Schema: registry; Owner: -
--

REVOKE ALL ON FUNCTION registry.sign_in_keeps_the_account() FROM PUBLIC;
GRANT ALL ON FUNCTION registry.sign_in_keeps_the_account() TO gerege_nexus_api;


--
-- Name: FUNCTION audit_chain_verify(p_tenant uuid); Type: ACL; Schema: workspace; Owner: -
--

REVOKE ALL ON FUNCTION workspace.audit_chain_verify(p_tenant uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION workspace.audit_chain_verify(p_tenant uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION workspace.audit_chain_verify(p_tenant uuid) TO gerege_nexus_operator;


--
-- Name: FUNCTION audit_event_digest(p_prev bytea, p_id uuid, p_tenant uuid, p_user character varying, p_action character varying, p_resource character varying, p_details jsonb, p_created timestamp with time zone, p_seq bigint); Type: ACL; Schema: workspace; Owner: -
--

REVOKE ALL ON FUNCTION workspace.audit_event_digest(p_prev bytea, p_id uuid, p_tenant uuid, p_user character varying, p_action character varying, p_resource character varying, p_details jsonb, p_created timestamp with time zone, p_seq bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION workspace.audit_event_digest(p_prev bytea, p_id uuid, p_tenant uuid, p_user character varying, p_action character varying, p_resource character varying, p_details jsonb, p_created timestamp with time zone, p_seq bigint) TO gerege_nexus_api;


--
-- Name: FUNCTION audit_events_chain(); Type: ACL; Schema: workspace; Owner: -
--

REVOKE ALL ON FUNCTION workspace.audit_events_chain() FROM PUBLIC;
GRANT ALL ON FUNCTION workspace.audit_events_chain() TO gerege_nexus_api;


--
-- Name: FUNCTION audit_events_is_append_only(); Type: ACL; Schema: workspace; Owner: -
--

GRANT ALL ON FUNCTION workspace.audit_events_is_append_only() TO gerege_nexus_api;


--
-- Name: FUNCTION audit_events_tenant_exists(p_tenant uuid); Type: ACL; Schema: workspace; Owner: -
--

REVOKE ALL ON FUNCTION workspace.audit_events_tenant_exists(p_tenant uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION workspace.audit_events_tenant_exists(p_tenant uuid) TO gerege_nexus_api;
GRANT ALL ON FUNCTION workspace.audit_events_tenant_exists(p_tenant uuid) TO gerege_nexus_tenant;
GRANT ALL ON FUNCTION workspace.audit_events_tenant_exists(p_tenant uuid) TO gerege_nexus_operator;


--
-- Name: FUNCTION files_are_append_only(); Type: ACL; Schema: workspace; Owner: -
--

GRANT ALL ON FUNCTION workspace.files_are_append_only() TO gerege_nexus_api;


--
-- Name: FUNCTION register_push_token(p_tenant uuid, p_user uuid, p_provider text, p_token_hash text, p_ciphertext text, p_app_id text); Type: ACL; Schema: workspace; Owner: -
--

REVOKE ALL ON FUNCTION workspace.register_push_token(p_tenant uuid, p_user uuid, p_provider text, p_token_hash text, p_ciphertext text, p_app_id text) FROM PUBLIC;
GRANT ALL ON FUNCTION workspace.register_push_token(p_tenant uuid, p_user uuid, p_provider text, p_token_hash text, p_ciphertext text, p_app_id text) TO gerege_nexus_api;
GRANT ALL ON FUNCTION workspace.register_push_token(p_tenant uuid, p_user uuid, p_provider text, p_token_hash text, p_ciphertext text, p_app_id text) TO gerege_nexus_tenant;


--
-- Name: FUNCTION sandbox_has_no_legal_identity(); Type: ACL; Schema: workspace; Owner: -
--

GRANT ALL ON FUNCTION workspace.sandbox_has_no_legal_identity() TO gerege_nexus_api;


--
-- Name: TABLE dim_organisation; Type: ACL; Schema: dwh; Owner: -
--

GRANT SELECT,INSERT,DELETE ON TABLE dwh.dim_organisation TO gerege_nexus_api;
GRANT SELECT ON TABLE dwh.dim_organisation TO gerege_nexus_operator;
GRANT SELECT ON TABLE dwh.dim_organisation TO gerege_nexus_dwh_reader;


--
-- Name: TABLE fact_activity_daily; Type: ACL; Schema: dwh; Owner: -
--

GRANT SELECT,INSERT,DELETE ON TABLE dwh.fact_activity_daily TO gerege_nexus_api;
GRANT SELECT ON TABLE dwh.fact_activity_daily TO gerege_nexus_operator;
GRANT SELECT ON TABLE dwh.fact_activity_daily TO gerege_nexus_dwh_reader;


--
-- Name: TABLE fact_growth_daily; Type: ACL; Schema: dwh; Owner: -
--

GRANT SELECT,INSERT,DELETE ON TABLE dwh.fact_growth_daily TO gerege_nexus_api;
GRANT SELECT ON TABLE dwh.fact_growth_daily TO gerege_nexus_operator;
GRANT SELECT ON TABLE dwh.fact_growth_daily TO gerege_nexus_dwh_reader;


--
-- Name: TABLE fact_usage_daily; Type: ACL; Schema: dwh; Owner: -
--

GRANT SELECT,INSERT,DELETE ON TABLE dwh.fact_usage_daily TO gerege_nexus_api;
GRANT SELECT ON TABLE dwh.fact_usage_daily TO gerege_nexus_operator;
GRANT SELECT ON TABLE dwh.fact_usage_daily TO gerege_nexus_dwh_reader;


--
-- Name: TABLE loads; Type: ACL; Schema: dwh; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE dwh.loads TO gerege_nexus_api;
GRANT SELECT ON TABLE dwh.loads TO gerege_nexus_operator;
GRANT SELECT ON TABLE dwh.loads TO gerege_nexus_dwh_reader;


--
-- Name: TABLE console_apps; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.console_apps TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.console_apps TO gerege_nexus_api;


--
-- Name: TABLE module_jobs; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.module_jobs TO gerege_nexus_api;
GRANT SELECT ON TABLE operator.module_jobs TO gerege_nexus_operator;


--
-- Name: TABLE operator_accounts; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT,UPDATE ON TABLE operator.operator_accounts TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.operator_accounts TO gerege_nexus_api;


--
-- Name: TABLE operator_audit; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT ON TABLE operator.operator_audit TO gerege_nexus_operator;
GRANT SELECT,INSERT ON TABLE operator.operator_audit TO gerege_nexus_api;


--
-- Name: TABLE operator_sessions; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT,UPDATE ON TABLE operator.operator_sessions TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.operator_sessions TO gerege_nexus_api;


--
-- Name: TABLE packages; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.packages TO gerege_nexus_api;
GRANT SELECT ON TABLE operator.packages TO gerege_nexus_operator;


--
-- Name: COLUMN packages.approved_version; Type: ACL; Schema: operator; Owner: -
--

GRANT UPDATE(approved_version) ON TABLE operator.packages TO gerege_nexus_operator;


--
-- Name: COLUMN packages.failed_version; Type: ACL; Schema: operator; Owner: -
--

GRANT UPDATE(failed_version) ON TABLE operator.packages TO gerege_nexus_operator;


--
-- Name: TABLE platform_backups; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT ON TABLE operator.platform_backups TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.platform_backups TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.platform_backups TO gerege_nexus_api;


--
-- Name: TABLE platform_credentials; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.platform_credentials TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.platform_credentials TO gerege_nexus_api;


--
-- Name: TABLE platform_settings_history; Type: ACL; Schema: operator; Owner: -
--

GRANT SELECT,INSERT ON TABLE operator.platform_settings_history TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.platform_settings_history TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE operator.platform_settings_history TO gerege_nexus_api;


--
-- Name: TABLE announcements; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.announcements TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.announcements TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.announcements TO gerege_nexus_api;


--
-- Name: TABLE app_dependencies; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.app_dependencies TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.app_dependencies TO gerege_nexus_api;


--
-- Name: TABLE app_versions; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.app_versions TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.app_versions TO gerege_nexus_api;


--
-- Name: TABLE apps; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT ON TABLE registry.apps TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.apps TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.apps TO gerege_nexus_api;


--
-- Name: TABLE credential_grants; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT ON TABLE registry.credential_grants TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.credential_grants TO gerege_nexus_api;


--
-- Name: COLUMN credential_grants.redeemed_at; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(redeemed_at) ON TABLE registry.credential_grants TO gerege_nexus_operator;


--
-- Name: TABLE device_grants; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.device_grants TO gerege_nexus_api;


--
-- Name: TABLE eid_flows; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.eid_flows TO gerege_nexus_api;


--
-- Name: TABLE eid_rp_pending; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.eid_rp_pending TO gerege_nexus_api;


--
-- Name: TABLE eid_sign_state; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.eid_sign_state TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.eid_sign_state TO gerege_nexus_api;


--
-- Name: TABLE feature_flag_overrides; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.feature_flag_overrides TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.feature_flag_overrides TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.feature_flag_overrides TO gerege_nexus_api;


--
-- Name: TABLE feature_flags; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.feature_flags TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.feature_flags TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.feature_flags TO gerege_nexus_api;


--
-- Name: TABLE identity_binding_sessions; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.identity_binding_sessions TO gerege_nexus_api;


--
-- Name: TABLE login_challenges; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.login_challenges TO gerege_nexus_api;


--
-- Name: TABLE notification_email_mutes; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.notification_email_mutes TO gerege_nexus_api;
GRANT SELECT,INSERT,DELETE ON TABLE registry.notification_email_mutes TO gerege_nexus_tenant;


--
-- Name: TABLE notifications; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.notifications TO gerege_nexus_api;
GRANT SELECT ON TABLE registry.notifications TO gerege_nexus_tenant;


--
-- Name: COLUMN notifications.read_at; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(read_at) ON TABLE registry.notifications TO gerege_nexus_tenant;


--
-- Name: TABLE oauth2_signing_keys; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.oauth2_signing_keys TO gerege_nexus_api;


--
-- Name: TABLE operator_impersonations; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,UPDATE ON TABLE registry.operator_impersonations TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.operator_impersonations TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.operator_impersonations TO gerege_nexus_api;


--
-- Name: TABLE passkey_ceremonies; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.passkey_ceremonies TO gerege_nexus_api;


--
-- Name: TABLE permissions; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT ON TABLE registry.permissions TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.permissions TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.permissions TO gerege_nexus_api;


--
-- Name: TABLE person_items; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT ON TABLE registry.person_items TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.person_items TO gerege_nexus_api;


--
-- Name: TABLE platform_settings; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,UPDATE ON TABLE registry.platform_settings TO gerege_nexus_operator;
GRANT SELECT ON TABLE registry.platform_settings TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.platform_settings TO gerege_nexus_api;


--
-- Name: TABLE rp_applications; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.rp_applications TO gerege_nexus_api;
GRANT SELECT ON TABLE registry.rp_applications TO gerege_nexus_tenant;
GRANT SELECT ON TABLE registry.rp_applications TO gerege_nexus_operator;


--
-- Name: COLUMN rp_applications.user_id; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(user_id) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.org_name; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(org_name) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.org_register; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(org_register) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.contact_name; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(contact_name) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.contact_email; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(contact_email) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.contact_phone; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(contact_phone) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.website; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(website) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.purpose; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(purpose) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.callback_hosts; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(callback_hosts) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.cert_subject; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(cert_subject) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.note; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT(note) ON TABLE registry.rp_applications TO gerege_nexus_tenant;


--
-- Name: COLUMN rp_applications.status; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(status) ON TABLE registry.rp_applications TO gerege_nexus_operator;


--
-- Name: COLUMN rp_applications.review_note; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(review_note) ON TABLE registry.rp_applications TO gerege_nexus_operator;


--
-- Name: COLUMN rp_applications.reviewed_by; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(reviewed_by) ON TABLE registry.rp_applications TO gerege_nexus_operator;


--
-- Name: COLUMN rp_applications.reviewed_at; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(reviewed_at) ON TABLE registry.rp_applications TO gerege_nexus_operator;


--
-- Name: COLUMN rp_applications.updated_at; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(updated_at) ON TABLE registry.rp_applications TO gerege_nexus_operator;


--
-- Name: TABLE service_directory; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE ON TABLE registry.service_directory TO gerege_nexus_tenant;
GRANT SELECT ON TABLE registry.service_directory TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.service_directory TO gerege_nexus_api;


--
-- Name: COLUMN service_directory.title; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(title) ON TABLE registry.service_directory TO gerege_nexus_tenant;


--
-- Name: TABLE store_app_versions; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.store_app_versions TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.store_app_versions TO gerege_nexus_api;


--
-- Name: TABLE tenant_app_access; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.tenant_app_access TO gerege_nexus_api;
GRANT SELECT ON TABLE registry.tenant_app_access TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.tenant_app_access TO gerege_nexus_operator;


--
-- Name: TABLE tenant_quotas; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,UPDATE ON TABLE registry.tenant_quotas TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.tenant_quotas TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.tenant_quotas TO gerege_nexus_api;


--
-- Name: TABLE tenants; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,UPDATE ON TABLE registry.tenants TO gerege_nexus_operator;
GRANT SELECT,UPDATE ON TABLE registry.tenants TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.tenants TO gerege_nexus_api;


--
-- Name: COLUMN tenants.id; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(id) ON TABLE registry.tenants TO gerege_nexus_public;


--
-- Name: COLUMN tenants.slug; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(slug) ON TABLE registry.tenants TO gerege_nexus_public;


--
-- Name: COLUMN tenants.name; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(name) ON TABLE registry.tenants TO gerege_nexus_public;


--
-- Name: COLUMN tenants.suspended_at; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(suspended_at) ON TABLE registry.tenants TO gerege_nexus_public;


--
-- Name: COLUMN tenants.deletion_scheduled_at; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(deletion_scheduled_at) ON TABLE registry.tenants TO gerege_nexus_public;


--
-- Name: COLUMN tenants.kind; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(kind) ON TABLE registry.tenants TO gerege_nexus_public;


--
-- Name: COLUMN tenants.join_policy; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(join_policy) ON TABLE registry.tenants TO gerege_nexus_public;


--
-- Name: COLUMN tenants.join_fields; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(join_fields) ON TABLE registry.tenants TO gerege_nexus_public;


--
-- Name: TABLE usage_events; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT ON TABLE registry.usage_events TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.usage_events TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.usage_events TO gerege_nexus_api;


--
-- Name: TABLE user_eid_identities; Type: ACL; Schema: registry; Owner: -
--

GRANT INSERT,DELETE,UPDATE ON TABLE registry.user_eid_identities TO gerege_nexus_tenant;
GRANT SELECT ON TABLE registry.user_eid_identities TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.user_eid_identities TO gerege_nexus_api;


--
-- Name: COLUMN user_eid_identities.user_id; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(user_id) ON TABLE registry.user_eid_identities TO gerege_nexus_tenant;


--
-- Name: COLUMN user_eid_identities.person_etsi; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(person_etsi) ON TABLE registry.user_eid_identities TO gerege_nexus_tenant;


--
-- Name: COLUMN user_eid_identities.given_name; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(given_name) ON TABLE registry.user_eid_identities TO gerege_nexus_tenant;


--
-- Name: COLUMN user_eid_identities.surname; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(surname) ON TABLE registry.user_eid_identities TO gerege_nexus_tenant;


--
-- Name: COLUMN user_eid_identities.linked_at; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(linked_at) ON TABLE registry.user_eid_identities TO gerege_nexus_tenant;


--
-- Name: COLUMN user_eid_identities.last_seen_at; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(last_seen_at) ON TABLE registry.user_eid_identities TO gerege_nexus_tenant;


--
-- Name: TABLE user_passkeys; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.user_passkeys TO gerege_nexus_api;


--
-- Name: TABLE user_recovery_codes; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.user_recovery_codes TO gerege_nexus_api;


--
-- Name: TABLE user_sso_identities; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.user_sso_identities TO gerege_nexus_tenant;
GRANT SELECT ON TABLE registry.user_sso_identities TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.user_sso_identities TO gerege_nexus_api;


--
-- Name: TABLE user_totp; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.user_totp TO gerege_nexus_api;


--
-- Name: TABLE users; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT,INSERT ON TABLE registry.users TO gerege_nexus_operator;
GRANT INSERT,DELETE,UPDATE ON TABLE registry.users TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE registry.users TO gerege_nexus_api;


--
-- Name: COLUMN users.id; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(id) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.email; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(email) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.name; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(name) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.is_admin; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(is_admin) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.created_at; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(created_at) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.failed_login_attempts; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(failed_login_attempts) ON TABLE registry.users TO gerege_nexus_operator;
GRANT SELECT(failed_login_attempts) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.locked_until; Type: ACL; Schema: registry; Owner: -
--

GRANT UPDATE(locked_until) ON TABLE registry.users TO gerege_nexus_operator;
GRANT SELECT(locked_until) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.phone; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(phone) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.locale; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(locale) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.timezone; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(timezone) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.active; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(active) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.ge_id; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(ge_id) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.username; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(username) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.password_set_at; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(password_set_at) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: COLUMN users.deletion_scheduled_at; Type: ACL; Schema: registry; Owner: -
--

GRANT SELECT(deletion_scheduled_at) ON TABLE registry.users TO gerege_nexus_tenant;


--
-- Name: TABLE access_change_events; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.access_change_events TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.access_change_events TO gerege_nexus_api;


--
-- Name: TABLE ai_knowledge; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.ai_knowledge TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.ai_knowledge TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.ai_knowledge TO gerege_nexus_api;


--
-- Name: TABLE ai_prompts; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.ai_prompts TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.ai_prompts TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.ai_prompts TO gerege_nexus_api;


--
-- Name: TABLE app_installations; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT ON TABLE workspace.app_installations TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.app_installations TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.app_installations TO gerege_nexus_api;


--
-- Name: TABLE audit_events; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT ON TABLE workspace.audit_events TO gerege_nexus_operator;
GRANT SELECT,INSERT ON TABLE workspace.audit_events TO gerege_nexus_tenant;
GRANT SELECT,INSERT ON TABLE workspace.audit_events TO gerege_nexus_api;


--
-- Name: TABLE email_verifications; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT ON TABLE workspace.email_verifications TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.email_verifications TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.email_verifications TO gerege_nexus_api;


--
-- Name: TABLE esign_batch_items; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_batch_items TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_batch_items TO gerege_nexus_api;


--
-- Name: TABLE esign_batches; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_batches TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_batches TO gerege_nexus_api;


--
-- Name: TABLE esign_documents; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_documents TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_documents TO gerege_nexus_api;


--
-- Name: TABLE esign_settings; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_settings TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_settings TO gerege_nexus_api;


--
-- Name: TABLE esign_sign_sessions; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_sign_sessions TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_sign_sessions TO gerege_nexus_api;


--
-- Name: TABLE esign_signature_logs; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_signature_logs TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.esign_signature_logs TO gerege_nexus_api;


--
-- Name: TABLE files; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT ON TABLE workspace.files TO gerege_nexus_tenant;
GRANT SELECT,INSERT ON TABLE workspace.files TO gerege_nexus_api;


--
-- Name: TABLE installation_events; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.installation_events TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.installation_events TO gerege_nexus_api;


--
-- Name: TABLE integration_deliveries; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.integration_deliveries TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.integration_deliveries TO gerege_nexus_api;


--
-- Name: TABLE integration_oauth_states; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.integration_oauth_states TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.integration_oauth_states TO gerege_nexus_api;


--
-- Name: TABLE integrations; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.integrations TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.integrations TO gerege_nexus_api;


--
-- Name: TABLE join_requests; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,UPDATE ON TABLE workspace.join_requests TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.join_requests TO gerege_nexus_api;


--
-- Name: TABLE membership_roles; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE ON TABLE workspace.membership_roles TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.membership_roles TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.membership_roles TO gerege_nexus_api;


--
-- Name: TABLE memberships; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT ON TABLE workspace.memberships TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.memberships TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.memberships TO gerege_nexus_api;


--
-- Name: TABLE oauth2_access_tokens; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_access_tokens TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_access_tokens TO gerege_nexus_api;


--
-- Name: TABLE oauth2_authorization_codes; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_authorization_codes TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_authorization_codes TO gerege_nexus_api;


--
-- Name: TABLE oauth2_clients; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_clients TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_clients TO gerege_nexus_api;


--
-- Name: TABLE oauth2_consents; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_consents TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_consents TO gerege_nexus_api;


--
-- Name: TABLE oauth2_tokens; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_tokens TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.oauth2_tokens TO gerege_nexus_api;


--
-- Name: TABLE person_app_installations; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.person_app_installations TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.person_app_installations TO gerege_nexus_api;


--
-- Name: TABLE push_tokens; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.push_tokens TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.push_tokens TO gerege_nexus_api;


--
-- Name: TABLE report_grants; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.report_grants TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.report_grants TO gerege_nexus_api;


--
-- Name: TABLE report_schedules; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT ON TABLE workspace.report_schedules TO gerege_nexus_operator;
GRANT SELECT,DELETE ON TABLE workspace.report_schedules TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.report_schedules TO gerege_nexus_api;


--
-- Name: COLUMN report_schedules.tenant_id; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(tenant_id) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.report_key; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(report_key),UPDATE(report_key) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.name; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(name),UPDATE(name) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.params; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(params),UPDATE(params) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.cron; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(cron),UPDATE(cron) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.format; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(format),UPDATE(format) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.recipients; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(recipients),UPDATE(recipients) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.active; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(active),UPDATE(active) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.created_by; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT(created_by) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: COLUMN report_schedules.updated_at; Type: ACL; Schema: workspace; Owner: -
--

GRANT UPDATE(updated_at) ON TABLE workspace.report_schedules TO gerege_nexus_tenant;


--
-- Name: TABLE role_permissions; Type: ACL; Schema: workspace; Owner: -
--

GRANT INSERT ON TABLE workspace.role_permissions TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.role_permissions TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.role_permissions TO gerege_nexus_api;


--
-- Name: TABLE roles; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT ON TABLE workspace.roles TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.roles TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.roles TO gerege_nexus_api;


--
-- Name: TABLE sessions; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,UPDATE ON TABLE workspace.sessions TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.sessions TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.sessions TO gerege_nexus_api;


--
-- Name: TABLE tenant_profiles; Type: ACL; Schema: workspace; Owner: -
--

GRANT SELECT,INSERT,UPDATE ON TABLE workspace.tenant_profiles TO gerege_nexus_operator;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.tenant_profiles TO gerege_nexus_tenant;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE workspace.tenant_profiles TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: operator; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA operator GRANT SELECT,USAGE ON SEQUENCES TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: operator; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA operator GRANT ALL ON FUNCTIONS TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: operator; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA operator GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT,USAGE ON SEQUENCES TO gerege_nexus_tenant;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT,USAGE ON SEQUENCES TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO gerege_nexus_tenant;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: registry; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA registry GRANT SELECT,USAGE ON SEQUENCES TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: registry; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA registry GRANT ALL ON FUNCTIONS TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: registry; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA registry GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: workspace; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA workspace GRANT SELECT,USAGE ON SEQUENCES TO gerege_nexus_tenant;
ALTER DEFAULT PRIVILEGES IN SCHEMA workspace GRANT SELECT,USAGE ON SEQUENCES TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: workspace; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA workspace GRANT ALL ON FUNCTIONS TO gerege_nexus_api;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: workspace; Owner: -
--

ALTER DEFAULT PRIVILEGES IN SCHEMA workspace GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO gerege_nexus_tenant;
ALTER DEFAULT PRIVILEGES IN SCHEMA workspace GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO gerege_nexus_api;


--
-- PostgreSQL database dump complete
--


-- goose's own table exists before this file runs, so pg_dump (which left it
-- out) did not carry the rights the migrations gave on it.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goose_db_version TO gerege_nexus_tenant;
GRANT SELECT ON public.goose_db_version TO gerege_nexus_operator, gerege_nexus_api;
GRANT SELECT, USAGE ON SEQUENCE public.goose_db_version_id_seq TO gerege_nexus_tenant, gerege_nexus_api;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
-- Суурийг буцаах нь бүх schema-г устгах гэсэн үг: зориуд хориглоно.
DO $$
BEGIN
    RAISE EXCEPTION 'the 00169 baseline cannot be migrated down; restore a backup instead';
END
$$;
-- +goose StatementEnd
