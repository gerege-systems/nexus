### Security — Миграцын түүхийг API-ийн ажилладаг ямар ч роль бичиж чадахгүй (2026-11-12)

- **Юу:** `public.goose_db_version` ба модулийн `goose_db_version_<slug>` хүснэгт бүр дээр
  `gerege_nexus_tenant`, `gerege_nexus_operator`, `gerege_nexus_public`, `gerege_nexus_dwh_reader`,
  `gerege_nexus_api`-аас INSERT/UPDATE/DELETE/TRUNCATE хасагдсан; `public` schema-ийн default privileges
  tenant role-д шинэ хүснэгт дээр эрх өгөхөө больсон. Унших эрх (консолын хувилбарын самбар, `/ready`) хэвээр.
- **Яагаад:** суурь (00169) tenant role-д `goose_db_version` дээр DML, `public`-ийн default privileges-ээр
  дараа үүсэх модулийн түүх бүрд мөн DML өгдөг байв. Хамгаалалт ба тест зөвхөн `gerege_nexus_api`-г
  хардаг байсан — тэр NOINHERIT тул request-ийн `SET ROLE gerege_nexus_tenant`-ийн дараах эрхийг хардаггүй.
  Түүхийг дахин бичсэн injection дараагийн deploy-оор миграцыг дахин ажиллуулна.
- **Хаана:** migration `00209_tenant_role_privileges.sql` (1-р хэсэг); `backend/pkg/migrate/migrate.go`
  (`revokeVersionTableWrites` ажил бүрийн төгсгөлд бүх runtime ролиос); `../docs/OPERATIONS.md`.
  Ажиллах үед түүх рүү бичдэг код байхгүй: модулийн migration `cmd/migrate`-ээр эзэмшигчээр, API-ийн
  эхлэх үеийн давталт login role-оор (`role` 'none') ажилладаг.
- **Шалгасан:** `db/migrations/api_role_test.go` (`TestNoRuntimeRoleCanRewriteMigrationHistory` — таван роль;
  `TestTheTenantRoleCannotWriteTheMigrationHistory` — tenant role-оор INSERT/UPDATE/DELETE 42501),
  `backend/pkg/migrate/migrate_test.go` (шинэ модулийн түүх дээр гурван роль),
  `db/migrations/tenant_role_privileges_test.go` (`TestNoDefaultPrivilegeGivesTheTenantRoleATable`).
- **Үлдсэн:** tenant role `goose_db_version`-ийг уншсаар (хэрэггүй ч хор хөнөөлгүй); хувилбарын sequence-ийн
  USAGE хэвээр.
