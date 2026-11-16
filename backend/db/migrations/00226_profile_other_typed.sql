-- +goose Up
-- A detail picked from a list whose last choice is «Бусад» (other) may be typed instead: what the list has not —
-- a profession, a school — is written in (contract.mn, 2026-11-16). A list without «Бусад» is picked only.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.set_profile_value(p_code text, p_value text, p_entry int) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    f    registry.profile_fields;
    v    text := btrim(coalesce(p_value, ''));
BEGIN
    IF NOT registry.manages_profile(here) THEN
        RAISE EXCEPTION 'set_profile_value: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO f FROM registry.profile_fields WHERE code = p_code;
    IF f.code IS NULL OR f.source <> 'self'
       OR f.party <> (SELECT CASE WHEN kind = 'personal' THEN 'person' ELSE 'organisation' END FROM registry.tenants WHERE id = here) THEN
        RAISE EXCEPTION 'set_profile_value: % is not filled in here', p_code USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF p_entry NOT BETWEEN 1 AND 3 OR (p_entry > 1 AND NOT f.repeatable) THEN
        RAISE EXCEPTION 'set_profile_value: % has one entry', p_code USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF v = '' THEN
        DELETE FROM workspace.profile_values WHERE tenant_id = here AND code = p_code AND entry = p_entry;
        RETURN;
    END IF;
    IF p_code = 'person.address.admin_code' AND v !~ '^([0-9]{2}){1,3}$' THEN
        RAISE EXCEPTION 'set_profile_value: an administrative unit code has 2, 4 or 6 digits' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF cardinality(f.options) > 0 AND NOT v = ANY (f.options) AND NOT 'Бусад' = ANY (f.options) THEN
        RAISE EXCEPTION 'set_profile_value: not one of the options' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    INSERT INTO workspace.profile_values (tenant_id, code, entry, value, updated_by)
    VALUES (here, p_code, p_entry, v, NULLIF(current_setting('app.current_user', true), '')::uuid)
    ON CONFLICT (tenant_id, code, entry) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now();
END
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.set_profile_value(p_code text, p_value text, p_entry int) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    here uuid := NULLIF(current_setting('app.current_tenant', true), '')::uuid;
    f    registry.profile_fields;
    v    text := btrim(coalesce(p_value, ''));
BEGIN
    IF NOT registry.manages_profile(here) THEN
        RAISE EXCEPTION 'set_profile_value: not allowed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT * INTO f FROM registry.profile_fields WHERE code = p_code;
    IF f.code IS NULL OR f.source <> 'self'
       OR f.party <> (SELECT CASE WHEN kind = 'personal' THEN 'person' ELSE 'organisation' END FROM registry.tenants WHERE id = here) THEN
        RAISE EXCEPTION 'set_profile_value: % is not filled in here', p_code USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF p_entry NOT BETWEEN 1 AND 3 OR (p_entry > 1 AND NOT f.repeatable) THEN
        RAISE EXCEPTION 'set_profile_value: % has one entry', p_code USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF v = '' THEN
        DELETE FROM workspace.profile_values WHERE tenant_id = here AND code = p_code AND entry = p_entry;
        RETURN;
    END IF;
    IF p_code = 'person.address.admin_code' AND v !~ '^([0-9]{2}){1,3}$' THEN
        RAISE EXCEPTION 'set_profile_value: an administrative unit code has 2, 4 or 6 digits' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF cardinality(f.options) > 0 AND NOT v = ANY (f.options) THEN
        RAISE EXCEPTION 'set_profile_value: not one of the options' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    INSERT INTO workspace.profile_values (tenant_id, code, entry, value, updated_by)
    VALUES (here, p_code, p_entry, v, NULLIF(current_setting('app.current_user', true), '')::uuid)
    ON CONFLICT (tenant_id, code, entry) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now();
END
$$;
-- +goose StatementEnd
