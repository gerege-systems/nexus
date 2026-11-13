-- Байгууллагын админы урилга: шинэ хүнийг регистрийн дугаараар нь гишүүнээр урих.
--
-- Хаалттай горимд (`platform.access_mode=private`) байгууллага өмнө нь хэзээ ч нэвтэрч байгаагүй хүнийг
-- энгийн гишүүнээр нэмж чаддаггүй байв: элсэх холбоосоор e-ID-ээр орсон шинэ хүнийг бүртгэл үүсгэх үед
-- (`accounts.ResolveOrProvisionEIDUser`) хаалттай горим татгалздаг, тойрох цорын ганц зам нь консолын
-- урьдчилсан бүртгэл. Энэ хүснэгт урьдчилсан бүртгэлийг байгууллага, дүрээр нь өргөтгөнө: байгууллагын
-- админ регистр, нэр (сонголтоор дүр) өгч урилга үүсгэнэ; тэр хүн e-ID-ээр нэвтрэхэд e-ID-ийн хариуны
-- регистрээр (`user_eid_identities.reg_number`-ийн адил) хүчинтэй урилга олдвол бүртгэл нь хаалттай
-- горимд ч үүсч (урилга нь зөвшөөрөл), тэр байгууллагад гишүүнчлэл нь идэвхтэй болж, дүр нь оноогдоно.
-- Урилга 14 хоногт дуусна (`access.invitationLifetimeDays`), админ цуцалж болно, хүлээн авсан/цуцалсан
-- мөр түүх болж үлдэнэ.
--
--   - Регистрийн дугаар `admin_invitations`, `user_eid_identities`-ийн адил ил хадгалагдана (тулгах
--     утга); логт, аудитын дэлгэрэнгүйд бичигдэхгүй, дэлгэц дээр далдлагдсан харагдана.
--   - Бичих нь хоёр замаар: урих, цуцлах нь байгууллагын сесс (tenant role, `tenant_isolation` — өөрийн
--     байгууллагаас өөр мөр харахгүй, бичихгүй); хүлээн авах нь e-ID нэвтрэлтийн platform path
--     (`gerege_nexus_api`, `platform_path`) — e-ID-ээр баталгаажсан регистр нь эрх. Байгууллага дамнасан
--     үйлдэл, definer функц, өргөсгөсөн policy байхгүй.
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
    reg_number  VARCHAR(16)  NOT NULL,
    name        VARCHAR(255) NOT NULL,
    -- NULL: the platform's default member role only (the membership_default_role trigger).
    role_id     UUID         REFERENCES workspace.roles (id) ON DELETE SET NULL,
    invited_by  UUID         REFERENCES registry.users (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ  NOT NULL,
    revoked_at  TIMESTAMPTZ,
    revoked_by  UUID         REFERENCES registry.users (id) ON DELETE SET NULL,
    accepted_at TIMESTAMPTZ,
    user_id     UUID         REFERENCES registry.users (id) ON DELETE SET NULL,
    CONSTRAINT member_invitations_name_present CHECK (btrim(name) <> ''),
    CONSTRAINT member_invitations_one_outcome CHECK (revoked_at IS NULL OR accepted_at IS NULL)
);
-- The staff screen's list, and the organisation's cascade.
CREATE INDEX idx_member_invitations_tenant ON workspace.member_invitations (tenant_id, created_at DESC);
-- One open invitation per person per organisation: inviting again renews it.
CREATE UNIQUE INDEX uq_member_invitations_open ON workspace.member_invitations (tenant_id, reg_number)
    WHERE revoked_at IS NULL AND accepted_at IS NULL;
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

-- +goose Down
DROP TABLE IF EXISTS workspace.member_invitations;
