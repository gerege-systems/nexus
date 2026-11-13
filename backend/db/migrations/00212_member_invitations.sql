-- Байгууллагын админы урилга: шинэ хүнийг регистрийн дугаараар нь гишүүнээр урих.
--
-- Хаалттай горимд (`platform.access_mode=private`) байгууллага өмнө нь хэзээ ч нэвтэрч байгаагүй хүнийг
-- энгийн гишүүнээр нэмж чаддаггүй байв: элсэх холбоосоор e-ID-ээр орсон шинэ хүнийг бүртгэл үүсгэх үед
-- (`accounts.ResolveOrProvisionEIDUser`) хаалттай горим татгалздаг, тойрох цорын ганц зам нь консолын
-- урьдчилсан бүртгэл. Энэ хүснэгт урьдчилсан бүртгэлийг байгууллага, дүрээр нь өргөтгөнө: байгууллагын
-- админ регистр, нэр (сонголтоор дүр) өгч урилга үүсгэнэ; тэр хүн e-ID-ээр нэвтрэхэд e-ID-ийн хариуны
-- регистрээр (`user_eid_identities.reg_number`-ийн адил) хүчинтэй урилга олдвол: шинэ хүний бүртгэл
-- хаалттай горимд ч үүсч (урилга нь зөвшөөрөл) гишүүнчлэлтэйгээ НЭГ транзакцаар бичигдэнэ — урилгыг
-- биелүүлж чадахгүй бол (цуцлагдсан, байгууллага дүүрсэн/түдгэлзсэн) бүртгэл ч үүсэхгүй; аль хэдийн
-- бүртгэлтэй хүнд урилга нь санал болж, тэр өөрөө «Нэгдэх»/«Татгалзах» гэж хариулна. Урилга 14 хоногт
-- дуусна (`access.invitationLifetimeDays`), админ цуцалж болно, хариулсан/цуцалсан мөр түүх болж үлдэнэ.
--
--   - Регистрийн дугаар зөвхөн тулгах хэрэгтэй үед л байна: хүлээн авах, татгалзах, цуцлах үед NULL
--     болно, хугацаа дууссаныг дараагийн хандалтаар цэвэрлэнэ. Логт, аудитын дэлгэрэнгүйд бичигдэхгүй,
--     дэлгэц дээр далдлагдсан харагдана.
--   - Бичих нь хоёр замаар: урих, цуцлах нь байгууллагын сесс (tenant role, `tenant_isolation` — өөрийн
--     байгууллагаас өөр мөр харахгүй, бичихгүй); хүлээн авах, татгалзах нь platform path
--     (`gerege_nexus_api`, `platform_path`) — e-ID-ээр баталгаажсан хүний өөрийн регистр нь эрх.
--     Өргөсгөсөн policy байхгүй. Гишүүнчлэлийг идэвхгүй болгоход тэр хүний нээлттэй урилгыг цуцлах нь
--     сесстэй холбогдсон нэг definer функц (`workspace.revoke_member_invitations_of`, зөвхөн сессийн
--     өөрийн байгууллагад, зөвхөн идэвхгүй гишүүнчлэлд; tenant role-д л EXECUTE).
--   - Tenant role-д SELECT, INSERT, UPDATE (цуцлах нь UPDATE); DELETE үгүй — мөр зөвхөн байгууллага
--     устахад cascade-аар устна. 00209-өөс хойш workspace-ийн default ACL юу ч өгөхгүй тул GRANT-ийг энд
--     бичнэ.
--
-- Амьд сан дээр: шинэ хүснэгт, түүний индекс, policy, GRANT л үүснэ — байгаа хүснэгт өөрчлөгдөхгүй,
-- мөр уншигдахгүй, бичигдэхгүй. FK-ууд шинэ (хоосон) хүснэгт дээр тул эцэг хүснэгтүүдийг (`tenants`,
-- `users`, `roles`) зөвхөн SHARE ROW EXCLUSIVE-ээр агшин түгжинэ. Rolling deploy-ийн үед хуучин binary
-- энэ хүснэгтийг огт нэрлэдэггүй.

