-- Rows for the "Schema upgrade" job in .github/workflows/ci.yml.
--
-- That job brings a database to the target branch's schema, runs this file, and
-- then applies the pull request's migrations: what a deployment does, which
-- upgrades a database that already holds people's rows. A migration that only
-- works on an empty table passes every other job.
--
-- Which copy runs where:
--
--   * the upgrade is seeded with the TARGET BRANCH's copy of this file, on the
--     target branch's schema — so it is always the previous release's rows, in
--     the previous release's shape, that the new migrations meet;
--   * the pull request's copy is then run on an empty database migrated by the
--     pull request, so a migration that makes a statement here invalid fails in
--     the pull request that wrote it, not in the next one.
--
-- So this file has to be valid for the schema of the commit it is in, and for
-- nothing else. A migration that renames or drops something named here changes
-- this file in the same pull request.
--
-- Every statement is one the test suite already runs against the migrated
-- schema, as the same superuser: the fixtures of
-- internal/workspace/access/last_admin_db_test.go,
-- internal/workspace/profiledetail/profiledetail_db_test.go and
-- internal/workspace/partners/partners_db_test.go. Keep it that way when adding
-- to it — a statement nobody else runs is one this job alone has to keep
-- alive. Names are schema-qualified because the database's search_path is the
-- platform's, not psql's default.
--
-- One block, so one transaction: it seeds everything or nothing.
DO $seed$
DECLARE
    v_org        uuid;
    v_staff      uuid;
    v_membership uuid;
    v_citizen    uuid;
    v_home       uuid;
BEGIN
    -- An organisation and its administrator. The roles and the profile row are
    -- the insert triggers' work, which is part of what is being seeded.
    INSERT INTO registry.tenants (slug, name)
    VALUES ('upgrade-seed-org', 'upgrade-seed-org')
    RETURNING id INTO v_org;

    INSERT INTO registry.users (email, password_hash, name)
    VALUES ('upgrade-seed-staff@example.mn', 'x', 'Upgrade Seed Staff')
    RETURNING id INTO v_staff;

    INSERT INTO workspace.memberships (tenant_id, user_id)
    VALUES (v_org, v_staff)
    RETURNING id INTO v_membership;

    INSERT INTO workspace.membership_roles (membership_id, role_id)
    SELECT v_membership, id FROM workspace.roles WHERE tenant_id = v_org AND code = 'admin';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'upgrade seed: the organisation was founded without an admin role';
    END IF;

    INSERT INTO workspace.tenant_profiles (tenant_id, phone, email, address_line, district)
    VALUES (v_org, '+97670000000', 'info@org.mn', 'Peace Avenue 1', 'Sukhbaatar')
    ON CONFLICT (tenant_id) DO UPDATE SET phone = EXCLUDED.phone, email = EXCLUDED.email,
        address_line = EXCLUDED.address_line, district = EXCLUDED.district;

    -- A citizen: the user, their home and their e-ID record.
    INSERT INTO registry.users (email, password_hash, name)
    VALUES ('upgrade-seed-citizen@example.mn', 'x', 'Upgrade Seed Citizen')
    RETURNING id INTO v_citizen;

    INSERT INTO registry.tenants (slug, name, kind, owner_user_id)
    VALUES ('upgrade-seed-home', 'upgrade-seed-home', 'personal', v_citizen)
    RETURNING id INTO v_home;

    INSERT INTO registry.user_eid_identities (user_id, civil_id, reg_number, person_etsi, given_name, surname, claims)
    VALUES (v_citizen, 'CID-upgrade-seed', 'UB00000001', 'PNOMN-upgrade-seed', 'Bat', 'Dorj',
            '{"first_name":"Bat","last_name":"Dorj","birth_date":"1990-05-01","gender":"M","ge_id":4242,"certificate_serial":"0A1B"}');

    -- The organisation and the citizen's home are partners.
    INSERT INTO registry.partnerships (requester_id, addressee_id, status)
    VALUES (v_org, v_home, 'active');
END
$seed$;
