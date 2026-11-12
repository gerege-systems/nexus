### Changed — Өгөгдлийн сангийн тест production-ий role-оор ажиллана (`testutil.AppPool`, ratchet) (2026-11-13)

- **Юу:** `internal/testutil`-д `AppPool(t)` — session user нь `gerege_nexus_api`, dbguard суусан,
  холбоос бүрийг context-оос холбодог pool (production-ий pool-той ижил; эхлэхдээ platform path болон
  tenant path ямар role-оор ажиллаж байгааг DB-ээс асууж баталгаажуулна) — ба
  `AsTenant(t, tenantID, userID, allowed...)`, `TenantContext`, `PersonContext`. Fixture-ийг superuser
  (`testutil.DB`) бичсээр, шалгаж буй код нь AppPool дээр.
- **Шилжүүлсэн (8 файл):** `workspace/signing/store_db_test.go` (байгууллагын хүсэлт →
  `gerege_nexus_tenant`, sweep → `gerege_nexus_api`), `workspace/auth/` — `lockout_test.go`,
  `rehash_db_test.go`, `session_idle_test.go`, `login_failed_audit_db_test.go`, `launch_test.go`,
  `maintenance_exit_test.go` (нэвтрэлтийн өмнөх platform path), `workspace/access/cache_test.go`
  (`RequirePermission`-ий асуулга, байгууллагад холбосон).
- **Ratchet:** `internal/db_role_tests_test.go` — DB-г шууд нээдэг (`testutil.DB/DSN`,
  `TEST_DATABASE_URL`, `nexustest.Open`) боловч role холбодоггүй `_test.go` файлын жагсаалт. Одоо 92-оос
  **50** нь жагсаалтад; жагсаалт зөвхөн багасна — шинэ ийм файл, эсвэл аль хэдийн role холбосон файлын
  мөр үлдвэл тест унана.
- **Яагаад:** CI superuser-ээр холбогддог тул 99 DB тестийн 64 нь дутуу GRANT, policy-г хэзээ ч
  харахгүй байв (өгөгдлийн сангийн шинжилгээ M7 / 034).
- **Илэрсэн зөрүү (засаагүй, migration шаардана):** гэрийн «Баримтын сан» (`signedListHandler`,
  `libraryScope{userID}`) хүсэлтийн context нь гэрт холбогддог, харин `workspace.esign_sign_sessions`-д
  `gerege_nexus_tenant`-д зөвхөн `tenant_isolation` байдаг — тул хүн өөр байгууллагад зурсан гарын
  үсгээ гэрээсээ уншиж, тэмдэглэл бичиж чадахгүй (superuser тест ногоон байсан). Тэр хэсгийг тестэд
  superuser-ээр үлдээж, шалтгааныг тайлбарт бичсэн.
- **Шалгасан:** CI (`go test -race -p 1`, бодит DB). Локалд ажиллуулаагүй.
- **Үлдсэн:** жагсаалтын 50 файл; туслах функцээр (өөр файлд тодорхойлсон) DB нээдэг файлыг ratchet
  харахгүй.
