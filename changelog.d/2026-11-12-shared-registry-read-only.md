### Security — Нийтийн registry-г request уншина, бичихгүй (2026-11-12)

- **Юу:** RLS-гүй, бүх байгууллагад нийтлэг долоон хүснэгт дээр `gerege_nexus_tenant`:
  `registry.permissions`, `registry.apps`, `registry.app_versions` — зөвхөн SELECT (эрхийн засварлагч,
  App Store, хувилбарын түүх); `registry.feature_flags`, `registry.store_app_versions`,
  `registry.app_dependencies`, `registry.eid_sign_state` — ямар ч эрхгүй (request-ээс уншдаг код байхгүй).
- **Бичигчид шилжсэн:**
  - Апп суулгах/шинэчлэх: аппын permission-ийг `registry.permissions`-д бүртгэх нь суулгалтын
    транзакцаас өмнө, platform path-аар (`dbguard.OnPlatformPath`, модулийн schema-тай адил);
    транзакц зөвхөн тухайн байгууллагын үүрэгт олгоно (`appinstall/installer_permissions.go`,
    `installer.go`). Суулгалт унавал бүртгэгдсэн permission үлдэнэ — хоёр дахь байгууллага суулгахад ч тийм.
  - Каталог sync (`AppInstaller.SyncCatalog`): байгууллагын «шинэчлэл шалгах» товч (`POST /admin/store/sync`)
    tenant role-оор `registry.apps`/`app_versions`-д бичдэг байсан — одоо `nexus.WithoutWorkspace`.
    Boot ба timer аль хэдийн platform path; консолын дуудлага өөрийн operator role-оо хадгална.
  - Гарын үсгийн ceremony-ийн төлөв (`eidmongolia/state.go`): `eid_sign_state`-д байгууллага/хүнийг заах
    багана байхгүй (түлхүүр нь usecase-ийнх, эзэмшлийг usecase шалгадаг) тул policy биш — Set/Get
    platform path-аар, sweep-тэй адил.
- **Яагаад:** аль ч байгууллагад холбогдсон холболт эдгээрийг байгууллага дамнан уншиж, бичиж чаддаг байв:
  feature flag/kill switch, `root_only`-ийг бүх байгууллагад шийдэх permission бүртгэл, манифест ба багцын
  sha256, байгууллага бүрийн гарын үсэг зурж буй PDF.
- **Хаана:** migration `00209_tenant_role_privileges.sql` (2-р хэсэг).
- **Шалгасан:** `db/migrations/tenant_role_privileges_test.go`; `appinstall/registry_roles_db_test.go`
  (api-ийн сесстэй, dbguard-тай pool дээр: суулгалт tenant role-оор үүрэгт олгоно, sync бичнэ, tenant role
  шууд бичвэл 42501); `eidmongolia/state_roles_db_test.go`; `appinstall/rootonly_db_test.go` шинэчлэгдсэн.
- **Мэдэгдэх зүйл:** registry-ийн эдгээр хүснэгтийг tenant role-оор шууд уншдаг/бичдэг distribution-ий код
  42501 авна. Консолын каталог sync өөрчлөгдсөн каталогийг `registry.apps`-д бичиж чадахгүй хэвээр
  (operator role-д INSERT байхгүй — энэ өөрчлөлтөөс өмнөх асуудал, тусдаа засна).
