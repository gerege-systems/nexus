### Security — `ENVIRONMENT` хаалттай талдаа унадаг болов: танигдаагүй утга = production (2026-11-12)

- **Зан үйл өөрчлөгдсөн (шинэчлэхийн өмнө унш):** өмнө нь зөвхөн яг `production` гэсэн утга хатуу горим
  асаадаг, бусад бүх утга — `prod`, `staging`, буруу бичсэн, огт тавиагүй — хөгжүүлэлтийн горим байсан.
  Одоо эсрэгээр: зөвхөн `development` ба `test` л сулруулна, **бусад бүх утга ба тавиагүй нь
  production**. Стандарт бус утгатай distribution шинэчлэлтийн дараа:
  - cookie `Secure` + HSTS-тэй болно (HTTP-ээр нэвтрэлт ажиллахгүй);
  - операторын консол `CONTROL_PLANE_HOST` ба `CONTROL_PLANE_ALLOWED_CIDRS` (эсвэл
    `CONTROL_PLANE_ALLOW_ALL=true`) шаардана, үгүй бол 404;
  - `INTEGRATION_ENCRYPTION_KEY` байхгүй бол TOTP бүртгэл ба OIDC түлхүүр солилт татгалзана;
  - mock ажиллахгүй, loopback буцах хаяг зөвшөөрөгдөхгүй;
  - production-ын асах үеийн шалгалт (`ValidateProduction`) бүрэн үйлчилнэ: HTTPS `PUBLIC_ORIGIN`,
    `ALLOWED_ORIGINS`, `SSO_DEFAULT_CLIENT_SECRET`, `EID_VERIFY_RESPONSE=enforce`, mock
    унтраалттай — аль нэгэнд тэнцэхгүй бол backend **асахгүй** (`SEED_DEMO_DATA` үл хэрэгсэгдэж,
    `ERROR` лог бичнэ).

  Танигдаагүй утга өөрөө асахгүй байх шалтгаан биш: `prod` гэж бичсэн, тохиргоо нь production-ынх
  суулгац хатуу горимд асаж, лог-д нэг удаа `ERROR` гарна — `ENVIRONMENT is unset or not a recognised
  value; this deployment is treated as production`, `value`-д бичсэн утга нь. Өмнө нь тавиагүй +
  HTTPS `PUBLIC_ORIGIN` үед асахаас татгалздаг байсан тусдаа шалгалт (`refuseImplicitEnvironment`)
  хасагдсан: тийм суулгац одоо production болж асна (шалгалтуудад тэнцвэл).
  **Хийх зүйл:** суулгацын `.env`-д `ENVIRONMENT=production` гэж тодорхой бич; локалд backend-ыг
  гараар асаахдаа `ENVIRONMENT=development`, тест ажиллуулахдаа `ENVIRONMENT=test`.
- **Яагаад:** бүх сулруулалт «production биш» гэсэн нэг хариултаас хамаардаг — `Secure`-гүй cookie,
  HSTS-гүй хариу, e-ID mock, дурын host/хаягаас нээгдэх консол, битүүмжлээгүй TOTP нууц ба OIDC
  түлхүүр. Тэр хариулт яг нэг мөртэй тэнцэх эсэхээр шийдэгддэг байсан тул env файлын нэг үсгийн
  алдаа эсвэл мартагдсан мөр серверийг чимээгүйхэн хөгжүүлэлтийн горимд оруулдаг байв.
- **Хаана:** [`mock.go`](../backend/internal/platform/config/mock.go) — `IsProduction()` хэвээр ганц
  шийдвэрийн цэг, хэрэглэгч талд шинэ шалгалт нэмээгүй; [`production.go`](../backend/internal/platform/config/production.go)
  (`reportUnrecognisedEnvironment`). Нэрлэсэн орчин: [`ci.yml`](../.github/workflows/ci.yml),
  [`release.yml`](../.github/workflows/release.yml), [`downstream.yml`](../.github/workflows/downstream.yml),
  [`distribution-ci.yml`](../.github/workflows/distribution-ci.yml) (`ENVIRONMENT: test`),
  [`makefile`](../makefile) (`dev-backend`, `seed` → `development`; `test` → `test`),
  [`dev-packages.sh`](../scripts/dev-packages.sh). Баримт: [`.env.example`](../.env.example),
  [`OPERATIONS.md`](../docs/OPERATIONS.md) «ENVIRONMENT хувьсагч», [`README.md`](../README.md),
  [`DEVELOPMENT.md`](../DEVELOPMENT.md), [`SECURITY.md`](../SECURITY.md). Migration байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `staticcheck` (хөндсөн багцууд), `CGO_ENABLED=0 go test ./...` хоёр горимд — `ENVIRONMENT` тавиагүй ба
  `ENVIRONMENT=test` — 93 багц ногоон (DB шаарддаг тестүүд локалд алгасагдсан). Шинэ тестүүд:
  `TestOnlyANamedNonProductionEnvironmentIsNotProduction` (тавиагүй, `prod`, `Production`,
  ` production `, `development`, `test` …), `TestAnUnrecognisedEnvironmentIsValidatedAsProduction`,
  `TestStartupNamesAnUnrecognisedEnvironment`; хэрэглэгч талд тавиагүй/`prod` = хаалттай гэдгийг
  TOTP битүүмжлэл, консолын host ба хаягийн хаалга, edge views дээр шалгасан. «Тавиагүй = сул» гэдэгт
  найдаж байсан тестүүд орчноо нэрлэдэг болсон (12 файл).
- **Үлдсэн:** DB-тэй тестүүдийг зөвхөн CI баталгаажуулна (`TestTheSystemCheck`, `signer_db_test.go`,
  identity-ийн `*_db_test.go`/`google_binding_e2e_test.go` засагдсан). Локалд DB-тэй ажиллуулахдаа
  `ENVIRONMENT=test` өгөхгүй бол зарим нь production горимд унана. Ажиллаж буй суулгацын
  `ENVIRONMENT`-ийн утга өөр репод (proxmox-gerege-net) байгаа тул шалгаагүй — deploy-ийн өмнө
  шалгах хэрэгтэй. Frontend-ийн telemetry шошго (`instrumentation.ts`) түүхий утгыг хэвээр уншина.
