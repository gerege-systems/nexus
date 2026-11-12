### Fixed — Платформын мэдэгдэл, засварын горимын мөр огт зурагддаггүй байсан (2026-11-12)

- **Юу:** `GET /api/v1/auth/me` мэдэгдлүүдээ `"Notices"` (том үсгээр) түлхүүрээр, засварын горимын
  мэдэгдлийг `kind: "Maintenance"` гэж илгээдэг байсныг `"notices"`, `"maintenance"` болгов. Засварын
  үед бичих хүсэлтэд өгдөг 503-ын биеийн `"Maintenance"` түлхүүр мөн `"maintenance"` болсон. Frontend
  тэр 503-ыг (`maintenance.active === true`) таньж, «Серверт алдаа гарлаа» гэсэн ерөнхий мөрийн оронд
  серверийн өөрийнх нь (операторын бичсэн) мессежийг харуулна; бусад бүх 5xx өмнөх шигээ ерөнхий
  мөртэй. `Identity` төрөлд `is_root` нэмэгдэж, `dashboard` нь серверийн үнэхээр илгээдэг
  `"classic" | "custom"` болов (өмнө нь `"core" | "board"` гэж хуучирсан байсан).
- **Яагаад:** JSON түлхүүр том жижиг үсэг ялгадаг. Бүрхүүл `user.notices`-ийг уншдаг тул утга нь үргэлж
  `undefined`, `PlatformNotices` үргэлж `null` буцаадаг байв: консолоос цацсан зарлал ч, засварын
  горимын мөр ч хэрэглэгчид хэзээ ч харагдаагүй. Түлхүүр таарсан байсан ч `"Maintenance"` нь бүрхүүлийн
  `=== "maintenance"` шалгалттай таарахгүй тул «зөвхөн унших» хар мөр биш энгийн зарлал болж зурагдах
  байв. Засварын үед хадгалах гэсэн хүн мөргүй, дээр нь «серверт алдаа гарлаа» гэсэн хариу авдаг байв.
  Буруу тал нь backend: тухайн хариуны бусад бүх талбар snake_case, `registry.announcements.kind`-ийн
  CHECK ба консол аль аль нь жижиг үсгээр `maintenance` гэдэг.
- **Хэрэглэгчид:** `Notices` / `Maintenance` түлхүүрийг уншдаг хэрэглэгч олдоогүй — web frontend
  (`notices`-ийг л уншдаг), `native-apps/` (Swift, Kotlin, C# — `/auth/me`-г дууддаггүй, эдгээр нэрийг
  агуулаагүй), `backend/pkg` (экспортолсон гадаргуу өөрчлөгдөөгүй), backend-ийн тест ба golden файлууд.
  Тиймээс хэнийг ч эвдэхгүй.
- **Хаана:** [`me.go`](../backend/internal/workspace/auth/me.go) (хариу нь `map`-ийн оронд `meResponse`
  struct), [`accessmode.go`](../backend/internal/workspace/auth/accessmode.go) (`readOnlyRefusal`,
  `noticeKindMaintenance`), [`error.ts`](../frontend/src/shared/api/error.ts),
  [`access.ts`](../frontend/src/shell/access.ts). `frontend/src/shell/layout.tsx` өөрчлөгдөөгүй.
- **Гэрээний тест:** хоёр талын уншдаг НЭГ fixture —
  [`testdata/me.json`](../backend/internal/workspace/auth/testdata/me.json),
  [`testdata/maintenance_refusal.json`](../backend/internal/workspace/auth/testdata/maintenance_refusal.json).
  Backend: [`me_contract_test.go`](../backend/internal/workspace/auth/me_contract_test.go) жинхэнэ
  struct-ийг marshal хийж fixture-тэй яг тэнцүүг шалгана (DB-гүй);
  [`me_contract_db_test.go`](../backend/internal/workspace/auth/me_contract_db_test.go) засварын горим
  асаалттай, зарлалтай үед жинхэнэ `HandleMe` ба `RefuseIfReadOnly`-ийн гаралт fixture-ийн хэлбэртэй
  (түлхүүр, төрөл), kind нь fixture-ийнхтэй ижил болохыг шалгана. Frontend:
  [`me-contract.test.tsx`](../frontend/tests/me-contract.test.tsx) тэр fixture-ээр бүрхүүлийг зурж гурван
  мөр гарч, засварынх нь хар мөр болохыг, мөн `Identity`-ийн талбарууд fixture-ийн түлхүүртэй яг
  таарахыг шалгана; [`describe-error.test.ts`](../frontend/tests/describe-error.test.ts) 503-ын
  fixture-ээс серверийн мессеж гарч, бусад 5xx ерөнхий мөртэй үлдэхийг шалгана.
- **Хэрхэн шалгасан:** `gofmt -l .`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` локалд ногоон. Хуучин алдааг буцааж оруулахад (`json:"Notices"`,
  `"Maintenance"`) backend-ийн хоёр тест унасан. DB шаардсан тест ба frontend-ийн vitest, tsc, eslint,
  prettier локалд ажиллаагүй (Postgres, node_modules байхгүй) — CI ажиллуулна.
- **Үлдсэн:** API-ийн төрлүүдийг Go handler / OpenAPI-аас үүсгэх нь шинжилгээний урт хугацааны зөвлөмж
  бөгөөд энэ засварт ороогүй: гараар бичсэн ~3,900 мөр client хэвээр, гэрээний тест зөвхөн `/auth/me`
  ба засварын 503-ыг хамарна. `shared/api/client.ts`-ийн `getMe` төрөлд `is_root`, `dashboard`
  нэмээгүй (файл мөрийн хязгаартаа тулсан; тест дэд олонлог байхыг шалгана). Native shell ба
  төхөөрөмжийн шугамын хүрээ (`workAreaOnly`) мэдэгдлийн мөрийг зурдаггүй хэвээр — тусдаа шийдвэр.
