# Өөрчлөлтийн түүх

Gerege Nexus-ийн хувилбар бүрийн өөрчлөлт. Формат: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
хувилбар: [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Гаргаагүй бичлэг
[`changelog.d/`](changelog.d/README.md)-д файл тус бүрээр бичигдэж, release-ийн өмнө нэгтгэгдэнэ.

## [Unreleased]

## [1.86.0] - 2026-10-30

### Changed — Утсан дээр консол, байгууллага, хувийн гэр нэгдсэн mobile загвараар (2026-10-30)

- **Юу:** 768px-ээс нарийн дэлгэц (ба embed шугам) «Mobile App — нэгдсэн prototype»-ийн дагуу нэг frame-тэй
  (`frontend/src/shell/phone-frame.tsx`): дээд мөрөнд лого (цэс нээнэ), ажлын орчин сонгогч (доороос гарах sheet,
  «Гарах»), хонх; дэд хуудсанд логоны оронд «‹», сонгогчийн оронд гарчиг. Цэс зүүнээс — хэрэглэгч, бүлгүүд,
  Харанхуй горим, гарах. Доод tab: консол — Самбар · Оператор · Байгууллага · Хэрэглэгч · Тохиргоо; байгууллага —
  Самбар · Дэлгүүр · Гишүүд · Тохиргоо; хувийн гэр — Самбар · Дэлгүүр · Тохиргоо.
- **Дэлгэцүүд:** консолын самбар (Профайл / Үйл явдал / Эрүүл мэнд), Операторууд (урих, эрх, түдгэлзүүлэх sheet),
  Хэрэглэгчид (шүүлтүүр, дэлгэрэнгүй sheet), Байгууллагууд, RP өргөдөл, Тохиргоо; байгууллагын самбар (Эхлэлийн 4
  алхам), Үйл явдал, Дэлгүүр, Гишүүд, Тохиргоо; хувийн Тохиргоо (бүлэглэсэн мөрүүд, Аюулгүй байдал самбараас
  энд шилжив); нэвтрэх. Нийтлэг хэсгүүд `frontend/src/shared/phone-ui.tsx`, `phone-bar.tsx`, `phone-events.tsx`.
- **Сонгодог болсон:** байгууллагын ба хувийн цагийн бүс, хэл, валют чөлөөт текст биш, жагсаалтаас сонгоно
  (`frontend/src/shared/intl-choices.ts` — браузерын `Intl` жагсаалт).
- **Мөн:** Chrome монгол `RelativeTimeFormat`-гүй тул «2 цагийн өмнө» гараар; хүснэгт утсан дээр карт болно;
  товч, tab дор хаяж 44px. Desktop өөрчлөгдөөгүй.
- **Оруулаагүй (API алга):** байгууллагын профайлын хувь ба «Баталгаажуулах», онлайн байдал, хэрэглэгчийн эрх солих /
  түдгэлзүүлэх, гишүүнийг имэйлээр урих, операторын Passkey ба мэдэгдлийн тохиргоо.
- **Шалгасан:** frontend `vitest` бүгд давсан; дэлгэц бүрийг локал 390–500px өргөнд нээж шалгасан.

### Changed — App Store: локал жагсаалт глобал каталогоос гараар бүрдэнэ (2026-10-30)

- **Юу:** байгууллагын App Store (`/store/apps`, хувийн `/me/apps`) ба консолын App Store (`/cp/apps`) глобал
  каталогийн (appstore.gerege.net) бүх аппыг биш, зөвхөн **локал** аппуудыг санал болгоно: оператор глобал каталогоос
  хайж нэмсэн апп, мөн энэ binary-д компайлдсан ба түгээлтийн default аппууд (мөргүйгээр локал). Локал биш аппыг
  суулгах, идэвхжүүлэх хүсэлт «апп олдсонгүй» (404) гэж татгалзана. `registry.tenant_app_access` (байгууллагын
  зөвшөөрсөн аппууд) дээр нь хэвээр үйлчилнэ.
- **Консол:** `/cp/apps` «Локал» ба «Глобал» табтай, хоёуланд нь «Бүгд / Консол / Байгууллага» шүүлтүүр. Локал:
  консолын аппууд суулгах/идэвхжүүлэх товчтойгоо, байгууллагын аппууд «Хасах»-тай. Глобал: хайлт, мөр бүрт «Нэмэх»
  эсвэл «Локалд байгаа». API: `GET /api/platform/v1/catalog/global?q=&kind=`, `GET /catalog/local`,
  `POST /catalog/local {app_id, reason}`, `DELETE /catalog/local/{id}` — бичих нь `settings.write` эрхтэй
  операторт, операторын аудитад `catalog.local_add` / `catalog.local_remove`.
- **Хасах:** апп зөвхөн дэлгүүрээс гарна — суусан байгууллага, өгөгдөл, цэс, автомат шинэчлэл нь хэвээр; суусан
  аппуудын дэлгэц дээр унтрааж, устгаж болно. Унтраасны дараа дахин идэвхжүүлэхийн тулд локалд буцааж нэмнэ.
- **Хаана:** migration `00173_local_app_store.sql` (`registry.local_apps`: `app_id`, `kind` = `console` |
  `organisation`, `added_by`, `added_at`); дүрэм `backend/internal/platform/catalog/local.go`,
  `backend/internal/workspace/appinstall/local.go`, `backend/internal/console/catalog/local.go`; UI
  `frontend/src/features/console/app-store.tsx`, `global-apps.tsx`.
- **Байгаа өгөгдлийн сан:** migration өнөөдөр хаана ч суусан аппуудыг (байгууллага, хувь хүн → `organisation`,
  консол → `console`) локал жагсаалтад оруулна — ашиглагдаж буй апп алга болохгүй. `registry.apps`-д мөргүй id
  (консолын цөмийн аппууд) алгасагдана.
- **Шалгасан:** seed-ийн DB тест, дэлгүүрийн шүүлт (нэмээгүй апп жагсаалтад гарахгүй, суухгүй; компайлдсан нь
  гарна), нэмэх/хасах handler (эрх, аудит), frontend-ийн табууд, шүүлтүүр, «Нэмэх»; backend `go test -p 1 ./...`
  шинэ сан дээр, frontend `vitest` бүгд давсан.
- **Локал хөгжүүлэлт:** `make dev-backend` глобал App Store-той холбогдоно (`APP_CATALOG_URL=https://appstore.gerege.net/api/v1/registry`,
  нийтийн түлхүүр нь `/.well-known/appstore-keys.json`-оос) — консолын «Глобал» табаас апп нэмж туршина.
- **Migration-ы дугаар:** main-д `00171_a_notification_may_only_ring` орсон тул энэ migration `00173` боллоо.
  Branch-ийг 00171 гэж хэрэгжүүлсэн локал DB-д goose 00171-ийг (мэдэгдэл) алгасна — тийм DB-г дахин үүсгэнэ.

### Removed — Wallet ба mini app консолын дэлгэц цөмөөс гарав (2026-10-30)

- **Юу:** `mn.gerege.bank` (Gerege Wallet) ба `mn.gerege.miniapp` (mini app-ын хөгжүүлэгчийн консол, төлбөр,
  review дараалал)-ын бүх дэлгэц, клиент, орчуулга, тест цөмөөс устав: `/apps/bank`, `/apps/miniapp`,
  `/account/wallet`, `/account/miniapps`, `/dev/miniapp`, нийтийн төлбөрийн `/pay/*` хуудас (ба AASA-ийн `/pay/*`,
  `BRAND_IOS_APP_URL`). Хүний гэрийн хэтэвчийн картууд, «Гүйлгээ» таб, mini app-ын мөр, mobile шугамын «Хэтэвч»
  таб ба дэлгэц, хөгжүүлэгчийн тоймын «Mini апп ба төлбөр» карт хамт гарав.
- **Яагаад:** Wallet нь App Store-оос суудаг бие даасан mini app болж тусдаа репод хөгжинө.
- **Үлдсэн:** ерөнхий mini app хост — `/apps/ext/[slug]`, `POST /miniapps/{slug}/launch`, guest протокол,
  `miniapp-sdk.js`, embed шугам ([Mini app](docs/MINI_APPS.md)). `launchMiniApp` клиент
  `frontend/src/shared/miniapp-launch.ts` руу шилжив.
- **Native:** iOS, Android-ын доод табаас «Хэтэвч» хасагдав (Нүүр · Баримт · Скан · Апп).
- **Анхаар:** geregeapp.mn (`app-gerege-nexus`) энэ цөмийн `web` образыг ашигладаг тул шинэ образ руу шилжвэл
  bank, miniapp-ын дэлгэцгүй болно.
- **Шалгасан:** `tsc`, `eslint`, `vitest` (бүтэн), `next build`, Android unit тест, iOS build, `go build`,
  `go test ./internal/workspace/pushtokens/...`.

## [1.85.0] - 2026-10-30

### Added — Хүн профайлаасаа и-мэйлээ солино; мэдэгдэл и-мэйлээр явах эсэхийг модуль хэлнэ (2026-10-30)

**Юу:** хуучин репод (`nexus-gerege-private`) хөлдөөсний дараа гарсан 1.83.0, 1.83.1 энэ репод орж ирэв.

- **И-мэйл солих:** «Нэвтрэх нэр ба нууц үг» картын эхний мөр «И-мэйл». Шинэ хаяг руу 6 оронтой код
  (10 минут, 5 оролдлого, 60 секунд тутам дахин) — `GET /profile/email`, `POST /profile/email/start`,
  `POST /profile/email/confirm`. Платформын зохиосон хаяг (`*.invalid`, `<тоо>@gemail.com`) нүүр,
  мэндчилгээнд харагдахаа болив (`src/shared/shown-email.ts`).
- **Мэдэгдлийн и-мэйл:** `nexus.Notification.SendEmail`. Мэдэгдэл анхдагчаар зөвхөн хонхоор; модуль
  `SendEmail: true` гэвэл баталгаажсан хаягтай хүнд и-мэйлээр давхар явна. Хувийн Тохиргоонд «И-мэйлээр
  ирэх мэдэгдэл» карт (`GET /me/notifications/email-kinds`).

**Яагаад:** хуучин репогийн 1.83.0 production-д ажиллаж байсан; 1.84.0 (энэ репо) түүнийг агуулаагүй тул
шилжилтээр и-мэйл солих боломж алга болсон байв.

**Migration-ы дугаар:** production-ий өгөгдлийн сан хуучин репогийн `00170_a_person_changes_their_email`-ийг
аль хэдийн хэрэгжүүлсэн (goose хувилбар 170), тиймээс энэ репогийн `00170_a_sandbox_is_named_by_its_person`
алгасагдаж байв. Одоо: 00170 — и-мэйл (production-тэй ижил), 00171 — `notification_may_only_ring`,
00172 — sandbox-ийн нэр. 1.83.0/1.84.0-аар 00170-г sandbox болгож хэрэгжүүлсэн локал DB-д `user_id` багана
байхгүй — тийм DB-г дахин үүсгэнэ.

**Distribution-уудад:** `nexus.Notify`-гаар и-мэйл явуулдаг байсан мэдэгдэлд `SendEmail: true` нэмнэ —
үгүй бол зөвхөн хонхонд очно.

**Шалгасан:** `go test ./...` шинэ PostgreSQL дээр (`TEST_DATABASE_REQUIRED=1`, migration 172 хүртэл);
`tsc`, `eslint`, `vitest` (699); `native-apps/sync-i18n.sh`.

## [1.84.0] - 2026-10-30

### Changed — хянах самбар, тохиргоо: байгууллага, хувь хүн, консол (2026-10-30)

- **Байгууллагын Хянах самбар:** «Профайл» (тоймын картууд) ба «Үйл явдал» (мэдэгдлийн хажууд, ижил өргөнтэй). Үйл
  явдлын мөр дунд баганадаа юу болсныг үгээр (сольсон байгууллагууд, апп, нэвтрэх арга) — картын өргөнөөр.
- **Байгууллагын Тохиргоо** (`/settings`, цэсэнд нэг мөр, табууд нь доор нь): «Бүртгэл» (эхний таб — бүртгэлийн
  маягт, үндсэн тохиргоо, хаалга; засварлах нь админд), «Эрхийн тохиргоо», «Холболтууд» (админд). Байгууллагын
  хуудас хувийн гэрээс нээгдвэл session байгууллага руу шилжинэ (`OrganisationOnly`).
- **Хувийн гэр:** «Аппууд» таб хасагдав (аппууд «Профайл»-ын карт). Хувийн Тохиргоо: «Бүртгэл» (эхэнд — нэр, утас,
  хэл, цагийн бүс, нэвтрэх арга, passkey, хоёр шатлалт, бүртгэлээ устгах) ба «Харагдах байдал»
  (`/account/settings/appearance`).
- **Консол:** Хянах самбар хэрэглэгчийн самбарын загвараар — «Профайл», «Үйл явдал» (идэвхтэй дохиотой мэдэгдлийн
  картын хажууд), «Платформын эрүүл мэнд» (`/cp`) гурван таб, мэндчилгээ дээр нь; эрүүл мэнд цэсэнд тусдаа мөргүй.
  «Операторууд» цэсэнд «Хянах самбар»-ын дараа, хоёрдугаарт.
  Тохиргоо 10 табаас 4: «Бүртгэл» (операторын нэр, нууц үг, eID), «Платформ» (Ерөнхий, Нэвтрэлт, AI, AI туслах,
  Хяналт, Холболтууд — нэг хуудсанд, «Бүгд»-ээр шүүнэ), «Зарлал», «Шинэчлэл». App Store цэс, табаас хасагдав
  (`/cp/apps` хуудас хэвээр). Хэрэглэгчийн цэс: «Профайл», «Тохиргоо». Хуучин хаягууд шинэ байрлал руу шилжинэ.
- **Цэс:** «Хянах самбар», «Тохиргоо»-ын табууд цэсэнд мөрийнх нь доор — гурван орчинд.
- **Edge дэлгэц:** production биш орчинд (`ENVIRONMENT` ≠ `production`, жишээ нь локал) төхөөрөмжийн шугамын
  дэлгэцүүд (desktop, mobile, kiosk) үргэлж гарна; production-д консолын `platform.edge_views` тохиргоогоор.

### Removed — urtuu ба egov репоос гарав (2026-10-30)

- **urtuu (Өртөө), egov:** энэ репоос бүрэн гарав — тусдаа апп болж хөгжинө. Frontend-ийн өртөөний дэлгэц, клиент,
  орчуулга (backend route-ууд нь аль хэдийн байхгүй байсан), egov-ийн эрхийн дүрс ба шошго устав. Хүснэгтүүд нь
  `00078`/`00087`-оор аль хэдийн устсан.

### Changed — migration-ууд нэг суурь файлд (2026-10-30)

- **Юу:** `backend/db/migrations/` дахь 00001–00169-ийн 168 файл (urtuu, egov-ийнх ч мөн) нэг
  `00169_baseline.sql`-д нэгтгэгдэв: хуучин файлуудаас үүссэн өгөгдлийн сангийн `pg_dump` (schema, анхны өгөгдөл)
  ба role, өгөгдлийн сангийн тохиргоо. 00170-аас хойш ердийнх шиг.
- **Байгаа өгөгдлийн сан:** 00169 хүртэл ажилласан тул goose суурийг алгасна — «no migrations to run» (production-той
  ижил хуулбар дээр шалгасан). Суурийг буцаах (Down) зориуд хориотой.
- **Шалгасан:** шинэ сан суурь файлаас 0.3 секундэд; хуучин файлуудаас үүссэнтэй хүснэгт, функц, trigger, policy, эрх,
  default privilege, role, тохиргоо ижил; `pg_dump`-ийн ялгаа зөвхөн CHECK-ийн хэвлэх хэлбэр. Backend-ийн бүх тест
  (DB-тэй) суурь файлаас үүссэн сан дээр давсан.
- **Түүх:** файл бүрийн шалтгаан git түүхэд (`git log -- backend/db/migrations`).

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
