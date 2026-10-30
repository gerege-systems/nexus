# Өөрчлөлтийн түүх

Gerege Nexus-ийн хувилбар бүрийн өөрчлөлт. Формат: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
хувилбар: [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Гаргаагүй бичлэг
[`changelog.d/`](changelog.d/README.md)-д файл тус бүрээр бичигдэж, release-ийн өмнө нэгтгэгдэнэ.

## [Unreleased]

## [1.83.0] - 2026-10-30

### Changed — Шинэ репо, шинэ module зам (breaking)

- **Юу:** nexus.gerege.net `gerege-systems/nexus` репоноос гарна (`nexus-gerege-private` archive болно). Go module
  зам `github.com/gerege-systems/nexus-gerege-private/backend` → `github.com/gerege-systems/nexus/backend`; image-ууд
  `ghcr.io/gerege-systems/nexus/{backend,frontend}`. Distribution бүр import ба `go.mod`-оо шинэ зам руу солих ёстой
  ([төлөвлөгөө](docs/plans/2026-10-30-nexus-plan-7-cutover.md)). Өгөгдлийн сан өөрчлөгдөхгүй.

### Changed — хувийн байгууллага бусад tenant-тай адил харагдана (2026-10-30)

- **Юу:** хүний sandbox байгууллагын нэр « · Sandbox» дагаваргүй — хүний нэр л (жишээ нь «Батболд»). Сэлгэгч,
  профайлд тусдаа «Sandbox» тэмдэг байхгүй; бусад tenant шиг нэр + slug. Профайлын гарчиг, товч «Хувийн
  байгууллага» (англиар «Personal organisation»). Ажиллагаа өөрчлөгдөөгүй: зөвхөн test горим, хуулийн нэр, регистр,
  ТТД-гүй.
- **Өгөгдөл:** migration `00170_a_sandbox_is_named_by_its_person.sql` — `registry.found_sandbox` дагаваргүй; байгаа
  sandbox-ын « · Sandbox» дагаврыг арилгана (Down буцааж нэмнэ).
- **Хамаарахгүй:** mini app-ын «sandbox» (тест төлбөрийн орчин) — өөр ойлголт.

### Changed — sandbox-гүй хүнд 204 (2026-10-30)

- **`GET /api/v1/me/sandbox`:** туршилтын байгууллагагүй хүнд `404 no_sandbox` биш `204` хариулна — байхгүй нь алдаа
  биш, хариулт; самбар бүр ачаалалд браузерын консолд улаан алдаа үлдээдэг байв. Вэб клиент 204-ийг `null` гэж уншина.

### Changed — сүлжээгүй хуудас шинэ загвараар (2026-10-30)

- **Юу:** сүлжээгүй үед гарах хуудас (`public/offline.html`) «багангүй» загварын өнгө, хэлбэрийг авлаа: индиго
  товч (`#3f43bb`), Inter, 16px булантай карт, `#f5f6fa` дэвсгэр. Харанхуй горим платформын өнгөөрөө үлдэнэ.

### Changed — frontend бүтэц: src/app, features, shell, shared (2026-10-30)

- **Юу:** `frontend/` шинэ бүтэцтэй боллоо: `src/app` (route), `src/features/<нэр>/` (feature бүрийн дэлгэц,
  `api.ts`, туслах), `src/shell/` (хүрээ: layout, цэс, theme, icon), `src/shared/` (API client, i18n, hook,
  motion, brand). `components/`, `lib/` хасагдсан; файлын нэр kebab-case; Prettier (`npm run format:check` CI-д).
- **Дүрэм:** `tests/structure.test.mjs` — shared дээш import хийхгүй; feature хоорондын болон shell → feature
  import жагсаалтаар (шалтгаантай); 500 мөрөөс урт файл, 30 мөрөөс урт `page.tsx` томрохгүй.
  Файл зөөх: `node scripts/move-files.mjs <map.json>`. Дэлгэрэнгүй: `frontend/AGENTS.md`.
- **Ажиллагаа:** өөрчлөгдөөгүй — URL жагсаалт хуучин репотой ижил (`scripts/parity.sh`), CSS bundle байт
  тутамд ижил, build, unit, Playwright тест бүгд.
- **Дараа нь:** 3b нэг API давхарга, 3c theme, 3d нимгэн хуудас ([төлөвлөгөө](docs/plans/2026-10-30-nexus-plan-3-frontend-structure.md)).

### Fixed — eID mock rail: CA руу юу ч явахгүй (2026-10-30)

- **Юу:** `EID_MOCK_MODE` горимд `/me/representations` 502 өгдөг байв: байгууллагын төлөөллийг `eidmongolia`
  үйлчилгээ өөрийн client-ээр уншдаг, тэр нь зөвхөн `EID_SIGN_MOCK_MODE`-ийг хардаг тул жинхэнэ CA руу RP нууцгүй
  явж 401 авдаг байв. Өмнөх засвар зөвхөн `identity/eid`-ийн client-ийг mock болгосон, тэр нь ч жинхэнэ client-ийг
  embed хийж хоёрхон method-ийг дарж бичсэн тул бусад нь CA руу явах боломжтой байв.
- **Шийдэл:** нэг `rp.Mock` (`backend/internal/platform/eid/rp/mock.go`) — `rp.Client`-ийн method бүрийг
  хэрэгжүүлнэ, юу ч embed хийхгүй (шинэ method нэмбэл compile хийгдэхгүй). eID client бүтээдэг хоёр үйлчилгээ
  хоёулаа mock горимд түүнийг авна. `EID_MOCK_MODE` гарын үсгийн mock-ийг ч асаана. `make dev-backend`
  `EID_MOCK_MODE=true`-тэй ажиллана (docker-compose-тэй адил).
- **Демо байгууллага:** mock иргэний төлөөлөл «Демо ХХК» (регистр `1234567`) — локалд байгууллага нээж турших.
- **Шалгасан:** `TestTheMockRailNeverReachesTheCA`, `TestEIDMockModeKeepsRepresentationsOffTheCA` — CA-г
  орлох сервер ямар нэг хүсэлт ирвэл тестийг унагана; хуучин кодон дээр
  `GET /organization/representations/...` гэж унасан.

### Added — хөгжүүлэлтийн mock нэвтрэлт (2026-10-30)

- **Юу:** eID mock горимд (`EID_MOCK_MODE`) бөгөөд `ENVIRONMENT` нь production биш үед `/login` дээр «Dev: sign in as
  AA90010111» товч гарна — нэг товшилтоор mock иргэнээр нэвтэрнэ. API `/auth/sso/config`-д `mock_login` гэж хариулна.
- **Mock eID бичлэг:** mock горимд профайлын eID дэлгэцүүд (`/profile/eid/*`: товч мэдээлэл, гэрчилгээ, төхөөрөмж,
  үйл ажиллагаа, хүүхэд, төлөөлөл) жинхэнэ CA руу биш mock-оос хариулна — өмнө нь RP нууцгүй тул 502 өгдөг байв.
- **Яагаад:** локал хөгжүүлэлтэд QR, утас хүлээлгүй нэвтрэх, eID дэлгэцүүдийг харах.
- **Хаана:** `backend/internal/workspace/identity/sso.go`, `frontend/src/features/auth/mock-login.tsx`.
- **Шалгасан:** `TestSSOConfigOffersMockLoginOnlyOnADevelopmentMockRail` (production-д гарахгүй), `tests/mock-login.test.tsx`, локал браузерт.

### Changed — консолын App Store-д цөм апп мэт харагдахгүй (2026-10-30)

- **Юу:** «Платформ», «Тохиргоо» нь апп биш, цөм өөрөө — консолын App Store-ийн жагсаалтад «цөмийнх» карт болж
  харагдахаа больсон. Дэлгэцүүд нь (байгууллага, хүмүүс, операторууд, тохиргоо, App Store) хэвээр. Ops — цөмийн
  суулгаж/устгаж болдог апп — жагсаалтад үлдэнэ.

### Changed — backend бүтэц: server, platform, workspace, console, testutil (2026-10-30)

- **Юу:** `backend/internal` шинэ бүтэцтэй боллоо. `kernel` → `platform` (eID нь `platform/eid/{rp,sign,flow}`,
  `gemini` → `platform/llm/gemini`, `memo` → `platform/cache/memo`, `appcatalog` → `platform/catalog`);
  `operator` → `console`; `person` → `workspace/person`; `pkg/host`-ийн угсралт ба `workspace/app` →
  `internal/server`, `internal/server/app`. `pkg/host` нь `Run` ба `Options` л үлдсэн нимгэн хаалга.
  Хоосон `internal/apps` хасагдсан. DB тест бүр нэг `TEST_DATABASE_URL`-ийг `internal/testutil`-ээр уншина.
- **Яагаад:** нэг ойлголт нэг газар, нэг угсралтын цэг ([төлөвлөгөө](docs/plans/2026-10-30-nexus-plan-2-backend.md)).
- **Ажиллагаа:** өөрчлөгдөөгүй — `api.txt`, `routes.txt` нэг ч мөр өөрчлөгдөөгүй, `route_chains.txt` зөвхөн
  багцын замаар; `scripts/parity.sh` хуучин репотой таван шалгалтаар ижил.
- **Шалгасан:** импортын дүрмийн тестүүд (`internal/planes_test.go`, `internal/workspace_layers_test.go`),
  бүх Go тест DB-тэй, canary `host.Run` дуудлагыг хөрвүүлнэ.

### Changed — frontend нэг API давхарга: request(), ApiError, useResource (2026-10-30)

- **Юу:** бүх HTTP дуудлага `frontend/src/shared/api/request.ts`-ийн нэг `request()`-ээр явна: core, console,
  documents, esign, miniapp, reports client-үүд, server-side болон хуудасны дуудлагууд. Алдааны нэг төрөл
  `ApiError` (401 → `Unauthorized`); серверийн алдааны бичвэрийг нэг `refusal()` задлана.
- **Дүрэм:** `fetch` зөвхөн `request.ts`-д (ESLint шалгана). 15 дэлгэц ачаалах төлөвөө `useResource`-ээр
  авдаг; гараар ачаалдаг 22 дэлгэц `tests/structure-allowlist.json`-д (`handLoaded`) шалтгаантайгаар
  жагсаагдана. Энэ жагсаалт зөвхөн багасна (`tests/structure.test.mjs` хамгаална).
- **Ажиллагаа:** дуудлага бүр `Accept-Language` илгээнэ; `Content-Type: application/json` зөвхөн string body-д.
  Серверээс алдааны бичвэр ирээгүй үед нөөц бичвэр нэгдсэн: `request failed with <status>` (өмнө "Request
  failed" эсвэл "HTTP <status>"). Бусад ажиллагаа өөрчлөгдөөгүй.

## [1.82.0] - 2026-10-29

- Шинэ репо `gerege-systems/nexus`-ийн эхлэл. 1.82.0 хүртэлх бүх түүх:
  `gerege-systems/nexus-gerege-private` (archive).
