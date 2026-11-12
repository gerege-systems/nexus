### Security — `workspace`-ийн шинэ хүснэгт tenant role-д юу ч автоматаар өгөхгүй (2026-11-12)

- **Юу:** `workspace` schema-ийн default privileges `gerege_nexus_tenant`-д шинэ хүснэгт бүрд
  SELECT/INSERT/UPDATE/DELETE өгөхөө больсон — migration (app-ийнх ч) кодын хэрэглэдэг эрхийг өөрөө GRANT
  бичнэ. Өмнөх migration-уудын бичсэн нарийн GRANT сэргээгдсэн: `workspace.ai_memory` (зөвхөн job бичдэг) ба
  `workspace.profile_values` (зөвхөн `set_profile_value` зэрэг definer функц бичдэг) — tenant role-д SELECT;
  `workspace.admin_invitations` — DELETE хасагдсан. Policy-гүй бичих эрх хасагдсан: `workspace.report_grants`-ийн
  DELETE, консолын таван хилийн хүснэгт (`registry.announcements`, `feature_flag_overrides`,
  `operator_impersonations`, `tenant_quotas`, `usage_events`) дээрх INSERT/UPDATE/DELETE — бичигч нь бүгд
  консол эсвэл platform path.
- **Яагаад:** 00169-ийн default privileges 00190 (`GRANT SELECT ON workspace.ai_memory`), 00194, 00205-ийн
  бичсэн нарийн эрхийг чимээгүй дөрвөн эрх болгож байв; migration-ийн текст бодит эрхийг хэлдэггүй байв.
- **Хаана:** migration `00209_tenant_role_privileges.sql` (4-р хэсэг; default privileges-ийг 00169-ийг ажиллуулсан
  эзэмшигчийн бичлэгээр ч хасна); `../docs/OPERATIONS.md`, `../docs/MODULES.md`.
- **Шалгасан:** `db/migrations/tenant_role_privileges_test.go` — `TestEveryTenantWriteHasAPolicyThatAdmitsIt`
  (RLS-тэй платформын хүснэгт дээрх tenant role-ийн бичих эрх бүрд тэр командыг зөвшөөрөх policy),
  `TestNoDefaultPrivilegeGivesTheTenantRoleATable`, `TestNewWorkspaceTableIsClosedToTenantRole`,
  `TestTheTenantRoleHoldsWhatItsMigrationsGranted`, `TestTheTenantRoleIsRefusedTheWritesNoPolicyAdmits`.
- **Distribution мэдэгдэх зүйл:** app-ийн migration `workspace`-д GRANT-гүй хүснэгт үүсгэдэг бол (default
  privileges-д найддаг) тэр хүснэгтэд request 42501 авна — шинэ хүснэгт дээр л; аль хэдийн үүссэн хүснэгтийн
  эрх хэвээр. `gerege_nexus_api`-ийн default privileges өөрчлөгдөөгүй.