-- +goose Up
CREATE TABLE workspace.member_invitations (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID         NOT NULL REFERENCES registry.tenants (id) ON DELETE CASCADE,
    -- NULL once the invitation is answered, revoked or found expired: the
    -- person's register number is kept only while it is needed to match them.
    reg_number  VARCHAR(16),
    name        VARCHAR(255) NOT NULL,
    -- NULL: the platform's default member role only (the membership_default_role trigger).
    role_id     UUID         REFERENCES workspace.roles (id) ON DELETE SET NULL,
    invited_by  UUID         REFERENCES registry.users (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ  NOT NULL,
    revoked_at  TIMESTAMPTZ,
    revoked_by  UUID         REFERENCES registry.users (id) ON DELETE SET NULL,
    accepted_at TIMESTAMPTZ,
    -- An existing account's invitation is an offer: the person may decline it.
    declined_at TIMESTAMPTZ,
    -- Who accepted or declined.
    user_id     UUID         REFERENCES registry.users (id) ON DELETE SET NULL,
    CONSTRAINT member_invitations_name_present CHECK (btrim(name) <> ''),
    CONSTRAINT member_invitations_one_outcome CHECK (num_nonnulls(revoked_at, accepted_at, declined_at) <= 1)
);
-- The staff screen's list, and the organisation's cascade.
CREATE INDEX idx_member_invitations_tenant ON workspace.member_invitations (tenant_id, created_at DESC);
-- One open invitation per person per organisation: inviting again renews it.
CREATE UNIQUE INDEX uq_member_invitations_open ON workspace.member_invitations (tenant_id, reg_number)
    WHERE revoked_at IS NULL AND accepted_at IS NULL AND declined_at IS NULL;
-- A first e-ID sign-in finds its invitations by the register number e-ID answered with.
CREATE INDEX idx_member_invitations_reg_number ON workspace.member_invitations (reg_number);
CREATE INDEX idx_member_invitations_role_id ON workspace.member_invitations (role_id);
CREATE INDEX idx_member_invitations_invited_by ON workspace.member_invitations (invited_by);
CREATE INDEX idx_member_invitations_revoked_by ON workspace.member_invitations (revoked_by);
CREATE INDEX idx_member_invitations_user_id ON workspace.member_invitations (user_id);

ALTER TABLE workspace.member_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace.member_invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON workspace.member_invitations TO gerege_nexus_tenant
    USING (tenant_id = ANY (COALESCE(NULLIF(current_setting('app.allowed_tenants', true), '')::uuid[],
                                     ARRAY[NULLIF(current_setting('app.current_tenant', true), '')::uuid])))
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);
CREATE POLICY platform_path ON workspace.member_invitations TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE ON workspace.member_invitations TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON workspace.member_invitations TO gerege_nexus_api;

-- +goose StatementBegin
-- Switching a membership off revokes that person's open invitations in the same organisation
-- (directory.SetActive): an invitation written before must not bring them back at their next sign-in.
-- The match is by the register number of the person's e-ID, which the organisation's session may not
-- read, so it is this function's: only for a membership that is switched off, and — on a session bound
-- to the tenant role (role is not 'none', as 00208/00210) — only in the session's own organisation.
CREATE FUNCTION workspace.revoke_member_invitations_of(p_membership uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, pg_temp
    AS $$
DECLARE
    v_tenant uuid;
    v_user   uuid;
    v_count  integer;
BEGIN
    SELECT m.tenant_id, m.user_id INTO v_tenant, v_user
      FROM workspace.memberships m
     WHERE m.id = p_membership AND NOT m.active;
    IF v_tenant IS NULL THEN
        RETURN 0;
    END IF;
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND v_tenant IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid THEN
        RAISE EXCEPTION 'revoke_member_invitations_of: a session revokes invitations only in its own organisation'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    UPDATE workspace.member_invitations i SET revoked_at = now(), reg_number = NULL
     WHERE i.tenant_id = v_tenant
       AND i.revoked_at IS NULL AND i.accepted_at IS NULL AND i.declined_at IS NULL
       AND i.reg_number IN (SELECT translate(upper(btrim(e.reg_number)), 'ABCEHKMOPTXY', 'АВСЕНКМОРТХУ')
                              FROM registry.user_eid_identities e
                             WHERE e.user_id = v_user AND e.reg_number IS NOT NULL);
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END
$$;
-- +goose StatementEnd

-- From PUBLIC and the login role (00169's default privileges give it EXECUTE on every new workspace
-- function); only the role that calls it, the request's tenant role.
REVOKE ALL ON FUNCTION workspace.revoke_member_invitations_of(uuid) FROM PUBLIC, gerege_nexus_api;
GRANT EXECUTE ON FUNCTION workspace.revoke_member_invitations_of(uuid) TO gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION IF EXISTS workspace.revoke_member_invitations_of(uuid);
DROP TABLE IF EXISTS workspace.member_invitations;
