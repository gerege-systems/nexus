-- Хөгжүүлэгч байгууллага — платформын суурьт байдаг, онцгой эрхтэй root tenant.
--
-- Шинэ deployment «эхний байгууллага» үүсгэх алхамгүй: Гэрэгэ Системс ХХК
-- (регистр 6235972, api.gerege.mn-ээс 2026-11-08-нд авсан) аль хэдийн бий.
-- Консолын оператор эхний админыг шууд энд нэмнэ.
--
--   * `root` — deployment бүрт нэг л байна (`tenants_one_root`), байгууллага
--     байна, sandbox биш.
--   * Онцгой эрх: `platform_admin` claim нь энэ байгууллагын админд л очно
--     (ssoprovider/claims.go). Түүнийг түдгэлзүүлэх, устгах, root-ийг
--     шилжүүлэх боломжгүй (`root_stays_root`).
--   * Хуучин deployment-д root-ийг шинээр үүсгэхгүй: хамгийн эртний байгууллага
--     (өмнө нь «эхний байгууллага» гэж тооцогддог байсан) root болно.

-- +goose Up
ALTER TABLE registry.tenants ADD COLUMN root BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE registry.tenants ADD CONSTRAINT tenants_root_is_an_organisation
    CHECK (NOT root OR ((kind)::text = 'organisation' AND NOT sandbox));
CREATE UNIQUE INDEX tenants_one_root ON registry.tenants (root) WHERE root;

-- +goose StatementBegin
CREATE FUNCTION registry.root_stays_root() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'registry', 'pg_temp'
    AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.root THEN
            RAISE EXCEPTION 'the developer organisation cannot be deleted'
                USING ERRCODE = 'check_violation', HINT = 'root_tenant';
        END IF;
        RETURN OLD;
    END IF;
    IF NEW.root IS DISTINCT FROM OLD.root
       OR (NEW.root AND (NEW.suspended_at IS NOT NULL OR NEW.deletion_scheduled_at IS NOT NULL)) THEN
        RAISE EXCEPTION 'the developer organisation stays the root, and is never suspended or deleted'
            USING ERRCODE = 'check_violation', HINT = 'root_tenant';
    END IF;
    RETURN NEW;
END
$$;
-- +goose StatementEnd
GRANT ALL ON FUNCTION registry.root_stays_root() TO gerege_nexus_api;

-- Хуучин deployment: хамгийн эртний жинхэнэ байгууллага. Trigger-ээс өмнө.
UPDATE registry.tenants SET root = TRUE
 WHERE id = (SELECT id FROM registry.tenants
              WHERE kind = 'organisation' AND NOT sandbox
              ORDER BY created_at, id LIMIT 1);

-- Шинэ deployment: Гэрэгэ Системс. Профайлын мөрийг tenants_create_profile
-- trigger үүсгэнэ; дараа нь бүртгэлийн мэдээллээр бөглөнө.
-- seed_tenant_access_roles() нэр схемгүй бичдэг тул.
SET LOCAL search_path TO pg_catalog, workspace, registry, public;
-- +goose StatementBegin
DO $$
DECLARE
    v_id uuid;
BEGIN
    IF EXISTS (SELECT 1 FROM registry.tenants WHERE root) THEN
        RETURN;
    END IF;
    INSERT INTO registry.tenants (slug, name, root)
    VALUES ('gerege', 'Гэрэгэ системс', TRUE)
    RETURNING id INTO v_id;
    UPDATE workspace.tenant_profiles
       SET legal_name = 'Гэрэгэ системс',
           registration_number = '6235972',
           phone = '77773773',
           email = 'gereges.mn@gmail.com',
           address_line = 'Улаанбаатар хот, Сүхбаатар дүүрэг, 1-р хороо, Аюуд цамхаг, 12 давхар, 1206'
     WHERE tenant_id = v_id;
END
$$;
-- +goose StatementEnd

CREATE TRIGGER root_stays_root BEFORE UPDATE OR DELETE ON registry.tenants
    FOR EACH ROW EXECUTE FUNCTION registry.root_stays_root();

-- +goose Down
DROP TRIGGER IF EXISTS root_stays_root ON registry.tenants;
DROP FUNCTION IF EXISTS registry.root_stays_root();
DROP INDEX IF EXISTS registry.tenants_one_root;
ALTER TABLE registry.tenants DROP CONSTRAINT IF EXISTS tenants_root_is_an_organisation;
ALTER TABLE registry.tenants DROP COLUMN IF EXISTS root;
