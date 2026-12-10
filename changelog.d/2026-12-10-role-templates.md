### Added — Апп санал болгох дүр зарлана (`nexus.RoleTemplate`) (2026-12-10)

- **Юу:** Апп `RoleTemplates()`-оор (гадаад, package апп нь манифестын `roles`-оор) байгууллагад бэлэн
  дүр санал болгоно. Жишээ нь сургуулийн «Багш», «Нягтлан» дүр, тус бүр нь аппын өөрийн эрхүүдтэй.
  - Installer дүрийг тухайн байгууллагад нэг удаа үүсгэнэ: апп суулгах, эсвэл загварыг авчирсан
    хувилбар руу шинэчлэх үед. Үүссэн дүрд загварын эрхүүд олгогдоно.
  - Тэр мөчөөс хойш дүр байгууллагын өөрийнх. Админы нэр солих, эрх хасах, устгах өөрчлөлтийг
    дараагийн шинэчлэл буцаахгүй, зөвхөн шинэ хувилбарын нэмсэн эрхийг өгнө.
  - Загвар зөвхөн аппын өөрийн, root-only биш эрхийг нэрлэнэ (`nexus.ValidateRoleTemplates`,
    `catalog.ValidateManifest`).
- **Яагаад:** Байгууллага Access control-оо тохируулаагүй үед зөвхөн `manager`, `user` дүр байдаг. Олон
  мэргэжлийн ажилтантай апп (eduge.mn: захирал, багш, нягтлан, номын санч…) байгууллага бүрээр ижил
  дүрүүдийг гараар үүсгүүлдэг байсан.
- **Хаана:**
  - `pkg/nexus/roles.go`
  - `pkg/catalog/manifest.go` (`Roles`)
  - `internal/workspace/appinstall/installer_roles.go`, `installer.go` (event-ийн `role_codes`)
  - `docs/MODULES.md` «Санал болгох дүрүүд»
  - Migration байхгүй.
- **Шалгасан:**
  - `TestRoleTemplatesAreHeldToTheAppsOwnPermissions`.
  - `TestASuggestedRoleIsPlacedOnceAndThenTheOrganisations`, `TestAnUpgradeBringsTheRolesAnAppStartsToSuggest`:
    `testutil.AppPool` дээр, tenant ба login дүрээр.
  - `pkg/...`, `internal/workspace/appinstall`, `access`, `server` багцын тестүүд.
