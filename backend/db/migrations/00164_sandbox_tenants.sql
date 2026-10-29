-- Хүн бүрт нэг «sandbox байгууллага» — хуулийн этгээдгүй хөгжүүлэгчийн туршилтын газар.
--
-- Хувийн гэр (kind = 'personal') консол ажиллуулж чадахгүй: эзэн нь зөвхөн
-- `user` role-той (00092), дэлгүүрийн суулгалт админ шаардана. Гэрийг консол
-- болгох нь гэрийн загварыг эвдэнэ. Тиймээс жинхэнэ `organisation` tenant,
-- `sandbox = true` тэмдэгтэй — консол, role, баг, RLS өөрчлөлтгүй ажиллана,
-- харин хэзээ ч компани мэт харагдахгүй:
--
--   * хүнд нэг (unique `(founded_by) WHERE sandbox`), `registry.found_sandbox`
--     давхар дуудлагад байгааг нь буцаана;
--   * `tenant_profiles`-д хуулийн нэр, регистр, ТТД бичигдэхгүй (trigger) —
--     KYB ба eID-ийн байгууллагын гарын үсэг регистргүйгээр өөрөө бүтэхгүй;
--   * `sandbox` тэмдэг нэг удаа тавигдаад өөрчлөгдөхгүй: tenant role нь
--     registry.tenants дээр хүснэгтийн UPDATE-тэй тул багана түвшний REVOKE
--     хангалтгүй.
--
-- Slug нь `sbx-<10 base32>`: sandbox хэзээ ч жинхэнэ нэрийг эзлэхгүй.

-- +goose Up

ALTER TABLE registry.tenants ADD COLUMN IF NOT EXISTS sandbox BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE registry.tenants
    ADD CONSTRAINT tenants_sandbox_is_an_organisation CHECK (NOT sandbox OR kind = 'organisation');
CREATE UNIQUE INDEX IF NOT EXISTS tenants_one_sandbox_per_person
    ON registry.tenants (founded_by) WHERE sandbox;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.sandbox_stays_a_sandbox() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, registry, pg_temp AS $fn$
BEGIN
    IF NEW.sandbox IS DISTINCT FROM OLD.sandbox THEN
        RAISE EXCEPTION 'a sandbox stays a sandbox, and an organisation never becomes one'
            USING ERRCODE = 'check_violation', HINT = 'sandbox_tenant';
    END IF;
    RETURN NEW;
END
$fn$;
-- +goose StatementEnd

CREATE TRIGGER sandbox_stays_a_sandbox
    BEFORE UPDATE OF sandbox ON registry.tenants
    FOR EACH ROW EXECUTE FUNCTION registry.sandbox_stays_a_sandbox();

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION workspace.sandbox_has_no_legal_identity() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, registry, workspace, pg_temp AS $fn$
BEGIN
    IF (btrim(NEW.legal_name) <> '' OR btrim(NEW.registration_number) <> '' OR btrim(NEW.tax_number) <> '')
       AND EXISTS (SELECT 1 FROM registry.tenants t WHERE t.id = NEW.tenant_id AND t.sandbox) THEN
        RAISE EXCEPTION 'a sandbox has no legal name, register or tax number'
            USING ERRCODE = 'check_violation', HINT = 'sandbox_tenant';
    END IF;
    RETURN NEW;
END
$fn$;
-- +goose StatementEnd

CREATE TRIGGER sandbox_has_no_legal_identity
    BEFORE INSERT OR UPDATE OF legal_name, registration_number, tax_number ON workspace.tenant_profiles
    FOR EACH ROW EXECUTE FUNCTION workspace.sandbox_has_no_legal_identity();

-- Шинэ tenant-ийн профайлыг үүсгэх trigger (00034, 00125) хуулийн нэрийг
-- байгууллагын нэрээр бөглөдөг; sandbox-д хоосон үлдээнэ.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.create_tenant_profile() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, workspace, registry, pg_temp AS $fn$
BEGIN
    INSERT INTO workspace.tenant_profiles (tenant_id, legal_name)
    VALUES (NEW.id, CASE WHEN NEW.sandbox THEN '' ELSE NEW.name END)
    ON CONFLICT (tenant_id) DO NOTHING;
    RETURN NEW;
END
$fn$;
-- +goose StatementEnd

-- Хүний sandbox-ыг нээнэ, байвал түүнийг буцаана (нэр нь тэгвэл хөндөгдөхгүй). `created` нь энэ дуудлага
-- шинээр нээсэн эсэх (201 / 200).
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

REVOKE ALL ON FUNCTION registry.found_sandbox(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.found_sandbox(UUID, TEXT) TO gerege_nexus_tenant;

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.create_tenant_profile() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, workspace, registry, pg_temp AS $fn$
BEGIN
    INSERT INTO workspace.tenant_profiles (tenant_id, legal_name)
    VALUES (NEW.id, NEW.name)
    ON CONFLICT (tenant_id) DO NOTHING;
    RETURN NEW;
END
$fn$;
-- +goose StatementEnd
DROP FUNCTION IF EXISTS registry.found_sandbox(UUID, TEXT);
DROP TRIGGER IF EXISTS sandbox_has_no_legal_identity ON workspace.tenant_profiles;
DROP FUNCTION IF EXISTS workspace.sandbox_has_no_legal_identity();
DROP TRIGGER IF EXISTS sandbox_stays_a_sandbox ON registry.tenants;
DROP FUNCTION IF EXISTS registry.sandbox_stays_a_sandbox();
DROP INDEX IF EXISTS registry.tenants_one_sandbox_per_person;
ALTER TABLE registry.tenants DROP CONSTRAINT IF EXISTS tenants_sandbox_is_an_organisation;
ALTER TABLE registry.tenants DROP COLUMN IF EXISTS sandbox;
