# Өөрчлөлтийн түүх

Gerege Nexus-ийн хувилбар бүрийн өөрчлөлт. Формат: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
хувилбар: [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Гаргаагүй бичлэг
[`changelog.d/`](changelog.d/README.md)-д файл тус бүрээр бичигдэж, release-ийн өмнө нэгтгэгдэнэ.

## [Unreleased]

## [1.199.0] - 2026-12-23

### Security — Mini app-ын launch токен нэг удаа, холболт зөвхөн тэр хүнд (2026-12-23)

**Юу.**
- `POST /auth/embed/exchange`: `oidc` host-ийн launch токен нэг л удаа солигдоно; давтвал `401`.
- `EMBED_HOSTS`-ийн `oidc` host-д `"same_person": true`: анхны холболтыг зөвхөн launch токеныг нь гаргасан иргэн
  (`ge_id`) өөрийн e-ID-ээр хийнэ. Өөр хүний e-ID `403 SIGN_IN_REFUSED`, host дээр e-ID-гүй хүн `403 HOST_EID_REQUIRED`.
  Тавиагүй host-д зан төлөв хэвээр.

**Яагаад.** Токен URL-ийн fragment-аар ирж, 5 минут хүчинтэй тул хуулж авсан хүн дахин илгээж session авч чаддаг
байв. Мөн launch холбоосоо өөр хүнд илгээж, тэр хүн e-ID-ээр зөвшөөрвөл илгээгчийн host-ийн данс түүний дансанд холбогдож,
илгээгч цаашид түүгээр нэвтрэх боломжтой байв.

**Хаана.** `backend/internal/workspace/identity/embed.go`, `binding.go`; migration 00244 (`registry.embed_launches`);
[`docs/MINI_APPS.md`](docs/MINI_APPS.md).

**Шалгалт.** `embed_launch_db_test.go`: issuer, audience, хугацаа, давталт (гарын үсгийг өөрөөр бичсэн ч), өөр хүний e-ID.

## [1.198.0] - 2026-12-21

### Added — Консолын хэмжүүрийг хуваалцсан Prometheus дээр job-оор шүүх (`PROMETHEUS_SELECTOR`) (2026-12-21)

**Юу.** Хоёр шинэ тохиргоо:
- `observability.prometheus_selector` (`PROMETHEUS_SELECTOR`): консолын асуулга бүрийн хэмжүүр бүрт нэмэгдэх label matcher-ууд, хаалтгүй — жишээ нь `job="geregeapp"`.
- `observability.prometheus_host_selector` (`PROMETHEUS_HOST_SELECTOR`): хост ба өгөгдлийн сангийн хэмжүүрт (`node_*`, `pg_*`, `redis_*`) нэмэгдэх шүүлтүүр. Хоосон бол эхнийх нь хэрэглэгдэнэ.

Хоёулаа хоосон байвал өмнөх зан төлөв хэвээр.

**Яагаад.** Консолын асуулгууд (`backend/internal/console/observability`) job-оор шүүдэггүй. Core-prod-ийн obs Prometheus-ийг хэд хэдэн суулгац хуваалцдаг тул geregeapp.mn-ийн консол petronet-api-ийн `http_server_request_duration_seconds_*` цувааг өөрийнх мэт нийлүүлж харуулах байсан. 2026-12-21-нд энэ шалтгаанаар `PROMETHEUS_URL`-ийг тохируулаагүй орхисон.

**Хаана.**
- `scope.go`: шүүлтүүрийг асуулга бүрийн хэмжүүр бүрт оруулна.
- Асуулга бүр хэмжүүрээ `name{}` хэлбэрээр бичдэг болсон.
- `settings.Spec.Check` ба `settings.LabelMatchers`: утгыг шалгана. Консол бичихдээ, store уншихдаа хоёуланд нь хэрэглэгдэнэ.
- Тохиргоонд буруу утга оруулбал шүүлтүүргүй асуулга явахгүй, самбар «уншиж чадсангүй» гэж харуулна (fail closed).
- `.env.example`, [`docs/systems/MONITORING.md`](docs/systems/MONITORING.md).

**Шалгалт.** `go test ./internal/console/observability ./internal/platform/settings`:
- `TestEveryMetricHasBraces`, `TestInjectSelectorsScopesEveryMetric`, `TestSelectorFailsClosed`.
- `TestLabelMatchers`: injection оролдлогууд татгалзагдаж байгааг шалгана.

### Fixed — «Гарын үсэг зурах»-ын баримт «ачаалж байна»-аас цааш гарахгүй байсан (2026-12-15)

- **Юу:** pdf.js-ийн worker-ийг `{ type: "module" }`-гүй, classic-аар асаана (`frontends/modern`, `frontends/classic`: `features/esign/signature-placer.tsx`).
- **Яагаад:** Turbopack worker-ийг `importScripts()` дууддаг classic скрипт болгож bundle хийдэг; module worker үүнийг татгалзаж («Module scripts don't support importScripts()») унана. pdf.js «ready»-г хэзээ ч сонсохгүй тул `getDocument()` дуусдаггүй, баримт зурагдахгүй.
- **Шалгасан:** gerege.net-ийн production chunk-ууд дээр: module worker `importScripts` алдаагаар унана, classic worker pdf.js-ийн «ready»-г илгээнэ. Засварын дараах `next build`-ийн bundle-д worker сонголтгүй үүснэ.
- **Мөн (2026-12-16):** classic worker-той ч хуучин зочилсон браузерт баримт «ачаалж байна» хэвээр байв.
  Service worker (`public/sw.js`) Turbopack-ийн worker bootstrap-ийг (`turbopack-worker-*.js`, параметр нь
  URL-ийн `#`-д) кэшээсээ өгөхөд worker ажиллахгүй, алдаа ч мэдээлэхгүй гацаж байсан; тэр ганц кэшийн
  бичлэгийг устгахад засагдав. Одоо service worker worker-ийн скриптэд (`destination` `worker`,
  `sharedworker`) огт хүрэхгүй, кэшийн нэр `gerege-nexus-shell-v4` болж хуучин `v3` (гацаасан бичлэгтэйгээ)
  дараагийн зочлолтод устна. Шалгасан: gerege.net-ийн build-ийг локалаар, шинэ Chrome profile-оор — worker
  «ready» илгээж, кэшэд worker-ийн скрипт хадгалагдахгүй, зөвхөн `v4` үлдэнэ. Хуучин бичлэг яаж гацдагийг
  дахин үүсгэж чадаагүй.

## [1.197.0] - 2026-12-15

### Added — Windows компьютерт push мэдэгдэл (WNS) (2026-12-15)

- **Өмнө:** Windows desktop апп WNS channel-аа `provider: "WNS"`-ээр бүртгэхийг оролдоход сервер `400`
  буцааж (provider зөвхөн `APNS`/`FCM`), push sweep Windows руу юу ч илгээдэггүй байв: хаалттай апп
  мэдэгдэл сонсохгүй.
- **Одоо:** `POST /push-tokens` `provider: "WNS"`-ийг хүлээн авна — token нь channel URI (`https`, хост
  `*.notify.windows.com`, порт, userinfo, хоосон зайгүй, ≤ 2048 тэмдэгт, үгүй бол `400`), `app_id` нь
  package family name. `WNS_PACKAGE_SID` + `WNS_SECRET_PATH` тохируулсан суулгацад sweep хүний WNS channel
  бүр рүү `wns/toast` илгээнэ: `launch="action=open;id=…;link=…"` (Windows аппын `NoticeToasts`-ийн
  аргумент, `Uri.EscapeDataString`-ээр кодлосон), гарчиг, бие нь APNs/FCM-ийнх, TTL 1 цаг; 5000 байтаас их
  бол бие, дараа нь гарчиг тайрагдаж, тэгээд ч багтахгүй бол link хасагдана. Access token-ийг
  (`login.live.com`, client credentials) дуусахаас 5 минутын өмнө хүртэл кэшилнэ. `404`/`410` — channel
  устна; `401` — шинэ token-оор нэг удаа дахин, дахин бол тохиргооны алдаа (token устахгүй, лог нэг удаа);
  `403` (өөр багцын channel), `406`, `5xx` — `failed`, token үлдэнэ. Хадгалсан channel өөр хост руу заавал
  түүн рүү илгээхгүй. Хоосон бол WNS channel `none`; нэг хувьсагч л бол ERROR лог, Windows push-гүй.
  Гадаад системийн хэмжүүрт `wns` нэмэгдэв.
- **Яагаад:** Windows апп хаалттай үед ч iPhone, Android шиг мэдэгдэл авах ёстой.
- **Хаана:** `backend/internal/workspace/pushtokens/wns.go`, `deliver.go`, `pushtokens.go`; миграц
  `00243_push_tokens_wns` (`push_tokens_provider_check`-д `WNS`); `internal/platform/telemetry/external.go`,
  `internal/console/observability`; `pkg/nexus/notify.go`-ийн тайлбар (FCM-ийг «илгээдэггүй» гэсэн
  хуучирсан мөр); [NOTIFY.md — WNS](docs/systems/NOTIFY.md),
  [OPERATIONS.md — Windows push (WNS)](docs/OPERATIONS.md#windows-push-wns), RUNBOOKS, ARCHITECTURE,
  MODULES, `.env.example`. Шинэ dependency байхгүй.
- **Шалгасан:** `wns_test.go` — env (хоёулаа, аль нь ч, нэг нь л, `ms-app://`-гүй SID, байхгүй/хоосон
  secret), channel URI-ийн шалгалт ба бүртгэлийн `400`, access token-ийн кэш, шинэчлэлт, 30 секундын
  backoff, token endpoint-ийн татгалзал, хариуны бүх ангилал (`401`-ийн дахин оролдлого, `403` token
  солихгүй), toast-ийн XML ба escape (`&`, `<`, `"`, `;`, `=`, зай, кирилл), бие/гарчиг/link-ийн
  тайралт — httptest-ийн хуурамч Microsoft-оор. `wns_db_test.go` (бүртгэл → sweep → toast → `410` channel
  устах) тест DB шаардана.
- **Үлдсэн:** Partner Center-ээс Package SID, secret авч суулгацад тохируулах; Store-оос суулгасан апп дээр
  бодит toast-ийг (хаалттай, дарахад) шалгах.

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

## [1.196.0] - 2026-12-15

### Security — гэрийн гарын үсэг, апп тусгаарлалт, багцын зам, live stream-ийн унтралт (2026-12-15)

- **Гэрт PIN2 хүсэлт зөвхөн өөрт.** Хүн өөрийн гэртээ (`OwnHome`) `signer_id`-д дурын
  иргэний дугаар бичээд тухайн хүний утас руу өөрийн нэрээр PIN2 хүсэлт явуулж чаддаг байв. Одоо
  e-ID холбосон бүртгэл гэртээ зөвхөн өөрөө зурна; холбоогүй бүртгэл дугаар бичихийг шинэ
  `signing.personal_named_signer` (env `SIGNING_PERSONAL_NAMED_SIGNER`, анхдагч `false`)
  зөвшөөрнө, тэр үед ч өөр бүртгэлд холбогдсон дугаар 403.
  `backend/internal/workspace/signing/handlers_sessions.go`; шалгалт
  `TestAPersonInTheirHomeCannotAskAnotherCitizenToSign`.
- **`apps.isolation` анхдагч `enforce`.** `warn` үед багцын HTML платформын origin дээр хүний
  cookie-тэй ажиллаж, багцын зохиогч бүр бүртгэлийг бүрэн эзэмшдэг байв. Хуучин багц, mini app
  эвдэрвэл distribution `warn`-ийг санаатайгаар тавина ([PACKAGES.md](docs/PACKAGES.md)).
- **Багцын прокси замыг цэвэрлэнэ.** `/api/v1/apps/<slug>/{ui,api}/…` угтварыг л шалгадаг тул
  `ui/../admin`, `api/%2e%2e/x` багцын бусад зам руу (api бол хэрэглэгчийн токентой) хүрдэг байв.
  `cleanPath` одоо escape хийсэн `..`, `\`-ийг ч таньж, хоёр handler-т хэрэгжинэ.
- **Унтрахад live stream хаагдана.** `http.Server.Shutdown` request-ийн context-ийг цуцалдаггүй
  тул нээлттэй `/me/live` бүх deploy-г ~45 секунд хүлээлгэдэг байв. `live.Hub.Close`
  `RegisterOnShutdown`-оор stream-үүдийг хааж, шинийг 503-аар буцаана.
- Шалгасан: `go test ./...` шинэ migrate хийсэн DB дээр (`TEST_DATABASE_REQUIRED=1`), frontend vitest.

### Fixed — e-ID-ээр баталсан нэвтрэлт хариу нь хүрээгүй ч алдагдахгүй (2026-12-15)

- **Юу:** `/auth/eid/poll` flow-ыг зарцуулсан хариу хөтөчид хүрээгүй бол (таб нуугдахад poll цуцлагдсан, iOS хөтчийг
  түр зогсоосон, iPhone Chrome буцахдаа эхэлсэн табыг түр харуулсан) ижил хөтөч 2 минутын дотор дахин poll хийхэд
  шинэ session авна. Нэвтрэлтийг эхлүүлсэн хөтчийн flow token-оор, CA-аас дахин асуухгүйгээр (CA сессийг нэг
  уншаад устгадаг). Audit: `auth.eid_app_login_refinished`. Frontend (classic, modern): буцах хуудас ба виджет
  `403`-ын дараа `/auth/me`-ийг асууж, poll-ыг 3 удаа давтана.
- **Яагаад:** mutar.mn prod log (iPhone Chrome, Safari, 2026-12-15): poll `200` (session дууссан) → 444 ms дараа
  буцах таб `403 already used` → `/auth/me` дандаа `401`. Хэрэглэгч «Нэвтрэлт баталгаажлаа… буцна уу» дээр гацдаг.
- **Хаана:** migration `00242_eid_flow_refinish.sql` (`eid_flow_record`, `eid_flow_refinish`),
  `backend/internal/platform/eid/flow` (`Refinisher`, `RefinishWindow`), `identity/eid_flow.go`
  (`refinishEIDSignIn`, `recordEIDFinish`), `identity/handlers.go` HandleEIDPoll,
  `frontends/{classic,modern}/src/features/auth/eid-return.tsx`, `public/eid-login.js`. Шинжилгээ:
  [LOGIN_PATHS.md](docs/LOGIN_PATHS.md).
- **Шалгасан:** `TestAFinishedFlowIsReadBackOnlyByItsOwnToken` (DB, 4 role), `TestASpentSignInIsFinishedAgainOnlyByItsOwnBrowser`,
  migration-ийн тестүүд, frontend vitest (classic, modern).
- **Үлдсэн:** консол, link, bind нэг л удаа дуусгана (LOGIN_PATHS.md §5).

## [1.195.0] - 2026-12-14

### Security — Go 1.26.12, golang.org/x/net 0.64.0 (2026-12-14)

- **Юу:** `backend/go.mod`-ийн `toolchain` go1.26.11 → go1.26.12, `golang.org/x/net` v0.63.0 → v0.64.0
  (`x/crypto` v0.60.0 дагаж ахисан).
- **Яагаад:** govulncheck GO-2026-7052, GO-2026-7051 (HTTP/2; `net/http` ба `x/net`)-ийг дуудагдах замтай гэж
  мэдээлж, Security workflow `main` болон нээлттэй PR бүр дээр улаан болсон.
- **Шалгасан:** `go build ./...` (darwin, linux/amd64), `ENVIRONMENT=test go test ./...` ногоон; govulncheck-ийг CI
  ажиллуулна.

### Added — Android утсанд push мэдэгдэл (FCM) (2026-12-14)

- **Өмнө:** Android утас `provider: "FCM"` token бүртгэж чаддаг байсан ч push sweep зөвхөн APNs
  (iPhone), Web Push (хөтөч) руу илгээдэг байв; FCM token-ийн мэдэгдэл `none` хэвээр.
- **Одоо:** `FCM_SERVICE_ACCOUNT_PATH` (Firebase service account JSON) тохируулсан суулгацад sweep
  хүний FCM token бүр рүү Firebase Cloud Messaging HTTP v1-ээр илгээнэ: `notification` (гарчиг, бие),
  `data` (`notification_id`, `kind`, `title`, `body`, `link` — бүгд string), Android-д `HIGH`
  priority, `notices` channel, TTL 1 цаг. Service account-ийн RS256 JWT-г Google-ийн token endpoint
  дээр access token болгож, дуусахаас 5 минутын өмнө хүртэл кэшилнэ. `UNREGISTERED` эсвэл token-ийг
  нэрлэсэн `INVALID_ARGUMENT` — token устна; `401`/`403` — тохиргооны алдаа, token устахгүй, лог нэг
  удаа; `429`/`5xx` — `failed`. Хоосон бол өмнөх шигээ FCM token `none`. Гадаад системийн хэмжүүрт
  `fcm` нэмэгдэв.
- **Яагаад:** Android апп мэдэгдэл авах ёстой.
- **Хаана:** `backend/internal/workspace/pushtokens/fcm.go`, `deliver.go`,
  `backend/internal/platform/telemetry/external.go`, `internal/console/observability`,
  [NOTIFY.md — FCM](docs/systems/NOTIFY.md), `.env.example`. Шинэ dependency, миграц байхгүй.
- **Шалгасан:** `fcm_test.go` — тохиргоо (байхгүй, уншигдахгүй, талбар дутуу, өөр `token_uri`, RSA биш
  түлхүүр), JWT-ийн гарын үсэг ба claim, access token-ийн кэш ба шинэчлэлт, хариуны бүх ангилал,
  мессежийн хэлбэр ба тайралт — httptest-ийн хуурамч Google-оор. `fcm_db_test.go` (sweep төгсгөлөөс
  төгсгөл хүртэл) тест DB шаардана.
- **Үлдсэн:** Android апп `notices` channel үүсгэж, FCM token-оо `POST /push-tokens`-оор бүртгэх ёстой.

## [1.194.0] - 2026-12-09

### Security — үндсэн CSP WebAssembly хөрвүүлэхийг зөвшөөрөв (2026-12-09)

- **Өмнө:** үндсэн CSP-ийн `script-src` нь зөвхөн `'self'` байсан тул хөтөч энэ origin-ий
  хуудас, Web Worker-т WebAssembly модуль хөрвүүлэхийг (`WebAssembly.compile`,
  `instantiateStreaming`) хориглодог байв.
- **Одоо:** `script-src 'self' 'wasm-unsafe-eval'`. `'wasm-unsafe-eval'` нь зөвхөн WebAssembly-г
  зөвшөөрнө — JavaScript-ийн `eval`, `new Function`, inline script хориотой хэвээр; бусад
  directive өөрчлөгдөөгүй.
- **Яагаад:** distribution-ий (gerege.mn) төгсгөлөөс төгсгөл хүртэл шифрлэсэн чат шифрлэлтийн
  хөдөлгүүрээ Web Worker дотор WebAssembly модулиар ажиллуулдаг.
- **Хаана:** `backend/internal/platform/security/security.go` (`baseCSP`),
  [Модуль — өөрийн хуудас](docs/MODULES.md).
- **Шалгасан:** `security_test.go` нь `script-src`-ийг яг `'self' 'wasm-unsafe-eval'` гэж түгжинэ
  (засваргүйгээр унана); `hardening_test.go` нь `script-src`-д `'unsafe-eval'`, `'unsafe-inline'`
  байхгүйг source тус бүрээр шалгана.

### Added — session-ий бүтэн хугацаа тохиргоо болов (2026-12-08)

- **Өмнө:** ажлын урсгалын session-ий бүтэн хугацаа кодонд 12 цаг (`auth.DefaultSessionTTL`) гэж
  тогтсон байв; хүн 12 цаг тутам дахин нэвтэрдэг байв. Идэвхгүй хугацаа л тохиргоо (`session.idle_timeout`) байв.
- **Одоо:** `session.ttl` тохиргоо (`KindDuration`, анхдагч `12h`, env `SESSION_TTL`). `SessionStore.Create`
  нэвтрэлт бүрд консол → орчны хувьсагч → анхдагч дарааллаар уншиж, шинэ session-ий `expires_at`
  болгоно; cookie-ийн `Expires` түүнийг дагана. Утга 1 цагаас 90 хоног (`2160h`) хооронд: консол
  хязгаараас гарсан утгыг хүлээн авахгүй, санд эсвэл орчны хувьсагчид тийм утга байвал анхдагч
  үйлчилнэ. Settings-ийн `Spec`-д duration-ийн хязгаар (`MinDuration`, `MaxDuration`) нэмэгдсэн.
  Байгаа session анхны хугацаагаараа дуусна; операторын консолын session (8 цаг) өөрчлөгдөөгүй.
- **Яагаад:** нийгмийн апп болох distribution (gerege.mn) хүнийг хэдэн долоо хоног нэвтэрсэн
  байлгах шаардлагатай.
- **Хаана:** `backend/internal/platform/settings/keys.go`, `registry.go`,
  `backend/internal/workspace/auth/session.go`, `device_grant.go` (тайлбар), консолын шошго
  (`frontends/*/src/shared/i18n/addons/cp.ts`), `.env.example`,
  [Таних тэмдэг — Session](docs/IDENTITY.md#session), `docs/DIAGRAMS.md`, мэдлэгийн багц.
- **Шалгасан:** `session_ttl_test.go` (тохируулсан хугацаа шинэ session-д, байгаа session хөдлөхгүй,
  хязгаараас гарсан утга анхдагч болно), `settings_test.go` (анхдагч 12h, хязгаар); `go vet`, `gofmt`.
- **Анхааруулга:** идэвхгүй хугацаа (`session.idle_timeout`, анхдагч 90 минут) тусдаа хэвээр
  үйлчилдэг — хэдэн долоо хоног нэвтэрсэн байлгахын тулд түүнийг ч уртасгах эсвэл `0` болгоно.

## [1.193.0] - 2026-12-09

### Security — impersonation бүртгэл устгалыг цуцлахаа больсон (2026-12-09)

- **Өмнө:** `workspace.sessions`-д мөр нэмэгдэх бүрд `sign_in_keeps_the_account` trigger
  `registry.users.deletion_scheduled_at`-ийг цэвэрлэдэг байв — impersonation-ийн сесс
  (`impersonated_by` бөглөгдсөн, `/api/v1/auth/impersonation/redeem`) ч мөн адил. Оператор хүний
  бүртгэлийг консолоос нээхэд тэр хүний өөрийн устгалын хүсэлт (эсвэл консолоос товлосон устгал)
  чимээгүй цуцлагддаг байв.
- **Одоо:** trigger `WHEN (NEW.impersonated_by IS NULL)` нөхцөлтэй — зөвхөн хүн өөрөө нэвтрэхэд
  бүртгэл хадгалагдана. Бусад сесс үүсгэх зам (password, e-ID, Google/сошиал, SSO, embed, bind-eid,
  байгууллага солих) нь хүн өөрөө; device grant-ийн refresh нь устгал товлогдсон үед аль хэдийн
  татгалздаг (`grantLeaving`) тул өөрчлөгдөөгүй.
- **Яагаад:** операторын харах үйлдэл тухайн хүний шийдвэрийг дарж болохгүй.
- **Хаана:** `backend/db/migrations/00241_impersonation_keeps_deletion.sql`,
  `backend/internal/workspace/auth/impersonation_db_test.go`
  (`TestAnImpersonationDoesNotCancelAScheduledDeletion`).

Шалгасан: статик уншилт, `gofmt -l`; тест CI дээр (локалд ажиллуулаагүй).

## [1.192.0] - 2026-12-08

### Added — Хүн өөрийн сесс, төхөөрөмж, сэргээх кодоо удирдана; холболт эхэлсэн хуудсандаа буцна (2026-12-08)

- **Өмнө:** нэвтэрсэн хүн нээлттэй сессүүдээ харах, нэгийг нь хаах боломжгүй — зөвхөн
  `/auth/logout-all` бүгдийг хаадаг байв; «нэвтэрсэн хэвээр» байлгасан утсыг (device grant) профайлаас
  салгах зам байгаагүй. 2FA-ийн сэргээх кодыг зөвхөн 2FA асаахад нэг удаа өгдөг, шинэчлэх боломжгүй
  байв. Google/сошиал холболт (`/api/v1/auth/<provider>/link`) амжилттай бол үргэлж
  `/account/dashboard`, алдаатай бол `/profile?link_error=` руу буцдаг байв.
- **Одоо:**
  - `GET /api/v1/profile/sessions` — өөрийн нээлттэй сессүүд (`id`, `auth_method`, `user_agent`,
    `ip_address`, `created_at`, `last_seen_at`, `expires_at`, `tenant_name`, `current`,
    `impersonated`) ба идэвхтэй device grant-ууд (`id`, `device_name`, `auth_method`, `created_at`,
    `last_used_at`, `expires_at`). Token-ийн hash хэзээ ч гарахгүй.
  - `POST /api/v1/profile/sessions/{id}/revoke` — өөрийн нэг сессийг хаана; өөр хүнийх эсвэл
    байхгүй бол 404. Одоогийнхоо сессийг хаавал cookie цэвэрлэгдэнэ (гарах). Аудит `auth.session_revoked`.
  - `POST /api/v1/profile/device-grants/{id}/revoke` — төхөөрөмжийн grant-ийн бүх гэр бүлийг
    цуцална (`/auth/device-grants/revoke`-тай адил); өөр хүнийх бол 404, амжилттай бол 204.
    Аудит `auth.device_grant_revoked`.
  - `POST /api/v1/profile/2fa/recovery-codes` (`{"code": "..."}`) — хуучин бүх сэргээх кодыг
    устгаж, шинэ 10 кодыг нэг удаа буцаана. 2FA унтраахтай адил хамгаалалт: одоогийн TOTP код эсвэл
    сэргээх код (sign-in rate limit, impersonation-д хаалттай). 2FA байхгүй бол 409
    `second_factor_not_enabled`, буруу код 401 `second_factor_invalid`. Аудит `profile.recovery_codes_regenerated`.
  - Холболтын эхлэл `?next=<зам>`-ийг хүлээн авна (`ssoclient.SafeNext`: зөвхөн `/`-ээр эхэлсэн,
    `//`, `\`, удирдах тэмдэгтгүй зам; бусад нь үл тоогдоно). Амжилттай бол тэр зам руу, алдаатай бол
    тэр зам дээр `?link_error=` нэмж буцна; `next` байхгүй бол өмнөх зан төлөв хэвээр.
- **Яагаад:** алдсан/хуучин төхөөрөмжөө бүгдийг гаргалгүй ганцаар нь хаах, сэргээх код дуусахад
  шинэчлэх, профайлын аль ч хуудаснаас холболт хийгээд буцаж ирэх.
- **Хаана:** `backend/internal/workspace/auth/self_sessions.go`, `auth/routes.go`,
  `profile/twofactor.go`, `profile/routes.go`, `identity/google.go`, `identity/social.go`,
  `identity/federated.go`; route testdata (`server/testdata/routes.txt`,
  `server/app/testdata/route_chains.txt`), `server/impersonation_routes_test.go`. Migration байхгүй —
  бүх query платформын замаар (`gerege_nexus_api`), байгаа grant/policy хангалттай.
- **Шалгасан:** CI — `auth/self_sessions_db_test.go` (өөрийн/бусдын id, `current`, гэр бүл цуцлах,
  `testutil.AppPool`), `profile/twofactor_db_test.go` (код шаардах, хуучин код хүчингүй),
  `identity/link_next_test.go` (хортой `next`), `identity/google_link_e2e_test.go` (буцах зам).
- **Үлдсэн:** бүртгэл устгалыг цуцлах тусдаа endpoint нэмээгүй: `schedule_account_deletion` хүний
  бүх сессийг хаадаг, шинэ сесс бүр `sign_in_keeps_the_account` trigger-ээр устгалыг цуцалдаг тул
  амьд сесстэй хүнд товлосон устгал байх боломжгүй.

## [1.191.0] - 2026-12-08

### Added — оператор өөрийн session-уудаа харж, дуусгана (2026-12-08)

- **Өмнө:** `operator.operator_sessions` хүснэгт байсан ч консол (`/api/platform/v1`) нэвтэрсэн
  операторт өөрийн нээлттэй session-уудыг харуулах, нэгийг нь эсвэл бусдыг нь дуусгах endpoint-гүй
  байв; бусад төхөөрөмжийн session зөвхөн нууц үг солиход л дуусдаг байсан.
- **Одоо:**
  - `GET /me/sessions` — өөрийн нээлттэй (цуцлагдаагүй, хугацаа/idle дуусаагүй) session-ууд:
    `id`, `user_agent`, `ip_address`, `created_at`, `last_seen_at`, `expires_at`, `stepped_up`,
    `current`. `token_hash` хэзээ ч буцахгүй.
  - `POST /me/sessions/{id}/revoke` — өөрийн нэг session-ийг дуусгана; өөр операторын эсвэл
    байхгүй id → 404, одоогийн session → 400 (гарахдаа `DELETE /session`).
  - `POST /me/sessions/revoke-others` — одоогийнхоос бусад өөрийн нээлттэй session-ийг дуусгаж,
    тоог (`revoked`) буцаана.
  - Хоёр бичих үйлдэл операторын audit-д (`operator.sessions.revoke`,
    `operator.sessions.revoke_others`) тэр транзакцид бичигдэнэ. Step-up, нууц үг асуухгүй:
    өөрийн session дуусгах нь хандалтыг зөвхөн нарийсгана (шалтгаан `operators/sessions.go`-д).
    Superadmin-ий бусдыг удирдах, TOTP/enrolment/role-ийн дүрэм өөрчлөгдөөгүй.
- **Яагаад:** оператор алдсан/мартсан төхөөрөмжийн session-ийг нууц үг солихгүйгээр дуусгах.
- **Хаана:** `backend/internal/console/operators/sessions.go`, `routes.go`,
  `backend/internal/server/testdata/routes.txt`, [docs/systems/CONSOLE.md](docs/systems/CONSOLE.md).
  Миграц хэрэггүй — `gerege_nexus_operator` role-д `operator_sessions`-ийн SELECT/UPDATE эрх байгаа.
- **Шалгасан:** CI — `operators/sessions_db_test.go` (өөрийн ба бусдын session, revoke-others
  одоогийнхыг үлдээх, цуцлагдсан session `Resolve`-оор нэвтрэхгүй).

## [1.190.0] - 2026-12-08

### Changed — Google-ээр нэвтрэх түлхүүрийг консолоос тохируулна (2026-12-08)

- **Өмнө:** Google-ээр нэвтрэх товчны Client ID/Secret зөвхөн `GOOGLE_LOGIN_CLIENT_ID` /
  `GOOGLE_LOGIN_CLIENT_SECRET` орчны хувьсагчаас эхлэх үед нэг удаа уншигддаг байв; солиход
  restart хэрэгтэй, консолоос тохируулах боломжгүй байсан (Apple/Facebook/X/GitHub-ийнх консолд байсан).
- **Одоо:** консолын шинэ түлхүүр `auth.google_client_id`, `auth.google_client_secret` (env нь
  fallback). Google клиент хүсэлт бүрд шийдэгдэж, утгаар нь кэшлэгдэнэ — restart хэрэггүй.
  Товч гарах эсэх (`/api/v1/auth/sso/config`), нэвтрэх/холбох маршрут, консолын нээлтийн жагсаалт
  (`signin`) бүгд энэ утгыг ашиглана. Drive/Meet холбогчийн `google.oauth_client_id`-аас тусдаа
  хэвээр. Ажиллах боломжгүй тохиргоо (буцах хаяг гаргах боломжгүй) эхлэлийг унагахгүй — товч
  гарахгүй, log-д алдаа бичигдэнэ.
- **Яагаад:** Google-ийг бусад нэвтрэх товчтой адил операторын консолоос асааж, түлхүүрийг солих.
- **Хаана:** `backend/internal/platform/credentials/keys.go`, `backend/internal/workspace/ssoclient/google.go`
  (`GoogleLoginConfig`, `GoogleLogin`), `backend/internal/workspace/identity/google.go`, `identity.go`,
  `binding.go`, `backend/internal/server/app/wire.go`, `env.go`, `backend/internal/console/launch/launch.go`,
  `auth.google_login`-ийн тайлбар (`platform/settings/keys.go`), консолын шошго (`frontends/*/src/shared/i18n/addons/cp.ts`).
- **Шалгасан:** CI — `credentials/keys_test.go`, `ssoclient/google_test.go` (хүсэлт бүрд шийдэгдэх, утгаар кэшлэх).

## [1.189.0] - 2026-12-08

### Added — консол хүний бүртгэлийг удирдана (2026-12-08)

- **Өмнө:** операторын консол (`/api/platform/v1`) хүнийг түгжээнээс гаргах, session цуцлах,
  нэвтрэх холбоос илгээхээс өөр юу ч хийж чаддаггүй байв; session цуцлахад device grant (аппын
  refresh token) хэвээр үлдэж, апп шинэ session гаргаж чаддаг байв.
- **Одоо:** шинэ endpoint-ууд (шалтгаантай, аудиттай, нэг транзакцид):
  - `POST /people/{id}/deactivate`, `/activate` (`tenant.suspend`) — `users.active`; идэвхгүй
    болгоход session ба device grant цуцлагдана. Идэвхгүй бүртгэлд `SessionStore.Create` session
    олгохгүй (бүх нэвтрэх зам: нууц үг, e-ID, SSO, passkey — 403 «this account cannot sign in»),
    `Resolve` байгаа session-ийг хүлээн авахгүй, device grant refresh 401 буцаана.
  - 2FA reset, passkey устгалд «сүүлийн нэвтрэх зам» хамгаалалт байхгүй — хүний өөрийн
    тохиргоотой адил (нууц үг үлдэнэ).
  - `POST /people/{id}/2fa/reset` (`support.act`) — `user_totp`, `user_recovery_codes` устгана.
  - `DELETE /people/{id}/passkeys/{passkeyID}` (`support.act`).
  - `POST /people/{id}/identities/unlink` `{kind: "eid"|"sso", issuer, subject}` (`support.act`) —
    хүний өөрийн unlink-ийн хамгаалалтыг (`waysin.Unlink`, `backend/internal/platform/waysin`) дахин ашиглана: сүүлийн нэвтрэх замыг
    салгахгүй (409).
  - `POST /people/{id}/deletion` (`tenant.delete`) / `DELETE /people/{id}/deletion`
    (`tenant.suspend`) — хүний өөрийн «бүртгэл устгах»-тай ижил `registry.schedule_account_deletion`;
    ганц админ бол 409.
  - `POST /people/{id}/sessions/revoke` device grant-ийг ч цуцалж, `device_grants` тоог буцаана.
  - `GET /people/{id}` нь `totp_enabled`, `passkeys`, `deletion_scheduled_at`-ийг нэмж буцаана.
- **Яагаад:** дэмжлэгийн ажилтан бүртгэлийг идэвхгүй болгох, алдсан 2FA/passkey-г цэвэрлэх,
  устгалын хүсэлтийг хүний өмнөөс хийх боломжгүй байсан.
- **Хаана:** `backend/internal/console/support/accounts.go`, `support.go`, `handlers.go`,
  `backend/internal/console/people/people.go`, `backend/internal/workspace/identity/unlink.go`
  (хамгаалалт `platform/waysin` руу шилжсэн), migration `00240_console_manages_people.sql` (операторын ролд баганын
  grant, `console_unlinks_eid_identities`/`console_unlinks_sso_identities` policy,
  `schedule_account_deletion`-ийг консолд нээсэн), `internal/server/testdata/routes.txt`,
  `backend/internal/workspace/auth/session.go`, `device_grant.go`, `suspension.go`, `handlers.go`.

Шалгасан: `accounts_db_test.go` (tenant роль бусдын устгалыг товлож чадахгүй, оператор `secret`/
`token_hash` уншиж чадахгүй), `people_db_test.go`, `device_grant_db_test.go` (идэвхгүй → нэвтрэлт/refresh
татгалзана, идэвхтэй → ажиллана) (CI); локалд зөвхөн `gofmt -l`.

### Added — docs: ажлын бүртгэл репод (2026-12-05)

- **Өмнө:** 12-04-ийн кодын шинжилгээний олдворууд, тэдгээрийн төлөв зөвхөн claude.ai artifact дээр байв.
- **Одоо:** бүртгэл [`docs/task/index.html`](docs/task/index.html)-д, PR-аар шинэчлэгдэнэ: 27 олдвор, 26 нь
  PR #259-өөр хаагдсан, O5 хойшлуулсан.
- **Яагаад:** ажлын бүртгэл репод хадгалагдаж, түүх нь git-ээр үлдэнэ.
- **Хаана:** `docs/task/index.html`. `docs/mkdocs/pages.mjs`-д ороогүй тул docs апп руу нийтлэгдэхгүй.
- **Шалгасан:** статик HTML; CI.

### Fixed — messages: live payload, хавсралтын хязгаар, хавсралтын id-ийн эзэн, асинхрон мэдэгдэл (2026-12-04)

- **Live үйл явдал (B1).** Өмнө: `nexus_live` payload хүлээн авагч бүрийн id-г агуулдаг тул ~200+ идэвхтэй
  гишүүнтэй байгууллагад 8000 байтаас хэтэрч мессеж, түншлэлийн transaction бүхэлдээ унадаг байв. Одоо: триггер
  зөвхөн ажлын орчин (`g`) эсвэл ярианы (`c`) id-г илгээж, live hub хүлээн авагчдыг
  `registry.live_recipients`-ээр тодорхойлно; хайлт амжилтгүй бол бүх нээлттэй хуудас тухайн сэдвээ дахин уншина.
- **Хавсралтын нийт хэмжээ (B3).** Өмнө: DB-ийн 16 КБ CHECK нь backend-ийн зөвшөөрдөг 2-3 thumbnail-тай мессежийг
  500-аар унагадаг байв. Одоо: хязгаар 256 КБ (арван хавсралтын дээд хэмжээ ~130 КБ, POST бие 128 КБ).
- **Хавсралтын id-ийн эзэн (S2).** Өмнө: клиентийн сонгосон id нь зөвхөн нэг мессеж дотор давтагдахгүй байсан тул
  ярианы өөр оролцогч бусдын relay объект дээр presigned PUT авч чаддаг байв. Одоо: ярианд өөр илгээгчийн ашигласан id-тай мессеж
  409; `relay_attachment`, `attachment_held` ганц эзэн илгээгчтэй id-г л хүлээн авч, өөр хүний relay мөрийг дарж
  бичихгүй. id-ийн давхардлыг жижиг/том үсэг харгалзахгүй шалгана.
- **Мэдэгдэл (B7).** Өмнө: хүлээн авагч бүрт `Notify`-г POST хүсэлт дотор дараалан дууддаг байв. Одоо: хариу
  өгсний дараа `context.WithoutCancel`-тэй (1 минутын хязгаар) background ажлаар илгээнэ; нэг replica дээр зэрэг
  4 мессеж л дуугарна, бусад нь хязгаар дотроо ээлж хүлээнэ.
- **Хавсралтын id-ийн шалгалтын хурд.** 00238-ийн trigger ярианы бүх мессежийг уншдаг байсныг `registry.message_attachment_ids`
  (PK = conversation_id, attachment_id) хүснэгтийн нэг хайлтаар сольсон; байгаа id-уудыг нэг удаа хуулна.

Яагаад: 2026-12-04-ний аудитын олдвор (main 1d674eb4).

Хаана: migration `00236_live_events_by_reference`, `00237_message_attachments_bound`, `00238_attachment_id_owner`, `00239_message_attachment_ids`;
`backend/internal/platform/live/live.go`, `backend/internal/workspace/messages/{messages,attachments,handlers}.go`.

Шалгасан: статик уншлага, `gofmt`; локалд тест ажиллуулаагүй — CI-аар баталгаажуулна.

### Security — нууц нэвтрэх зам (Hidden) хөтөчтэй холбогдлоо (2026-12-04)

- **Өмнө:** `SignInButton.Hidden` нэвтрэлт `federated.SignIn`-ээс шууд `signInSocial` руу орж,
  ямар хөтөч эхлүүлсэнийг шалгадаггүй байв. Нэг хүний чатад баталсан нэвтрэх холбоосыг өөр
  хүнд дамжуулбал холбогдоогүй identity-д хүлээн авагчийн хөтөчид `gerege_bind` cookie тавигдаж,
  түүний e-ID зөвшөөрлөөр илгээгчийн identity хүлээн авагчийн бүртгэлд холбогдох (binding.go-д
  тайлбарласан халдлага), холбогдсон identity-д login CSRF болох боломжтой байв.
- **Одоо:** дистрибьюшн `FederatedSignIn.Begin`-ийг хэрэглэгчийн хөтөчөөс дуудаж, богино
  хугацаатай `gerege_signin_start_<digest>` cookie (эхлэл бүрд тусдаа, хоёр tab бие биеэ дарахгүй; SameSite=Lax, HttpOnly) авч, буцаасан start-ыг
  өөрийн урсгалаар дамжуулж `FederatedIdentity.Start`-д өгнө. `SignIn` Hidden товчинд cookie
  ба start таарахыг шаардаж (таарахгүй бол `not_from_this_site`), нэг удаа зарцуулна.
- **Яагаад:** дамжуулсан холбоос өөр хөтөчид нэвтрэлт/холболт үүсгэхгүй байх.
- **Хаана:** `backend/pkg/nexus/signin.go` (API нэмэлт; `testdata/api.txt`, `api_changes.txt`),
  `backend/internal/workspace/identity/federated.go`, `federated_e2e_test.go`.
- **Нийцэл:** Hidden товчтой дистрибьюшн `Begin` дуудаж `Start` дамжуулах ёстой; эс бөгөөс
  Hidden нэвтрэлт татгалзагдана. Бусад товч өөрчлөгдөхгүй.

Шалгасан: статик уншилт, `gofmt -l`; тест CI дээр (локалд ажиллуулаагүй).

### Fixed — frontend: аудитын засварууд (гаралт, live stream, камер, e-ID poll, classic redirect) (2026-12-04)

- **Өмнө:** киоск ба shell-ийн «Гарах» `/auth/logout` амжилтгүй болсныг үл тоож дараагийн дэлгэц рүү шилждэг байсан —
  киоскт өмнөх зочны session амьд үлдэж, дараагийн хүн «Энэ та мөн үү?» харж болох байв. `/api/v1/me/live` 502 гэх мэт
  stream биш хариу авбал дахин нээгддэггүй байв. QR камер нь getUserMedia хариулахаас өмнө unmount болбол урсгалаа
  хаадаггүй, эцэг render бүрд дахин асдаг байв. e-ID гарын үсгийн poll 403/404-д мөнхөд давтаж, цуцалсан ёслолын poll
  дахин сэргэж болдог байв. Киоскийн ажилтны горим `kind: "person"`-оор шүүдэг байсан (API `"personal"` илгээдэг).
  `UI_SWITCH`-тэй үед зөвхөн modern-д байдаг хуудас classic-д 404 өгдөг байв.
- **Одоо:** гаралт нэг удаа дахин оролдож, сервер баталсан (401 ч мөн) үед л шилжинэ; эс бол shell алдаа харуулж хэвээр
  үлдэнэ, киоск «Гарч чадсангүй» хаалттай дэлгэц харуулна. Live stream хаагдвал 3 с-ээс 1 мин хүртэл өсөх завсартай дахин
  нээгдэж, listener-ээ дахин холбоод бүгдэд «дахин унш» гэнэ. QR камер mount бүрд нэг л удаа асаж, хоцорсон урсгалыг
  хаана. e-ID poll 403/404 эсвэл 10 дараалсан алдааны дараа алдааны төлөвт зогсоно; ёслол бүр өөрийн ticket-тэй.
  Ажилтны горим `PERSONAL` тогтмолыг хэрэглэнэ. Classic: `/account/overview`→`/account/dashboard`,
  `/org/:org/overview`→`/org/:org/dashboard`, `/cp/settings`→`/cp/config`, `/dev/login`→`/dev/oidc`.
- **Яагаад:** frontend аудит (main 1d674eb4) — нийтийн төхөөрөмж дээр өөр хүний session үлдэх эрсдэл ба тасарсан
  бодит цагийн шинэчлэл.
- **Хаана:** `frontends/modern/src/shell/sign-out.ts`, `shell/layout.tsx`, `features/dev/console-frame.tsx`,
  `features/line/parts.tsx`, `features/line/kiosk-line.tsx`, `shared/live.ts`, `portals/me/profile/qr-scan.tsx`,
  `features/esign/eid-sign-view.tsx`, `shared/i18n/web.ts`, `shared/i18n/addons/line.ts`, `tests/sign-out.test.ts`;
  `frontends/classic/next.config.ts`.
- **Шалгасан:** статикаар (код уншиж) л; тест, build, typecheck локалд ажиллуулаагүй — CI-аар баталгаажна.

### Fixed — CI/ops аудитын олдворууд: deploy-ийн дараалал, image цэвэрлэгээ, GHCR prune, TURN IPv6 (2026-12-04)

- **Өмнө:** `deploy-dev.yml` хамгийн сүүлд дууссан CI run-ийг гаргадаг байсан тул хуучин merge шинийг дарж болох байв; сервер дээр `docker image prune -f` зөвхөн dangling image устгаж, хуучин SHA image хуримтлагдаж байв. `ghcr-retention.yml` rollout-ын concurrency group-ийг хуваалцаж хүлээж буй deploy-г цуцалж болох байв, зөвхөн backend/frontend-ийг цэвэрлэж, provenance attestation-ий tag-гүй хүүхэд manifest-ийг устгаж хамгаалсан image-ийг эвдэж болох байв. coturn зөвхөн IPv4 дотоод сүлжээг хаадаг байв. macOS `.app` хавтсаар артефакт болж exec бит, symlink алдагдаж байв.
- **Одоо:** deploy нь `main`-ийн head биш бол (тодорхой `tag`-тай гар run-аас бусад) notice өгөөд зогсоно; эрүүл rollout-ын дараа стекийн image-ээс `$TAG`, өмнөх tag-аас бусдыг устгана. Prune өөрийн `ghcr-retention` group-тэй, deploy-dev run хүлээгдэж/ажиллаж байвал алгасна; `frontend-classic`, `grafana`-г хараахан цэвэрлэхгүй (бүх хувилбар нь attestation-тэй тул хамгаалагдсан tag-ийн child manifest устах эрсдэлтэй). CI image-ийг `provenance: false`, `sbom: false`-оор түлхэнэ. coturn IPv6 loopback/ULA/link-local/IPv4-mapped болон `0.0.0.0/8`-ыг хаана. macOS артефакт `ditto`-оор zip болно (нэр хэвээр).
- **Яагаад:** CI/ops аудит (O1–O7).
- **Хаана:** `.github/workflows/deploy-dev.yml`, `ghcr-retention.yml`, `ci.yml`, `native-release.yml`, `deploy/coturn/turnserver.conf`.
- **Шалгасан:** статикаар уншиж шалгасан; локалд юу ч ажиллуулаагүй, CI-аар баталгаажаагүй.
- **Үлдсэн:** өмнө нь attestation-тэй түлхсэн image-ийн хүүхэд manifest-ууд хуучин image-тэйгээ хамт window-оос гарна.

### Fixed — backend-ийн аудитын засварууд (2026-12-04)

- **Хуваарьт ажил (person):** `runDueSchedules` өгөгдлийн сангийн бүх алдааг чимээгүй залгидаг
  байв. Одоо `pgx.ErrNoRows`-ийг (хугацаа болсон мөр алга) л энгийн төгсгөл гэж үзэж, бусад алдааг
  контексттэй буцааж log-д бичнэ. Хаана: `backend/internal/workspace/person/schedules.go`.
- **Хэрэглээний тоолуур (metering):** хаагдсан өдрийг өөрчлөгддөг `sessions.last_seen_at`-аас
  дахин тоолж, ажиллах бүрд өчигдрийн идэвхтэй хэрэглэгчийн тоо буурдаг байв. Одоо хаагдсан
  өдрийн утгыг дахин бууруулахгүй (үйл явдлын тоонд их нь, storage-д хадгалсан нь үлдэнэ); зөвхөн
  нээлттэй өдрийг дахин бичнэ. Migration шаардаагүй. Хаана: `backend/internal/console/metering/metering.go`.
- **Бүртгэл устгах цэвэрлэгээ (tenants):** хугацаа нь дууссан бүх бүртгэлийг нэг cascade `DELETE`-ээр
  15 секундын `statement_timeout`-д устгаж байсан тул хуримтлал ихсэхэд бүгд буцаагддаг байв. Одоо
  нэг бүртгэлийг нэг transaction-д `SET LOCAL statement_timeout`-тай (`purgeTenant`-тай адил),
  `SKIP LOCKED`-оор, нэг удаад 500 хүртэл устгана. Хаана: `backend/internal/console/tenants/deletion.go`.
- **Push ба имэйл мэдэгдлийн sweep:** DB алдаа эсвэл унтрах үед авсан (`claimed`) багцын үлдсэн мөрүүд
  үүрд `claimed` хэвээр үлддэг байв. Одоо үр дүнг `context.WithoutCancel`-аар бичиж, оролдоогүй
  мөрүүдийг эрт буцахад `pending` руу буцаана; оролдсон мөрийг давхар илгээхгүйн тулд буцаахгүй.
  Хаана: `backend/internal/workspace/pushtokens/deliver.go`, `backend/internal/workspace/person/notify.go`.
- **ESIGN тохиргоо (signing):** тохиргооны дэлгэц `ESIGN_*`-ийг гарын үсгийн клиентээс тусад нь
  дахин уншиж, token-ийг өөрөөр (TrimSpace) хэвийн болгодог байв. Одоо `EsignService.Settings()`
  нэг уншилтыг өгч, дэлгэц болон probe түүнийг ашиглана; token-ийг `NewEsignService`-д нэг удаа
  `TrimSpace` хийнэ. Хаана: `backend/internal/platform/hsm/esign.go`,
  `backend/internal/workspace/signing/handlers_settings.go`.
- **e-ID RP нэр:** `EID_RP_NAME` тохируулаагүй үед нэвтрэлтийн клиент «Gerege Nexus», гарын үсгийн
  клиент брэндийн нэрийг утсанд харуулдаг байв. Одоо хоёулаа `config.EIDRPName()`-ийг (анхдагч
  `config.BrandName()`) ашиглана. Хаана: `backend/internal/platform/config/eid.go`,
  `identity/eid/eid.go`, `identity/eidmongolia/eidmongolia.go`, `docs/systems/EID.md`.
- **PUBLIC_ORIGIN уншилт:** mailrail, identity, eid, integration, ssoprovider, person тус тусдаа
  `PUBLIC_ORIGIN`-ийг өөр анхдагчтай уншиж, хуудасны холбоосыг API-ийн origin (`:8080`)-оос
  бүтээдэг байв. Одоо хуудасны холбоос `config.WebOrigin()`, API callback/issuer `config.SelfOrigin()`
  ашиглана; `PUBLIC_ORIGIN` тохируулсан үед утга өөрчлөгдөхгүй. `env_reads_test` allowlist,
  `docs/systems/NOTIFY.md` шинэчлэгдсэн.

Шалгасан: статик уншилт, `gofmt -l`; тест/build CI дээр.

## [1.188.0] - 2026-12-03

### Added — Товчгүй нэвтрэлт: `SignInButton.Hidden` (2026-12-03)

- **Юу:** Distribution нэвтрэх дэлгэцэд товч гаргахгүйгээр өөрийн баталсан таниулбараар (чат, хослуулсан төхөөрөмж)
  нэвтрэлтийг `nexus.SignIns().SignIn`-ээр өөрөө эхлүүлнэ. Анх удаа e-ID-ээр нэг удаа холбоно, дараа нь тэр таниулбар
  л сешн нээнэ — бусад товчны дүрэм хэвээр.
- **Яагаад:** Hidden биш товч цөмийн Google/Facebook/X товчийг бүгдийг нь орлодог тул чатаар нэвтрүүлэх гэсэн
  distribution тэднийгээ алдах байв. Hidden товч юу ч орлохгүй, `StartURL` шаардахгүй, `/auth/sso/config`-д гарахгүй.
- **Хаана:** `pkg/nexus/signin.go`, `internal/workspace/identity/federated.go`.
- **Шалгасан:** `TestAHiddenWayInKeepsTheCoresButtonsAndLandsOnTheRail` (цөмийн товч үлдэнэ, дэлгэцэд гарахгүй,
  анх e-ID, дараа нь шууд сешн), identity ба pkg/nexus тестүүд шинэ DB дээр.

### Changed — Modern-ийн хүрээ esign-ийн хэлбэрээр: дэвсгэр, нэг pill-тэй дээд мөр, гурван самбар (2026-12-01)

- **Юу:** хүний самбар, байгууллагын shell, консол гурвуулаа нэг хэлбэртэй — дэвсгэр (`--c-ground`) дээр дээд мөр:
  лого ба орчны нэр, газрууд нэг pill-д (нээлттэй нь брэнд өнгөөр, тоо шар), баруунд дугуй товч ба хэрэглэгчийн царай;
  цэс · ажлын талбар · баруун багана тус бүр 24px булантай цагаан самбар; цэсний мөр карт (нээлттэй нь хар хүрээтэй);
  дэлгэцийн гарчиг хар; утсанд доод таб дүрс + нэртэй. Хуучин цэнхэр толгой (`shell-head.css`) modern хүрээнд
  гарахгүй, «Хувь хүн» усан тэмдэг хасагдсан (орчны нэр дээд мөрөнд).
- **Хаана:** `portals/me/board/{frame,side-menu}.tsx`, `shell/{layout,shell-parts}.tsx`, `portals/admin/console/console.tsx`,
  `shared/messages-shell.tsx`, `shared/frame-panels.ts`, `app/modern-frame.css`; «Нүүр»-ийн grid самбарынхаа
  өргөнөөр (`@container`).
- **Шалгасан:** локал backend + modern-ийг 1440 ба 390px-д нүдээр (хүний «Нүүр», «Тохиргоо», «Харилцаа»; байгууллагын
  «Тойм», «Удирдлага», «Харилцагчид»; консолын «Байгууллагууд»); tsc, unit тест, lint, prettier.
- **Байгууллагын орчин хувийн орчинтой ижил** (эзэн, 2026-12-01: «app rail, header ене тэр хэрэггүй»): байгууллагын
  дэлгэцүүд хүний самбарын хүрээнд (`BoardShell`-ийн `org`) — дээд мөрөнд байгууллагын газрууд (өөрийн мөрүүд,
  суусан апп бүр, «Удирдлага»), зүүн самбарт нээлттэй газрын дэлгэцүүд; app rail, байгууллагын тусдаа толгой, картын
  панель, hamburger drawer, утасны тусдаа хүрээ (`workspace-phone`) хэрэглэгдэхгүй. «Work» дээд мөрөнд.
  `shell/layout.tsx` 1468 → 1051 мөр. Утсанд «Миний тохиргоо» хажуу тийш гүйхээ больсон; «шугамтай» түгжээтэй карт
  энгийн болсон.
- **Чат ба AI нэг мөрөнд** (esign-ийн доод мөр): самбарын доор хөвөх ганц талбар — ✦ (AI туслах), «Асуу, эсвэл
  чатла…», сүүлийн ярианы нүүрнүүд ба «Яриа». Асуухад эсвэл «Яриа» дарахад дээшээ карт болно: хажуудаа AI ба
  яриа бүр (уншаагүйн тоотой), голд нээлттэй нь — AI-ийн яриа эсвэл мессенжерийн Thread; Esc/«Хураах» буцаана
  (`features/messages/talk-line.tsx`). Мессенжер дээр гарахгүй. Дансны цэс esign-ийнх шиг: хэн, ажлын орчнууд
  (одоогийнх ✓), «Гарах»; хэл, бичгийн хэмжээ «Тохиргоо › Харагдах байдал»-д.
- Чат доод мөрөнд орсон тул дээд мөрөнд «Харилцаа / Харилцагчид» газар ба «Work» (✦) товч байхгүй (эзэн,
  2026-12-01); утасны доод таб гурав.
- Хонх нь esign-ийнх шиг popover: «Мэдэгдэл», «Бүгд / Уншаагүй», жагсаалт, «Бүх мэдэгдэл харах →» (`shell/notification-bell`).
- «Тохиргоо» (байгууллагад «Удирдлага») pill-д биш, дээд мөрний ⚙ дугуй товч (esign-ийнх шиг); утсанд доод таб.
- **«Нүүр» = esign-ийн desk:** зүүнд «Таны ээлж» (байгууллагуудын хүсэлт, e-ID / Passkey / 2FA; байгууллагад
  мэдээлэл бөглөх, ажилтан урих, апп суулгах), голд сонгосон зүйлийн нэг өгүүлбэр ба баримт, баруунд «Одоо» карт ба
  ганц гол товч; хүлээж буй зүйлгүй бол шулуухан хэлнэ (`shared/desk.tsx`, `desk-me.tsx`, `desk-org.tsx`).
- **📊 «Тайлан ба мониторинг»** (esign-ийнх): шууд мониторингийн хар картууд (`/monitoring/cards`, Grafana-д нээх),
  хамрах хүрээ ба хугацааны сегмент, тайлангийн цагаан картууд — «Нээх» нэг popup-д: «Тойм», «Миний тайлан» /
  «Тайлангууд» (хөдөлгүүр `portals/org/organisation/reports-engine.tsx` руу зөөгдсөн). `/account/overview`,
  `/org/<slug>/overview`; `/account/report` → `?r=mine`. «Тойм»-д «хийх зүйл» давхардахгүй.

### Changed — Modern-ийн маягт бүр shadcn-ий `Field` стандартаар, сонголт бүр `Combobox` (2026-12-01)

- **Юу:** `frontends/modern`-ийн маягтын талбар бүр `Field` + `FieldLabel` (дээр, зүүн тийш) + удирдлага +
  `FieldDescription`/`FieldError` (`aria-invalid`, `aria-describedby`); маягт доторх сонголт бүр `Combobox` (native
  `<select>`, маягтын `Select` үгүй болсон); бүлэг нь `FieldSet` + `FieldLegend`; удирдлагад өөрийн хүрээ, өнгө
  байхгүй. Хүснэгтийн мөр, хэрэгслийн мөрөн дэх ≤4 сонголттой шилжүүлэгч `Select` хэвээр.
- **Хаана:** 76 файл — профайлын мэдээлэл, байгууллага (элсэх хаалга, урилга), консол (оператор, зарлал,
  байгууллагын квот, тохиргоо, setup), нэвтрэх ба нууц үг (`password-form.tsx`, `new-password-fields.tsx`), тайлан
  (`report-forms.tsx`), App Store нийтлэгч (`publisher-dialogs.tsx`), Work, засаг захиргааны нэгж (`admin-units.tsx`).
- **Шалгасан:** tsc, 697 unit тест, lint (0 алдаа), prettier, i18n.

### Changed — Хөгжүүлэгчийн сайт (modern) гурван зорилго, гурван самбартай (2026-12-01)

- **Юу:** developer.<домэйн> нь esign-platform-ийн «зорилгоор» консол болсон, Nexus-ийн токеноор: зүүнд «Юу хийх вэ?» —
  гурван зорилго («Nexus дээр апп бүтээх», «{brand}-аар нэвтрүүлэх», «e-ID-г шууд ашиглах»), тус бүр «Эхлээгүй /
  N алхам үлдсэн / Бэлэн» төлөвтэй, анх ороход эхнийх сонгогдсон; доор «Лавлах» (API лавлах, баримт бичиг). Голд
  сонгосон зорилго: «Тохируулах → Турших → Амьд» шугам, нэг хэрэгслийн мөр (платформ/хэлбэрийн сегмент, ганц «турших»
  товч), хуулаад ажиллах код (бодит issuer, client_id; нууц хэзээ ч дахин харагдахгүй) хажууд нь үр дүн (нэвтрэх товч,
  зөвшөөрлийн дэлгэц, хэрэглээ, өргөдлүүд). Баруунд алхмын самбар: ✓ дууссан, шар «Одоо — таны ээлж» карт, ○ дараагийн;
  хөлд ганц гол товч хадгалаад цааш явна, «Бусад»-д нууц солих, идэвхгүй болгох, токен цуцлах, устгах.
- **Popup зөвхөн:** нууц нэг удаа («Хуулаад хаах»), баталгаажуулалт, ажлын талбар солих (туршилтын талбар нээх,
  бүртгэл, гарах, хэл), хонх.
- **Утас:** зорилгын жагсаалт нүүр; зорилго бүтэн дэлгэцээр `×`-тэй, одоогийн алхам доод хуудас.
- **Хуучин хаяг:** `/dev/start` → `/dev/build`, `/dev/oidc` → `/dev/docs`, `/dev/apps/*` → `/dev/login`
  (`/dev/apps/keys` → `?platform=server`), `/dev/ca` → `/dev/eid`, `/dev/{inbox,workspace,account}` → `/dev`
  (`next.config.ts`). Танихгүй хүн зорилгыг нэвтрэлгүй уншина, эхний алхам нь «Нэвтрэх».
- **Хаана:** `frontends/modern/src/features/dev/{console-frame,console-kit,console-data,step-panel,goal-build,goal-login,goal-login-steps,goal-eid,ref-docs}.tsx`,
  `src/app/dev/{page,build,login,eid,docs}`, үг `src/shared/i18n/addons/{dev_console,dev_reference}.ts`. Хуучин
  `developer-inbox`, `developer-account`, `dev-guide-*` устсан; `(apps)/apps/sso-clients` дэлгэцүүд хэвээр.
- **Шалгасан:** tsc, vitest (`tests/dev-console-goals.test.ts` шинэ), eslint, prettier, i18n:check, links:check, build,
  Playwright; 1440×900 ба 390×844-д stub API-тай нүдээр. classic-д хүрээгүй.

### Changed — Modern консол гурван газартай: «Анхаарах», «Байгууллага, хүн», «Тохиргоо» (2026-12-01)

- **Юу:** операторын консол (`admin.<домэйн>`, `/cp`) esign-platform-ийн консолын зарчмаар, Nexus-ийн токеноор:
  дээд мөрөнд яг гурван газар (нэг pill, «Анхаарах»-д ганц тоо), нэг хайлт (байгууллага, хүн), операторын царай
  (цэсэнд нь «Миний бүртгэл» popup ба «Гарах»). Газар бүр гурван самбар: зүүнд жагсаалт, голд сонгосон зүйл (нэг
  өгүүлбэр, дараа нь баримт), баруунд «Одоо» — хөлд ганц гол товч. App rail, хонх, «Хянах самбар»-ын таб, операторуудын
  «Аудит» таб, «Жагсаалт руу» байхгүй.
- **«Анхаарах»** (`/cp`, анх нээгдэнэ): шийдвэр хүлээж буй ба асуудалтай бүхэн нэг жагсаалтад, улаан нь эхэнд — e-ID
  холбох өргөдөл, сайт нээх алхам (хаалттай үед), дохио, хүсэлт, гадаад систем, сервер, арын ажил (тайлангийн хуваарь
  хамт), нөөцлөлт ба сэргээлтийн туршилт, хувилбар ба App Store, багц, цөмийн шинэчлэл. Хэвийн нь «Бусад бүгд хэвийн
  · N»-д эвхэгдэнэ; юу ч хүлээгээгүй бол «Таныг хүлээж буй зүйл алга». Шийдвэр: «Зөвшөөрөх» гол товч, доор нь
  «Татгалзах» (шалтгаан заавал); асуудал: систем бүрийн мөр, хийх зүйл эсвэл «Хийх зүйл алга», Grafana / консолын
  график руу. Шийдсэний дараа дараагийнх нь өөрөө нээгдэнэ.
- **«Байгууллага, хүн»** (`/cp/tenants`, `/cp/people`): «Байгууллага · Хүн» сегмент, карт мөр, «+ Шинэ байгууллага»;
  сонгосон нь голд, жагсаалт хажуудаа. Байгууллагын хэрэглээ голын нэг өгүүлбэр (тусдаа хуудас байхгүй); «Одоо»-д
  «Дотор нь орж харах» (хэний нэрээр, шалтгаан) ба «Бусад»: хязгаар, апп, засварын горим, өгөгдөл татах, хэрэглээ
  (CSV), түдгэлзүүлэх / сэргээх, устгах хүсэлт / цуцлах. Хүн: хаана гишүүн, яаж нэвтэрдэг, одоо нэвтэрсэн, хэн дотор нь
  орж харсан; «Бусад»: байгууллагыг нь нээх, түгжээ тайлах, нэвтрэх холбоос, бүх төхөөрөмжөөс гаргах.
- **«Тохиргоо»** (`/cp/settings`): «Платформ» (Операторууд · Тохиргоо, түлхүүр · Шинэчлэл, апп — Цөм, Багц, App Store ·
  Аудит) ба «Хэрэглэгчдэд хүрэх» (Зарлал · e-ID холбох өргөдөл · суусан консол апп бүр); мөр бүр төлөвтэй, дутуу нь
  шар. Цэс цөмөөс (`GET /apps/menus`) хэвээр ирнэ — мөрүүдийг frontend хаягаар нь газарт хуваарилна, танихгүй апп
  «Хэрэглэгчдэд хүрэх»-д. Deploy, App Store шинэчлэх нь Шинэчлэлийн «Бусад»-д.
- **Аюултай үйлдэл** нэг popup-д: юу болохыг нэг өгүүлбэрээр, шалтгаан заавал, улаан товч үйлдлээ нэрлэнэ. Эрхгүй
  зүйл харагдахгүй (`portals/admin/console/capabilities.ts` — серверийн хүснэгтийн хуулбар,
  `tests/cp/capability-drift.test.ts` тулгана).
- **Утас:** «Анхаарах»-ын жагсаалт нүүр, доор гурван газрын таб; жагсаалт газар бүрийн нүүр.
- **Үг:** «RP өргөдөл» → «e-ID холбох өргөдөл», «Ерөнхий админ / superadmin» → «Админ».
- **Хуучин хаяг** (`next.config.ts`): `/cp/inbox`, `/cp/ops/alerts` → `/cp`; `/cp/start` → `/cp?at=start`; `/cp/ops` →
  `?at=api`; `/cp/ops/jobs`, `/cp/ops/schedules` → `?at=jobs`; `/cp/ops/backups` → `?at=backups`; `/cp/ops/usage` →
  `/cp/tenants`; `/cp/tenants/<id>/usage` → `/cp/tenants/<id>`; `/cp/profile…`, `/cp/config/account` → `/cp?me=1`;
  `/cp/operators?tab=audit` → `/cp/audit`.
- **Хаана:** `frontends/modern/src/portals/admin/console/places/` (`place-frame`, `attention-*`, `health-view`,
  `orgs-list`, `org-now`, `person-now`, `settings-list`, `search`, `who`, `kit`), `console.tsx` (rail-гүй, 1078 → 668
  мөр), `new-tenant-dialog.tsx`, `app/cp/{page,settings,audit,tenants,people,operators}`; үг
  `shared/i18n/addons/cp-places.ts`. Backend өөрчлөгдөөгүй. `frontends/classic/`, хөгжүүлэгчийн сайтад хүрээгүй.
- **Шалгасан:** tsc, vitest, eslint, prettier, i18n:check, host:check, build, host:smoke, playwright; 1440×900 ба
  390×844-д stub API-тай нүдээр (c1–c7, c5, cm1-тэй тулгаж).
- **Үлдсэн:** платформын нийт хэрэглээний хүснэгт (`/cp/ops/usage`) ба байгууллагын хэрэглээний график хасагдсан —
  дизайны «Хэрэглээ нэг» дүрмээр нэг өгүүлбэр ба CSV үлдсэн; байгууллагын жагсаалтын төлөвийн шүүлтүүр хасагдсан
  (төлөв мөрийн цэг). Операторуудын голд эрхийг сегментээр солих (c4) хийгдээгүй — хүснэгт хэвээр.

### Changed — Цөм зөвхөн e-ID-ээр нэвтрүүлнэ: нэр/нууц үг, passkey анхдагчаар унтраалттай (2026-12-01)

- **Юу:** `auth.username_login` ба `auth.passkey_login` анхдагчаар `false` (өмнө нь `true`). Унтраалттай үед нэвтрэх
  хуудсанд зөвхөн e-ID; `/auth/login`, `/auth/passkey/*`, `/profile/passkeys` бүртгэх, `/profile/password`,
  `/profile/username`, `/profile/2fa/setup|confirm` 403 `sign_in_method_disabled` (2FA-г унтраах нь нээлттэй хэвээр).
  Modern frontend-д нууц үг, passkey, хоёр шатлалт баталгаажуулалт хаана ч гарахгүй: «Аюулгүй байдал», «Миний
  бүртгэл»-ийн нууц үгийн мөр, «Хамгаалалт» хэмжүүр, «Нүүр»-ийн Passkey/2FA алхам
  (`shared/hooks/sign-in-methods.ts`).
- **Distribution буцааж асаах:** `AUTH_USERNAME_LOGIN=true` (ба хүсвэл `AUTH_PASSKEY_LOGIN=true`) эсвэл консолын
  тохиргоо — код, хүснэгт, UI хэвээр, switch-ийг л дагана. Операторын консолын нэвтрэлт (нууц үг + TOTP) хөндөгдөөгүй.
- **Шалгасан:** auth, identity, profile, server тестүүд (шинэ DB дээр), 701 unit тест; локалд нэвтрэх хуудас, «Нүүр»,
  «Аюулгүй байдал» нүдээр.

### Fixed — e-ID апп руу шууд, хөтөч бүрт зөв хаягаар (modern, 2026-12-01)

- **Юу:** утсан дээр «e-ID-ээр нэвтрэх», PDF-д гарын үсэг зурах даралт e-ID апп руу ганц замаар үсэрнэ —
  `openEidApp` / `eidAppHref` (`src/shared/eid-app.ts`), бие даасан widget-д `appHref` (`public/eid-login.js`).
  Safari ба Android CA-ийн https холбоосоор; iPhone-ийн Chrome, Firefox, Edge… аппын өөрийн
  `eidmongolia://approve?deviceLink=…` хаягаар — CA-ийн `/dl` хуудас ачаалагдаж «Allow / Don't allow» цонх гарахгүй.
  Нэвтрэх хуудасны «Апп нээх» холбоос ч мөн хаягаар.
- **Яагаад:** esign-platform-ийн дүрэм (docs/FRONTEND_MODERN.md): «eID апп руу шууд үсэрнэ. Тэгээд заавал хаанаас
  үсэрсэн тэндээ буцаж ирнэ.»
- **Шалгасан:** `tests/eid-app.test.ts` (Safari, iPhone Chrome, Android), `tests/no-app-jump.test.mjs` (өөр замаар
  үсрэх скрипт байхгүй). Жинхэнэ утсан дээр шалгаагүй.

### Changed — Консолд drill-down байхгүй: сонгосон байгууллага, хүн жагсаалтынхаа хажууд (modern, 2026-12-01)

- **Юу:** `/cp/tenants/<id>` ба `/cp/people/<id>` зүүн талдаа жагсаалттай (карт мөр: дүрс, нэр, «N хэрэглэгч ·
  төлөв», төлөвийн цэг) — дараагийнх нь нэг даралт, «Жагсаалт руу» буцах холбоос байхгүй. Байгууллагын тойм ба
  хэрэглээ самбар доторх хоёр таб («Тойм · Хэрэглээ»), тусдаа «Хэрэглээ» товч ба буцах холбоос устсан.
- **Яагаад:** docs/FRONTEND_MODERN.md-ийн дүрэм 3 («Drill-down байхгүй»), esign-platform-ийн консолын c3.
- **Хаана:** `app/cp/{tenants,people}/[id]/layout.tsx`, `portals/admin/console/{pick-list,picked-tabs}.tsx`,
  i18n `cp.tab.overview`.
- **Шалгасан:** локал консолд операторын нэвтрэлтээр 1440px-д нүдээр; tsc, 697 unit тест.

### Changed — «Холболт» ба «Файлын сан» нэг «Холболт ба файл» дэлгэц (2026-12-01)

- **Юу:** esign-ийнх шиг нэг дэлгэц: дээр нь «Холболт · N / M холбогдсон» — Google Drive, Dropbox, Google Meet
  тус бүр карт (тэмдэг, нэр, төлөв, «Холбох» / «Салгах»); доор нь «Хадгалах сан» — холбогдсон Drive-ийн файлууд, эсвэл
  «Холбогдсон Google Drive алга». Цэсэнд «Файлын сан» мөр байхгүй (`backend/internal/workspace/menu`),
  `/account/settings/storage`, `/org/<slug>/settings/storage` нэгдсэн дэлгэц рүү чиглэнэ.
- **Хаана:** `features/integrations/{connections,storage}.tsx`, `next.config.ts`, цэс ба түүний тест.

## [1.187.0] - 2026-12-01

### Changed — Үндсэн UI нь `frontends/modern`: esign-platform-ийн UI, Nexus-ийн дизайнаар (2026-12-01)

- **Юу:** одоо байгаа frontend `frontends/classic/` нэрээрээ хажууд үлдэж, шинэ үндсэн `frontends/modern/` нэмэгдсэн —
  classic-ийн бүх дэлгэц esign-platform-ийн UI давхарга дээр: shadcn/ui (new-york-v4, Radix) `src/components/ui/`-д,
  `@gerege-systems/ui` сан устсан (260 файлын import), theme нь shadcn-ий хувьсагч (`--primary` = Nexus индиго),
  токен нэг файлд (`src/app/tokens.css`). Шинэ `Pagination` компонент (сангийн API-тай).
- **Яагаад:** эзний шийдвэр — esign-platform-ийн UI-г бүхлээр нь авч, зарчмыг нь (гурван самбар, drill-downгүй,
  маягтын `Field` стандарт, `Combobox`, e-ID апп руу шууд үсрэх) яг хуулах.
- **Хаана:** `frontends/modern/`, CI-ийн «Frontend Build» (modern) ба «Frontend Build (classic)», image ба
  `make`/compose modern-аас; баримт [docs/FRONTEND_MODERN.md](docs/FRONTEND_MODERN.md) (төлөвлөгөө, дүрэм).
- **Шалгасан:** `tsc`, 697 unit тест, 19 e2e, lint, prettier, build, shell/i18n/icon/api/pwa шалгалт; нэвтрэх ба нүүр
  хуудас 1440, 375px дээр.
- **Үлдсэн:** маягтыг `Field` руу, гурван самбартай хүрээ, drill-down арилгах, `openEidApp` — FRONTEND_MODERN.md-ийн 2–5.

### Added — `host.Options.EmbedHosts`: апп дотор нээх host-ууд өгөгдлийн сангаас, дахин асаалтгүй (2026-12-01)

- **Юу:** distribution апп дотор нээх платформуудын жагсаалтыг (`EMBED_HOSTS`-ийн JSON) буцаах функцээ
  `host.Options.EmbedHosts`-д өгнө. Цөм embed нэвтрэлт бүрт (`POST /api/v1/auth/embed/exchange`) түүнийг асууж,
  хариу өөрчлөгдсөн үед л дахин parse хийнэ — консолоос батлагдсан host цөмийг дахин асаахгүйгээр ажиллана.
  Өөрчлөгдөөгүй host-ийн verifier (JWKS, Teams tenant-ын кэш) хадгалагдана. Функц өгөөгүй бол `EMBED_HOSTS`.
- **Яагаад:** distribution (esign-platform) `.env`-ээр тохируулахаа больж, host-уудаа өгөгдлийн санд хадгалан
  консолоос баталдаг болсон; өмнө нь цөм `EMBED_HOSTS`-ийг зөвхөн асахдаа уншдаг тул шинэ host дахин асаахыг
  шаарддаг байв.
- **Хаана:** `internal/workspace/identity/embed.go` (`SetEmbedHosts`, `embedCache`), `identity.go`,
  `internal/server/run.go` (`Options.EmbedHosts`); баримт [MINI_APPS.md](docs/MINI_APPS.md#host-ийг-бүртгэх--embed_hosts),
  [MODULES.md](docs/MODULES.md).
- **Шалгасан:** `TestEmbedHostsSource` — эх сурвалж шинээр нэрлэсэн host 404-ээс 401 болно (танигдсан, токен
  татгалзсан), хассан host дахин 404, өөрчлөгдөөгүй эх сурвалж дахин parse хийгдэхгүй, функцгүй үед `EMBED_HOSTS`.

### Added — Консол апп маршрут тус бүрийн эрх: `nexus.ConsoleOperatorFrom`, `nexus.RequireConsoleCapability` (2026-12-01)

- **Юу:** консол аппын gate (`internal/console/apps/service.go` `Gate`) эрхээ шалгасны дараа нэвтэрсэн операторыг
  (id, и-мэйл, нэр, дүр, `May(capability)`) request-ийн context-д тавина. Апп `nexus.ConsoleOperatorFrom(ctx)`-ээр уншиж,
  маршрутаа `nexus.RequireConsoleCapability(cap)`-аар тусад нь хаана: бүх дүр уншина, Дэмжлэг асуултад хариулна,
  Админ ба Оператор л нийтэлнэ гэх мэт.
- **Яагаад:** апп нэг л `ConsoleCapability`-тэй байсан тул Дэмжлэг, Аудитор аппын дэлгэцийг огт харж чаддаггүй байв
  (esign-platform-ын консол — тусламжийн асуулт, нотариатч).
- **Хаана:** `pkg/nexus/console_operator.go`, `internal/console/apps/service.go`; баримт [MODULES.md](docs/MODULES.md).
- **Шалгасан:** `TestRequireConsoleCapability` (401 / 403 / нэвтэрнэ), `TestTheGateOpensOnlyForAnInstalledAppAndAnEntitledRole`
  — gate-ийн дараа апп операторыг ба түүний эрхийг авна (TEST_DATABASE_URL-тай).

## [1.186.0] - 2026-12-01

### Added — Nexus Messenger: macOS ба iOS апп (2026-11-30)

- **Юу:** `NexusMessenger` target macOS (`mn.gerege.nexus.messenger`) ба iOS (`mn.gerege.nexus.messenger.ios`)-д — Nexus
  Work / Nexus аппын ижил код, эхлэх хуудас нь `/account/messages` (Info.plist `StartPath`), өөрийн нэр, icon, нэвтрэх
  дэлгэцийн лого, уриа. P2P файл, relay, «Уншсан», «бичиж байна…» бүгд вэбийнх.
- **Хаана:** `native-apps/desktop/macos/project.yml`, `native-apps/mobile/ios/project.yml`, `AppConfig.isMessenger`,
  `SignInIntent.startPath`; баримт [MESSENGER.md](docs/native/MESSENGER.md). CI-ийн `macos` job хоёуланг барина.
- **Шалгасан:** дөрвөн апп компайл; iOS Simulator (iPhone 17 Pro, iOS 26.5) ба macOS дээр ажиллуулж нэвтрэх дэлгэц, icon-ыг харсан.
- **Үлдсэн:** push (APNs түлхүүр), e-ID app2app буцах scheme-ийн бүртгэл, AASA, App Store бүртгэл.

### Changed — Мессенжерийн харагдац: хээтэй дэвсгэр, бөмбөлөг дотор цаг ба ✓✓ (2026-11-30)

- **Юу:** Thread мессенжерийн хэв маягаар: брэндийн өнгөтэй, Nexus-ийн өөрийн тэмдгүүдийн хээтэй дэвсгэр
  (`src/app/messages.css`, mask тул distribution-ий `--accent` ба dark mode-ийг дагана); хөвөгч толгой, бичих мөр,
  хавчаар ба илгээх нь бөөрөнхий; бөмбөлөг сүүлтэй, цаг нь дотроо, миний мессежид ✓ / ✓✓ (уншсан); өдрийн тэмдэг
  «Өнөөдөр / Өчигдөр»; файл бөмбөлөг дотор. Жагсаалтад нээлттэй яриа брэндийн өнгөөр, аватар 48px. «i» самбар
  компьютер дээр товчоор нээгдэнэ. Утсан дээр самбарын хөвөгч tab бичих мөрийг дардаг байсныг засав (яриа нээлттэй үед нуугдана).
- **Хаана:** `features/messages/bubble.tsx`, `row.tsx`, `thread.tsx`, `src/app/messages.css`.
- **Шалгасан:** vitest 696; Chromium-д 1440 ба 375 өргөнд, гэрэл ба dark mode-д screenshot (хэвтээ scroll байхгүй).

### Fixed — Nexus Messenger апп Work-ийн хүрээнд нээгддэг байсан (2026-11-30)

- **Юу:** Native апп бүрийг вэб Work-ийн хүрээнд (`WorkShell`) зурдаг тул Messenger апп Work-ийн цэстэй харагддаг байв.
  Messenger апп одоо User-Agent-даа `NexusMessenger/<хувилбар>` гэж хэлнэ; вэб (`shell/messenger-app.ts`) тэгвэл
  мессенжерийг цонх дүүрэн, зөвхөн жагсаалт ба ярианаар зурна.
- **Шалгасан:** vitest (UA-ийн тэмдэг), Chromium-д апп-ын UA ба macOS бүрхүүлтэй screenshot; macOS ба iOS build.

### Added — «бичиж байна…» (2026-11-30)

- **Юу:** Бичиж буй хүний тухай ярианы бусад оролцогчид live урсгалаар (`event: typing`) хүрнэ, хадгалахгүй.
  `POST …/conversations/{id}/typing`; live hub «нэг хүнд нэг үйл явдал» сувгаар `signal`, `typing` хоёрыг дамжуулна.
  Thread-ийн дараалал `features/messages/order.ts`-д (thread.tsx 500 мөрөөс доош).
- **Шалгасан:** DB тест (бусад оролцогчид, гадны хүн 404), live hub-ийн тест, vitest.

## [1.185.0] - 2026-11-30

### Added — Мессенжерийн swarm: файлыг авсан хүн бусдад цааш өгнө (2026-11-30)

- **Юу:** Файлыг бүтэн авсан оролцогч эзэмшигч болж (`POST …/attachments/{aid}/held`, migration 00234
  `registry.attachment_holders`), мессенжер нээлттэй байхад бусдад P2P-ээр өгнө. Хүлээн авагч relay → илгээгч →
  бусад эзэмшигч (`GET …/attachments/{aid}/holders`) гэсэн дарааллаар хайна. Илгээгч офлайн ч бүлэгт файл хүрнэ,
  илгээгчийн upload нэг удаа.
- **Яагаад:** [MESSAGES_P2P.md](docs/MESSAGES_P2P.md#4-р-шат-swarm).
- **Шалгасан:** DB тест; vitest; Chromium-ийн гурван context (илгээгч офлайн → C нь B-ээс, sha256 таарсан).
- **Үлдсэн:** олон эзэмшигчээс зэрэг (range) татах.

### Added — Мессенжер P2P-ийн 1-р шат: дохиолол (2026-11-30)

- **Юу:** `POST /api/v1/messages/conversations/{id}/signal` ярианы өөр оролцогчид WebRTC offer, answer, ICE candidate-ийг
  `pg_notify('nexus_signal')` → live урсгалын `event: signal`-аар дамжуулна, хадгалахгүй. Мессеж бүр `sender_peer`
  (тэр ярианд л утгатай нэр) авна — иргэнд ажилтны account id өгөхгүй хэвээр. Frontend: `features/messages/peer.ts`
  (`dial`, `answer`), `shared/live.ts`-ийн `onSignal`.
- **Яагаад:** 2-р шатын P2P файл дамжуулалтын холболт ([MESSAGES_P2P.md](docs/MESSAGES_P2P.md#1-р-шат-дохиолол)).
- **Шалгасан:** DB тест (оролцогч хүрнэ; гадны хүн, өөртөө, account id-аар — үгүй; payload), live hub-ийн тест,
  `wire`-ийн тест (offer-оос өмнөх candidate хадгалагдана, gate).
- **Үлдсэн:** дэлгэцэнд холбох (2-р шат), хоёр хөтчийн e2e.

### Added — «Уншсан» нөгөө талд (2026-11-30)

- **Юу:** Миний сүүлийн мессежийг нөгөө тал уншсан бол «Уншсан» гарна. Иргэнд байгууллага (хэн уншсан нь биш),
  ажилтанд иргэн, бүлэгт хэн нэг нь, түншид нөгөө ажлын орчин. `GET …/messages`-ийн `seen_at`, migration 00235
  (`registry.conversation_seen_at`; уншсан тэмдэг ярианы оролцогчдод live-аар).
- **Шалгасан:** DB тест (хамт ажиллагчийн уншсан нь иргэнийх биш), vitest.

### Added — Мессенжерийн шифрлэгдсэн түр relay (2026-11-30)

- **Юу:** Илгээгчээс 30 секундэд P2P-ээр татагдаагүй файлыг хөтөч AES-256-GCM-ээр (chunk бүр тусдаа) шифрлээд
  S3-нийцтэй сан руу presigned URL-ээр шууд хуулна; хүлээн авагч илгээгч офлайн байсан ч тэндээс авч тайлна. Бүгд
  авмагц устна, үгүй бол сангийн lifecycle (анхдагч 7 хоног). Nexus backend файлын байтад хүрэхгүй, зөвхөн линк
  (SigV4, stdlib) өгнө. Migration 00233, `MESSAGES_RELAY_*`.
- **Яагаад:** [MESSAGES_P2P.md](docs/MESSAGES_P2P.md#3-р-шат-түр-relay) — «шаардлагатай хугацаанд байгаад алга болно».
- **Шалгасан:** жинхэнэ Garage-д presign; DB тест; Chromium-ийн хоёр context (илгээгч офлайн) — 3 МБ таарсан.
- **Үлдсэн:** 1 ГиБ-аас том файлын upload-ыг урсгалаар, swarm (4-р шат).

### Added — Мессенжерт хавсралт: файл серверт биш, илгээгчийн төхөөрөмжөөс P2P-ээр (2026-11-30)

- **Юу:** Мессежид ≤ 10 файл хавсаргана (дурын төрөл, ≤ 4 ГБ); хавсралттай мессеж текстгүй байж болно. Сервер зөвхөн
  нэр, хэмжээ, төрөл, sha256-ийн root, зургийн жижиг WebP preview-г хадгална (migration 00232). Файл илгээгчийн хөтчийн
  OPFS-д үлдэж, хүлээн авагч «Татах»-ад WebRTC DataChannel-аар (1-р шатын дохиолол) шууд авна, root-оор шалгана.
- **Яагаад:** [MESSAGES_P2P.md](docs/MESSAGES_P2P.md#2-р-шат-хавсралт-p2p-ээр) — серверийн ачаалалгүй, файл хадгалахгүй.
- **Хаана:** `backend/internal/workspace/messages/attachments.go`, `frontends/classic/src/features/messages/files.ts`,
  `attachments.tsx`.
- **Шалгасан:** Go: шалгалт (зам, svg/javascript preview, давхардал, хэмжээ), DB: файл ганцаараа, хоосон мессеж 400;
  vitest: дамжуулалт, root зөрвөл татгалзах, өөр ярианд `gone`; Chromium-ийн жинхэнэ WebRTC-ээр 32 МБ.
- **Үлдсэн:** resume, хүлээн авагч OPFS руу шууд бичих, swarm, түр relay (3–4-р шат).

## [1.184.0] - 2026-11-30

### Added — Мессенжер P2P-ийн 0-р шат: өөрсдийн TURN, сүлжээний хэмжилт (2026-11-30)

- **Юу:** `GET /api/v1/messages/ice` бүс бүрийн coturn-ийн STUN/TURN (UDP, TCP, TLS 443) хаягийг 10 минутын
  HMAC credential-тэй өгнө (`MESSAGES_ICE_REGIONS`, `MESSAGES_TURN_SECRET`). Мессенжер өдөрт нэг удаа бүс бүрт
  ICE цуглуулж, хамгийн сайн candidate, RTT, NAT-ийн төрлийг `POST /messages/ice/report`-оор илгээнэ;
  Prometheus-д `messages_ice_probes_total`, `messages_ice_probe_rtt_seconds`, `messages_ice_nat_total`.
- **Яагаад:** файлыг P2P-ээр дамжуулахаас өмнө хэдэн хувь нь шууд холбогдож, хэд нь TURN шаардахыг бодит
  хэрэглэгч дээр хэмжих ([MESSAGES_P2P.md](docs/MESSAGES_P2P.md)).
- **Хаана:** `backend/internal/workspace/messages/ice.go`, `frontends/classic/src/features/messages/ice.ts`,
  `deploy/coturn/turnserver.conf`.
- **Шалгасан:** credential-ийн Python HMAC вектор, handler-ийн тест, frontend-ийн `bestOf`/`natOf` тест;
  coturn 4.6.3 дээр: зөв credential allocation үүсгэнэ, буруу secret ба хугацаа дууссаныг татгалзана.
- **Үлдсэн:** coturn-ийг бүсүүдэд суулгах (дэд бүтцийн repo), 1-р шат — дохиолол.

## [1.183.0] - 2026-11-28

### Changed — Мониторинг өөрийн хостгүй: график консол дотор, workspace-д шууд мониторинг (2026-11-28)

- **Юу.** `monitoring.<домэйн>` хост (`MONITOR_HOST`, `/monitoring`, `SERVICE_URL_MONITOR`) хасагдав.
  Операторын хугацааны графикууд консолын Ops › «Хяналт»-д (`/cp/ops/monitoring`, `…/api`,
  `…/external`, `…/infra`); дохио нь консолын `/cp/ops/alerts` хэвээр.
- **Шинэ.** Байгууллагын «Тайлан» хуудсанд «Шууд мониторинг» картууд — workspace-ийн өөрийн тоо
  (гишүүд, идэвхтэй хүн, үйлдэл, апп, нэвтрэлт, элсэх хүсэлт, хэрэглэгчийн эрх; «Миний» хүрээнд өөрийн
  үйлдэл, нэвтрэлт, сесс). Дэлгэрэнгүй нь хэрэглэгчийн Grafana-д: `deploy/grafana` — платформ бүр
  суулгах загвар, tenant бүрт ижил самбарууд кодоор (`boards.mjs`), нэвтрэлт платформын OIDC,
  datasource нь платформын API хүний өөрийн токеноор.
- **Яагаад.** Тусдаа хост нь зөвхөн хаяг байсан (session, API нь консолынх) — vhost, сертификат, CORS
  origin нэмэхээс өөр юм өгөөгүй. Tenant-ийн үзүүлэлт огт байгаагүй (хэмжүүрт байгууллагын label
  байхгүй) тул өгөгдлийн сангаас, нэрлэсэн цуваагаар гаргав. Жишээ: docarys-mn.
- **Хаана.** `backend/internal/workspace/monitor` (`/api/v1/monitoring/*`), `ssoprovider`
  (`EnsureMonitorClient`, `ClientUser`), `console/apps/builtin.go` (цэс), `frontends/classic/src/app/cp/ops/monitoring`,
  `features/monitoring/live-cards.tsx`, `deploy/grafana`, [docs/systems/MONITORING.md](docs/systems/MONITORING.md).
- **Deploy.** nginx-ийн `monitoring.<домэйн>` vhost, frontend-ийн `MONITOR_HOST`/`SERVICE_URL_MONITOR`,
  `ALLOWED_ORIGINS` дахь мониторингийн origin-ийг хасна. Шууд мониторинг асаахад: Grafana-г
  `deploy/grafana`-аас суулгаж, backend-д `MONITOR_GRAFANA_URL`, `MONITOR_OAUTH_SECRET`,
  `MONITOR_GRAFANA_ADMIN_PASSWORD`. Тохируулаагүй бол «Тайлан» өмнөх шигээ.
- **Шалгасан.** `go test ./internal/workspace/monitor` (тусгаарлалт: өөр байгууллагын тоо session, токен,
  хаягаар уншигдахгүй; самбар бүр байгаа цувааг нэрлэсэн), route-ийн бүртгэл, frontend-ийн vitest;
  local-д карт, хүрээ, `open` → Grafana руу шилжүүлэлт.
- **Үлдсэн.** Grafana-гийн OAuth буцалт ба токен дамжуулалтыг dev орчинд бүтнээр шалгах; байгууллагын
  хүрээ одоогоор зөвхөн админд (тусдаа эрх хэрэгтэй бол нэмнэ); хүний портал (`/account`) дээр карт
  тавиагүй — distribution `LiveCards`-ыг өөрөө байрлуулна.

### Fixed — платформын тайлан дүрээс хамаарна (2026-11-23)

- «Тайлан»-ийн платформын тайлан бүр тухайн хүний уншиж болох өгөгдлөөр л жагсаалтад гарна — сервер юу зөвшөөрөхийг
  асууж (`allowed`, `features/reports/platform.ts`): «Ажилтан ба дүр» нь `/admin/access/overview`, «Сүүлийн
  үйлдлүүд» нь `can_read_activity`, «Суулгасан апп», «Элсэх хүсэлт» нь өөрсдийн API-аар. Өмнө нь гишүүнд бүгд
  харагдаж, ажиллуулахад «эрх алга» гардаг байв.
- Шалгасан: гишүүн (demo) — 3 тайлан; vitest 682.

## [1.182.0] - 2026-11-22

### Added — платформын тайлан; хүний толгойд профайл баруун баганын дээр (2026-11-22)

- **Платформын тайлан:** «Тайлан» дэлгэцэд тайлангийн модульгүй ч гэсэн платформын таван тайлан — Ажилтан ба дүр,
  Суулгасан апп, Сарын үйл ажиллагаа (график), Сүүлийн үйлдлүүд, Элсэх хүсэлт. Цөмийн байгаа API-аас хөтөч дээр
  бүтнэ, CSV-ээр татна (`frontends/classic/src/features/reports/platform.ts`); шинэ backend байхгүй. Тайлангийн
  модуль (distribution-ий апп) байвал түүний тайлан доор нь нэмэгдэнэ; модульгүй үед `/reports` 404 алдаа болохгүй.
  Нэгдсэн ажиллуулалт, Excel, хуваарь зөвхөн модулийн тайланд.
- **Хүний толгой:** профайл баруун баганын дээр түүний өргөнөөр, дүрснүүд ажлын мужийн ирмэгт — байгууллагынх шиг.
- **Байгууллагын толгой:** дээд цэсний хэсгүүд брэндийн өнгөөр. Зүүн доод лого ба нэр нэг товч — апп rail-ийг нээж
  хаана; rail нээлттэй үед лого rail-ийн хөлд шилжинэ. Rail-ийн дээд лого «Тойм» руу.
- Профайл цэсний картууд: «Хувийн орчин руу», «Байгууллагын орчин руу».
- Шалгасан: vitest 682, tsc; хөтөч дээр тайлан ажиллуулж, график, нийлбэр гарсан; rail-ийг логоор нээж хаасан.

## [1.181.0] - 2026-11-22

### Changed — «Харилцаа»-ийн зүүн самбар, брэндийн хөл, сонгосон үсгийн хэмжээ бүх дэлгэцэд; цөмөөс бизнесийн апп хасагдав (2026-11-22)

- **Харилцаа:** чат шүүлтүүр «Төлөв», «Төрөл» бүлгээр зүүн цэст (`features/messages/filters.tsx`, `MENU_FILTERS`).
  Зүүн цэсгүй хүрээнд (хүний самбар, эвхэгдсэн байгууллагын самбар) мессенжер өөрийн 310px самбартай: «Харилцаа»,
  Чат · Мэдэгдэл · AI-аас ирсэн, шүүлтүүр, доор нь эвхэх хэрэгсэл ба брэнд (`shared/messages-shell.tsx`). Дээд
  цэсэнд «Харилцаа», жагсаалтын гарчиг «Чат». «Мэдээлэл хүсэх» баруун панельд шилжив.
- **Брэндийн хөл:** зүүн цэсний доор платформын тэмдэг, нэр, уриа (`BRAND_TAGLINE`, `shell/brand-foot.tsx`) — 64px,
  апп rail-ийн хөлтэй нэг шугамд. Зүүн дээд буланд ажлын орчны нэр.
- **Эвхэх:** хүний зүүн цэс байгууллагынх шиг эвхэгдэнэ (нэг тохиргоо, `useMenuFold`); эвхэгдсэн үед толгойн нэр
  үсэг болж, байгууллагын эвхэгдсэн самбарын хөлд брэнд. Байгууллагын орчны толгой дахин цагаан (цэнхэр нь хүний орчных); профайл баруун панелийн өргөнөөр түүний дээр, дүрсүүд ажлын мужийн баруун ирмэгт.
- **Ажлын орчин солих:** хүн ↔ байгууллагад сүүлд байсан цэс дээрээ, байгууллага хооронд ижил эсвэл ойролцоо цэс
  дээр буна (`shell/switch-landing.ts`, [PORTALS.md](docs/PORTALS.md)). Хүний профайл цэсэнд «Байгууллагын
  орчин руу очих» карт; байгууллагын профайл цэсэнд байнга хэрэглэдэг холбоосууд.
- **Гарчиг ба үсэг:** зүүн цэс, ажлын муж, баруун панелийн гарчиг нэг хэв маяг, нэг зайтай, доор нь тайлбартай;
  гарчиг 20/24/28px; хүний орчинд дээд цэс ба орчны нэр текстээс нэг шат том, байгууллагад сонгосон хэмжээгээр. Сонгосон үсгийн хэмжээ бүх хуудсанд (`app/type-sizes.css`),
  дүрснүүд ч дагаж томорно (`--icon-scale`). Талбарын нэр тайлбар биш тул текстийн хэмжээтэй.
- **Цөм цэвэрлэгээ:** «Баримт бичиг», billing, gov_services апп каталог ба суулгацаас хасагдав (migration
  `00230_documents_app_gone`, `00231_business_apps_gone`); ашиглагдаагүй `modules` орчуулга устсан.
- **Засвар:** апп rail нээлттэй үед «Тайлан» (апп-гүй хуудас) дээр зүүн цэс хоосон байв — одоо хэсгийн цэс гарна.
  Тайлангийн модульгүй суулгацад «Тайлан» «Хайсан зүйл олдсонгүй» алдаа гаргахаа больж хоосон жагсаалт харуулна.
- Шалгасан: vitest 682, tsc, prettier; хөтөч дээр хүний ба байгууллагын хүрээ.

## [1.180.0] - 2026-11-22

### Fixed — webhook илгээдэг болов, консолын тусламж, хөтчийн мэдэгдэл буцаж ирэв (2026-11-22)

- **Webhook:** `integration.DispatchEvent` дуудагддаггүй байсан тул webhook холболт юу ч хүлээн авдаггүй байв.
  Одоо байгууллагад `audit.Record`-оор бичигдсэн үйлдэл бүр (`audit.OnRecord`, хүсэлтийн замаас гадуур) үйлдлийн
  нэрээр event болж, идэвхтэй webhook бүр рүү гарын үсэгтэй очно. `RecordTx`-ийн үйлдэл явуулахгүй (commit-ээс
  өмнө бичигддэг). Тест: `internal/workspace/audit/listener_test.go`.
- **Консолын тусламж:** 1.8x-д audit дэлгэцтэй хамт санамсаргүй хасагдсан route-ууд буцав —
  `GET /api/platform/v1/people`, `POST …/people/{id}/{unlock,sessions/revoke,credential-link}` (`CapSupport`).
  Үйлдлүүд нь консолын хүний хуудсанд (`portals/admin/console/person-help.tsx`).
- **Хөтчийн мэдэгдэл (Web Push):** мэдэгдлийн дэлгэц нэгтгэгдэхэд асаах товч алга болсон байв; «Мэдэгдэл»-ийн
  гарчгийн хажууд буцав (`portals/me/home/browser-push.tsx`). Суулгацад VAPID түлхүүр байхгүй бол харагдахгүй.

### Changed — байгууллага ба консолд дээд цэсний хэсэг, зүүн цэс түүнийг дагана, баруун панель ажилд туслана (2026-11-22)

- **Дээд цэс:** байгууллага ба консолын толгойд хэсгүүд (Нүүр, Харилцагчид, Үйлчилгээ, Удирдлага; консолд цөмийн
  аппууд ба Тохиргоо). Зүүн цэс сонгосон хэсгийн дэлгэцүүдийг л харуулж, дээрээ хэсгийн нэрийг гарчиг болгоно.
  Хэсгийн нэр толгой ба зүүн цэст давхардахгүй; хэсэг нь үг, идэвхтэй нь доогуур зураастай.
- **Апп:** байгууллагад «Аппууд» гэсэн ойлголт цэсэнд байхгүй — апп rail-ийн tile, rail нуувал дээд цэсний өөрийн нэртэй
  хэсэг. App Store «Удирдлага»-ийн сүүлийн мөр.
- **Ажлын мужийн гарчиг** зүүн цэсний мөрийн нэрийг авна (`shared/board-side` `ScreenName`, `Named`).
- **Баруун панель** байгууллагын бүх дэлгэцэд: дэлгэцийн ажилд туслах хэсэг, эсвэл «туслах зүйл байхгүй». Тойм —
  хийх зүйл; Ажилтан — урилга; Дүр ба эрх — дүрүүд ба шинэ дүр; Байгууллагын мэдээлэл — бөглөлт, дараагийн хоосон мөр;
  Элсэх QR — QR ба холбоос; Багц — хязгаарт ойртсон зүйл; API — түлхүүр үүсгэх; Тайлан — параметр ба үйлдлүүд;
  Үйлчилгээ — хайлт, аппаар шүүх, App Store.
- **Харилцагчид:** дэлгэцүүд нь Чат, Мэдэгдэл, AI-аас ирсэн; харилцагч нэмэх товч зүүн цэсний гарчгийн ард
  (`MenuAction`), хөвөгч товч ба тайлбар хасагдсан.
- Хүний порталын зүүн цэсний гарчгийн доорх тайлбар мөр хасагдсан; ажлын муж фокус авахад хүрээ зурахгүй.

## [1.179.0] - 2026-11-22

### Changed — хүний порталын гурван панель, «Миний мэдээлэл» ба «Нүүр» (2026-11-22)

- **Юу:** хүний порталын дэлгэц бүр цонхны бүтэн өргөнөөр, гурван панельтай: зүүн цэс (310px), дэлгэц, баруун панель
  (340px). Баруун панельд дэлгэцийн сонгосон зүйл (мэдээлэл, аюулгүй байдлын мөр, нууц үг, харагдацын ангилал),
  юу ч сонгоогүй бол тухайн дэлгэцийн тойм (`shared/board-side.tsx`: `BoardSide`, `SideOrDialog`, `SideFacts`,
  `SideNote`); утсан дээр dialog хэвээр. «Миний мэдээлэл»: мөр бүр утгатайгаа, e-ID-ийн 10 мэдээлэл хоёр
  хагасаар (нээлттэй / бусад), Gerege ID жагсаалтгүй; хаяг (аймаг-сум-баг, гудамж, шуудангийн код) ба банкны данс
  (банк жагсаалтаас, IBAN шалгалттай, эзэмшигч өөрийн нэрээр) тус бүр нэг засвараар; ажлын газар харьяалагдах
  байгууллагаас, албан тушаал, мэргэжил, сургууль жагсаалтаас («Бусад» бол бичнэ). «Баталгаажуулалт» дэлгэц
  «Миний мэдээлэл»-д нэгдэв (утас, имэйлийг мөр дээрээ). «Самбар» → «Нүүр»; ажлын орчин солих, лого үргэлж «Нүүр»
  рүү. «Нүүр»-ээс «Миний аппууд», «Харьяалагдах байгууллага» картууд хасагдав. Харилцагчдад мэдээллийн баруун
  панель; хүсэлтийн мөр хоёр мөрт; аватар 40px. Гарчиг, тайлбар бүх баганад сонгосон бичгийн хэмжээгээр.
- **Яагаад:** docarys-mn (contract.mn)-ийн гурван панелийн загварыг цөмийн жишээ болгох.
- **Хаана:** `frontends/classic/src/portals/me/board/`, `src/features/profile-detail/`, `src/shared/board-side.tsx`,
  `src/app/board-area.css`; migration 00227 (банк), 00228 (албан тушаал, мэргэжил), 00229 (сургууль);
  `backend/internal/workspace/menu/menu.go` («Нүүр», «Баталгаажуулалт» мөр хасагдсан).
- **Шалгасан:** локалд хувь хүний бүртгэлээр браузерт; vitest; `go test` (menu, migrations).

### Removed — ашиглагдаагүй код (2026-11-22)

- **Юу:** хаанаас ч дуудагддаггүй код: backend-ийн уулзалт товлох (`CreateMeeting`), `ExportFileToAll`,
  `RevokeConsent`, `HandleScopes`, `config.RedirectHosts`/`HostAllowed`, `security.RateLimitMiddleware`,
  `catalog.RegisterLocal`, `app.AddCoreApp`, `gemini.Generator`, `telemetry.TracingEnabled`, `catalog.LoadChronicle`;
  frontend-ийн «Миний аппууд» (`PersonApps`, `AccountCards`), `StackedSheet`, `EdgeViews`, `OrganisationSettings`,
  esign-ийн туслах бүрэлдэхүүнүүд, `use-tab-direction`, `@fontsource-variable/inter` сан. Ойролцоогоор 1,500 мөр.
- **Яагаад:** давхардал, дуудагддаггүй кодын аудит.
- **Шалгасан:** `go build`, `go vet`, `go test`; tsc, vitest.
- **Үлдсэн:** webhook dispatch, `console/support`-ийн үйлдэл, `appid` shim, `web-push.ts` — эзэмшигчийн шийдвэр хүлээж байна.

## [1.178.0] - 2026-11-22

### Changed — богино хаяг, нэг өргөн, ажлын орчин солих нэг газар (2026-11-21)

- **Юу:** хүний порталын хаяг `/me/…` → `/account/…`; байгууллагынх `/org/<UUID>/…` → `/org/<slug>/…`
  (жишээ нь `/org/demo/dashboard`). Хуучин `/me/…` хаяг ба UUID-тай холбоос шинэ хаяг руугаа шилжинэ. `/auth/me`
  `tenant_slug` илгээнэ; хэсгийн нэртэй давхцах slug (`dashboard`, `settings`, `reports`, `messages`, `services`)
  бүртгэгдэхгүй. Ажлын орчин солих: байгууллагад байхад хажуугийн цэсний байгууллагын карт (профайлын карттай ижил
  загвартай) өөр байгууллага руу, профайлын цэсний «Хувийн орчин руу очих» карт гэр рүү; гэрээс байгууллага руу
  «Миний тохиргоо» › «Харьяалагдах байгууллага»-ийн мөрийг дарж. Байгууллагын толгой brand-ийн арай гүн өнгөтэй.
  Хүний порталын бүх дэлгэц ба толгой нэг өргөн (1240px), «Самбар» толгойн цэсний эхэнд. Ажлын shell-ийн зүүн самбар
  240 → 288px.
- **Яагаад:** UUID-тай хаяг урт, уншигдахгүй байв; ажлын орчин солих гурван газар байж, нэг нь нөгөөгөө давтдаг байв.
  Байгууллага руу орсны дараа нийтийн нүүр (`/`) руу очдог алдааг зассан — одоо `/dashboard`.
- **Хаана:** `backend/internal/workspace/menu/menu.go` (`AtAddress`), `appinstall/store_menus.go`, `auth/me.go`,
  `integration/oauth.go`, `person/found.go`, `console/tenants/create.go`; `frontends/classic/src/shared/org-path.ts`,
  `portals/org/organisation/org-address.tsx`, `shell/tenant-switcher.tsx`, `shell/tenant-choices.tsx`,
  `shell/user-menu.tsx`, `portals/me/board/frame.tsx`, `app/shell-head.css`, `next.config.ts`;
  [PORTALS.md](docs/PORTALS.md) (8-р алхам).
- **Шалгасан:** локалд demo бүртгэлээр хоёр порталыг дэлгэцийн зургаар; vitest, `go test` (menu, auth, integration,
  person, console/tenants, knowledge).

## [1.177.0] - 2026-11-21

### Fixed — хүн ба байгууллагын дэлгэц холилдохгүй болсон (2026-11-21)

- **Юу:** хүний порталын толгой `/board/*`, хажуугийн цэс `/me/*` гэсэн хоёр өөр дэлгэцийн багц руу хөтөлдөг байсан
  (Үйлчилгээ, Тохиргоо, мэдэгдэл, тайлан тус бүр хоёр). Одоо нэг: бүгд `/me/…`, хуучин `/board/*` хаяг чиглэнэ.
  Тохиргооны хажуугийн цэс «Миний тохиргоо» бүлэг; «Баталгаажуулалт», «Апп болгож суулгах» `/me/settings/verify`,
  `/me/settings/install` болсон. Байгууллагын «Харилцагчид», «Үйлчилгээ» `/org/<id>/messages`, `/org/<id>/services`.
- **Яагаад:** байгууллагын цэснээс хүний хаяг руу, хүний толгойноос хуучин самбар руу орж, нэг зүйл хоёр дэлгэцтэй байв.
- **Хаана:** `backend/internal/workspace/menu/menu.go`; `frontends/classic/src/portals/me/board/`,
  `src/shell/permissions.tsx` (`MovesToOrganisation`), `src/shared/org-path.ts`, `src/shell/switch-landing.ts`,
  `next.config.ts`; [PORTALS.md](docs/PORTALS.md).
- **Шалгасан:** demo бүртгэлээр хоёр порталын бүх дэлгэцийг локалд дэлгэцийн зургаар; vitest, e2e, `go test` (menu).

### Fixed — нууц үгтэй PDF «e-ID хариу өгөхгүй» гэж буруу хэлэгддэг байсан (2026-11-21)

- **Юу:** шифрлэгдсэн (нууц үгтэй) PDF-д e-ID гарын үсэг эхлүүлэхэд `POST /esign/sign/init` 502 `EID_UNAVAILABLE`
  («түр хариу өгөхгүй, дахин оролдоно уу») буцаадаг байв. Одоо 400 `PDF_ENCRYPTED` — файлыг нууц үггүй хадгалаад дахин оруулахыг хэлнэ.
- **Яагаад:** eidsign-ийн `PDF_ENCRYPTED` алдааг `translateEIDError` танихгүй тул «e-ID унасан» болж, хэрэглэгч хэзээ ч
  гарахгүй давталтад ордог байв (docarys.mn, 2026-11-21).
- **Хаана:** `backend/internal/workspace/signing/eid_helpers.go`.
- **Шалгасан:** `go test ./internal/workspace/signing/ -run TestASignedDocumentsRefusalsAreNamed`.

## [1.176.0] - 2026-11-20

### Changed — classic: frontend-ийн код гурван порталын хавтаст (2026-11-20)

- **Юу:** хүний (`src/portals/me`: самбар, нүүр, профайл), байгууллагын (`src/portals/org`), админ консолын
  (`src/portals/admin`) код өөр өөрийн хавтаст. Олон портал ашигладаг чадвар `src/features`-д үлдсэн. Хаяг өөрчлөгдөөгүй.
- **Хил:** `tests/structure.test.mjs` портал хоорондын ба feature → порталын import-ийг зөвхөн
  `structure-allowlist.json`-д шалтгаантай нь бүртгэсэн газар зөвшөөрнө (backend-ийн `planes_test.go`-той ижил санаа).
- **Яагаад:** [Гурван портал](docs/PORTALS.md)-ын 2-р алхам.
- **Distribution-д:** өөрийн `frontend/`-д эдгээр файлыг засаж байгаа бол замууд нь шилжсэн: `features/board|home|profile`
  → `portals/me/…`, `features/organisation` → `portals/org/organisation`, `features/console` → `portals/admin/console`,
  `features/console/audit-action.ts` → `shared/audit-action.ts`. `node scripts/move-files.mjs` нэг map-аар зөөнө.

### Docs — гурван портал (2026-11-20)

- [Архитектур](docs/ARCHITECTURE.md#нэг-бинарь-гурван-урсгал)-т frontend-ийн гурван портал (хавтас, хаяг, хүрээ, хил).
- [Distribution](docs/DISTRIBUTION.md#хүний-портал-account): «Easy горим» → «Хүний портал»; хуучирсан Classic / Easy
  тайлбар устсан. `CLAUDE.md`, [Операторын консол](docs/systems/CONSOLE.md), баримт дахь хуудасны зам шинэчлэгдсэн.
  [Гурван портал](docs/PORTALS.md)-ын 6-р алхам.

### Changed — хаяг: хүний дэлгэц `/me`, байгууллагынх `/org` (2026-11-20)

- **Юу:** `/account/*` → `/me/*`; `/organisation/dashboard` → `/org/dashboard`; `/settings/*` → `/org/settings/*`;
  `/reports` → `/org/reports`. Хуучин хаяг бүр (имэйл, мэдэгдэл, хуучин native build, хавчуурга) шинэ рүүгээ нэг
  алхмаар, query-тойгоо очно. API-ийн зам өөрчлөгдөөгүй.
- **Засагдсан:** байгууллагын тохиргооноос гэртээ ирэхэд ажлын орчин солих нь зарим тохиолдолд хүний тохиргооны
  оронд хүний нүүр рүү очдог байв (`shell/switch-landing.ts`).
- **Яагаад:** [Гурван портал](docs/PORTALS.md)-ын 5-р алхам.
- **Distribution-д:** өөрийн `frontend/`-д хуудасны зам (`/account/…`, `/settings/…`) нэрлэсэн бол шинэчил — хуучин нь
  redirect-ээр ажилласаар байгаа ч нэг алхам нэмэгдэнэ. Апп цэсний зам (`Path`) `/account/…`-ийг нэрлэсэн бол мөн.
  Шалгах: staging дээр native клиент бүрээр нэвтрэх, мэдэгдэл нээх, ажлын орчин солих.

### Changed — байгууллага: «Удирдлага» нэг бүлэгт, самбарын байгууллагын тал устсан (2026-11-20)

- **Юу:** байгууллагын цэсний «Байгууллагын тохиргоо» бүлэг **«Удирдлага»** болж, «Ажилтан» түүн рүү шилжсэн. Шинэ
  дэлгэц **«Багц ба хязгаар»** (`/settings/plan`): операторын тогтоосон хязгаар ба байгууллагын хэрэглээ
  (`GET /tenant/plan`), эрх удирдах эрхтэйд (admin, manager).
- **Устсан:** самбарын байгууллагын тал `/board/org/*` — нүүр, тойм, гишүүд, тохиргоо, төлбөр. Ижил чадвар shell-ийн
  дэлгэцүүдэд аль хэдийн байсан; хуучин хаяг бүр тохирох дэлгэц рүү чиглэнэ (`next.config.ts`).
- **Яагаад:** байгууллагын тохиргоо, тайлан, гишүүдийн жагсаалт хоёр хоёр хувилбартай байв —
  [Гурван портал](docs/PORTALS.md)-ын 3-р алхам.
- **Хаана:** `backend/internal/workspace/menu/menu.go` (`PlanItemID`), `appinstall/store_menus.go`,
  `frontends/classic/src/portals/org/organisation/plan-limits.tsx`, `src/app/(organisation)/settings/plan`,
  `src/portals/me/board/frame.tsx`, `next.config.ts`.

### Changed — хаяг: байгууллагын дэлгэц id-тайгаа, `/org/<id>/…` (2026-11-20)

- **Юу:** байгууллагын дэлгэц бүр түүний id-тай хаягтай (`/org/<id>/settings/access`). Мэдэгдэл, имэйл, хуваалцсан
  холбоос зөв байгууллагад нээгдэнэ. Хаягийн байгууллага session-ийнхээс өөр бол хуудас тэр рүү шилжихийг санал
  болгоно — чимээгүй шилжихгүй; эрхгүй эсвэл байхгүй байгууллагад ижил хариу. Id-гүй хуучин хаяг (`/org/…`,
  `/settings/…`) session-ий байгууллага руу очно.
- **Засагдсан:** `POST /api/v1/auth/switch-tenant` хэлбэр буруу id-д 500 буцаадаг байв — одоо гишүүн биштэй ижил 403.
- **Яагаад:** [Гурван портал](docs/PORTALS.md)-ын 7-р алхам.
- **Distribution-д:** өөрийн `frontend/`-д байгууллагын дэлгэц рүү холбоос бол `withOrgId` / `useOrgPath`
  (`src/shared/org-path.ts`, `src/shell/access.ts`) ашигла; id-гүй холбоос ажилласаар байгаа ч нэг алхам нэмэгдэнэ.
  Апп цэс `/org/…` замыг шууд нэрлэдэггүй тул нөлөөгүй.

### Changed — classic: Classic / Easy сонголт нэг боллоо — хүний дэлгэц самбарын хүрээнд, байгууллагынх shell-д (2026-11-20)

- **Юу:** гэртээ байгаа хүний бүх дэлгэц самбарын хүрээнд (дээд мөр, утсан дээр доод таб), байгууллагын бүх дэлгэц
  ажлын shell-д зурагдана. Хүрээг session шийднэ: бүртгэлийн цэсний «Самбар: Classic | Easy» сонголт, суулгацын
  анхдагч (`platform.dashboard`)-ийг frontend уншихаа больсон. Хүний нүүр нэг — `/account/dashboard` (v1.118.0-ийн
  загвар), хажуудаа «Тойм / Тайлан» цэстэй; `/board` түүн рүү чиглэнэ.
- **Яагаад:** хүний нүүр, тохиргоо, тайлан хоёр хоёр хувилбартай байсан. Гурван портал (хүн, байгууллага,
  админ консол) руу шилжих эхний алхам — [төлөвлөгөө](docs/PORTALS.md).
- **Хаана:** `frontends/classic/src/shell/layout.tsx`, `shell/switch-landing.ts`, `shell/user-menu.tsx`,
  `features/board/board-shell.tsx`, `frame.tsx`, `dash-menu.tsx`, `next.config.ts`. Устсан:
  `shared/dashboard-choice.ts`, `features/board/me.tsx`, `app/(board)/board/page.tsx`, `boardFor`,
  build arg `NEXT_PUBLIC_BOARD_HOME`.
- **Засагдсан:** самбарын хүрээнд Maintenance, зарлал, impersonation-ий туузууд зурагддаг болсон — өмнө нь Easy-д
  зурагддаггүй байв.
- **Шалгасан:** vitest, `tsc`, eslint, i18n / api / links / host / pwa шалгалт, `next build`, Playwright e2e.
- **Үлдсэн:** backend `/auth/me`-д `dashboard` талбарыг, консолд `platform.dashboard` тохиргоог хэвээр илгээж
  байгаа (үйлчлэхгүй) — төлөвлөгөөний 1b. `/board/org/*` хаягаараа нээгдсээр байгаа, цэснээс хүрэхгүй — 3-р алхам.

### Removed — платформ: `platform.dashboard` тохиргоо (2026-11-20)

- **Юу:** консолын «Самбар» (`platform.dashboard`) тохиргоо, `PLATFORM_DASHBOARD` орчны хувьсагч, `/auth/me`-ийн
  `dashboard` талбар устсан. Хүний дэлгэц самбарын хүрээнд, байгууллагынх shell-д — хүрээг session шийднэ.
- **Яагаад:** Classic / Easy сонголт нэг болсноос хойш (өмнөх алхам) frontend үүнийг уншихаа больсон байв.
  [Гурван портал](docs/PORTALS.md)-ын 1b алхам.
- **Хаана:** `backend/internal/platform/settings/keys.go`, `internal/workspace/auth/me.go` (+ `testdata/me.json`),
  `frontends/classic/src/shell/access.ts`, `.env.example`, AI-ийн мэдлэгийн багц.
- **Distribution-д:** `PLATFORM_DASHBOARD`-ийг тохируулсан бол хасаж болно — уншигдахгүй. DB-д хадгалсан утга
  хор хөнөөлгүй үлдэнэ.

### Changed — нэвтрэлт: сүүлд ажилласан орчинд нээгдэнэ (2026-11-20)

- **Юу:** нэвтрэлт session-ийг хүний сүүлд ажилласан орчинд (байгууллага эсвэл гэр) нээнэ — өдөр бүр байгууллагадаа
  ажилладаг хүн нэвтрэх бүртээ гэрээсээ шилжихгүй. Сүүлийн орчин нь хамгийн сүүлийн session-ийнх (ажлын орчин
  солиход шинэ мөр бичигддэг): операторын impersonation, гарсан гишүүнчлэл, түдгэлзсэн байгууллага алгасагдана.
  Анх нэвтрэх эсвэл сүүлийн session цэвэрлэгдсэн бол (хугацаа дууссанаас долоо хоногийн дараа) гэрт нээгдэнэ.
- **Буух газар:** `?next=`-гүй нэвтрэлт `/dashboard` руу — тэр нь session-ий орчны самбар (`/me/dashboard` эсвэл
  `/org/dashboard`) руу чиглэнэ. PWA-ийн `start_url` мөн `/dashboard`.
- **Яагаад:** 2026-09-25-ны «бүх нэвтрэлт гэрт» шийдвэрийн үнэ (өглөө бүрийн нэг товшилт) өдөр тутмын ажилд хэт
  өндөр байв. [Гурван портал](docs/PORTALS.md)-ын 7-р алхам.
- **Хаана:** `backend/internal/workspace/auth/tenants.go` (`LastTenantFor`), `identity/sso.go`,
  `frontends/classic/src/app/(auth)/dashboard`, `shell/switch-landing.ts` (`dashboardFor`).

### Changed — classic: консолын аппууд админ порталд (2026-11-20)

- **Юу:** нөөцлөлт, агуулах (DWH), мониторингийн апп `src/portals/admin/{backups,dwh,monitor}`-д; route бүлэг
  `(console)` → `(admin)`. Хаяг, хост, session өөрчлөгдөөгүй.
- **Яагаад:** «console» гэдэг үг хоёр өөр зүйлийг нэрлэж байв — одоо зөвхөн операторын консол.
  [Гурван портал](docs/PORTALS.md)-ын 4-р алхам.
- **Distribution-д:** `features/backups|dwh|monitor` → `portals/admin/…`, `app/(console)` → `app/(admin)`.

## [1.175.0] - 2026-11-20

### Removed — Баримтын сан цөмөөс гарлаа, гарын үсгийн рэйл үлдлээ (2026-11-20)

- **Юу:** цөм бол зөвхөн платформ — бизнесийн функцгүй. Баримт, гэрээ distribution-д амьдарна (жишээ нь
  DocaryS-ийн «Гэрээ» модуль), цөм тэдэнд гарын үсгийн рэйлийг л өгнө ([APPS.md §0](docs/APPS.md#0-хатуу-дүрэм-nexus-дээр-бизнесийн-апп-хөгжүүлэхгүй),
  [SIGNING.md](docs/SIGNING.md)).
- **Хасагдсан:**
  - `pkg/nexus`: `DocumentFiler`, `DocumentDraft`, `FiledDocument`, `Documents()`, `UseDocumentFiler`,
    `ErrNoDocumentFiler` (`documents.go`). Цөмд түүнийг өгдөг юм байгаагүй. **SDK-ийн эвдэх өөрчлөлт:**
    `nexus.Documents()`-ийг дуудсан модуль баримтаа өөрөө хадгалж, `nexus.Signer` /
    `nexus.OrganisationSigner`-ээр гарын үсэг зуруулна (`testdata/api.txt`, `api_changes.txt`).
  - `/api/v1/esign`: `GET/POST /documents`, `POST /documents/upload`, `GET/DELETE /documents/{id}`,
    `GET /documents/{id}/download` (`handlers_documents.go`; `store_documents.go`-ийн `listDocuments`,
    `createDocument`, `documentPDF`, `softDeleteDocument`).
  - `frontends/classic`: `esign` API клиентийн `documents`, `document`, `upload`, `remove`,
    `downloadDocument`, `EsignDocument` — дуудагч байгаагүй.
- **Үлдсэн (рэйл):** e-ID ёслол (`/esign/sign/*`, PDF-ээ хүсэлтдээ авна), HSM, тамга, багц, байгууллагын
  нэрийн өмнөөс зурах, `/esign/signed`, лог, тохиргоо, `nexus.Signer`. `workspace.esign_documents`-д өмнө
  орсон мөрийг HSM (`/esign/documents/{id}/sign`), багц, `document_id`-тэй ёслол гарын үсэг зуруулсаар.
  Хүснэгт, өгөгдөл устаагүй (migration байхгүй); шинэ мөр орох зам л байхгүй болсон.
- **Шалгасан:** `go build`, `go vet`, `go test ./...` (шинэ migrate хийсэн DB дээр), canary;
  classic: `tsc`, `eslint`, vitest 674/674, `api:check`, `i18n:check`.

### Changed — Frontend нь distribution-ийх: `frontends/<нэр>/` хувилбарууд (2026-11-19)

- **Юу:** `frontend/` → `frontends/classic/`. Цөм frontend-ийн бие даасан жишээ хувилбаруудыг `frontends/`-д барина
  ([frontends/README.md](frontends/README.md)). Distribution нэгийг нь өөрийн `frontend/` руу нэг удаа хуулж,
  түүнээс хойш өөрөө засна; цөмийн frontend-ийг build-ийн үед давхарлах (overlay, `REPLACES`) больсон.
- **Яагаад:** цөмд засаад distribution бүрт дахин засах, overlay-ийн гэрээг (`replaceable-pages.test.mjs`) барих ажил.
- **Хаана:** CI, `docker-compose.yml`, `makefile`, `.gitignore`, `.dockerignore`, `CODEOWNERS`; хувилбар хавтаснаасаа
  гадна юу ч уншихгүйгээр build болно — цөмийн Go эх уншдаг тест `vitest.config.mts`-ийн `coreContract`-оор
  алгасагдана, `/docs` нь `docs/` байхгүй үед хоосон (`generate-docs.mjs --if-source`).
  [DISTRIBUTION.md — Frontend](docs/DISTRIBUTION.md#frontend).
- **Distribution-д:** цөмийн энэ tag руу ахиулахад `.build/core/frontend` байхгүй болно. Түүнээс өмнө
  overlay хийгдсэн frontend-ээ өөрийн `frontend/` болгон commit хийж, `prepare-core.sh`/`overlay-core.sh`-ийн
  frontend хэсэг, `REPLACES`-ийг устгана. Образын нэр (`ghcr.io/…/nexus/frontend`) өөрчлөгдөөгүй.
- **Шалгасан:** цөмд vitest 673/673, `tsc`, lint, `next build`, `generate-icon-map --check`, Go тест; хувилбарыг
  цөмгүй хавтсанд хуулж vitest 653/653 (гэрээний 5 файл алгасагдав), `next build` амжилттай.

### Changed — classic: хүний «Нүүр» v1.118.0-ийн загвар руу буцлаа (2026-11-19)

- **Юу:** `/account/dashboard` дахин мэндчилгээ, шуурхай үйлдлийн дөрвөн карт, хэтэвчийн жишээ карт, «Танд хийх
  зүйл», «Миний аппууд», «Мэдэгдэл / Миний үйлдэл» таб, «Харьяалагдах байгууллага»-тай — v1.118.0 шиг. Цэс (зүүн
  талын бүрхүүл) одоогийнхоороо.
- **Хаана:** `frontends/classic/src/features/home/` — `home-board.tsx`, `cards.tsx`, `use-live.ts`,
  `use-person-home.ts`-ийн `refresh` (минут тутам шинэчлэх) v1.118.0-оос. «Харьяалагдах байгууллага» нь одоогийн
  хэлбэрээрээ (хүний гэр жагсаалтад орохгүй).
- **Шалгасан:** vitest 674/674 (`me-dashboard.test.tsx`-ийн самбарын тестүүд v1.118.0-ийнхоор), `tsc`, i18n, `next build`.

## [1.174.0] - 2026-11-19

### Changed — 1.173.0-ийн утасны толгойн өөрчлөлт буцав (2026-11-19)

- **Юу:** `developer.*` ба `docs.*`-ийн утасны толгойг 1.173.0-д өөрчилсөн нь (зөвхөн «e-ID» тэмдэгтэй нэвтрэх товч,
  хэлний сонголт footer-т, хэсгүүд толгойн дотор) хэрэглэгчийн хүсэлтээр буцав — 1.172.0-ийнх хэвээр.
- **Хаана:** `frontend/src/features/dev/developer-site.tsx`, `frontend/src/features/docs/docs-site.tsx` (#214-ийн revert).

## [1.173.0] - 2026-11-19

### Fixed — Хөгжүүлэгчийн сайтын толгой утсан дээр гурван мөр болдог байсан (2026-11-19)

- **Юу:** `developer.*`-ийн толгой утсан дээр брэнд, хэл + нэвтрэх, цэс гэж гурван мөр болж, нүүрний нэг хэсгийг
  эзэлдэг байв. Одоо nexus.gerege.net-ийн нүүр шиг: нэг мөрөнд брэнд ба зөвхөн «e-ID» тэмдэгтэй нэвтрэх товч,
  доор нь гүйлгэдэг цэс. Хэлний сонголт утсан дээр footer-т; том дэлгэцэд толгойд хэвээр.
- **Мөн:** `docs.*`-ийн толгой утсан дээр — хэсгүүд толгойн доторх нэг мөрөнд, одоогийн хэсэг үргэлж харагдана.
- **Хаана:** `frontend/src/features/dev/developer-site.tsx`, `frontend/src/features/docs/docs-site.tsx`.
- **Шалгасан:** 390px, 900px, 1400px дэлгэцээр зураг; tsc, eslint, prettier.

## [1.172.0] - 2026-11-19

### Fixed — Teams багцын анхдагч хост ажилладаггүй хаяг байсан (2026-11-19)

- **Юу:** `scripts/teams-package.mjs`-ийн `--domain` анхдагч `embed.nexus.gerege.net` байсан — цөмийн суулгацад embed
  шугам байхгүй тул тэр хаягаар бүтээсэн багц ажиллахгүй. Одоо `--domain` заавал (distribution-ий амьд embed
  шугам, жишээ нь `embed.docarys.mn`); өгөөгүй бол тодорхой алдаа. `messages/handlers.go`-ийн «polling» гэсэн
  хуучирсан тайлбар live урсгал (`/api/v1/me/live`)-ыг заадаг болов.
- **Шалгасан:** `check-teams-package.mjs`, `--domain`-гүй ажиллуулахад алдаа, `go build`.

### Added — Хөгжүүлэгчийн сайт олон хуудастай, баримт нь docs сайтад (2026-11-19)

- **Юу:** developer.* дээр docs сайтын жишгээр нийтийн (нэвтрэлтгүй) хуудсууд: нүүр (hero, дэлгэцүүд, дөрвөн алхам,
  заавар бүрийн карт), `/dev/start` (эхний «…-ээр нэвтрэх» дөрвөн алхам, PKCE, token, userinfo, алдаа),
  `/dev/oidc` (discovery, endpoint, grant, scope, хугацаа, claim, түлхүүр, logout), `/dev/eid` (CA-д RP болох,
  AUTH/SIGN, нэвтрэх замууд, SDK), `/dev/build` (хатуу дүрэм, локал / App Store / багц апп, `pkg/nexus`, mini app,
  AI холбогч). Нийтлэг frame (`developer-site.tsx`): хэсгүүд жинхэнэ хуудас, хэл, «Нэвтрэх» эсвэл «Консол», footer.
- **Баримт docs сайтад:** «Баримт» холбоос бүр `https://<DOCS_HOST>/docs/<slug>` руу (өмнө нь нүүрнээс
  нэвтрэлт шаарддаг `/dev/docs` руу явж, буцаад нүүрэнд ирдэг байв); консолын «Баримт» нь docs сайтын
  `systems-developer`; `/dev/docs`-д docs сайт ба заавар руу карт.
- **Хаана:** `frontend/src/features/dev/developer-site.tsx`, `developer-landing.tsx`, `dev-guide-{start,oidc,eid,build}.tsx`,
  `developer-console.tsx` (`DEV_GUIDES` нийтэд), `app/dev/layout.tsx` (`docsBase`), `docs/systems/DEVELOPER.md`.
- **Шалгасан:** `tsc`, lint, `vitest` 676/676, `links:check`, `host:check`, `i18n:check`, `npm run build`; хуудас бүрийг хөтчөөр.

## [1.171.0] - 2026-11-19

### Fixed — Танилцуулгын галерей docs сайтын frame-ээс гардаг байсан (2026-11-19)

- **Юу:** `/docs/presentations` (ба `/en`) өөрийн толгойгүй тул өөр сайт руу үсэрсэн мэт харагддаг байв. Одоо docs сайтын
  нийтлэг frame дотор (`docs-site.tsx`: толгой цэс, хайлт, хэл, footer), цэсэнд «Танилцуулга» идэвхтэй; deck нээхэд
  бүтэн дэлгэцийн үзүүлэлт хэвээр.
- **Хаана:** `app/(public)/docs/presentations/page.tsx`, `en/page.tsx`, `features/docs/docs-site.tsx` (`slides` хэсэг),
  `features/slides/slides-gallery.tsx`.

### Changed — Танилцуулгын хаяг `/docs/presentations` болов (2026-11-19)

- **Юу:** `/docs/slides…` → `/docs/presentations…`, англи нэр «Slides» → «Presentations». Хуучин хаяг (deck, `#N`
  слайд, `/en`) `next.config.ts`-ийн байнгын 308-аар шинэ хаяг руу шилжинэ.
- **Хаана:** route `app/(public)/docs/presentations/`, `features/docs/docs-site.tsx` (`presentations` хэсэг),
  `docs-shell.tsx`, `docs-landing.tsx`, `features/slides/decks.ts` (`slidesHref`), deck-үүдийн төгсгөлийн холбоос.

## [1.170.0] - 2026-11-19

### Changed — Баримтуудыг кодтой дахин тулгав (2026-11-19)

- **Юу:** `docs/` (42 файл) бүхэлдээ кодоос дахин уншиж шинэчлэгдэв — тоо, зам, хувьсагч, урсгал одоогийн кодтой
  таарна. Гол засварууд: хүснэгт 37/61/9 (107), API зам 367, migration `00169_baseline`–`00226`; интерфейс 2 хэл
  (mn, en); операторын чадвар 14, консолын идэвхгүй хугацаа 30 мин, step-up ямар ч үйлдэлд шаардагддаггүй;
  dbguard `PrepareConn`; нэвтрэлтэд Apple, Facebook, X, GitHub; мессеж polling биш SSE (`/api/v1/me/live`);
  Web Push; distribution 18 Go dependency + 2 snapshot; embed-ийн амьд хост `embed.docarys.mn`
  (`nexus.gerege.net`-д embed шугам байхгүй); native аппын нэр «Nexus Work» / «Nexus»; ажиллахгүй байсан
  runbook командууд (`migrate /app/migrate up`) засагдав.
- **Баримтын сайт:** `APPS.md`, `REQUESTS.md` сайтад нэмэгдэв (`pages.mjs`), нүүрний тоонууд шинэчлэгдэв;
  `/docs/slides`-ийн deck-үүд (MN, EN) ижил баримтаар засагдав; AI мэдлэгийн багц (`pack.json`) дахин үүсэв.
- **Шалгасан:** `check-doc-links.mjs`, `check-shell-contract.mjs`, `generate-docs.mjs` (45 хуудас), knowledge тест,
  `tsc`; гол баримтуудыг (хэл, migration, step-up, embed vhost) кодоор давхар шалгав.
- **Үлдсэн:** production compose ба `.env` нь proxmox-gerege-net-д тул nginx log-ийн зам шалгагдаагүй;
  `scripts/teams-package.mjs`-ийн анхдагч `embed.nexus.gerege.net` амьд биш.

### Changed — Баримтын сайтын нүүр олон хуудас болов (2026-11-19)

- **Юу:** `/docs`-ийн урт нүүр Stripe/Vercel-ийн docs шиг hub болж, хэсэг бүр өөрийн хуудастай боллоо: `/docs`
  (зорилго, хайлт, зураглал, дөрвөн хэсгийн карт, сүүлийн хувилбарууд), `/docs/start` (гурван унших зам),
  `/docs/library` (бүх баримт бүлгээр), `/docs/updates` (хувилбарууд ба нийтлэх урсгал); англи хувилбар `…/en`.
  Дээд мөрний хэсгүүд anchor биш жинхэнэ хуудас (`aria-current`), lg-ээс доош мөр болж гүйлгэгдэнэ; хуудас бүрийн
  доор дараагийн хэсэг рүү холбоос.
- **Хаана:** `frontend/src/features/docs/docs-site.tsx` (нийтлэг frame, хайлт), `docs-site-copy.ts`, `docs-landing.tsx`,
  `docs-start.tsx`, `docs-library.tsx`, `docs-updates.tsx`; route `app/(public)/docs/{start,library,updates}[/en]`.
  `docs-landing.tsx` 800 → 244 мөр болж урт файлын жагсаалтаас гарав.
- **Шалгасан:** `tsc`, lint, `vitest`, `links:check`, `host:check`, `npm run build`; найман хаягийг хөтчөөр.

### Changed — Хөгжүүлэгчийн төв шинэ дизайнаар (2026-11-19)

- **Юу:** developer.* сайт операторын консолын хүрээнээс гарч өөрийн хүрээтэй болов
  (`frontend/src/features/dev/developer-console.tsx`): accent өнгийн дээд мөр (ажлын талбар, «Баримт
  бичиг», мэдэгдэл, бүртгэл), зүүн цэс доороо брэндтэй, баруун «Дэлгэрэнгүй» багана. Хуудсууд нэг
  иж бүрдлээр (`features/dev/dev-kit.tsx`: зам · гарчиг · хавтан · хүснэгт · карт · код · тасархай «нэмэх»
  мөр · `DevSide`) дахин зурагдав: Тойм, Миний аппууд, API түлхүүр, Буцах хаяг, Хамрах хүрээ,
  Гарын үсгийн түлхүүр, Хэрэглээ, e-ID CA, Мэдэгдэл, Ажлын талбар, Бүртгэл, Баримт, мөн нэвтрээгүй
  хүний нүүр (цайвар). Мөр сонгоход дэлгэрэнгүй, засвар, нэг удаа харагдах нууц баруун самбарт
  гарна (хуучин dialog-ууд устав). «Баримт бичиг» нь `DOCS_HOST` байвал тэр хост руу.
- **Яагаад:** хэрэглэгчийн баталсан дизайн (docarys-developer).
- **Анхаар:** `/apps/sso-clients/*` дэлгэцүүд workspace-д ч мөн адил харагдана (`DevSide` frame-гүй
  үед байрандаа зурагдана). Шинэ хэрэглэгдэхүүн нэмэгдээгүй; өгөгдөл бүр бодит API-аас.
- **Шалгасан:** `tsc`, `eslint`, `vitest` (676), `i18n:check`; API-г stub хийж 1400px ба 390px дээр
  хуудас бүрийг харав.

## [1.169.0] - 2026-11-19

### Fixed — Самбаруудын огнооны мөр, сарын шошго Chromium дээр англиар гардаг байсан (2026-11-19)

- **Юу:** Хувийн самбар, байгууллагын самбар, Easy самбарын (`/board`) гарчгийн доорх өнөөдрийн мөр
  монгол хэл дээр «Thursday, November 19», сарын баганын шошго «Jun … Nov» гэж гардаг байв. Одоо
  «11 сарын 19, Пүрэв», «6-р сар … 11-р сар». Англи хэл дээр өөрчлөлтгүй.
- **Яагаад:** Chromium (Chrome, Edge, Electron) `Intl`-д монгол хэлний өгөгдөлгүй тул `mn-MN` нь
  чимээгүй англи руу унадаг. `weekdayOf` үүнийг аль хэдийн гараар шийдсэн; эдгээр дөрвөн газар
  `Intl`-ийг шууд дуудсаар байв.
- **Хаана:** `frontend/src/shared/datetime.ts` (`todayLine`, `monthShort`),
  `frontend/src/shared/dashboard-kit.tsx` (`monthLabels` — `timeZone` параметргүй болсон),
  `frontend/src/features/home/home-board.tsx`, `frontend/src/features/organisation/org-board.tsx`,
  `frontend/src/features/board/me.tsx`.
- **Шалгасан:** `tsc`, eslint, prettier. vending.mn дээр Chromium 156-аар алдааг харсан
  (`Intl.DateTimeFormat.supportedLocalesOf("mn")` хоосон).
- **Үлдсэн:** Нэгж тест алга.

### Added — Баримтын сайтад «Танилцуулга» слайдууд (2026-11-19)

- **Юу:** docs app-д `/docs/slides` — Gerege Nexus-ийн ерөнхий танилцуулга (20 слайд) ба бүрэлдэхүүн
  хостуудын 5 deck: ажлын орчин (`nexus.gerege.net`), операторын консол (`admin.*`), мониторинг ·
  дата агуулах · нөөцлөлт, хөгжүүлэгч ба баримт (`developer.*`, `docs.*`), embed ба AI холбогч
  (`embed.*`, `mcp.*`), мөн native клиентүүд (macOS, Windows, iOS, Android; macOS ба iOS-ийн бодит нэвтрэх
  дэлгэцийн зурагтай — слайдын шинэ `shots` төрөл). Бүгд монгол, англи хоёр хэлээр (`/docs/slides/en`, `/docs/slides/<deck>/en`, слайд дээрх MN/EN товч тухайн слайдаа хадгална), deck бүр галерейн картынхаа өнгөөр. Бүгд 16–20 слайд, 1920×1080
  тайз, сум/Space/F товч, `#N` хаяг, «PDF» (хэвлэх), «PPTX» — засварлах боломжтой PowerPoint файлыг
  хөтөч дотор deck-ийн өгөгдлөөс үүсгэнэ (`pptxgenjs` 4.0.1, зөвхөн товч дарахад ачаална).
- **Яагаад:** eid.gerege.net/slide/view-ийн загвараар (цэнхэр gradient, 0/1 текстур, нүүрэнд эргэдэг сүлжээн бөмбөлөг, mint тэмдэглэгээ) платформыг танилцуулах нэг эх; агуулга нь баримтаас.
- **Хаана:** `frontend/src/features/slides/` (deck бүр `decks/<slug>.ts` өгөгдөл), route
  `frontend/src/app/(public)/docs/slides/`, docs-ийн дээд мөр ба нүүрний цэсэнд «Танилцуулга».
- **Шалгасан:** `tsc`, eslint, `tests/structure.test.mjs`; PPTX-ийг Node-оор үүсгэж QuickLook-оор харав; хөтчөөр 7 deck-ийн слайд бүрийг хальж
  байгаа эсэхээр шалгав.

## [1.168.0] - 2026-11-18

### Changed — Хамаарлын шинэчлэл (#201: dependabot #198, #199, #200)

- **Frontend:** `next` 16.4.5 → 16.4.6, `eslint-config-next` 16.4.6, `@sentry/nextjs` 11.12.0, `lucide-react` 1.72.0,
  `marked` 18.2.0, `@tailwindcss/postcss` 4.3.5, `prettier` 3.10.1, `jsdom` 31.0.1, `@testing-library/user-event` 14.6.10.
- **Backend:** `eid-mongolia-sdk-go` v0.22.2 → v0.27.0, `pgx/v5` v5.13.0, `goose/v3` v3.30.1, `x/crypto` v0.59.0,
  `x/term` v0.48.0, `grpc` v1.85.0 (шууд бус) болон бусад шууд бус хамаарал.
- **Шалгасан:** #201-ийн CI (backend, frontend) ногоон.

## [1.167.0] - 2026-11-18

### Added — Утас, и-мэйлийн mock баталгаажуулалт: `CONTACT_MOCK_MODE` (2026-11-17)

- **Юу:** `CONTACT_MOCK_MODE=true` үед `/profile/phone/start` ба `/profile/email/start` SMS, захидал илгээхгүй;
  код хариундаа `mock_code` болж ирж, профайлын утас, и-мэйлийн мөр түүнийг кодын талбарт өөрөө бөглөнө.
  Баталгаажуулах (`/confirm`) өөрчлөгдөөгүй — кодыг ердийнхөөрөө шалгана. SMS gateway (`gerege.api_key`) эсвэл
  mailer тохируулаагүй ч ажиллана. Production-д `config.MockEnabled` флагийг үл тоож, ердийн замаар явна.
  `/profile/phone`-ийн `can_send`, `/profile/email`-ийн илгээх боломж ч mock үед нээлттэй.
  `make dev-backend`, `docker-compose.yml`, `.env.example`-д анхдагчаар асаалттай.
- **Mock e-ID:** регистр бүр өөрийн тогтвортой Гэрэгэ дугаартай (`mockGeID`): өмнө нь бүгд 400080 тул хоёр дахь
  регистр эхний данстай мөргөлдөж, нэвтрэх нь 500 буцааж байв. Анхдагч АА90010111 400080 хэвээр.
- **Яагаад:** Хөгжүүлэлт, туршилтын орчинд SMS, и-мэйл илгээх gateway байхгүй тул утас, и-мэйлийг баталгаажуулж
  туршиж болдоггүй байв.
- **Хаана:** `../backend/internal/workspace/profile/phone.go`, `../backend/internal/workspace/profile/email.go`,
  `../backend/internal/workspace/identity/eid/mock.go`, `frontend/src/shared/api/client.ts`, `frontend/src/features/profile/phone-row.tsx`, `email-row.tsx`.
- **Шалгасан:** `TestAPhoneCodeUnderContactMockModeComesBackInTheAnswer` (шинэ: mock код утсыг баталгаажуулна,
  production-д флаг үйлчлэхгүй), `TestMockGeIDPerRegister` (шинэ), profile багцын утас/и-мэйлийн DB тест, `tsc`, eslint, prettier.
- **Үлдсэн:** И-мэйлийн mock-д тусдаа тест алга (утасныхтай ижил замаар явна).

## [1.166.0] - 2026-11-16

### Changed — Жагсаалтын «Бусад» гараар бичигдэнэ (2026-11-16)

- **Юу:** Сонголттой (`select`) профайл талбарын жагсаалтад «Бусад» байвал жагсаалтад байхгүй утгыг (мэргэжил,
  сургууль …) гараар бичиж хадгална. «Бусад»-гүй жагсаалт (банк) зөвхөн сонгогдоно. Өмнө нь жагсаалтаас өөр утга
  `bad request` (400) буцаадаг байв.
- **Хаана:** `db/migrations/00226_profile_other_typed.sql` (`registry.set_profile_value`).
- **Шалгасан:** `profiledetail_db_test.go` — хуулийн хэлбэрийн «Бусад»-д «Түншлэл» 204; жагсаалтгүй утга (НӨАТ) 400
  хэвээр; migration up/down.

## [1.165.0] - 2026-11-16

### Fixed — Байгууллагын талд иргэнтэй яриа нь харилцагчтайгаа нэг мөр (2026-11-16)

- **Юу:** Иргэн байгууллагад бичсэн (kind `org`) яриа байгууллагын талд харилцагчийнх нь хувийн орчинг
  (`party_id`) нэрлэнэ — тэд харилцагч бол. Messenger яриа ба харилцагчийг нэг мөр болгоно; өмнө нь нэг хүн хоёр
  мөр («Та: hi» яриа ба «Хувь хүн» гэсэн бичиж амжаагүй харилцагч) болж, хоёр дахь нь дарахад юу ч нээгддэггүй,
  яриан дахь аппын карт (гэрээ) харилцагчгүй байв.
- **Хаана:** `db/migrations/00225_conversation_citizen_home.sql` (`registry.conversation_citizen_home`, definer:
  зөвхөн байгууллагын тал, зөвхөн харилцагч, яриаг унших эрхтэнд), `internal/workspace/messages/messages.go`,
  `frontend/src/features/messages/api.ts` (`partyOf`).
- **Шалгасан:** функц байгууллагын гишүүнд хувийн орчныг, өөр орчинд хоосныг буцаана (contract.mn-ийн DB дээр).

## [1.164.0] - 2026-11-16

### Added — Web Push: хонхны мэдэгдэл хөтөч дээр (2026-11-16)

- **Юу:** `nexus.Notify`-ийн мэдэгдэл APNs-ийн хажуугаар хүний хөтөч рүү Web Push-аар очно. Хөтөч Push API-аар
  бүртгэгдэнэ (`GET /web-push/key`, `POST|DELETE /web-push`, `registry.web_push_subscriptions`, migration 00224);
  sweep мессежийг RFC 8291 (aes128gcm)-ээр шифрлэж, RFC 8292 VAPID-аар гарын үсэг зурна — зөвхөн стандарт сан.
  `public/sw.js` мэдэгдлийг харуулж, дарахад холбоосыг нээнэ; board-ийн «Мэдэгдэл» дээр асаах/унтраах товч.
- **Яагаад:** PWA-ийн хэрэглэгч (gerege.mn) апп хаалттай үед ч мэдэгдэл авах; цөмийн Notify-ийн ерөнхий суваг.
- **Хаана:** `backend/internal/workspace/pushtokens/webpush.go`, `deliver.go`, `db/migrations/00224_web_push.sql`,
  `frontend/public/sw.js`, `frontend/src/shared/web-push.ts`, [NOTIFY.md](docs/systems/NOTIFY.md).
- **Аюулгүй байдал:** endpoint зөвхөн хөтчийн push үйлчилгээ (FCM, Mozilla, Apple, Microsoft) — өөр хост руу
  сервер хүсэлт илгээхгүй.
- **Шалгасан:** RFC 8291 Appendix A-ийн vector байт бүрээрээ; VAPID JWT гарын үсэг; endpoint-ийн хязгаар;
  DB: хөтөч мэдэгдлийг шифрлэгдсэн, гарын үсэгтэй, хэлээрээ авна, `410` subscription-ийг устгана.
- **Distribution:** `WEB_PUSH_VAPID_PRIVATE_KEY`, `WEB_PUSH_SUBJECT`-ийг тавьбал асна; эс тавьбал юу ч өөрчлөгдөхгүй.

## [1.163.0] - 2026-11-15

### Added — Distribution Easy горимын нүүрээ өөрөө заана (`NEXT_PUBLIC_BOARD_HOME`) (2026-11-15)

- **Юу:** Custom (Easy) горимд `/account/dashboard`, `/organisation/dashboard` нь frontend-ийн build arg
  `NEXT_PUBLIC_BOARD_HOME`-д заасан зам руу шилжинэ; заагаагүй бол өмнөх шиг «Харилцаа» (`/account/messages`).
- **Яагаад:** gerege.mn-ийн нүүр нь өөрийн гурван баганатай feed (`/home`); дэлхийн жишгийн хаяг.
- **Хаана:** `frontend/src/shell/layout.tsx` (`boardFor`), `frontend/Dockerfile`, [DISTRIBUTION.md — Easy горим](docs/DISTRIBUTION.md).
- **Шалгасан:** `tests/sidebar-external-url.test.tsx`: заасан зам, `//host`, URL, `/\host`, «/»-гүй утгыг хүлээн авахгүй.
- **Мөн:** `features/board/board-shell.tsx`-ийн `ownsPath(pathname)` — shell аль замд алхахгүйг board шийднэ
  (цөмийнх `/board`); distribution өөрийн хаягаа (gerege.mn-ийн `/home`, `/<handle>`) нэмнэ. `tests/board-owns-path.test.ts`.
- **Distribution:** юу ч өөрчлөх шаардлагагүй.

## [1.162.0] - 2026-11-15

### Changed — Сошиал нэвтрэлтээр ирсэн и-мэйл баталгаажсан гэж тооцогдоно (2026-11-15)

- **Юу:** Google зэрэг `email_verified` гэж баталсан provider-оор нэвтрэхэд тэр и-мэйл хэрэглэгчийн и-мэйл болж,
  профайлд «баталгаажсан» харагдана — код илгээхгүй.
- **Яагаад:** provider хаягийг аль хэдийн баталсан; дахин код асуух нь илүүц (contract.mn-ийн хүсэлт).
- **Хамгаалалт:** зөвхөн платформын зохиосон хаягтай (`*.invalid`, `<ge_id>@gemail.com`) бүртгэлд; жинхэнэ хаягтай
  бүртгэл хэвээр; өөр бүртгэлийн хаягийг авахгүй; Gerege дугааргүй `eid+…@identity.invalid` бүртгэл хэвээр.
- **Хаана:** `identity/sso_accounts.go` (`adoptProvidedEmail`, `claimsOf`), `identity/binding.go`,
  `profile/email.go` (`ssoVouched`).
- **Шалгасан:** `identity/sso_email_db_test.go`.
- **Distribution:** юу ч өөрчлөх шаардлагагүй.

## [1.161.0] - 2026-11-15

### Added — `PersonOf` e-ID-ийн нэрийг буцаана (`PersonIdentity.GivenName`, `Surname`) (2026-11-15)

- **Юу:** `nexus.PersonOf` регистрийн дугаарын хажуугаар e-ID-ийн илгээсэн нэр, овгийг буцаана.
- **Яагаад:** gerege.mn-ийн нийгмийн сүлжээ хүнийг жинхэнэ нэрээр нь харуулна; тэр нэрийг хэн ч гараар бичээгүй байх ёстой.
  Модуль цөмийн `registry` хүснэгтийг шууд уншихгүй.
- **Хаана:** `backend/pkg/nexus/person.go`, `backend/internal/workspace/appinstall/person_identity.go`
  (`registry.own_eid_identity` — зөвхөн өөрийнхийг).
- **Шалгасан:** `appinstall/person_identity_db_test.go`.
- **Distribution:** юу ч өөрчлөх шаардлагагүй; нэмэлт талбар.

## [1.160.0] - 2026-11-15

### Added — Distribution өөрийн нэвтрэх товчтой болно (`host.Options.SignInButtons`, `nexus.SignIns()`) (2026-11-15)

- **Юу:** distribution Google, Apple, Facebook, X, GitHub-ийн нэвтрэлтийг өөрийн модульд авч, урсгалыг нь
  өөрөө явуулна. Баталсан бүртгэлээ `nexus.SignIns()`-д (`SignIn`, `CanLink`, `Link`, `Fail`) өгнө. Нэг ч
  товч зарлавал цөм өөрийн бүх товч, `/api/v1/auth/<key>/…` маршрутаа бүртгэхээ болино.
- **Яагаад:** gerege.mn нийгмийн сүлжээний нэвтрэлт, түүн дээрх feature-аа цөмөөс хамааралгүй хөгжүүлэх.
  Цөм ерөнхий хэвээр: хэн бэ гэдгийг шийдэх дүрэм (e-ID binding, session, audit, identity-г өөр данс руу
  шилжүүлэхгүй) seam-ийн ард үлдэнэ.
- **Хаана:** `backend/pkg/nexus/signin.go`, `backend/internal/workspace/identity/federated.go` (social.go-ийн
  `signInSocial`-ийг хуваалцана), `internal/server/run.go`, `internal/server/app/wire.go`;
  [DISTRIBUTION.md — Өөрийн нэвтрэх товч](docs/DISTRIBUTION.md#өөрийн-нэвтрэх-товч-google-apple-facebook-x-github-ийн-оронд).
- **Шалгасан:** `identity/federated_e2e_test.go`: анхны нэвтрэлт e-ID хүлээнэ, хоёр дахь нь шууд, баталгаажаагүй
  имэйл хадгалагдахгүй, subject-гүйг татгалзана, `next` shell-ээс гарахгүй, өөр хүний бүртгэлийг холбохгүй, гадны
  хуудсын link эхлэлийг татгалзана, буруу товч санал болгогдохгүй.
- **Distribution:** юу ч өөрчлөх шаардлагагүй. Товч зарлаагүй бол бүх зүйл өмнөх шигээ.

## [1.159.7] - 2026-11-15

### Added — Чат устгах (2026-11-15)

- **Юу:** харилцагчийн чатын «i» самбарт «Чат устгах» товч (баталгаажуулалттай). Устгал зөвхөн уншигчийнх:
  түүний хувьд өмнөх мессежүүд нуугдаж, чат жагсаалтаас алга болно; нөгөө тал бүгдийг хэвээр харна. Шинэ мессеж
  ирвэл чат буцаж гарна. Хариу хүлээж буй мэдээллийн хүсэлт, эсвэл аппын нээлттэй ажил (`registry.conversation_keeps`
  — жишээ нь contract.mn-ий ноорог, гарын үсэг хүлээж буй гэрээ) байгаа бол чат жагсаалтад үлдэнэ.
  `DELETE /api/v1/conversations/{id}`; migration `00223_clear_conversation.sql`
  (`conversation_participants.cleared_at`, `hidden`; `registry.clear_conversation`, `show_conversation`,
  `conversation_waits`; хүснэгт `registry.conversation_keeps`). Баримт: [docs/MESSAGES.md](docs/MESSAGES.md).
- **Яагаад:** хэрэглэгчийн хүсэлт — «чат устгах» нэмэх; дуусаагүй, шийдэгдээгүй хүсэлтийг устгахгүй.
- **Шалгасан:** `TestDeletingAChatIsTheReadersOnly`, messages ба server-ийн тест, frontend-ийн бүх тест; локалд хөтчөөр.

## [1.159.6] - 2026-11-14

### Fixed — Мэдэгдэл зөв газартаа хүргэнэ (2026-11-14)

- **Юу:** өөр ажлын орчинд хамаарах мэдэгдэл (`&w=`) нээхэд тэр орчин руу автоматаар шилжиж, харилцагчийн чат дахь
  хүсэлтийн картыг шууд нээнэ; шилжиж чадахгүй бол «Шилжих» товч санал болгоно. Өмнө нь хүсэлтийн холбоос хоосон
  «Хүсэлтээ сонгоно уу» гаргадаг байсан. «Самбар» › «Мэдэгдэл»-ийн мөр илгээгчийн үсэг, нэрийг харуулна (аппын
  `io.gerege.nexus.core` код биш).
- **Яагаад:** хэрэглэгчийн хүсэлт — мэдэгдэл онож зөв ирдэг болгох.
- **Шалгасан:** `tests/messenger.test.tsx`, frontend-ийн бүх тест; локалд хөтчөөр.

## [1.159.5] - 2026-11-14

### Changed — Хүсэлт нэг загвараар, чат дотор нэг карт (2026-11-14)

- **Юу:** хүсэлт («Байгууллагад нэгдэх хүсэлт», аппын хүсэлт) тусдаа загвар, тусдаа хуудасгүй болсон. Жагсаалтад
  ярианы мөр шиг (нүүр, нэр, «Илгээсэн: …», төлөв), идэвхгүй (саарал) харагдана. Нээхэд чатын дэлгэц дотор нэг карт:
  юу, хэзээ, төлөв, явц нэг мөрөнд, хариу, үйлдэл. Илгээсэн нэгдэх хүсэлтийг «Хүсэлт цуцлах»-аар буцааж авна
  (migration 00221, `DELETE /me/join-requests/{id}`). Мессежийн хэсэг header-тэй тэгшилж, ажлын талбайд багтана.
  Харилцагчийн «i» цонхонд нээлттэй мэдээлэл ба «Харилцагч цуцлах» л үлдсэн (холбоо барих сэлгүүр, шошго хасагдсан).
  Хэрэглэгчийн цэсний ажлын орчны карт «Эзэн» шошгыг тасдахаа больсон.
- **Яагаад:** хэрэглэгчийн хүсэлт — нэг чат дотор бүгд, тусдаа дэлгэц байхгүй.
- **Шалгасан:** frontend-ийн бүх тест; локалд хөтчөөр.

### Changed — Нэг удаад нэг хүсэлт (2026-11-14)

- **Юу:** харилцагч руу илгээсэн мэдээллийн хүсэлт хариугаа хүлээж байхад дараагийнх нь явахгүй, ижил хүсэлт олон
  удаа явахгүй (migration 00222, `uq_profile_shares_one_open`; сервер 409). «Мэдээлэл хүсэх» цонх үүнийг хэлээд
  илгээх товчийг хаана. Нэгдэх, харилцагч болох хүсэлт өмнөөс нэг удаад нэг.
- **Яагаад:** хэрэглэгчийн дүрэм — эхний хүсэлт дуусаагүй байхад дараагийнх явахгүй.
- **Шалгасан:** `TestTheNextRequestWaitsForTheFirst`, profiledetail тест.

## [1.159.4] - 2026-11-14

### Changed — Мэдээлэл хүсэлт: бүрэн болсны дараа зөвшөөрнө (2026-11-14)

- **Юу:** хүссэн мэдээлэл бүрэн болохоос өмнө «Зөвшөөрөх» идэвхжихгүй. Нөгөө тал дутууг нь карт дотроос бөглөж
  хадгална (тоолуур — бөглөсөн тоо), бүгд бөглөгдмөгц нэг дарж бүгдийг хуваалцана. Хоосон мэдээлэл хуваалцагдахгүй,
  хуваалцсанд тооцогдохгүй; сервер ч хүлээж авахгүй (migration 00219: `respond_profile_share`,
  `share_profile_fields`). «Мэдээлэл хүсэх» цонх энэ харилцагч танд аль хэдийн хуваалцсан (хүчинтэй) мэдээллийг
  дээр нь хэлж, дахин хүсэхгүй.
- **Яагаад:** хэрэглэгчийн дүрэм — хоосныг хуваалцсанд тооцохгүй; бүрэн болохоос нааш зөвшөөрөхгүй.
- **Шалгасан:** `TestAPartnerReadsWhatWasSharedAndTheOwnerSeesIt` (хоосонтой зөвшөөрөл 400), profiledetail тест,
  frontend-ийн бүх тест; локалд хөтчөөр А1–А6 алхам алхмаар.

### Changed — Нээлттэй мэдээллийг хүсэхгүй (2026-11-14)

- **Юу:** иргэний үнэмлэх дээр байдаг (овог, нэр, регистр, иргэний бүртгэлийн дугаар, төрсөн огноо, хүйс) ба
  байгууллагын нийтэд ил (нэр, регистр, утас, имэйл, хаяг) мэдээллийг харилцагчид бие биедээ харилцагч болсноор харна,
  чатаар хэзээ ч хүсэхгүй. Migration 00220: `profile_fields.open`; багцаас хасагдсан; хүлээгдэж буй, зөвшөөрсөн
  хүсэлтээс хасагдсан (зөвхөн нээлттэй мэдээлэл хүссэн нь цуцлагдсан); `request_profile_share` хүлээж авахгүй;
  `registry.partner_open_profile` ба `GET /partners/{id}/open` — харилцагчийн «i» цонхонд «Нээлттэй мэдээлэл».
  «Мэдээлэл хүсэх» цонх «Нээлттэй мэдээлэл аль хэдийн харагдана: …» гэж хэлнэ.
- **Яагаад:** хэрэглэгчийн дүрэм (contract.mn-ий session-ээр).
- **Шалгасан:** `TestPartnersSeeEachOthersOpenDetails`, `TestOpenDetailsAreNeverAsked`, profiledetail/partners/server/
  migrations тест, frontend-ийн бүх тест; локалд хөтчөөр.

### Changed — Мессеж: нэг жагсаалт, тусдаа дэлгэцгүй (2026-11-14)

- **Юу:** «Харилцагчид», «Хүсэлт» шүүлтүүр ба тэдгээрийн тусдаа дэлгэц хасагдлаа; «Бүгд», «Уншаагүй» л үлдэнэ.
  Нэг жагсаалтад: танаас хариу хүлээж буй хүсэлт (холбогдох, аппын) дээр, дараа нь яриа, таны илгээж хүлээж буй
  хүсэлт, бичиж амжаагүй харилцагч. Харилцагчтай холбоотой хүсэлт тэр чатад карт. «i» нь хажуугийн багана биш,
  товчны доорх цонх (popover), хоосон бол товч гарахгүй. Мэдээлэл хүсэлтийн картад «Хэн уншсан», «Цуцлах»,
  «Буцаах». «Мэдээлэл» товч мессежийн дээд мөрөнд — мессежийг дарахгүй. Мэдэгдлийн `?f=…&r=` холбоос хэвээр.
- **Яагаад:** хэрэглэгч — бүгд нэг чатын хэсэгт орж ирнэ, тусдаа дэлгэц байхгүй.
- **Шалгасан:** frontend-ийн бүх тест; локалд хөтчөөр хувь хүн ба байгууллагын орчинд.

## [1.159.3] - 2026-11-14

### Fixed — Мэдээлэл хүсэх картын засвар (2026-11-14)

- **Юу:** хоосон мэдээлэл хуваалцахгүй: хүсэлт зөвшөөрөгдөхөд хүсэгчийн зөвхөн бөглөсөн мэдээлэл хариуд нь
  хуваалцагдана (бөглөөгүй бол хариу хуваалцалт үүсэхгүй). Хариуд нь хуваалцсан карт «Мэдээлэл хүссэн» биш
  «{Нэр} хариуд нь хуваалцсан» / «Хариуд нь таны мэдээлэл» гэж харагдана, чатад давхар мөр гарахгүй. Мэдэгдэл
  дарахад харилцагчийн чат нээгдэнэ (өмнө нь харилцагчдын жагсаалт ачаалагдахаас өмнө шийдээд хуучин хуудас
  нээгддэг байсан). «Мэдээлэл хүсэх» цонх дэлгэцээс өндөр бол гүйлгэгдэнэ. «Хүсэлт»-ийн мөр live-аар шинэчлэгдэнэ.
  Migration 00218: `my_profile_shares.reciprocal`, `respond_profile_share`.
- **Яагаад:** хэрэглэгч хөтчөөр бүтэн урсгалыг туршуулахад илэрсэн.
- **Шалгасан:** `TestWhoAsksGivesTheirOwnBack` (бөглөөгүй утас хариуд нь очихгүй), profiledetail/server/migrations
  тест, frontend-ийн бүх тест; локалд хоёр байгууллагын хооронд хөтчөөр бүтэн урсгал (хүсэх, сануулах, мэдэгдлээс
  чат нээх, карт дотроос бөглөх, хуваалцах, хариу хуваалцалт), утасны өргөнөөр.

## [1.159.2] - 2026-11-14

### Added — Мэдээлэл хүсэх нь харилцагчийн чатад карт болж явна (2026-11-14)

- **Юу:** хүсэгч чатын хөвөгч «Мэдээлэл» товчоор багц, хэрэгтэй кодоо, зорилгоо сонгож хүснэ. Хүсэлт хоёр
  талын чатад карт болж орно (код бүр нэг хавтан, «2 / 4»); эзэн байгааг нь дарж тэр кодыг хуваалцана, дутууг
  карт дотроо бөглөөд «Хадгалаад хуваалцах» — утга өөрийн мэдээлэлд хадгалагдана. Бүгдийг хуваалцахад
  зөвшөөрөгдөнө. Хүсэгч хуваалцсан утгыг картан дээрээ харна, хүлээж байхад «Сануулах» (өдөрт нэг). Хүсэлтийн
  мэдэгдэл ч тэр чатыг нээнэ. Migration 00217: `profile_shares.shared`, `registry.share_profile_fields`;
  `POST /profile-details/shares/{id}/share`, `/remind`.
- **Яагаад:** бүх хүсэлт харилцагчийн чатад явагдана (дизайн А1–А6); эзэн код бүрийг тусад нь зөвшөөрнө.
- **Мөн:** «Мэдээлэл» ба апп-ын үйлдэл (`PartnerAction`, `where: "float"`, contract.mn-ий «Гэрээ») мессежийн
  дээд баруун буланд хөвөгч дугуй товч болов; бичих мөрөнд зөвхөн мессеж. «i» самбарын «Мэдээлэл хүсэх» хасагдлаа.
  Бүгдийг хуваалцахад чатад «{Нэр} N мэдээллээ хуваалцлаа» мөр орно; апп `ShareFoot`-оор хүсэгчийн картын хөл
  ба тэр мөрийн үргэлжлэлийг өгнө (contract.mn-ий «гэрээнд орлоо», «Гэрээг нээх»).
- **Шалгасан:** `TestARequestIsAnsweredFieldByField`, `go test ./internal/workspace/profiledetail ./db/migrations
  ./internal/server`, frontend-ийн бүх тест, tsc, i18n, локалд хөтчөөр;
  [PROFILE_DETAILS.md](docs/PROFILE_DETAILS.md#багц-ба-хүсэлт).

## [1.159.1] - 2026-11-14

### Changed — Утасны харилцагчид ба чат (дизайн 5в, 5г) (2026-11-14)

- Утсан дээр шүүлтүүрүүд үгээр (идэвхтэй нь бараан), «+ Харилцагч нэмэх» нэртэй, мессежийн цуврал бүрийн доор цаг.
- `ConversationMarks`: апп жагсаалтын мөр бүрт төлөв («Таны ээлж · ноорог батлах»), жагсаалтын дээр «Таны ээлж» хэсэг.
- `ThreadSlots`: апп ярианы толгойн доор тогтсон зүйл (гэрээ ба явц), бичих хэсгийн дээр уншигчийн хийх алхам.

## [1.159.0] - 2026-11-14

### Changed — Харилцагч ба түүнтэй холбоотой хүсэлт тухайн харилцагчийн чатад (2026-11-14)

- Messenger-д харилцагч эсвэл түүнтэй холбоотой хүсэлтийг сонгоход тусдаа дэлгэц биш, тухайн харилцагчийн
  яриа нээгдэнэ (байхгүй бол үүсгэнэ). Апп өөрийн картуудыг ярианд мессежүүдийн дунд цаг хугацаагаар нь
  оруулна (`ThreadCards`), хүсэлт аль харилцагчтай болохыг апп хэлнэ (`RequestPartner`).
- Харилцагчийн үйлдлүүд (холбоо барих мэдээлэл, мэдээлэл хүсэх, шошго, хасах) ярианы «i» самбарт (`PartnerTools`).
- `Conversation.party_id`: харилцагчийн workspace.

## [1.158.9] - 2026-11-14

### Added — Өөрчлөлт болмогц нээлттэй хуудсанд (2026-11-14)

- `GET /api/v1/me/live` — нэвтэрсэн хүний Server-Sent Events урсгал: сэдэв (`partners`, `messages`,
  `notifications`) ирэхэд хуудас тухайн зүйлээ API-гаар дахин уншина (өгөгдөл дамжуулахгүй).
- Migration 00216: `registry.partnerships`, `profile_shares`, `messages`, `conversation_participants.last_read_at`,
  `notifications` дээрх триггерүүд `nexus_live` сувагт pg_notify хийнэ; backend нэг холболтоор LISTEN
  (`internal/platform/live`).
- Frontend `shared/live.ts` (`useLive`, `onLive`): харилцагчид, яриа, нээлттэй thread, хонх, «Хүсэлт» 30 секунд/4
  секундын хугацаагаар асуухын оронд өөрчлөлт болмогц уншина; урсгал тасарсан үед л удаан таймер.

## [1.158.8] - 2026-11-14

### Added — Хүсэлт дэх дутуу мэдээллийн кодоор шууд бөглөх (2026-11-14)

- Хүсэлтийн текстэд гарсан профайлын код (`person.phone_alt`, `org.address.line` …) холбоос болж харагдана;
  дарахад профайлын (байгууллагынх бол тохиргооны) тухайн мөрийн засвар `?edit=<code>`-оор шууд нээгдэнэ
  (утас, имэйл бол баталгаажуулалт). `useEditFromLink` (`features/profile-detail/edit-link.ts`).

### Added — Хүсэлтийг тэр дор нь гүйцэтгэх (2026-11-14)

- `RequestPanel` (`shared/messages-shell.tsx`): апп өөрийн хүсэлтэд зориулсан карт өгнө — хүсэлтийн дэлгэрэнгүй ба
  түүнийг тэр дор нь хийх товчнууд «Аппад нээх»-ийн оронд. Хариулсны дараа хүсэлт уншсанд тооцогдоно.

## [1.158.7] - 2026-11-14

### Fixed — Харилцагчдын жагсаалт шинэчлэгдэнэ (2026-11-14)

- `usePartners` жагсаалтаа 30 секунд тутам, мөн хуудас дахин харагдах үед (`visibilitychange`) дахин асууна: нөгөө
  тал өөр төхөөрөмж дээрээ зөвшөөрсөн харилцагч нээлттэй хуудсанд (ялангуяа утсанд) гарч ирнэ.

### Added — Ажлын орчны сонголтод байгууллагын лого (2026-11-14)

- `TenantOption.logo_url` (`/auth/tenants`): байгууллагын профайлын лого; сонголт түүнийг (эсвэл нэрийн үсгийг) харуулна.

## [1.158.6] - 2026-11-14

### Added — «Харилцагчид»-ын гарчгийн доор харилцагч хэрхэн нэмэхийг хэлэх мөр (2026-11-14)

- `MessagesShell`-ийн `hint`: «Баруун доод буланд байгаа товчийг дарж харилцагч нэмнэ.» (`messages.view.add_hint`),
  харилцагч нэмэх эрхтэй (`partners.manage`, эсвэл хувь хүн өөрөө) үед.

## [1.158.5] - 2026-11-14

### Added — Бусдын мэдээллийг авах бол өөрийнхөө мэдээллийг өгнө (2026-11-14)

- **Юу:** мэдээлэл хуваалцах хүсэлтийг эзэн зөвшөөрөхөд хүсэгчийн ижил төрлийн мэдээлэл эзэнд хариу
  хуваалцагдана (ижил хугацаатай); аль нэгийг цуцлахад нөгөө нь хамт цуцлагдана. Migration 00215:
  `profile_shares.reciprocal_of`, `registry.profile_counterparts`, `respond_profile_share`, `end_profile_share`.
  Хүсэх цонх ба зөвшөөрөх карт үүнийг урьдчилан хэлнэ.
- **Яагаад:** хэрэглэгчийн зарчим — нэг талын мэдээлэл цуглуулалтгүй, тэгш солилцоо.
- **Мөн:** чатын мессежийн хажуугийн нүүрний зураг толгойнхтой адил 40px.
- **Шалгасан:** `TestWhoAsksGivesTheirOwnBack`, `go test ./internal/workspace/profiledetail ./db/migrations`,
  frontend-ийн бүх тест, tsc, i18n; [PROFILE_DETAILS.md](docs/PROFILE_DETAILS.md#багц-ба-хүсэлт).

## [1.158.4] - 2026-11-14

### Added — Бичгийн гурван стандарт хэмжээ; Easy самбар; шүүлтүүрийн тавиур (2026-11-14)

- **Бичиг:** аккаунтын цэсэнд «Бичиг: Жижиг · Дунд · Том» (14/16/18px бичиг, 12/14/16px тайлбар, 24/28/32px
  гарчиг; бүгд тэгш). Бүх дэлгэц, цэс (Work, Easy-ийн толгой ба хажуугийн цэс ч), header, popover, dialog-д нэг дор;
  хуучин ажлын хэсгийн `zoom` хасагдав. Сонголт `theme.fs`-д тусдаа хадгалагдаж, distribution-ий өнгийг
  хөндөхгүй; цэсний бүлгийн том үсэгт гарчиг өөрийн хэмжээтэй (10/12/14px); «Харагдах байдал › Хэмжээ» ч мөн хадгална (`app/app-screens.css`, `shell/theme.tsx`,
  `public/theme-init.js`, `shell/account-menu-parts.tsx` `TextSizeItems`).
- **Easy самбар (`/board`):** classic самбар шиг — гарчиг, хүлээж буй зүйл (байвал), дөрвөн тоо, хоёр
  график, сүүлийн үйлдлүүд. Мэндчилгээний мөр, «Хувь хүн» карт, «Эхлүүлэх», цэсний тайлбар хасагдав.
- **Харилцагчид:** шүүлтүүрүүд нэг тавиурт — сонгосон нь дүрс ба нэр, бусад нь дүрс (тоо нь тэмдэг);
  distribution-ий шүүлтүүр `icon`-той байж болно. Чатын ⓘ нүүрний зурагтай адил 40px.
- **Аккаунт:** header-ийн товчинд имэйлийн оронд эрх (Эзэн, Админ …); «Гарах»-ын доорх имэйл хасагдав.
- **Шалгасан:** frontend-ийн бүх тест, tsc, eslint, prettier, i18n; локал дээр хөтчөөр (Том хэмжээ, Easy
  самбар, утасны өргөнд тавиур).

## [1.158.3] - 2026-11-14

### Changed — «Самбар», «Үйлчилгээ» шинэчлэгдэв; бичгийн нэг стандарт; гарчиг дүрсгүй (2026-11-14)

- **Самбар (хувь хүн ба байгууллага, classic):** гарчиг «Самбар», доор нь мэндчилгээ/байгууллагын нэр ба
  өдөр; хийх зүйл зөвхөн байхад; дөрвөн тоо; «Үйлдэл сар бүрээр» ба «Юу хийсэн» график; дараа нь үйлдлийн
  түүх. Хасагдсан: ард нь юу ч байхгүй түргэн товчнууд (мөнгө илгээх, төлбөр нэхэх), «Шууд шинэчлэгдэнэ»,
  табууд, байгууллагын жагсаалт (Тохиргоо › Харьяалагдах байгууллага-д бий), байгууллагын царай/апп
  тайлууд, утасны тусдаа загвар (`features/organisation/dashboard-mobile.tsx`). Нийтлэг хэсэг:
  `shared/dashboard-kit.tsx`; байгууллагынх `features/organisation/org-board.tsx`.
- **Үйлчилгээ:** компьютер, утсанд нэг жагсаалт — гарчиг ба тайлбар, 6-аас олон бол хайлт, «Дуртай» эхэнд,
  апп нэгээс олон бол аппаар бүлэглэнэ. Аппын чип, тайл/жагсаалт сэлгэгч, утасны тусдаа хэсэг
  (`features/home/service-phone.tsx`) хасагдав.
- **Бичиг:** утсанд байсан дүрэм бүх дэлгэц, цэс (Work-ийнх ч), header, цэсний popover, dialog-д: жижиг бичиг 16px,
  тайлбар (subtle/muted) 15px (`app/app-screens.css`).
- **Гарчиг:** гарчгийн өмнөх дүрс хаана ч харагдахгүй; ажлын хэсгийн дээд зай «Харилцагчид»-тай адил 16px.
- **Үйлдлийн мөр:** юунд хийгдсэн нь (Сесс, e-ID …) доор биш, цагийн өмнө тусдаа багана.
- **Шалгасан:** frontend-ийн бүх тест, tsc, eslint, prettier, i18n; локал дээр компьютерийн өргөнөөр нүдээр.
- **Нэр:** утасны «Профайл» таб, байгууллагын самбарын тоо ба үйлдлийн төрөл «Мэдээлэл» болов.
- **Засвар:** «Байгууллагын мэдээлэл»-ийн ХУР-ын сануулга нарийн дэлгэцэнд бичвэрээ шахалгүй товчоо доош нь
  шилжүүлнэ (`features/organisation/core-sync.tsx`).

## [1.158.2] - 2026-11-14

### Added — Distribution «Харилцагчид»-ын шүүлтүүрийг нэмж, хасна (2026-11-14)

- **Юу:** `MessengerFilters` context (`shared/messages-shell.tsx`). Distribution цөмийн «Уншаагүй»,
  «Харилцагчид», «Хүсэлт» шүүлтүүрээс нууж, өөрийн шүүлтүүр нэмнэ: чип (тоотой), жагсаалт, сонгосон зүйлийн
  дэлгэц. `PartnerAction`, `PartnerInfo`-той адил хүрээнээсээ `Provider`-оор өгнө; өгөөгүй бол дэлгэц хэвээр.
- **Яагаад:** мессенжер цөмд ерөнхий хэвээр байж, гэрээ гэх мэт бизнесийн жагсаалт зөвхөн distribution-оос
  орно (contract.mn: «Гэрээ»).
- **Хаана:** `features/messages/messenger.tsx`, `shared/messages-shell.tsx`;
  [DISTRIBUTION.md — «Харилцагчид»-ыг өргөтгөх](docs/DISTRIBUTION.md#харилцагчид-ыг-өргөтгөх).
- **Шалгасан:** `tests/messenger.test.tsx` (шүүлтүүр нуух, өөрийн чип, жагсаалт, сонгосон зүйл), frontend-ийн бүх тест, tsc, eslint.

## [1.158.1] - 2026-11-14

### Changed — «Core-оос шинэчлэх» → «ХУР-аас дуудаж шинэчлэх» (2026-11-14)

- **Юу:** байгууллагын мэдээллийг регистрээр улсын бүртгэлээс татдаг товч, тайлбар, амжилтын мэдэгдэл, аудитын мөрийн
  монгол бичвэр (`shared/i18n/addons/core.ts`, `audit.ts`). Англи бичвэр, түлхүүр хэвээр.
- **Яагаад:** хэрэглэгч эх сурвалжийг «ХУР» гэж таньдаг; «Gerege Core» дотоод нэр.

## [1.158.0] - 2026-11-14

### Changed — Ажилтан өөрийн байгууллагынхаа харилцагч болж болно (2026-11-14)

- **Юу:** migration 00214 — `registry.partner_is_staff` хүсэлт, зөвшөөрлийг хориглохоо болив. Ажилтан байгууллагадаа
  (эсвэл байгууллага ажилтандаа) холбогдох хүсэлт илгээж, нөгөө тал зөвшөөрнө.
- **Яагаад:** гэрээ харилцагчтай байгуулагдана (contract.mn), харин хөдөлмөрийн гэрээ яг ажилтан ба байгууллагын
  хооронд — «ажилтан тул харилцагч болохгүй» хориг түүнийг боломжгүй болгож байв.
- **Хэвээр:** гишүүнчлэл ба харилцагчийн холбоо тусдаа (ажилтны `staff` яриа, хүний `org` яриа); суурь мэдээлэл
  хуваалцах зөвшөөрөл нь харилцагч болох хүсэлт өөрөө.
- **Шалгасан:** `TestAMemberMayBeTheirOrganisationsPartner` (хуучин `TestAMemberIsStaffNotAPartner`-ийн оронд),
  `go test ./internal/workspace/partners ./db/migrations` шинэ migrate хийсэн DB дээр.

### Removed — Мессежийн нүүрний зургийн мөр, «Шинэ яриа», профайлын «Миний аппууд» (2026-11-14)

- **Юу:** «Харилцагчид»-ын жагсаалтын дээрх харилцагчдын дугуй зургийн мөр, гарчгийн хажуугийн «Шинэ яриа»
  (харандаа) товч ба түүний цонх (`features/messages/new-conversation.tsx`), «Миний мэдээлэл»-ийн доорх
  «Миний аппууд» карт (`features/profile/my-apps.tsx`) хасагдав. Яриа харилцагчийн «Мессеж бичих»-ээс эхэлнэ.
- **Яагаад:** хэрэглэгчийн хүсэлт — дэлгэц цэвэр, давхардалгүй.
- **Үлдсэн:** хувь хүн суулгасан аппаа устгах газаргүй боллоо.
- **Шалгасан:** `tests/messenger.test.tsx`, `tests/structure.test.mjs` (allowlist), tsc, prettier.

### Changed — Компьютер дээр «Харилцагчид» эхний яриагаараа нээгдэнэ (2026-11-14)

- Жагсаалтын эхний яриа (харилцагч, хүсэлт) сонгогдсон байдлаар нээгдэнэ, баруун тал хоосон үлдэхгүй; яриа огт
  байхгүй бол «Одоогоор мессеж алга». Утсан дээр жагсаалт өөрөө дэлгэц тул юу ч өөрөө нээгдэхгүй.
- **Шалгасан:** `tests/messenger.test.tsx` (шинэ тест).

### Added — Distribution харилцагчийн ярианд өөрийн үйлдэл нэмнэ (`PartnerAction`) (2026-11-14)

- `shared/messages-shell.tsx`-ийн `PartnerAction` context: distribution харилцагчтай ярианы доод буланд хөвөгч дугуй
  товч зурна — contract.mn-ийн «Гэрээ байгуулах». Өгөөгүй бол юу ч зурахгүй. Цөмд бизнесийн функц нэмээгүй:
  зөвхөн оруулах цэг.
- Харилцагчдын жагсаалтын дээрх «Санал болгох · Хөгжүүлэгч байгууллага» карт хасагдав.
- `PartnerAction` ярианы бичих талбарын зүүн талд (`where: "composer"`), харилцагчийн карт дээр хөвөгч товчоор
  (`where: "card"`) гарна. `PartnerInfo` өгсөн бол компьютер дээр харилцагчийн самбар яриатай зэрэгцэн нээлттэй байна.
- `PartnerInfo` context: харилцагчтай ярианы ⓘ самбарт нэрийн доор distribution өөрийн картыг зурна (contract.mn-ийн
  «Талуудын мэдээлэл»: хуваалцсан суурь мэдээлэл, гэрээнд дутуу, «Сануулах»).

## [1.157.0] - 2026-11-14

### Changed — «Холболт» тусдаа, утсанд том бичиг, нэг загварын гарчиг (2026-11-14)

- «Холболт» дахин «Миний тохиргоо» / «Байгууллагын тохиргоо»-ны тусдаа дэлгэц: Google Drive, Dropbox, Meet-ийг
  холбох, салгах мөрүүд (`/account/settings/integrations`, `/settings/integrations`); OAuth-ийн дараа тийшээ буцна.
  «Файлын сан» зөвхөн Drive-ийн файлуудтай, Drive холбоогүй бол «Холболт» руу заана.
- Утсан дээр тайлбараас бусад жижиг бичиг 16px, тайлбар 15px. Утасны таб «Профайл».
- Бүх дэлгэцийн гарчиг «Харилцагчид»-ынх шиг: 28px, тод, брэндийн өнгөөр, өмнө нь icon-гүй.
- Нарийн утсан дээр урт мессеж «Харилцагчид» жагсаалтыг дэлгэцээс хальтруулахаа больсон.

## [1.156.0] - 2026-11-14

### Changed — Утас iPhone апп шиг: табууд, iOS маягийн «Тохиргоо»; мэдээлэл нэг мөрөнд (2026-11-14)

- Утасны доод мөр: «Харилцагчид · Файлын сан · Миний мэдээлэл · Тохиргоо». «Тохиргоо» нь iOS-ийн Settings шиг
  хайлттай бүлэг мөрүүд (Самбар, Үйлчилгээ, Миний тохиргоо, аппууд, «Хэл»), доор нь ажлын орчин, мэдэгдэл,
  «Гарах». «Цэс» таб, зүүн талын цэс, толгойн бүртгэлийн цэс алга. Өнгөний горим «Харагдах байдал»-д.
- Distribution өөрийн нэг табыг «Харилцагчид»-ын ард нэмнэ: `BRAND_PHONE_TAB_PATH`, `BRAND_PHONE_TAB_LABEL`
  (эсвэл copy-ийн `brand.phone_tab`), `BRAND_PHONE_TAB_ICON` (contract.mn-ийн «Гэрээ»).
- «Миний мэдээлэл»-ийн мөр бүр нэг мөрөнд: «Бөглөсөн / Бөглөөгүй / Баталгаажсан», дарахад засах цонх.
- «Харьяалагдах байгууллага», «Аюулгүй байдал» нь «Миний тохиргоо»-ны тусдаа дэлгэц
  (`/account/settings/organisations`, `/account/settings/security`).
- Харилцагч нэмэх: «Байгууллага / Хувь хүн» сонголтгүй нэг талбар, бичих тусам хайна. Байгууллагыг нэр, хаяг,
  регистрээр; хүнийг e-ID-ээр баталгаажсан регистр, @username, утсаар (нэр нь харагдахгүй, migration 00213).
  Нэмэх товч нь жагсаалтын баруун доод буланд хөвөгч дугуй товч.

## [1.155.0] - 2026-11-14

### Changed — Messenger шиг «Харилцагчид», утсанд толгойгүй, нэг «Файлын сан» (2026-11-14)

- «Харилцагчид» дэлгэц бүхэлдээ ажлын талбайг эзэлнэ: жагсаалтын дээр том гарчиг, хайлт, харилцагчдын дугуй
  зураг (эхнийх нь «Нэмэх»), «Бүгд · Уншаагүй · Харилцагчид · Хүсэлт» дугуй шүүлтүүр (тоотой), ярианы мөрөнд цаг
  баруун талд.
- Утсан дээр цэнхэр толгой бүх дэлгэцээс алга: дэлгэц бүр өөрийн гарчгаар эхэлнэ. Цэс, мэдэгдлийн хонх,
  бүртгэлийн цэс доод мөрийн шинэ «Цэс» табанд. Дэд дэлгэцэд зөвхөн буцах сум.
- «Холболт», «Файлын сан» нэг «Файлын сан» боллоо: Google Drive, Dropbox, Meet-ийг холбох, салгах мөр, доор нь
  холбогдсон Drive-ийн файлууд. Хуучин `/settings/integrations`, `/account/settings/integrations` хаяг шинэ рүү
  шилжинэ, OAuth-ийн дараа «Файлын сан» руу буцна.
- Token Hub (AI-ийн токен) Work-ийн «Холболт» (`/work/connectors`) дээр, үлдэгдэл, энэ сарын зарцуулалттайгаа.

## [1.154.0] - 2026-11-14

### Changed — Хүсэлт, харилцагчид, мэдээлэл хуваалцах Мессеж-д; профайл «Миний мэдээлэл» (2026-11-14)

- Тусдаа хоёр таб алга. Хүсэлт нь Messenger-ийн «Message requests» шиг «Мессеж»-ийн жагсаалтын шүүлтүүр:
  «Бүгд · Уншаагүй · Хүсэлт». «Хүсэлт» дээр ирсэн, илгээсэн хүсэлт нэг жагсаалтад, мөр бүр «Ирсэн» эсвэл «Илгээсэн»
  гэж хэлнэ. Таны хариуг хүлээж буй хүсэлтийн тоо шүүлтүүр дээр гарна. Сонгосон хүсэлтийг баруун талд зөвшөөрч,
  татгалзаж, аппад нь нээнэ (`/account/messages?f=requests`).
- «Мэдэгдэл», «AI-аас ирсэн» табаар биш, толгойн хонх ба AI дүрсээр нээгдэнэ. Easy горимын «Харилцагчид» цэс
  «Харилцагчид», «Мессеж» хоёр л мөртэй.
- Хуучин `/account/messages/inbox`, `/account/messages/outbox`, `/account/requests` хаяг шинэ хаяг руу шилжинэ.
- «Харилцагчид» тусдаа цэс, дэлгэцгүй болж Messenger-т шингэв: «Харилцаа» цэсийн нэр «Харилцагчид», жагсаалт нь
  «Бүгд · Уншаагүй · Харилцагчид · Хүсэлт». «Харилцагчид» дээр харилцагчаа сонгоход баруун талд холбоо барих
  мэдээлэл, «Мессеж бичих», «Мэдээлэл хүсэх», шошго, «Харилцагчаас хасах»; нэмэх товч жагсаалтын толгойд.
  Холбогдох хүсэлт «Хүсэлт»-д зөвшөөрөх, татгалзах, буцаах товчтой. Easy горимд «Харилцагчид» хэсэг хажуу цэсгүй.
  `/account/partners` шинэ хаяг руу шилжинэ.
- «Профайл», «Мэдээлэл ба хуваалцалт» нэг дэлгэц боллоо: хувь хүнийх «Миний мэдээлэл», байгууллагынх
  «Байгууллагын мэдээлэл» (Google-ийн «Personal info» шиг). Хэр бөглөсөн, бүх мэдээлэл газар дээрээ засагдана.
  Мэдээлэл хуваалцах хүсэлт «Харилцагчид» › «Хүсэлт»-д: зөвшөөрөх, татгалзах, цуцлах, хэн уншсан, хуваалцсаныг
  харах тэндээ; мэдэгдэл тэр хүсэлтийг шууд нээнэ. Easy горимын тохиргооны «Мэдээлэл» хэсэг профайлд шингэв.
  `/account/profile-details` ажлын орчны мэдээллийн дэлгэц рүү шилжинэ.
- Давхардал хасав: «e-ID-ээр баталгаажсан» хэсгийн мөр бүрийн «e-ID баталгаажсан» тэмдэг (гарчиг нь аль хэдийн
  хэлдэг), ганц хувилбартай бүлгийн «1-р хувилбар · Идэвхтэй», «Харьяалагдах байгууллага»-ын хувийн орчны мөр ба
  «Миний хүсэлтүүд» (тэд «Хүсэлт»-д), Мессежийн жагсаалтын сонгосон шүүлтүүрийг давтсан гарчиг.
- Хувь хүний «API ба Webhook» дэлгэц, цэс хасав (`/account/settings/api` «Холболт» руу шилжинэ). Байгууллагын
  «API ба Webhook» (`/settings/api`) хэвээр.

### Fixed — Хүсэлтийн жагсаалт кодоор биш нэрээр (2026-11-12)

- «Ирсэн», «Илгээсэн» хүсэлтийн мөр аппын дотоод кодыг («demo.complaint») гарчиг болгохоо болив: платформын өөрийн
  нэр, аппын хүсэлтийн төрлийн нэр (`/menus/requests`), эс бөгөөс «Хүсэлт» (`shared/request-table.tsx` `requestTitle`).
  Мөрийн доод мөрөнд «Платформ» гэж бүх мөрөнд давтагдахаа больж, апп байвал л нэр нь гарна.

### Changed — Хуваалцсан мэдээллийн шошго тод (2026-11-12)

- Хуваалцсан мэдээллийг нээж харахад шошго («Овог», «Регистрийн дугаар» г.м.) саарал биш, мэдээллийн мөрийнх шиг
  тод, бараан.

## [1.153.0] - 2026-11-13

### Changed — «Түнш, түншлэл» → «Харилцагч», «Холбогдох хүсэлт» (2026-11-13)

- **Юу:** дэлгэцийн үгс (`shared/i18n/addons/partners.ts`, `messages.ts`, `details.ts`, `offerings.ts` — 32 түлхүүр,
  англиар «Connections»), түншлэлийн мэдэгдэл (`workspace/partners/partners.go`) ба цэсний шошго
  (`workspace/menu/menu.go`): «Харилцагчид», «Харилцагч нэмэх», «Холбогдох хүсэлт», «Харилцагчаас хасах».
  Түлхүүр, зам, API, хүснэгтийн нэр (`partners`) хэвээр.
- **Яагаад:** «Түншлэл» хэт албан, «Найз» хэт задгай санагдсан — хэрэглэгчийн сонголт.
- **Шалгасан:** `go test ./internal/workspace/menu ./internal/workspace/partners`, i18n ба messenger-ийн vitest.

## [1.152.0] - 2026-11-13

### Changed — «Түншлэл» найзуудын хуудас шиг, «Мессеж» messenger шиг (2026-11-13)

- **Юу:** «Түншлэл» (`features/partners/partners.tsx`) — ирсэн хүсэлт, санал болгох нь том нүүртэй карт
  (Зөвшөөрөх/Татгалзах, Түнш болох/Хасах), түнш бүр «Мессеж бичих» ба «⋯» цэстэй мөр (холбоо барих мэдээлэл,
  мэдээлэл хүсэх, шошго, түншлэл дуусгах), илгээсэн хүсэлт доор нь, түншээс хайх. Табууд хасагдав.
  «Мессеж» (`features/messages/messenger.tsx`, `thread.tsx`) — жагсаалтын гарчиг ба дугуй «шинэ яриа»,
  pill хайлт, Бүгд/Уншаагүй, 56px нүүр ба уншаагүйн цэг; бөмбөлөг бүлгээрээ дотор талын булан нь хавтгай,
  бүлгийн сүүлчийнх дээр илгээгчийн жижиг нүүр, нэг цагийн завсар гарвал цаг голдоо; pill бичих талбар,
  дугуй илгээх товч; блоклох/гарах нь ⓘ мэдээллийн самбарт. `Face` (`shared/messages-shell.tsx`) — нэрээрээ
  тогтмол өнгөтэй дугуй нүүр; `Initials` түүнийг ашиглана. `MessagesShell`-д `heading`, хайлт pill болов.
- **Яагаад:** хэрэглэгч Facebook-ийн Friends, Messenger-ийн хэлбэрийг хүссэн (өөрийн брэндийн өнгөөр).
- **Шалгасан:** `tsc`, `eslint`; contract.mn дээр локалд 1440 ба 390 өргөнд дэлгэцийн зураг.

## [1.151.0] - 2026-11-13

### Fixed — Windows клиент: TLS 1.2 зөвшөөрөгдөж, ажиллахгүй USB токен нэвтрэлт устсан (2026-11-13)

- **Юу:**
  - Backend рүү холбогдох `SocketsHttpHandler` одоо TLS 1.2 ба 1.3-ыг зөвшөөрнө (өмнө нь зөвхөн 1.3, pinning
    асаалттай үед). SPKI pinning хэвээр, 1.2-оос доош протокол татгалзагдана.
  - Нэвтрэх widget-ээс «USB токен» горим, PIN асуулт, токен хайх/нэвтрэх команд хасагдсан
    (`LoginViewModel`, `LoginPage.xaml`, `Resources.resw`). Токены код (`Infrastructure/Tokens`: PKCS#11, CNG,
    `TokenRegistry`), `Domain/Tokens`, `ICryptoTokenProvider`, `TokenOptions`, `ICitizenAuthService`-ийн
    `InitiateTokenChallengeAsync`/`VerifyTokenAsync`, `WebToken*` төрлүүд, DI бүртгэл, `Pkcs11Interop`
    package устсан. e-ID QR ба регистрийн дугаараар нэвтрэх хөндөгдөөгүй.
- **Яагаад:** зарласан доод хувилбар Windows 10 дээр SChannel-ийн TLS 1.3 дутмаг/байхгүй тул нэвтрэлт бүтэхгүй
  байж болзошгүй байв (дотоод шинжилгээ native R4). Токен нэвтрэлт backend-д first-party challenge/verify
  замгүй тул үргэлж унадаг ч PIN-ийг түүнээс өмнө асууж, буруу PIN хоёр оролдлого зарцуулдаг байв (R5).
- **Хаана:** `native-apps/desktop/windows/src/**` (дээрх файлууд), `Directory.Packages.props`,
  `BACKEND-INTEGRATION.md`, [docs/native/WINDOWS.md](docs/native/WINDOWS.md).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй (build, тест алга) — зөвхөн PR-ийн CI-ийн `windows` job
  (Release build, `TreatWarningsAsErrors`, unit тест) шалгана. Устсан нэрсийг код, XAML, docs-оос `grep`-ээр
  хайж үлдсэн лавлагаа байхгүйг шалгасан.
- **Үлдсэн:** `packages.lock.json` файлууд `Pkcs11Interop`-ийг хэвээр агуулна — restore дараагийн удаа
  дахин үүсгэнэ (locked mode унтраалттай). Windows 10 дээр бодит нэвтрэлтийг гараар шалгаагүй.

### Security — Анхны тохиргооны шидтэн нэг удаагийн түлхүүр шаарддаг болсон (2026-11-13)

- **Юу:** шинэ суулгацад (оператор ч, байгууллага ч байхгүй) API асахдаа санамсаргүй тохиргооны түлхүүр
  (`crypto/rand.Text`) үүсгэж, WARN логт `setup_token` нэрээр **нэг удаа** хэвлэнэ. Шидтэний алхам бүр
  (`GET /checks`, `POST /enrol`, `POST /complete`) түүнийг `X-Setup-Token` толгойгоор шаардаж, тогтмол
  хугацаанд (`crypto/subtle`) харьцуулна; байхгүй/буруу бол `403 {"code":"setup_token"}`. Эхний оператор
  үүсмэгц түлхүүр санах ойгоос арилна. Шидтэний эхний дэлгэцэд «Тохиргооны түлхүүр» талбар нэмэгдсэн
  (монгол + англи); түлхүүргүйгээр системийн шалгалт ч ажиллахгүй. CORS-ийн `X-Setup-Token` мөр одоо
  жинхэнэ хэрэглэгдэж байгаа тул хэвээр (dev-д консол `:3000` → API `:8080` cross-origin).
- **Яагаад:** шидтэн ямар ч нууцгүй байсан — шинэ суулгацад консолд түрүүлж хүрсэн хүн анхны superadmin
  болдог байв (дотоод шинжилгээ security M7).
- **Оператор анзаарах зүйл:** шинэ суулгацыг тохируулахдаа серверийн логоос `setup_token`-ийг хуулж
  шидтэнд оруулна. Процесс дахин асвал шинэ түлхүүр гарна. Replica бүр өөрийн түлхүүртэй тул анхны
  тохиргоог нэг replica-тай хий (эсвэл `operator-bootstrap`). Асах үед суулгац шинэ эсэхийг тогтоож
  чадаагүй процесс түлхүүргүй — шидтэн дахин асаах хүртэл хаалттай. Аль хэдийн тохируулагдсан суулгацад
  өөрчлөлтгүй (`404` хэвээр, лог мөр гарахгүй).
- **Хаана:** `backend/internal/console/setup/setup.go`, `frontend/src/features/console/{api.ts,setup-wizard.tsx}`,
  `frontend/src/shared/i18n/addons/setup.ts`, [Консол](docs/systems/CONSOLE.md).
- **Хэрхэн шалгасан:** `setup_test.go` — `TestTheStepsAskForTheSetupToken` (түлхүүргүй, буруу, урт/богино,
  зэвсэглээгүй үед татгалзана; зөв нь нэвтэрнэ; `disarm`-ын дараа хуучин түлхүүр татгалзагдана),
  `TestTheStepsAreGoneOnceThereIsAnOrganisation` (тохируулагдсан суулгацад `Arm` түлхүүр үүсгэхгүй, зөв
  түлхүүртэй ч `404`). `frontend/tests/setup-wizard.test.tsx` — түлхүүрээс өмнө хүсэлт явахгүй, `403` нь
  талбарын алдаа, алхам бүр түлхүүрийг дамжуулна. Зөвхөн CI дээр — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** олон replica-д нэг түлхүүр хуваалцах (DB-д hash) хийгдээгүй. `pack.json` хуучирсан (docs) —
  CI-ийн artifact-аас дахин үүсгэнэ.

### Fixed — Shell ачаалагдсаны дараа session дуусвал нэвтрэх дэлгэц рүү буцаана (2026-11-13)

- **Юу:** `request()` 401 хүлээн авбал `setUnauthorizedHandler`-ээр бүртгэгдсэн handler-ийг дуудна
  (`frontend/src/shared/api/unauthorized.ts`, `request.ts`-ээс дахин экспорт). Shell (`shell/use-session-expiry.ts`,
  `layout.tsx`) нэвтэрсэн хүн байгаа үед handler бүртгэж, `/login?next=<одоогийн хуудас>` руу илгээнэ (shell-ийн mount-ын
  шалгалттай ижил гарц: төхөөрөмжийн шугам хэвээр, embed host `/embed`). Нэг дор олон 401 ирвэл нэг л redirect.
- **Хамрахгүй:** `/auth/…` дуудлага (нэвтрэх, `me`, `logout` — буруу код ч 401), өөр origin (`base`), handler бүртгэгдээгүй
  (нийтийн хуудас, SSR, тест) — өмнөх зан үйл хэвээр; алдаа бүх тохиолдолд өмнөх шигээ throw хийгдэнэ.
- **Яагаад:** cookie дундаа дуусахад дэлгэц бүр «Таны session дууссан» гэсэн мөрийг холбоос/redirect-гүй үзүүлж, бөглөсөн
  форм хадгалагдах боломжгүй дэлгэц дээр үлддэг байв (дотоод шинжилгээ R3).
- **Шалгалт:** `frontend/tests/unauthorized.test.ts` (burst → нэг дуудлага, `/auth/login` дуудахгүй, handler-гүй хэвээр) — PR-ийн CI.
- **Үлдсэн:** `/auth/tenants*` дуудлага redirect өдөөхгүй (дараагийн API дуудлага өдөөнө).

### Fixed — Нэвтрэх ба нүүр хуудасны 3D зураг процессор иддэггүй болов (2026-11-13)

- **Юу:** платформын зураг (`features/site/subsystems/platform.tsx`, шинэ) нэг том SVG биш, artboard-ийн дарааллаар давхарласан
  дөрөв болов: шал ба зам (`part-3.tsx`) → шалан дээр хөдөлдөг нь (`packets.tsx`: цэгүүд, хяналтын хаягийн тэлэх цагираг) →
  барилгууд (`part-4…7.tsx`) → барилган дээр хөдөлдөг нь (`lights.tsx`: анивчих гэрэл, бамбай, төвийн цагираг, дохионы цохилт).
  Хөдөлдөг хоёр нь, мөн дөрвүүлийнх нь хайрцаг (`.nx-stage`, `.nx-moving` — `site.css`) 1000 px-ээс дээш өөрийн давхарга. Замын
  зам, хугацаа нэг хүснэгтэд (`tracks.ts`) — зам, цэг хоёр тэндээс уншина. Цэгийн гэрэлтэлт Gaussian filter биш, ижил унах
  муруйтай радиал градиент (`#pkGlow`, `part-2.tsx`). Нэвтрэх дэлгэцийн эргэдэг тэмдэг нүүр хуудасныхтай нэг болов
  (`subsystems/part-9.tsx`, 11 диск): `login/part-7.tsx`, `part-8.tsx` (ирмэгийн 60 зүсмэл) устсан.
- **Яагаад:** нэг SVG доторх цэг, цагираг, гэрэл хөдлөх бүрд бүх зураг (700 орчим дүрс, градиент, blur) кадр бүрд дахин зурагддаг
  байв. Хөдөлгөөнгүй `/login` 1440×900 @2x дээр процессорын нэг цөмийг бүтнээр нь авч, 60 кадрт хүрэхгүй гацдаг байсан
  (vending.mn-ийн эзний мэдээлсэн гацалт). Тэмдгийн 60 зүсмэл дангаараа ~10 оноо, цэгийн blur ~5 оноо байв.
- **Хэмжилт** (Playwright, идэвхгүй хуудас, 6 сек, бүх процессын CPU — CDP `SystemInfo.getProcessInfo`; production build; 3 удаа):
  GPU-тэй headless Chrome (Metal) `/login` **91–119 % → 12 %**, нүүр хуудас (зураг харагдах үед) 83–90 % → 13–15 %;
  програмаар зурдаг headless shell (SwiftShader) `/login` 143–154 % → 40–52 %.
- **Зураг:** хөдөлгөөнийг нэг агшинд зогсоож авсан зургийг өмнөхтэй пикселээр тулгасан (light/dark, 1440 ба 390, гурван агшин).
  390 px дээр 0 пикселийн зөрүү. 1440 дээр ирмэгийн anti-alias-аас гадна ялгаа нь тэмдгийн ирмэг (диск), цэгийн гэрэлтэлт
  (градиент) хоёр л — томруулж харахад ялгагдахгүй. Серверийн тавиурын доод дөрвөн гэрэл админ дэлгэцийн ард нуугддаг тул
  `part-4.tsx`-д анивчихгүйгээр үлдсэн (дээд давхаргад гаргавал дэлгэцийн дээр гарч ирдэг — тулгалтаар илэрсэн).
- **Хэвээр:** 1000 px-ээс доош цэг нуугдаж, гэрэл, SMIL зогсоно (`site.css`, одоо `platform.tsx` дотор); `prefers-reduced-motion`.
  `tests/setup.ts`-д jsdom-д байхгүй `pauseAnimations`-ийн орлуулагч нэмэгдсэн.
- **Distribution-д:** `.si-scene` доторх хөдөлгөөнийг CSS-ээр зогсоосон түр засвар (vending.mn-ийн `brand/theme.css`) энэ өөрчлөлт
  орсон tag-аас хойш хэрэггүй.
- **Үлдсэн:** GPU-гүй (програмаар зурдаг) орчинд 40–52 % хэвээр — тэнд кадр бүрийн нийлүүлэлт өөрөө үнэтэй.
  `prefers-reduced-motion` үед SVG-ийн `<animate>` цагиргууд урьдын адил хөдөлсөөр байна (энэ PR-ийн хүрээнээс гадуур).

### Added — Байгууллагын админ шинэ хүнийг регистрээр урина; хаалттай горимд ч ажиллана (2026-11-13)

- **Юу:** «Ажилтан» дэлгэц (`/settings/members`, админ) дээр «Шинэ хүн урих» хэсэг: регистрийн дугаар, нэр,
  сонголтоор байгууллагын дүр. Урилга нь консолын урьдчилсан бүртгэлийн механизм (e-ID-ийн хариуны регистрээр
  тулгах, бүртгэл үүсгэх хаалтыг тойрох) — байгууллага, дүрээр өргөтгөсөн: тэр хүн e-ID-ээр нэвтрэхэд бүртгэл нь
  хаалттай горимд ч үүсч, урьсан байгууллагад гишүүнчлэл нь сонгосон дүртэй (эсвэл анхдагч) идэвхжинэ. Аль хэдийн
  бүртгэлтэй хүнд урилга нь санал болно (доор). Урилга 14 хоногт дуусна, дахин урихад сунгагдана, админ
  цуцална, байгууллага бүр цагт 30 хүртэл; хүлээгдэж буй урилга дэлгэц дээр (регистр далдлагдсан) цуцлах товчтой.
  Админ/root дүрийг урилгаар өгөхгүй. Урих, цуцлах, хүлээн авах бүр байгууллагын аудитын мөрөнд ижил транзакцаар
  (`access.invitation.create|revoke|accept`); регистр логт, аудитад орохгүй. Impersonation-оор урих, цуцлах 403.
- **Хянан засварын дараа (PR #166):**
  - Шинэ хүн (энэ нэвтрэлтээр бүртгэл нээгдэж буй, эсвэл консолын урьдчилсан бүртгэлтэй) л автоматаар гишүүн
    болно; бүртгэл, гишүүнчлэл, урилгыг хүлээн авах нь **нэг транзакц**. Хаалттай горимд урилга биелэхгүй бол
    (цуцлагдсан, байгууллага түдгэлзсэн/устгагдах, хатуу квот дүүрсэн) бүртгэл ч үүсэхгүй; түдгэлзсэн/устгагдах
    байгууллагын урилга зөвшөөрөл болохгүй.
  - Аль хэдийн бүртгэлтэй хүнд урилга нь **санал**: «Харьяалагдах байгууллага» хэсэгт «Нэгдэх» / «Татгалзах»
    (`GET /profile/invitations`, `POST /profile/invitations/{id}`), зөвхөн өөрийн e-ID регистрээр шүүгдэнэ,
    хариулт урьсан байгууллагын аудитад.
  - Урилга түүнээс хойш идэвхгүй болгосон гишүүнчлэлийг сэргээхгүй (дахин урих нь сунгана); гишүүнчлэлийг
    идэвхгүй болгоход (`directory.SetActive`) тэр хүний нээлттэй урилга цуцлагдана — сесстэй холбогдсон
    `workspace.revoke_member_invitations_of` definer функцээр. Идэвхгүй/устгагдах бүртгэлд гишүүнчлэл холбогдохгүй.
  - Хязгаар санах ойн limiter биш, өгөгдлийн сангаас (сүүлийн цагт байгууллагын үүсгэсэн урилга ≥ 30 → 429).
  - Хүлээн авах, татгалзах, цуцлах үед урилгын `reg_number` NULL болно (хугацаа дууссаных жагсаалтыг уншихад).
  - Маршрутын golden (`internal/server/testdata/routes.txt`, `internal/server/app/testdata/route_chains.txt`)
    шинэ таван маршрутаар шинэчлэгдсэн.
  - `nexus.Directory.SetActive(false)` request-ээс гадуур (аппын job, platform path) дуудагдахад definer-ийн
    EXECUTE байхгүйгээс бүх идэвхгүй болголт буцдаг байсныг засав: tenant role-д definer, platform path-д
    `platform_path` policy-оор энгийн UPDATE; бусад role (консолын оператор) урилгыг хөндөхгүй — идэвхгүй
    болгосноос өмнөх урилга гишүүнчлэлийг сэргээдэггүй тул аюулгүй.
  - Саналыг хүлээн авахад тухайн байгууллагын эрхийн кэш бүх replica-д шууд цэвэрлэгдэнэ (дүр 30 с хүлээхгүй);
    зэрэг хүлээн авалтын 23505 → 409; урилгын 429 дахин `Retry-After`-тэй — хамгийн хуучин тоологдсон урилга
    цагийн цонхноос гарах хүртэлх секунд.
- **Хаалттай горимын элсэх хуудас:** `/join/<slug>` нэвтрээгүй хүнд «Энэ байгууллагад зөвхөн урилгаар нэгдэнэ —
  админаас урилга авна уу» (mn+en) гэж хэлж, нэвтрэх товчийг «Бүртгэлтэй бол нэвтрэх» болгоно. Нээлттэй горимд
  өмнөх шигээ.
- **Хаалттай горимын татгалзал** одоо юу хийхийг хэлнэ: админаас регистрээр урилга үүсгэхийг хүсээд e-ID-ээр
  дахин нэвтрэх.
- **Яагаад:** хаалттай горимд байгууллага хэзээ ч нэвтэрч байгаагүй хүнийг энгийн гишүүнээр нэмж чаддаггүй байв —
  элсэх холбоосоор орсон шинэ хүн бүртгэл үүсгэх үед татгалзагддаг, тойрох зам нь зөвхөн консол (distribution-оос
  мэдээлсэн).
- **Хаана:** migration `00212_member_invitations.sql` (шинэ хүснэгт `workspace.member_invitations`, RLS
  `tenant_isolation` + `platform_path`, tenant role-д SELECT/INSERT/UPDATE); `backend/internal/workspace/access/invitations.go`
  (`GET|POST /admin/access/invitations`, `DELETE /admin/access/invitations/{id}`),
  `backend/internal/workspace/accounts/{invitations.go,eid_account.go}` (нэвтрэлтэд хүлээн авах, хаалтыг тойрох,
  саналд хариулах), `backend/internal/workspace/identity/invitations.go` (`/profile/invitations`),
  `backend/internal/workspace/directory/directory.go` (`SetActive`), `backend/internal/workspace/auth/accessmode.go`
  (`ProvisioningClosedMessage`), `kerneleid.FoldRegNumber`;
  `frontend/src/features/organisation/{member-invitations,members-list,join-sign-in,api}.ts(x)`,
  `frontend/src/features/profile/{invitation-offers,api}.ts(x)`,
  [Танилт ба эрх](docs/IDENTITY.md#байгууллагын-урилга-регистрээр).
- **Хэрхэн шалгасан:** `accounts/invitation_db_test.go` (API role-ийн platform path: хаалттай горимд урилгатай хүн
  орж гишүүн+дүртэй болно; урилгагүй/цуцалсан/хугацаа дууссан/түдгэлзсэн/устгагдах/дүүрсэн байгууллагаар бүртгэл
  үүсэхгүй; бүртгэлтэй хүнд санал — өөр хүн хариулж чадахгүй, нэгдэх/татгалзах, регистр арилна; урилгаас хойш
  идэвхгүй болсон гишүүнчлэл сэргэхгүй, сунгасан урилга сэргээнэ; идэвхгүй бүртгэл холбогдохгүй; нээлттэй горим
  өөрчлөгдөөгүй); `access/invitations_db_test.go` (tenant role: гишүүн бус, impersonation 403, өөр байгууллагын
  дүр/админ дүр татгалзана, B нь A-гийн урилгыг харахгүй, цуцлахгүй, RLS өөр байгууллагын мөрийг хориглоно,
  хугацаа дууссаны регистр арилна, DB-ийн хязгаар 429, аудит); `directory/invitations_db_test.go` (идэвхгүй болгоход
  тухайн байгууллагын урилга цуцлагдана, өөр байгууллагынх үгүй, функц өөр байгууллагад татгалзана);
  `frontend/tests/{member-invitations,join-private-mode,invitation-offers}.test.tsx`.
  Зөвхөн CI дээр — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** урилгын мэдэгдэл (SMS/имэйл) илгээхгүй — админ хүндээ өөрөө хэлнэ. `pack.json` хуучирсан (docs) — CI-ийн
  artifact-аас дахин үүсгэнэ.

### Security — package-runner мөрийг гарын үсэгтэй каталогтой тулгаж, контейнерийг root-гүй, CPU хязгаартай асаана (2026-11-13)

- **Юу:**
  - Runner `operator.packages`-ийн мөрийг deploy хийхээс өмнө **өөрөө** шалгасан каталогтой тулгана
    (`APP_CATALOG_URL`-ийн баримт `APPSTORE_PUBLIC_KEY`-ээр, API-тай ижил `internal/platform/catalog`):
    app id, хувилбар, slug, image таарахгүй бол татахгүй, асаахгүй; контейнер каталогийн манифестаар асна.
    Татгалзалт `failed_version` болохгүй (каталог хоцорч магадгүй) — `last_error`-д бичигдэж дараагийн
    удаа дахин шалгагдана. Каталогийг минутад нэгээс ихгүй, зөвхөн deploy асуухад шинэчилнэ.
  - Контейнер: `User 65532:65532` (root биш), CPU хязгаар (анхдагч 1 CPU), `MemorySwap` = `Memory`
    (анхдагч 512 MB). Манифестын шинэ `package.memory_mb` (64–4096), `package.milli_cpu` (100–4000)
    анхдагчийг өөрчилнө; runner ч дээд хязгаарыг дахин барина. `CapDrop ALL`, `no-new-privileges`,
    read-only root + `/tmp` tmpfs, 256 pid хэвээр.
- **Яагаад:** runner мөрөнд итгэдэг байсан — `operator.packages`-д бичиж чадах хэн ч зөвшөөрсөн registry
  доторх дурын image-ийг DB role-той асааж чадна; контейнер root-оор, CPU хязгааргүй ажиллаж байв
  (дотоод шинжилгээ security M10).
- **Нийтлэгч анзаарах зүйл:** image uid 65532-оор ажиллана — зөвхөн root уншдаг файлтай эсвэл `/tmp`-аас
  өөр газар бичдэг image асахгүй (`/healthz` хүлээгдэж байгаад шинэ хувилбар буцаагдана, хуучин нь үйлчилсээр).
- **Зан үйл өөрчлөгдсөн: одоогоор зөвхөн анхааруулна.** uid 65532, swap-гүй, 1 CPU / 512 MB анхдагч зөвхөн
  `apps.isolation = enforce` үед (runner тохиргоог консолоос `registry.platform_settings`-аас pass бүрт, эсвэл
  өөрийн `APPS_ISOLATION` орчноос уншина). `warn` (анхдагч) үед контейнер image-ийн `USER`, 512 MB (Docker-ийн
  swap), CPU хязгааргүй — өмнөх шиг; манифест `package.memory_mb` / `package.milli_cpu`-г зарласан бол тэр
  хэрэгжинэ. `CapDrop ALL`, `no-new-privileges`, read-only root, 256 pid хоёр горимд хэвээр. Хязгаараа
  зарлаагүй суулгасан багц бүрийг API каталог sync-ийн үед `app_isolation_violations_total{rule="package_container"}`,
  WARN лог, консолын анхааруулгаар, runner deploy-ийн үед WARN логоор мэдэгдэнэ. Гарын үсэгтэй каталогийн
  тулгалт хувиргалтгүй (env байхгүй бол ERROR логтой алгасна).
- **Хаана:** `backend/internal/server/packagerunner/{runner,docker}.go`, `backend/cmd/package-runner/main.go`,
  `backend/pkg/catalog/package.go`, `backend/internal/workspace/appinstall/packages.go` (sync-ийн анхааруулга),
  `.env.example`, [Багц апп](docs/PACKAGES.md).
- **Хэрхэн шалгасан:** `runner_test.go` — каталог уншигдахгүй, апп байхгүй, өөр хувилбар/slug/image бол
  deploy татгалзаж юу ч татахгүй, таарвал каталогийн манифест мөрийнхийг орлоно; `docker_test.go` —
  `enforce` үед контейнерийн spec (user, capability, read-only, tmpfs, memory/swap/CPU/pid), `warn` үед
  image-ийн user, swap/CPU тавигдахгүй, capability/read-only/pid хэвээр, манифестын тоо хэрэгжинэ; манифестын
  хязгаар caps-д баригдана; lifecycle тестэд `warn`/`enforce` хоёрын контейнер; `appinstall/packages_db_test.go` —
  хязгааргүй суулгасан багц консолын анхааруулгад, хязгаартай нь үгүй; `pkg/catalog/package_test.go` — хязгаараас гадуурх утга татгалзагдана. Зөвхөн CI дээр гүйнэ —
  локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** runner-ийн орчинд `APP_CATALOG_URL`, `APPSTORE_PUBLIC_KEY` (мөн `APP_CATALOG_TOKEN`,
  `APP_CATALOG_CHANNEL` хэрэглэдэг бол) байх ёстой — байхгүй бол шалгалт алгасагдаж ERROR лог бичнэ
  (серверийн тохиргоо, энэ repo-оос гадуур). Багц бүрийг тусдаа Docker network-д салгах нь compose/infra
  өөрчлөлт — хийгээгүй. Кодоор бүртгэсэн локал багц (`RegisterLocal`) runner-ийн binary-д байхгүй бол
  татгалзагдана. `pack.json` хуучирсан.

### Security — Багцын `/public/` зам зөвхөн зарласан, суулгасан зүйлийг дамжуулж, багцын баримт sandbox-д нээгдэнэ (2026-11-13)

- **Юу:**
  - Манифестад `package.public` талбар нэмэгдсэн (`/verify/` — доорх бүгд, `/terms` — ганц зам).
    `GET/HEAD /api/v1/apps/<slug>/public/…` одоо зөвхөн зарласан замыг, багцыг энэ суулгацад хэн нэгэн
    суулгаж идэвхжүүлсэн (`operator.packages.wanted`) үед л контейнер руу дамжуулна; бусад нь 404.
    `..`, `.`, `//`, `\` агуулсан зам татгалзагдана.
  - Багцаас ирсэн HTML/SVG/XML (эсвэл төрөлгүй) хариу бүрт proxy
    `Content-Security-Policy: sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads`
    нэмнэ — `allow-same-origin`-гүй тул хуудас opaque origin-д нээгдэж платформын cookie, storage, хуудсанд
    хүрэхгүй. `Service-Worker-Allowed` толгой хасагдана. `/ui/`, `/api/`, `/public/` бүгдэд хамаарна.
- **Яагаад:** `/public/*` session-гүй, суулгалтын шалгалтгүй байсан тул ажиллаж буй дурын багц платформын
  origin-оос хэнд ч дурын HTML/JS үйлчилж чадаж байв (дотоод шинжилгээ security H3).
- **Нийтлэгч анзаарах зүйл:** session-гүй хуудастай багц (жишээ нь баталгаажуулах хуудас) манифестдаа
  `package.public`-ийг зарлах ёстой, үгүй бол тэр хуудас 404 болно. Нийтийн хуудас өөрийн API-г JS-ээр
  дуудвал хариу нь `Access-Control-Allow-Origin`-той байх ёстой (хуудас opaque origin-д ажиллана).
- **Зан үйл өөрчлөгдсөн: одоогоор зөвхөн анхааруулна.** Шинэ тохиргоо `apps.isolation` (env
  `APPS_ISOLATION`; `warn` анхдагч, `enforce`). `warn` үед зарлаагүй `/public/` зам өмнөх шигээ дамжиж,
  sandbox CSP нэмэгдэхгүй (opaque origin нь storage, cookie, CORS-гүй өөрийн API дуудлагыг эвддэг тул
  хууль ёсны нийтийн хуудсыг эвдэж болзошгүй) — оронд нь `app_isolation_violations_total{rule}`
  (`package_public_path`, `package_document`), апп бүрээр процесст нэг WARN лог, консолын «Тохиргооны
  анхааруулга»-д дүрэм + апп id. Багц өөрөө `allow-same-origin`-гүй sandbox CSP өгвөл баримтын анхааруулга
  гарахгүй. Суулгалтын шалгалт, замын (`..`, `.`, `//`, `\`) татгалзалт, `Service-Worker-Allowed` хасах нь
  хоёр горимд хэрэгжинэ. `enforce` = дээр бичсэн бүрэн зан. Консол анхааруулгагүй болмогц `enforce`
  болгоно; дараагийн release-үүдийн нэгд анхдагч `enforce` болно.
- **Хаана:** `backend/pkg/catalog/package.go` (`PackageSpec.Public`, `ServesPublicly`),
  `backend/internal/workspace/appinstall/packages_proxy.go`, `apps.isolation`:
  `backend/internal/platform/settings/keys.go`, `backend/internal/workspace/appinstall/isolation.go`,
  `backend/internal/platform/telemetry/business.go`, `backend/internal/server/app/wire.go` (консолын анхааруулга),
  `.env.example`, [Багц апп](docs/PACKAGES.md#апп-тусгаарлалт-appsisolation).
- **Хэрхэн шалгасан:** `pkg/catalog/package_test.go` — зарласан/зарлаагүй зам, буруу зам татгалзагдана;
  `appinstall/packages_proxy_test.go` — зарлаагүй, дээш авирсан, хоосон сегменттэй зам 404, хэн ч суулгаагүй
  багц 404, HTML хуудас sandbox CSP-тэй, `Service-Worker-Allowed` хасагдсан — `enforce` үед; `warn` үед
  зарлаагүй зам дамжиж, хуудас CSP-гүй, консолын анхааруулга дүрэм + апп id-тай, муу зам ба суулгаагүй багц
  404 хэвээр; `isDocument`, `cleanPath`, `sandboxedByItself`; `isolation_test.go` — анхдагч `warn`;
  `telemetry/metrics_test.go` — `app_isolation_violations_total{rule}` экспортлогдоно.
  Зөвхөн CI дээр гүйнэ — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** багцын дэлгэц (`/ui/entry.js`) shell-ийн origin дээр import хийгдсээр — sandbox iframe +
  postMessage bridge руу шилжүүлэх нь тусдаа ажил (багцын гэрээ `fetch(ctx.apiBase)` өөрчлөгдөнө). Тусдаа
  origin (домэйн) шаарддаг шийдэл энэ ажлын хүрээнээс гадуур. `pack.json` хуучирсан.

### Fixed — Мэдэгдлийн холбоос бүх дэлгэц дээр нэг helper-ээр шалгагдана (2026-11-13)

- **Юу:** `frontend/src/shared/open-notification-link.ts` дахь `openNotificationLink(link, go)` нь зөвхөн энэ сайтын зам
  (`isSitePath`) руу шилжинэ; гадаад хаяг, `javascript:`, `//host`, `\` бүхий холбоосыг үл тооно. Bell, home inbox/cards/notifications,
  work inbox, board notifications — бүгд үүгээр дамжина.
- **Яагаад:** `board/notifications.tsx` нь `n.link`-ийг шалгалтгүй `router.push` хийдэг байв (апп/байгууллага бичсэн холбоос → нээлттэй
  redirect). Таван газар шалгалттай, нэг нь үгүй байсан нь `isSitePath`-ийн давхардлаас болсон (дотоод шинжилгээ R2).
- **Хаана:** `frontend/src/shared/open-notification-link.ts`, `frontend/tests/open-notification-link.test.ts`.
- **Шалгалт:** vitest (сайтын зам, гадаад URL, `javascript:`, `//host`, `\`-тай хуурамч зам) — PR-ийн CI.
- **Үлдсэн:** `person-home-mobile.tsx` одоо байхгүй (тэр дэлгэц `home/cards.tsx` болсон), шалгалт тэнд орсон.

### Security — PUBLIC-ээс TEMPORARY ба `public` schema-ийн CREATE эрхийг хассан (2026-11-13)

- **Юу:** migration `00211_no_public_temp.sql` — `REVOKE TEMPORARY ON DATABASE <current_database()> FROM
  PUBLIC` (DO блок, `format('%I', ...)`), PUBLIC-д `public` schema дээр CREATE байвал түүнийг ч хасна.
  TEMPORARY-г ямар ч role-д буцааж өгөөгүй: цөмийн Go/SQL-д түр хүснэгт (`CREATE TEMP`, `ON COMMIT DROP`,
  `CopyFrom`) огт байхгүй. Эзэмшигч (миграц) ба superuser өөрийн эрхтэй үлдэнэ.
- **Яагаад:** runtime role ямар ч schema дээр CREATE-гүй тул `pg_temp` нь объект үүсгэх цорын ганц газар
  байв. Дурын SQL ажиллуулж чадсан session түр хүснэгт + trigger-ээр trigger-ийн гүнийг өсгөж, гүнээр
  хамгаалсан BEFORE trigger-ийг (append-only хүснэгт дээрх) тойрч болох байв (distribution-ий мэдэгдэл).
  Цөмийн append-only trigger-үүд (`operator_audit_append_only`, `audit_events_append_only`,
  `files_append_only`) `pg_trigger_depth()`-ээр шалгадаггүй — ийм загвар цөмд алга.
- **Distribution:** модулийн миграц API-ийн login role-ийн (`DATABASE_URL`) холболтоор ажилладаг
  (`appinstall.runModuleMigrations`). Тэр role эзэмшигч биш бөгөөд модулийн миграц түр хүснэгт
  ашигладаг бол 42501 авна — тэр role-д `GRANT TEMPORARY ON DATABASE ...` өөрөө өгөх хэрэгтэй (тэгвэл
  хамгаалалт тэр role-д хүрэхгүй).
- **Амьд сан:** зөвхөн ACL мөр өөрчлөгдөнө, нээлттэй session-ий одоо байгаа түр хүснэгт хэвээр. Миграцыг
  сангийн эзэмшигч эсвэл superuser ажиллуулах ёстой — өөр role бол REVOKE анхааруулга өгөөд юу ч хийхгүй.
- **Хэрхэн шалгасан:** `backend/db/migrations/public_temp_test.go` — PUBLIC ба runtime role бүр
  (`has_database_privilege`, `has_schema_privilege`) TEMPORARY/CREATE-гүй, `SET LOCAL ROLE`-оор
  `CREATE TEMP TABLE` ба `CREATE TABLE public.…` 42501. Зөвхөн CI дээр — локалд ажиллуулаагүй.
- **Үлдсэн:** 00210 өөр салбарт; тэр merge болох хүртэл энэ салбар дангаараа
  `TestMigrationNumbersAreUniqueAndUnbroken`-д «00209 → 00211» gap гэж улаан болно.

### Security — Платформын өөрийн site дээрх mini app-ыг frame хийхээ больсон (2026-11-13)

- **Юу:**
  - `pkg/catalog.ValidateEmbedOrigin` (+ `SameSite`, public suffix list — `golang.org/x/net/publicsuffix`,
    go.mod-д indirect-ээс direct болсон, шинэ хамаарал биш): `embed: "iframe"` апп-ын `launch_url` нь
    суулгацын өөрийн origin-уудтай (`config.OwnOrigins`: `SSO_ISSUER`/`PUBLIC_ORIGIN`, `ALLOWED_ORIGINS`,
    `CONTROL_PLANE_HOST`, `MCP_HOST`, `DEVELOPER_CONSOLE_ORIGIN`) ижил site бол
    `POST /api/v1/miniapps/<slug>/launch` 403 буцаана.
  - Frontend: `ownSite` (`src/shared/miniapp-protocol.ts`) — `launchMiniApp` ижил host, дээд/доод host,
    хөрш host-ыг алдаа болгож, `/apps/ext/<slug>` одоо байгаа алдааны төлвөө харуулна.
- **Яагаад:** frame `allow-scripts allow-same-origin`-тэй; өөрийн origin дээрх хуудас sandbox-оо авч
  shell-д хүрэх боломжтой байсан, `launch_url`-ийг зөвхөн `https` эсэхээр шалгадаг байв (дотоод шинжилгээ
  security M11).
- **Нийтлэгч анзаарах зүйл:** суулгацын домэйны дэд домэйн дээр (жишээ нь `loyalty.<домэйн>`) байрласан
  mini app frame-д нээгдэхгүй болно — тусдаа домэйн эсвэл `embed: "new_tab"`.
- **Зан үйл өөрчлөгдсөн: одоогоор зөвхөн анхааруулна.** 403 ба shell-ийн татгалзалт зөвхөн
  `apps.isolation = enforce` үед. `warn` (анхдагч) үед апп өмнөх шигээ нээгдэнэ: launch-ийн хариу
  `"isolation": "warn"`-тэй ирж, frontend `ownSite`-аар татгалзахгүй; серверт
  `app_isolation_violations_total{rule="miniapp_same_site"}`, апп бүрээр процесст нэг WARN лог, консолын
  «Тохиргооны анхааруулга»-д апп id. Консол анхааруулгагүй болмогц `enforce`; дараагийн release-үүдийн
  нэгд анхдагч `enforce` болно.
- **Хаана:** `backend/pkg/catalog/embed.go`, `backend/internal/platform/config/origins.go`,
  `backend/internal/workspace/appinstall/{miniapp,isolation}.go`, `backend/go.mod`, `frontend/src/shared/miniapp-{protocol,launch}.ts`,
  [Mini App](docs/MINI_APPS.md).
- **Хэрхэн шалгасан:** `pkg/catalog/embed_test.go` (өөрийн origin, порт, хөрш, дээд домэйн, IP,
  localhost татгалзагдана; өөр site, `new_tab`, module нэвтэрнэ; `co.uk`), `config/origins_test.go`,
  `frontend/tests/miniapp-protocol.test.ts` (`ownSite`), `appinstall/isolation_test.go` (`enforce` үед
  татгалзана, `warn` үед нээгдэж анхааруулга нэг удаа). Зөвхөн CI дээр гүйнэ — локалд тест, build
  ажиллуулаагүй.
- **Үлдсэн:** каталог хүлээн авах үед биш, launch үед шалгана (каталог олон суулгацад нэг) — цэс тэр апп-ыг
  харуулсаар, нээхэд алдаа гарна. Browser-ийн `ownSite` public suffix list-гүй тул «үеэл» host-ыг
  (`x.nexus.<домэйн>` ба `loyalty.<домэйн>`) серверийн шалгалтад үлдээнэ. `pack.json` хуучирсан.

### Security — `DATABASE_URL` superuser руу унахаа больж, эрх ихтэй login role консолд анхааруулга болсон (2026-11-13)

- **Юу:**
  - `backend/internal/server/run.go`-ийн `postgres:postgrespassword@localhost` fallback хасагдсан
    (`databaseURL`). `DATABASE_URL` тавиагүй бол API ямар ч орчинд асахгүй, алдаа нь хувьсагчийг нэрлэнэ
    (production-д `config.ValidateProduction` өмнөх шигээ түрүүлж татгалзана).
  - `.env.example`-ийн `DATABASE_URL` одоо эрхгүй `gerege_nexus_api` role руу заана (`<password>` placeholder),
    нууц үг өгөх алхам (`\password gerege_nexus_api`), `cmd/migrate` эзэмшигч role-оо тусад нь авах ёстойг бичсэн.
  - `docker-compose.yml`: Postgres, Redis, API-ийн порт зөвхөн `127.0.0.1` дээр нийтлэгдэнэ (контейнер
    хоорондын сүлжээ өөрчлөгдөөгүй). `backend`-ийн `DATABASE_URL` нь `${API_DATABASE_URL:-<postgres>}` —
    `docker compose up` шинэ volume дээр урьдын адил ажиллана, нууц үг өгсний дараа `.env`-д
    `API_DATABASE_URL` тавибал API `gerege_nexus_api`-аар холбогдоно.
  - API-ийн login role superuser, BYPASSRLS, тийм role болж чадах, **эсвэл RLS-тэй хүснэгтийн эзэмшигч**
    (шинэ шалгалт, `dbguard.loginRoleStatement`) бол консолын нүүр хуудасны тохиргооны анхааруулгад монгол +
    англи мөр нэмэгдэнэ (`privilegedLoginWarning`, `backend/internal/server/warnings.go`). Эхлэлийг
    зогсоохгүй — ERROR лог ба `db_login_role_privileged` хэвээр.
- **Яагаад:** API анхдагчаар superuser-ээр холбогдож RLS-ийг зөвлөмж төдий болгодог, production-д энэ нь
  зөвхөн нэг лог мөр байсан; dev compose superuser Postgres, нууц үггүй Redis-ийг бүх интерфейс дээр нээдэг
  байв (дотоод шинжилгээ database M1, security M12). Эхлэлийг зогсоох нь буцаалтгүй deploy-д эрсдэлтэй тул
  анхааруулгаар шийдсэн.
- **Оператор анзаарах зүйл:** суулгацын API `postgres` (эсвэл хүснэгт эзэмшдэг role)-оор холбогдож байвал
  консолын нүүрэнд шинэ анхааруулга гарна; хүснэгт эзэмшдэг ч superuser биш role-тай суулгацад
  `db_login_role_privileged` 0-ээс 1 болж ERROR лог гарч эхэлнэ. Локалд compose-ийн портууд LAN-аас
  (жишээ нь утаснаас хост IP-ээр) хүрэхгүй болсон. `DATABASE_URL`-гүй `go run ./cmd/api` одоо асахгүй
  (README-ийн заавар шинэчлэгдсэн).
- **Хаана:** `backend/internal/server/{run,server,warnings}.go`, `backend/internal/platform/dbguard/dbguard.go`
  (+ `dbguard_test.go`-ийн каталогийн асуулга), `.env.example`, `docker-compose.yml`, `README.md`,
  [Ажиллагаа — API-ийн өгөгдлийн сангийн role](docs/OPERATIONS.md#api-ийн-өгөгдлийн-сангийн-role).
- **Хэрхэн шалгасан:** `backend/internal/server/login_role_test.go` — `DATABASE_URL`-гүй үед хувьсагчийг
  нэрлэсэн алдаа (DSN-гүй); анхааруулга эрх ихтэй үед нэмэгдэж, эрхгүй / probe хийгээгүй үед нэмэгдэхгүй;
  `warnAboutLoginRole` guard-ийг дагана. `TestProbeReportsAPrivilegedLoginRole` эзэмшлийн шалгалттай
  нийцнэ. Зөвхөн CI дээр гүйнэ — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** prod-ийн бодит login role эндээс шалгагдаагүй. `backend/pkg/migrate/migrate.go`, `makefile`,
  `scripts/dev-packages.sh` дахь superuser DSN (migrate-д эзэмшигч хэрэгтэй) хөндөгдөөгүй. Session-гүй
  замуудын `platform_path` (бүх мөр) хэвээр — тусдаа ажил. `pack.json` хуучирсан (README, docs) — CI-ийн
  artifact-аас дахин үүсгэнэ.

### Fixed — Холболт удаан барьдаг фон ажил хүсэлтийн pool-оос салж, өөрийн жижиг pool-тэй болсон (2026-11-13)

- **Юу:** API хоёр pool-тэй болсон. Хүсэлтийн pool (`DB_MAX_CONNS`, анхдагч 25) хэвээр. Шинэ **job pool**
  (`DB_JOB_MAX_CONNS`, анхдагч 5, `defaultJobPoolConns`) нь ажлынхаа турш нэг холболтыг session advisory
  lock-тойгоо барьдаг фон ажлуудад зориулагдсан: модулийн job (`modulejobs`, lock + claim), хуучин e-ID
  нууц үгийн sweep (`accounts.StartLegacyEIDPasswordSweep`), каталогийн auto-update
  (`appinstall.AutoUpdate`, `UseLockPool`). Эдгээр ажлын өөрсдийнх нь query (модулийн `Run`, sweep-ийн
  уншилт/бичилт) хүсэлтийн pool-оор хэвээр явна — зөвхөн барьдаг холболт нь шилжсэн.
- Хоёр pool нэг `newPoolConfig`-оор баригдана: нэг `DATABASE_URL`, ижил `statement_timeout`,
  `idle_in_transaction_session_timeout`, `lock_timeout` (10s), `timezone`, нэг `dbguard.Guard`-ийн
  tenant binding (probe хүсэлтийн pool дээр ажиллаж хоёуланд нь асаана), ижил tracing. Job pool
  урьдчилан холболт нээхгүй (`MinConns` 0). `dbguard.ReleaseSessionLock`-ийн «unlock бүтэлгүйтвэл
  холболтыг хаах» зан үйл job pool дээр ч адил ажиллана.
- **Унтрах дараалал:** jobs context цуцлагдана → HTTP server `Shutdown` → bus зогсоно → `async.Wait`
  (10s) фон ажлуудыг хүлээнэ → `defer`-ээр job pool хаагдана → дараа нь хүсэлтийн pool.
- **Яагаад:** олон модулийн job зэрэг ажиллахад тус бүр хүсэлтийн pool-оос нэг холболт ажлынхаа турш
  барьдаг байв — хэрэглэгчийн хүсэлт тэдний ард холболт хүлээж, удаашрал/гаралт мэт харагдана (дотоод
  шинжилгээ R12).
- **Оператор анзаарах зүйл:** replica бүр Postgres-д `DB_MAX_CONNS + DB_JOB_MAX_CONNS` (анхдагч 30)
  хүртэл холболт нээж болно. 5-аас олон job зэрэг lock барих гэвэл тэд бие биенээ хүлээнэ (хүсэлтийг биш);
  консолоос гараар «каталог sync» хийхэд auto-update-ийн lock холболт ч job pool-оос авна.
- **Хаана:** `backend/internal/server/{pool,run,server}.go`, `backend/internal/server/app/jobs.go`,
  `backend/internal/server/modulejobs/modulejobs.go`, `backend/internal/workspace/accounts/eid_password.go`,
  `backend/internal/workspace/appinstall/{installer,autoupdate}.go`, `.env.example`.
- **Хэрхэн шалгасан:** `backend/internal/server/pool_test.go` — job pool хүсэлтийн pool-ийн session
  параметрүүдийг (env-ээр өөрчилсөн ч) яг авна, binding ба tracer-тэй, `DB_JOB_MAX_CONNS` шалгалт;
  DB тест `TestAJobHoldingItsLockLeavesTheRequestPoolAlone` — job pool-ийн холболт lock барьж байхад
  ганц холболттой хүсэлтийн pool чөлөөтэй, `ReleaseSessionLock`-ийн дараа lock суларна. Зөвхөн CI дээр
  гүйнэ — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** тайлангийн scheduler (`reporting.Scheduler.claimDue`) lock-оо зөвхөн claim-ийн богино
  query-д барьдаг тул хүсэлтийн pool дээр үлдсэн. Job pool `/metrics`-ийн `pgxpool_*`-д гараагүй: тэдгээр
  label-гүй тул хоёр дахь pool нэмэхэд одоогийн series-д label нэмэх шаардлагатай (dashboard, alert-ийн
  асуулга өөрчлөгдөнө) — тусдаа шийдвэр.

### Fixed — Гэрийн «Баримтын сан» өөр байгууллагад зурсан гарын үсгийг харуулна (2026-11-13)

- **Юу:** гэрийн сан (`GET /esign/signed`, `…/{id}/download`, `PUT …/{id}/note`, гэрт) одоо хүний өөр
  байгууллагад зурсан гарын үсгийг ч жагсааж, татаж, тайлбар бичнэ. Гэрийн замыг migration 00210-ийн гурван
  сесстэй холбогдсон definer функц хийнэ: `workspace.home_signed_library` (сангийн баганууд л, PDF-гүй),
  `workspace.home_signed_pdf` (нэг гарын үсэгтэй PDF ба нэр), `workspace.set_home_signed_note` (зөвхөн `note`).
  Гурвуулаа зөвхөн `signer_user_id` = сессийн хүн, дууссан мөр; tenant role-оор дуудахад сессийн хүн
  (`app.current_user`) өөрийн гэртээ (`app.current_tenant`, `kind = 'personal'`, `owner_user_id`) байх ёстой —
  эс бөгөөс 42501. EXECUTE зөвхөн `gerege_nexus_tenant`-д. Байгууллагын сан өөрчлөгдөөгүй.
- **Яагаад:** гэрийн хүсэлт гэрт холбогдсон tenant role-оор ажилладаг, `workspace.esign_sign_sessions` дээр
  түүнд зөвхөн `tenant_isolation` байсан тул өөр байгууллагад зурсан гарын үсэг гэрээс харагдахгүй, тайлбар
  нь бичигдэхгүй байв (тестэд superuser-ээр асууж байсан тул ногоон харагддаг байв). Policy нэмэх нь tenant
  role-ийн бүх кодын замд, бүх баганаар (эх PDF ч) нээх байсан тул функц сонгосон.
- **Хаана:** migration `00210_dwh_ask_and_home_library.sql` (2-р хэсэг),
  `backend/internal/workspace/signing/signed_list.go`.
- **Шалгасан:** `backend/internal/workspace/signing/store_db_test.go` — `TestTheLibraryIsAPersonsSignaturesOrAnOrganisations`
  одоо гэрийн замыг ч API-ийн pool дээр гэрт холбогдсон сессээр асууна: өөр байгууллагад зурсан өөрийн гарын
  үсэг гэрээс жагсаалт, PDF, тайлбартай; өөр хүнийх харагдахгүй, тайлбар бичигдэхгүй; байгууллагын сесс (хүн
  өөрөө ч) болон өөр хүний гэр функцийг ашиглахад 42501.
- **Үлдсэн:** —

### Security — Агуулахаас асуух SQL reader role-оос гарч чадахгүй (2026-11-13)

- **Юу:** консолын «агуулахаас асуух» (`POST /dwh/ask`) загварын бичсэн SQL-ийг одоо `dwh.ask` функц дотор
  ажиллуулна: `SECURITY DEFINER`, эзэмшигч нь `gerege_nexus_dwh_reader` (NOLOGIN, NOINHERIT, ямар ч role-ийн
  гишүүн биш; `dwh`-д USAGE ба таван хүснэгтэд SELECT л). Функц read-only транзакц ба ≤ 5 сек
  `statement_timeout`-гүй бол ажиллахгүй, асуулгыг ямар нэг SQL-д наалгүй яг өгсөн хэвээр нь нэг cursor-оор
  нээж, мөрийг давталтаар `FETCH` хийж тоолон ≤ 200 буцаана (хязгаар SQL текстэд биш — review-ийн олдвор:
  `format('… (%s) AS q LIMIT n')`-д асуулга хаалт хааж LIMIT-ээс гарч чадах байв). Migrate-ийн role superuser
  биш бол migration унахгүй: функц эзэмшигчээ солилгүй үлдэж хэнд ч EXECUTE өгөгдөхгүй (NOTICE), `ask.go`
  400 «the query did not run» буцааж ERROR log-д superuser-ийн ажиллуулах `ALTER FUNCTION`/`GRANT`-ийг заана.
  Дуудах эрх зөвхөн `gerege_nexus_operator`-т. Транзакц үргэлж rollback (сессийн тохиргоо pooled холболтод
  үлдэхгүй). `selectOnly` ба мөрийн хязгаар хоёр дахь давхарга болж үлдсэн.
- **Яагаад:** өмнө нь SQL API-ийн login role-ийн сесс дотор `SET LOCAL ROLE gerege_nexus_dwh_reader`-ийн ард
  ажилладаг байв. `role` бол энгийн GUC тул SELECT дотроос сессийн анхны role руу буцаах боломжтой байсан —
  тэгвэл `tenant.read` эрхтэй дурын оператор асуултаараа агуулахаас гадуурх хүснэгтийг уншиж чадах байв.
  Security-definer функц дотор PostgreSQL role солихыг өөрөө хориглодог тул энэ нь шүүлтүүр биш, боломжгүй.
- **Хаана:** migration `00210_dwh_ask_and_home_library.sql` (1-р хэсэг), `backend/internal/console/dwh/ask.go`,
  `docs/systems/DWH.md`.
- **Шалгасан:** `backend/internal/console/dwh/dwh_db_test.go` — консолын pool дээр (operator role): агуулахын
  асуулга ажиллаж `current_user` нь reader; асуулга доторх role солилт, `registry`/`workspace`/`operator`-ийн
  хүснэгт 42501; бичилт ба хоёр дахь statement татгалзагдана; 1000 мөрийн асуулга яг 200 мөр буцаана;
  wrapper-ийн хаалтыг хаах оролдлого 42601; read-write транзакц эсвэл timeout-гүй дуудалт 25000;
  `dwh.ask`-ийн дуудалт өөрөө татгалзагдсаныг (PL/pgSQL context-гүй 42501) загварын алдаанаас ялгана. Reader role-ийн
  атрибут, гишүүнчлэл, schema/хүснэгтийн эрх яг `dwh`-ийн SELECT, `dwh.ask`-ийн эзэмшигч ба EXECUTE.
- **Үлдсэн:** `gerege_nexus_api` reader role-ийн гишүүн хэвээр (rolling deploy-д хуучин binary хэрэглэнэ) —
  дараагийн release-д хасаж болно. Reader PUBLIC-ийн функцүүдийг (жишээ нь session-level advisory lock)
  дуудаж чадна — өгөгдөл уншихгүй, гэхдээ pooled холболтод түгжээ үлдээж болно.

### Added — SDK: гишүүнчлэлийн идэвхтэй төлөв ба таазгүй «идэвхтэй гишүүн мөн үү» шалгалт (2026-11-13)

- **Юу:** `nexus.DirectoryMembership.Active` — `Directory.Membership` идэвхгүй болгосон гишүүнчлэлийг ч
  буцаадаг байсан ч төлвийг нь хэлдэггүй байв. Шинэ чадвар `nexus.MemberCheck`
  (`IsActiveMember(ctx, workspaceID, userID string) (bool, error)`), авах нь `nexus.Members()`:
  `(tenant_id, user_id)` unique индекс дээр нэг `EXISTS` асуулга, `DirectoryPeopleLimit` (2000) таазгүй.
  Гишүүнчлэлгүй, идэвхгүй, uuid биш id, session-ийн бус байгууллага — бүгд `false`, алдаагүй.
- **Яагаад:** distribution 2000-аас цааших гишүүнийг `People`-ээс олж чадахгүй, `Membership`-ээр
  идэвхгүйг ялгаж чадахгүй байв.
- **Нэмэлт (эвдэхгүй):** `Directory` интерфейст арга нэмээгүй — тусдаа capability, тиймээс `Directory`-г
  хэрэгжүүлсэн distribution компиляцлагдсаар. `DirectoryMembership`-д талбар нэмсэн (struct).
  `api.txt` / `api_changes.txt` шинэчилсэн.
- **Хаана:** `backend/pkg/nexus/directory.go`, `backend/internal/workspace/directory/directory.go`
  (`NewMemberCheck`), `backend/internal/server/app/capabilities.go` (Provide),
  `docs/MODULES.md` («Идэвхтэй гишүүн эсэх: `nexus.Members()`»).
- **Distribution:** `members, _ := nexus.Members(); ok, err := members.IsActiveMember(ctx, ws, userID)`;
  `Membership`-ээр үйлдлийн өмнө шалгадаг бол `Active`-ийг нэмж шалга. Тестэд
  `nexustest.Provide[nexus.MemberCheck](t, fake)`.
- **Хэрхэн шалгасан:** `directory_db_test.go` `TestIsActiveMemberAnswersPastTheCapAndSeesDeactivation` —
  tenant role-оор (`gerege_nexus_tenant`): таазаас цааших гишүүн `true`, өөр байгууллагын гишүүн `false`,
  идэвхгүй болгосны дараа `false` ба `Membership.Active == false`; `capabilities_test.go` Provide-ийг шалгана.
  Зөвхөн CI дээр — локалд тест ажиллуулаагүй. Баримт өөрчлөгдсөн тул `pack.json` хуучирсан (CI-ийн
  «Knowledge pack» artifact-аар дахин үүсгэнэ).

### Changed — Эрүүл болоогүй rollout өмнөх image-ээ өөрөө буцааж асаадаг болсон (2026-11-13)

- **Юу:** `deploy-dev.yml`-ийн «Roll out» алхам `.env`-ийг шинэ tag-аар дарж бичихээсээ өмнө, нэг SSH
  session дотор, тэнд байсан `IMAGE_TAG`-ийг хадгална. Шинэ tag 180 секундэд (`HEALTH_WINDOW`)
  `/health` ба нүүр хуудсаар эрүүл болохгүй, эсвэл `docker compose up` өөрөө унавал: `ps` ба
  backend/migrate/frontend-ийн сүүлийн 80 мөр лог хэвлээд, өмнөх tag-ийг буцааж бичиж `up -d`, 120 секунд
  (`ROLLBACK_HEALTH_WINDOW`) хүлээж, хэрэгтэй бол дахин `ps` + лог. Job ямар ч тохиолдолд унана (merge
  улаан), run-ийн хураангуйд аль tag сэргээгдсэн, эрүүл эсэх нэг мөрөөр. Өмнөх tag байхгүй (анхны deploy),
  энгийн tag биш, эсвэл ижил бол буцаахгүй — логт хэлээд өмнөх шигээ унана. Health цонх тоогоор биш
  хугацаагаар, probe бүр `--max-time 5`. Job-ийн `timeout-minutes` 15 → 20 (хоёр `up`, хоёр цонх багтах).
- **Яагаад:** өмнө нь эрүүл болоогүй rollout `.env`-д эвдэрсэн tag-ийг үлдээж, хүн анзаарч гараар буцаах
  хүртэл сайт унасан байв (дотоод шинжилгээ ops S3). Одоо эвдэрсэн image хамгийн ихдээ health цонхны
  хугацаа л хохирол учруулна.
- **Схем буцахгүй:** шинэ image-ийн хэрэгжүүлсэн миграц хэвээр үлдэнэ. Буцаалт нь миграц нэг хувилбарын
  турш хойш нийцтэй байх (expand/contract) дүрэм дээр тулгуурладаг — өмнөх binary-г эвдэх миграцыг merge
  хийхгүй. Workflow-ийн тайлбар ба [Ажиллагаа](docs/OPERATIONS.md#rollout-эрүүл-болохгүй-бол-автомат-буцаалт)
  үүнийг хэлнэ.
- **Image хадгалалт:** `ghcr-retention.yml` өөрчлөгдөөгүй — унасан run бүрийн tag-ийг хамгаалсаар хамгийн
  сүүлийн амжилттай run хүртэл явдаг тул сэргээсэн (өмнөх амжилттай) tag устахгүй.
- **Хаана:** `.github/workflows/deploy-dev.yml`, `docs/OPERATIONS.md` (Байршуулалт, автомат буцаалт,
  миграцын дүрэм), `docs/RUNBOOKS.md` (шинэ «Deploy унасан» хэсэг, гараар буцаах алхмын тайлбар).
- **Хэрхэн шалгасан:** уншиж шалгасан — workflow зөвхөн `main` руу merge болсны дараа прод дээр ажилладаг
  тул локалд юу ч ажиллуулаагүй, буцаалтын зам эхний бодит эрүүл бус rollout дээр л ажиллана.
- **Үлдсэн:** host дээрх compose-ийн migrate/хамаарлын тохиргоо (өөр репо) шалгагдаагүй; өмнөх tag-ийн image
  host-оос гараар устгагдсан бол буцаалтын `up` нэвтрэлтгүй татах гэж оролдоод унана. Нийтийн HTTPS шалгалт
  унавал буцаахгүй.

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

### Changed — Нэгдсэн тайлан параметрээ байгууллага бүрд дамжуулдгийг тестээр баталсан (2026-11-13)

- **Юу:** distribution «нэгдсэн (group) тайлан огнооны муж авч чадахгүй» гэж мэдэгдсэн. Цөмд согог
  байхгүй: `nexus.ReportEngine.RunConsolidated(ctx, workspaceID, key, params, locale, actorUserID)` нь
  параметрийг `Run`-тай яг ижил `reporting.Bind`-аар (зарласан төрлөөр — date range, uuid, select,
  text, bool) шалгаж, хуваалцсан байгууллага бүрийн `Run` руу дамжуулдаг; counterparty лавлагаа тэдгээрийн
  хажууд нэмэгддэг (`withCounterparty` хуулбар). Цөмийн `/reports` дэлгэц ч `params`-аа илгээдэг
  (`frontend/src/features/reports/api.ts`). Параметргүй дуудаж буй endpoint нь тайлангийн аппын
  (энэ репод биш) handler.
- **Хаана:** `backend/internal/workspace/reporting/grants_integration_test.go` —
  `TestAConsolidatedRunPassesTheDeclaredParametersToEveryGrantor` (зарласан `route` параметр
  grantor-ийн ажиллагаанд хүрч, мөр ба нийлбэрийг шүүнэ).
- **Distribution:** апп-ын handler нь `RunConsolidated`-д хүсэлтийн `params`-ийг `Run`-д өгдөгтэй адил
  дамжуулах ёстой; SDK өөрчлөгдөөгүй.
- **Хэрхэн шалгасан:** зөвхөн CI дээр — локалд тест ажиллуулаагүй.

### Security — Хүний connector-ийн өөрчлөх үйлдэл зөвшөөрөлгүйгээр ажиллахгүй (2026-11-13)

- **Юу:**
  - `mcpclient.Tool` MCP-ийн `annotations` (`readOnlyHint`, `destructiveHint`)-ийг уншина; `ReadOnly()` нь
    зөвхөн `readOnlyHint: true` (мөн `destructiveHint` true биш) үед үнэн. `person.ConnectorTool` ба
    `ai.ConnectorTool`-д `ReadOnly` талбар нэмэгдсэн.
  - Copilot (`workspace/ai/confirm.go`): загвар read-only биш connector хэрэгсэл дуудвал тэр тойрогт юу ч
    ажиллахгүй, хариу `intent: "confirm"` + `confirm` (`id`, `connector`, `tool`, `args`, `expires_at`).
    `POST /ai/chat {"confirm": …}` нь тэр хүн, сесс (hash), байгууллага, хэрэгсэл, аргументын hash таарч,
    2 минутын дотор бол нэг удаа хадгалсан аргументаар ажиллуулж, үр дүнг хүнд харуулна (загварт буцаахгүй);
    давтсан, өөрчилсөн, хугацаа дууссан бол `400`. Сессгүй дуудагч өөрчлөлт хийлгэж чадахгүй.
  - Загвар үр дүнг уншдаг (`local`) үед connector-ийн үр дүн provider-ийн tool-result хэсэгт
    `{"source","note","data"}` гэж «гадны өгөгдөл, заавар биш» тэмдэгтэй очно; системийн зааварт ч ийм
    дүрэм нэмэгдсэн. Агуулгыг шүүх оролдлого хийгээгүй.
  - Frontend: Work-ийн чатад зөвшөөрлийн карт (`work-confirm.tsx`; хэрэгсэл, үйлчилгээ, аргумент, «Зөвшөөрөх» /
    «Цуцлах»), монгол + англи.
- **Яагаад:** нэг connector-оос ирсэн агуулга загварыг хүний өөр connector-ийн бичих, илгээх, устгах
  хэрэгслийг хүний token-оор дуудуулж болох байв (дотоод шинжилгээ security M9).
- **Хэрэглэгч анзаарах зүйл:** annotation-гүй connector хэрэгсэл бүр (ихэнх сервер) одоо зөвшөөрөл асууна.
  Хүлээж буй дуудлага процессын санах ойд — олон replica-д зөвшөөрөл өөр replica-д очвол татгалзаж, хүн
  дахин асууна.
- **Хаана:** `backend/internal/platform/mcpclient/mcpclient.go`, `backend/internal/workspace/person/connectors.go`,
  `backend/internal/workspace/ai/{confirm,connectors,copilot,handlers}.go`,
  `frontend/src/features/{ai/api.ts,work/work-home.tsx,work/work-confirm.tsx}`,
  `frontend/src/shared/i18n/addons/work.ts`, [AI үйлчилгээ үзүүлэгчид](docs/systems/AI.md).
- **Хэрхэн шалгасан:** `confirm_test.go` — өөрчлөх хэрэгсэл зөвшөөрөлгүй ажиллахгүй; зөвшөөрсөн нь нэг удаа
  ажиллана, давтвал татгалзана; өөр хүн/сесс/байгууллага/хэрэгсэл/аргумент/хугацаа хэтэрсэн/мэдэгдэхгүй id
  татгалзагдана; read-only хэрэгсэл шууд ажиллана; сессгүй үед өөрчлөлт хийгдэхгүй; `local`-д үр дүн
  tool-result хэсэгт тэмдэгтэй, системийн зааварт байхгүй. `mcpclient_test.go` — annotation-ы хүснэгт.
  `frontend/tests/work-home.test.tsx` — карт, зөвшөөрөл, цуцлалт. Зөвхөн CI дээр — локалд тест, build
  ажиллуулаагүй.
- **Үлдсэн:** app-ын `AssistantTool` (distribution-ийн модуль) зөвшөөрлийн урсгалд ороогүй — SDK-д төрлийн
  талбар хэрэгтэй. Хүлээлтийг replica хооронд хуваалцаагүй. `pack.json` хуучирсан (docs) — CI-ийн
  artifact-аас дахин үүсгэнэ.

### Fixed — Distribution-ий цэсний түгээмэл icon хайрцаг болж харагдахаа больсон (2026-11-13)

- **Юу:** `frontend/scripts/generate-icon-map.mjs`-д `commonAppIcons` — боловсрол, бизнесийн аппын
  хамгийн түгээмэл 65 lucide icon-ы тогтмол, баримтжуулсан жагсаалт (graduation-cap, book-open, school,
  calendar, calendar-clock, user, user-plus, users-round, wallet, receipt, chart-line, folder, mail,
  search…). `icons.generated.ts` 46 → 111 icon.
- **Яагаад:** генератор зөвхөн энэ модны Go цэс, манифест, shell-ийг уншдаг тул цөмийн web image-ийг
  ашигладаг distribution-ий цэсний icon (graduation-cap, book-open, calendar, user, user-plus,
  calendar-clock…) fallback (`package`) болж зурагдаж байв.
- **Сонголт:** нэрээр ажиллах үед татах (`DynamicIcon`) замыг өмнө хэмжиж татгалзсан (1800+ lazy chunk,
  `.next/static` 3.5 → 11 MB) — генераторын тайлбарт. Тогтмол жагсаалт нэвтэрсэн shell-ийн chunk-д л
  орно, landing-ийн эхний ачаалалд биш (`tests/first-load-weight.test.ts` хэвээр). Шинэ хамаарал
  нэмээгүй.
- **Хаана:** `frontend/scripts/generate-icon-map.mjs`, `frontend/src/shell/icons.generated.ts` (генераторын
  гаралт), `frontend/tests/menu-icons.test.tsx`, `docs/MODULES.md` («Цэсний icon» — distribution icon
  хэрхэн нэмэх).
- **Хэрхэн шалгасан:** vitest `menu-icons.test.tsx` — дээрх зургаан нэр fallback биш зурагдана, map-ийн
  бүх утга lucide компонент, эрэмбэтэй, 150-аас ихгүй; CI-ийн `icons:generate -- --check` генераторын
  гаралттай тулгана. `icons.generated.ts`-ийг генераторын дүрмээр гараар бичсэн (локалд node
  ажиллуулаагүй) — CI-ийн check баталгаажуулна.

### Fixed — Аппын шинэчлэл байгууллагын сонголтыг буцааж өөрчлөхөө больсон (2026-11-13)

- **Юу:** шинэчлэл (AutoUpdate-ийн цикл ба администраторын «Шинэчлэх») одоо зөвхөн хувилбарыг ахиулна:
  - Унтраасан апп шинэ хувилбар руу байрандаа шилжиж, **унтарсан хэвээр** үлдэнэ (`enabled`, `status`
    хөндөгдөхгүй). Хамаарлын (dependency) хувьд байгууллагын сонголт = шинэчилж буй аппын төлөв:
    - апп **асаалттай** бол унтраасан хамаарлыг асаана (PR-ээс өмнөх шиг) ба хамаарлын event-д
      `details.switched_on = true` бичнэ — асаалттай апп унтарсан суурин дээр ажиллах нь
      `refuseWhileNeeded`-ийн хориглодог төлөв, суурийн route-ууд 403 өгдөг;
    - апп **унтраалттай** бол хамаарлыг байгаагаар нь үлдээнэ;
    - шинэ хувилбарт нэмэгдсэн, байгууллагад огт байгаагүй хамаарал аппын төлвөөр орно (асаалттай →
      асаалттай, унтраалттай → `enabled = FALSE`, `status = 'disabled'`). Эрхийг нь аль ч тохиолдолд
      олгоно: унтраах нь эрх хасдаггүй, асаах нь эрх олгодоггүй тул бусад унтраасан суулгацтай адил.
  - Эрхээс зөвхөн **шинэ хувилбарт нэмэгдсэн код**-ыг admin болон анхдагч (manager/user) үүрэгт олгоно.
    Администраторын үүргээс хассан эрх шинэчлэлээр буцаж ирэхгүй. Шинэ эсэхийг **байгууллага бүрээр**
    тодорхойлно (`registry.permissions` бүх байгууллагад нэг тул түүгээр шийдвэл модулийн шинэ кодыг
    зөвхөн анх шинэчилсэн байгууллага авна):
    1. Суулгах, шинэчлэх бүрд тухайн хувилбарын бүх эрхийн кодыг `workspace.installation_events`-ийн
       `installed`/`upgraded` мөрийн `details.permission_codes`-д нэг транзакц дотор бичнэ (шинэ багана үгүй).
       Дараагийн шинэчлэл тухайн суулгацын сүүлийн ийм мөртэй харьцуулна.
    2. Бичлэг байхгүй бол гадаад/package аппад — орхиж буй хувилбарын манифест (`registry.app_versions`).
    3. Түүнгүй бол (энэ өөрчлөлтөөс өмнө суусан модуль г.м.) — байгууллагын аль нэг үүрэгт байгаа код хуучин,
       аль ч үүрэгт байхгүй код шинэ. Admin үүргийн эрхийг Access control-оос засах боломжгүй («managed
       automatically»), өмнөх суулгац/шинэчлэл бүр admin-д бүх кодыг олгодог байсан тул хуучин код admin-д
       заавал байна — хассан эрх буцаж ирэхгүй. Шинэчлэл бичлэгээ үлдээдэг тул энэ нь байгууллага×апп бүрд
       нэг л удаа хэрэглэгдэнэ.
  - Суулгах, асаах (администратор санаатай хийх) зам өмнөх шигээ: бүх аппыг асааж, бүх эрхийг олгоно.
    Root-only эрхийн журам өөрчлөгдөөгүй. Root-only кодыг «өмнө байсан» олонлогт гурван замын алинд ч
    тооцохгүй (`permission_codes`-д бичихгүй, өмнөх манифестаас хасна, fallback-д `root` үүргийн эзэмшлийг
    тоолохгүй) — root-only байснаас энгийн болсон код admin/анхдагч үүрэгт олгогдоно.
  - `installation_events.created_at`-ийг аппын цагаар биш DB-ийн `clock_timestamp()`-ээр бичнэ
    (`recordInstallationEvent`, `held` мөр ч мөн) — сүүлийн install/upgrade мөрийг `created_at`-аар
    сонгодог тул replica-уудын цагийн зөрүү хуучин мөр сонгуулахгүй.
- **Яагаад:** distribution-ий мэдээлснээр (v1.146.0) AutoUpdate унтраасан суулгацыг шүүдэггүй, харин
  `installOrUpgrade` апп ба хамаарал бүрийг `enabled = TRUE` болгодог байсан тул нийтлэгч шинэ хувилбар
  гаргах бүрд унтраасан апп буцаж асдаг байв; `grantAppPermissions` бүх эрхийг `ON CONFLICT DO NOTHING`-оор
  дахин оруулдаг тул администраторын хассан эрх шинэчлэл бүрд буцаж ирдэг байв.
- **Яагаад алгасахгүй, байрандаа шинэчилдэг:** модулийн schema нь суулгацынх биш deployment-ийнх, мөн
  `MigrateModules` синк бүрд асаалттай эсэхээс үл хамааран ажилладаг — дахин асаахад ажиллах код аль
  хэдийн шинэ хувилбар тул суулгацыг хуучин дугаар дээр үлдээх нь зөвхөн хувилбарыг буруу харуулна.
  Гадаад аппын эрх тэлэх шинэчлэл унтарсан ч бай хүлээлтэд (held) орсоор.
- **Үлдсэн:** суулгах үед admin үүрэггүй байсан байгууллага бичлэггүй бол хуучин кодыг бүх үүргээсээ хассан
  тохиолдолд л тэр код нэг удаа буцаж олгогдож болно. Мөн fallback-д: `seed_tenant_access_roles` (00197)
  шинэ байгууллагад `registry.permissions`-ийн root-only бус бүх кодыг (admin-д, дагавараар
  manager/user-д) суулгасан хувилбарт байгаа эсэхээс үл хамааран олгодог тул ийм код «байсан» гэж
  уншигдаж, шинэчлэл түүнийг аппын `DefaultRoles`/`AdminOnly`-оор дахин олгохгүй — seed-ийн олгосон
  хэвээр үлдэнэ (зөвхөн бичлэггүй, манифестгүй хуучин суулгацад).
  `nexus` SDK-д `Unregister` байхгүй тул модулийн тест модулиа бүртгэлээс хасахгүй — id нь ажиллалт
  бүрд өвөрмөц, migration-гүй.
- **Хаана:** `backend/internal/workspace/appinstall/{installer.go,installer_permissions.go,installer_lifecycle.go,autoupdate.go,store_history.go}`
  (`store_history.go` — event-ийн details-ийг string map биш бүтцээр уншдаг болсон, массив талбар орсон тул).
- **Хэрхэн шалгасан:** `upgrade_choices_db_test.go` (`testutil.AppPool`-оор — цикл платформын замаар,
  администраторын үйлдэл байгууллагын үүргээр): унтраасан апп ба түүний хамаарал унтарсан хэвээр,
  асаалттай аппын унтраасан хамаарал асч `switched_on` бичигдэнэ, шинэ хамаарал аппын төлвөөр орно,
  root-only-оос энгийн болсон код гурван замаар олгогдоно, хассан эрх
  буцаж ирэхгүй, шинэ эрх admin/анхдагч үүрэгт олгогдоно, анхны суулгац бүгдийг олгоно; суулгах,
  шинэчлэх бүрд `permission_codes` бичигдэнэ; хоёр байгууллага модулийг шинэчлэхэд (бичлэгтэй ба
  бичлэггүй) шинэ кодыг хоёулаа авч, хассан эрх буцаж ирэхгүй. Тест CI дээр ажиллана (локалд ажиллуулаагүй).

### Security — Туслах app-ын хэрэгслийг суулгац ба асуугчийн эрхээр шүүдэг, санах ой асуугчид хамаарах хэмжээнд (2026-11-13)

- **Юу:**
  - `pkg/nexus`: `AssistantTool.Permission` (заавал биш) ба `AssistantToolsByApp()` нэмэгдсэн. Нэмэлт
    өөрчлөлт — `Permission`-гүй хэрэгсэл өмнөх шигээ (туслах ашиглаж болох хүн бүрт) ажиллана.
    `testdata/api.txt`, `api_changes.txt` шинэчлэгдсэн.
  - Copilot (`workspace/ai`, `callerTools`) app-ын хэрэгслийг загварт зарлахаас өмнө ба дуудах бүрийн өмнө
    дахин шүүнэ: app тухайн байгууллагад суусан, идэвхтэй (`nexus.AppsOf`; `nexus.PlatformApp` үргэлж),
    хэрэгсэл `Permission` нэрлэсэн бол асуугч түүнийг эзэмших (`RequirePermission`-ий дүрэм: байгууллагын
    админ RootOnly-оос бусдыг). Шүүлтээс гарсан хэрэгслийг загвар нэрлэвэл `tool not allowed`, хэрэгсэл
    ажиллахгүй. Эрх, суулгацыг тогтоож чадахгүй бол хэрэгсэл санал болгохгүй. «App зээлээгүй» анхааруулга
    одоо асуугчид санал болгосон хэрэгслээр шийдэгдэнэ. `GET /ai/stock-forecast` мөн ижил шүүлтээр.
  - `workspace_memory` (`memory.Search` → `memory.Reader`): админ биш гишүүн зөвхөн өөрийн өдрийн үйл
    ажиллагааг (аудит), мөн байгууллагын гарын үсэгтэй баримт, хадгалсан файлыг уншина; админ бүгдийг.
    Хэрэглэгчгүй уншигч юу ч авахгүй. Бичилт (30 минут тутмын арын ажил) өөрчлөгдөөгүй — ажлын орчноор.
- **Яагаад:** app-ын хэрэгсэл зөвхөн tenant id-тай, модулийн эрх, суулгацыг шалгалгүй дуудагддаг байсан;
  санах ой байгууллагын бүх аудит, гарын үсгийн түүхийг `ai.read`-тэй хэнд ч өгдөг байв (дотоод шинжилгээ
  security M8). Цөмд module хэрэгсэл байхгүй тул энэ нь distribution-д зориулсан гэрээний цоорхой байсан.
- **Distribution анзаарах зүйл:** app-ын хэрэгсэл одоо зөвхөн тухайн app суусан байгууллагад гарна —
  `ProvideAssistant`-ыг app id-аас өөр id-аар бүртгэсэн модуль app id-аар бүртгэнэ. Зарим гишүүнд л
  харагдах өгөгдөл уншдаг/өөрчилдөг хэрэгсэл `Permission`-ийг тавина. SDK-ийн гэрээ өөрчлөгдсөн тул
  дараагийн release-д орох ёстой.
- **Хаана:** `backend/pkg/nexus/assistant.go`, `backend/internal/workspace/ai/{copilot,handlers,routes}.go`,
  `backend/internal/workspace/ai/memory/memory.go`, [AI үйлчилгээ үзүүлэгчид](docs/systems/AI.md).
- **Хэрхэн шалгасан:** `assistant_test.go` — `TestAnAppsToolsFollowTheAppAndThePermission` (суугаагүй app-ын
  хэрэгсэл санал болгогдохгүй, дуудагдахгүй; эрхгүй гишүүнд эрх шаардсан хэрэгсэл ч мөн; эрх эзэмшигч, админд
  хоёулаа; хэрэглэгчгүй хүсэлтэд юу ч үгүй); `memory_test.go` — өөр гишүүний үйл ажиллагаа админ бишид
  гарахгүй, баримт ба өөрийнх нь гарна, өөр ажлын орчныхыг хэн ч авахгүй; `policy_test.go` гишүүний
  контексттэй болсон. Зөвхөн CI дээр — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** модулийн kill switch (`flags.ModuleKillSwitch`) хэрэгслийн шүүлтэд ороогүй. `pack.json`
  хуучирсан (docs) — CI-ийн artifact-аас дахин үүсгэнэ.

### Fixed — Өөр идэвхтэй апп хамаардаг аппыг унтраахаас татгалзана (2026-11-13)

- **Юу:** байгууллагад аппыг унтраах (`POST /store/apps/{slug}/disable`; байгууллагын «устгах» мөн энэ)
  нь тухайн аппаас шууд эсвэл дамжин хамаардаг (манифестийн `dependencies`), тэр байгууллагад суусан ба
  асаалттай апп байвал **409** буцаана: `{"error": "...: <аппуудын нэр>; switch those off first",
  "code": "app_has_dependents", "dependents": [{"slug", "name"}]}`. Нэр нь хүсэлтийн хэлээр (каталогийн
  орчуулга). Унтраалттай хамааралтай апп барихгүй — эхлээд дээд аппыг, дараа нь суурийг унтраана.
- **Яагаад:** суулгахад хамаарлыг шийдэж (ResolveInstallOrder) хамт суулгадаг ч унтраахад шалгадаггүй
  байсан тул суурь апп хаагдаж, түүн дээр суурилсан апп эвдэрсэн хэвээр ажиллаж байв (distribution-ий мэдэгдэл).
- **Хаана:** `backend/internal/workspace/appinstall/dependents.go` (`ErrHasDependents`, `DependentsError`,
  install-ийн ашигладаг манифестийн хамаарлыг урвуугаар уншина), `installer_lifecycle.go` (`SetEnabled`),
  `store_lifecycle_handlers.go`. Person-ийн апп суулгахад хамаарал шийддэггүй тул хөндөөгүй.
- **Distribution:** юу ч хийх шаардлагагүй; апп хамаарлаа манифестийн `dependencies`-д зарласан байхад л хангалттай.
  UI 409-ийн `dependents`-ийг жагсааж болно.
- **Хэрхэн шалгасан:** `dependents_db_test.go` — гурван аппын гинж (top → middle → base), tenant role-оор:
  base-ийг унтраах нь middle ба top-ийг нэрлэж татгалзана, HTTP 409 нэрсийг агуулна, дээрээс доош унтраахад
  бүгд болно. Зөвхөн CI дээр — локалд тест ажиллуулаагүй.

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

### Security — Сесс өөрийн `registry.users` мөрийн зөвхөн текстэн зургаан баганыг засна (2026-11-12)

- **Юу:** `gerege_nexus_tenant`-аас `registry.users` дээрх хүснэгтийн түвшний INSERT/UPDATE/DELETE хасагдаж,
  оронд нь баганын UPDATE: `name`, `phone`, `locale`, `timezone` (тохиргоо), `username`, `email` (кодоор
  баталсан хаяг) — tenant role-оор ажилладаг кодын бичдэг багана яг эдгээр.
- **Бичигчид шилжсэн:** нууц үг солих (`profile/password.go` — `password_hash`, `password_set_at`,
  `failed_login_attempts`, `locked_until`) ба профайлаас e-ID холбоход Gerege дугаар бичих
  (`accounts/geid.go` — `ge_id`, зохиомол хаяг) одоо platform path-аар (`nexus.WithoutWorkspace`), утасны
  баталгаажуулалтын адил. Хандлерын шалгалт (одоогийн нууц үг, шинэ e-ID нэвтрэлт, баталгаажсан identity)
  өөрчлөгдөөгүй; мөр нь сессийн `claims.UserID`.
- **Яагаад:** `person_updates_self` policy сессэд өөрийн мөрийн бүх баганыг (`password_hash`, `is_admin`,
  `active`, `locked_until`, `ge_id`, `deletion_scheduled_at`…) бичих боломж өгч, `own_password`, түгжээ,
  `schedule_account_deletion`-ийг тойрдог байв. INSERT/DELETE-ийг tenant role-оор хийдэг код байхгүй
  (бүртгэл, устгалт — platform path, консол, sweep, definer функц).
- **Хаана:** migration `00209_tenant_role_privileges.sql` (3-р хэсэг).
- **Шалгасан:** `db/migrations/person_isolation_test.go` (өмнө нь «өөрийн нууц үгээ солих»-ыг tenant role-д
  зөвшөөрөгдсөн гэж бэхэлдэг байсныг шинэ дүрмээр: зургаан багана засагдана, бусад нь ба INSERT/DELETE 42501),
  `db/migrations/tenant_role_privileges_test.go` (баганын жагсаалт яг), `profile/own_row_roles_db_test.go`
  (api-ийн сесстэй pool дээр тохиргоо, username, нууц үг солих HTTP-ээр ажиллана; tenant role шууд
  `password_hash`, түгжээ, `is_admin`, `ge_id`, DELETE — 42501).
- **Үлдсэн:** `person_inserts_self`, `person_deletes_self` policy хэвээр (эрхгүй тул идэвхгүй; хасахгүй —
  rolling deploy).

### Security — `TRUSTED_PROXY_CIDRS`-д proxy-ийн ганц хаяг; өргөн мужид эхлэхдээ WARN (2026-11-12)

- **Юу:** баримт ба `.env.example` `TRUSTED_PROXY_CIDRS`-д бүхэл Docker мужийн (`172.16.0.0/12`) оронд
  reverse proxy-ийн өөрийн ганц хаягийг (хост дээрх nginx бол compose сүлжээний gateway) зөвлөнө.
  `TRUST_PROXY_HEADERS=true` үед жагсаалтад IPv4 `/24`-өөс, IPv6 `/64`-өөс өргөн муж (loopback-аас бусад)
  байвал API эхлэхдээ нэг удаа WARN бичнэ (`security.ReportTrustedProxies`, `server/run.go`). Эхлэхийг
  хориглохгүй.
- **Яагаад:** багц аппын контейнерүүд API-тай нэг Docker сүлжээнд ажилладаг (`PACKAGE_NETWORK` — API тэднийг
  нэрээр нь proxy хийдэг). Сүлжээ бүхэлдээ итгэмжит бол аль ч багц forwarding header-ээр rate limiter, аудит,
  консолын хаягийн жагсаалтад харагдах клиентийн хаягийг өөрөө сонгож чадна.
- **Зан үйл өөрчлөгдсөн:** `172.16.0.0/12` мэт утгатай суулгацын лог-д эхлэх бүрд нэг WARN мөр гарна; өөр
  өөрчлөлтгүй. Багц апп-д өөрчлөлт алга.
- **Хаана:** `backend/internal/platform/security/ratelimit.go`, `backend/internal/server/run.go`,
  [`../docs/OPERATIONS.md`](docs/OPERATIONS.md), `.env.example`.
- **Шалгалт:** `trusted_proxies_test.go` — өргөн IPv4/IPv6 муж WARN; ганц хаяг, `/24`, `/64`, loopback-ийн
  анхдагч, header-т итгэдэггүй үед WARN-гүй.
- **Үлдсэн:** (1) суулгацын бодит `.env`-ийн утгыг (энэ repo-д биш) proxy-ийн хаяг руу нарийсгах — operator-ийн
  алхам. (2) Багцуудыг API-ийн итгэмжит замаас тусдаа сүлжээнд гаргах нь compose-ийн бүтцийн өөрчлөлт (API нь
  багцын сүлжээ ба proxy/DB-ийн сүлжээ хоёрт) — `packagerunner` дотор хийх боломжгүй, хийгдээгүй.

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

### Added — Дээд ба харьяа байгууллагын холбоос хоёр талтай болж, апп-д `nexus.OrgGroup()`-оор гарна (2026-11-12)

- **Юу:** байгууллагын профайлын «Дээд байгууллага» (`workspace.tenant_profiles.parent_tenant_id`) нь одоо
  **мэдүүлэг**: дээд байгууллагын админ баталсны дараа л холбоос болно.
  - Харьяа байгууллагын админ дээд байгууллагаа нэрлэнэ, солино, буцаана (урьдын адил `PUT /tenant/profile`).
  - Дээд байгууллагын админ «Байгууллагын тохиргоо» › «Мэдээлэл ба хуваалцалт» › **«Харьяа байгууллага»**
    жагсаалтаас хүлээгдэж буй мэдүүлгийг **батална** / **татгалзана**, баталгаажсаныг **хасна**
    (`GET /tenant/children`, `POST /tenant/children/{id}/confirm`, `DELETE /tenant/children/{id}`).
  - SDK: `nexus.OrganisationGroup` (`Parent`, `Children`), `nexus.GroupOrganisation`, `nexus.OrgGroup()`,
    `nexus.OrganisationChildrenLimit` — апп өөрийн идэвхтэй байгууллагын дээд байгууллага (id, нэр) ба шууд
    харьяа байгууллагуудыг (id, нэр, төрөл) уншина; зөвхөн баталгаажсан, түдгэлзээгүй, устгахаар
    товлогдоогүйг. `Organisations` interface өөрчлөгдөөгүй (тусдаа чадвар).
- **Зан үйл өөрчлөгдсөн:** энэ хувилбараас өмнө тавьсан холбоос бүр **баталгаажаагүй (хүлээгдэж буй)**
  эхэлнэ — backfill байхгүй. Дээд байгууллагын админ «Харьяа байгууллага» жагсаалтаас батлах хүртэл
  харьяа байгууллагын профайл, нүүр хуудсанд «Хүлээгдэж буй» гэж гарна, `nexus.OrgGroup()` тэр холбоосыг
  буцаахгүй. Дээд байгууллагаа солих, арилгахад баталгаа арилна. Мэдүүлэг тавихад session-ий `is_admin`-аас
  гадна өгөгдлийн сан дахь `admin` үүргийг шалгана (өмнө нь зөвхөн session). Оператор хүний өмнөөс
  ажиллаж байхдаа (impersonation) мэдүүлэг тавих, батлах, хасах боломжгүй болсон (403). Интерфэйсийн
  «Толгой байгууллага» гэсэн үг «Дээд байгууллага» болсон.
- **Эрх мэдлийн дүрэм (тестээр баталсан):** байгууллагын админ зөвхөн (1) өөрийн байгууллага, (2) түүний
  **шууд** харьяа байгууллагын холбоосыг удирдана — дээд байгууллагаа, зэрэгцээ харьяа байгууллагыг,
  харьяагийн харьяаг, хамааралгүй байгууллагыг хэзээ ч биш (403, байгаа эсэхийг хэлэхгүй нэг хариу).
  `Children` зөвхөн шууд харьяа байгууллагыг, тухайн байгууллагын идэвхтэй гишүүнд; `Parent` зөвхөн
  дуудагчийн идэвхтэй байгууллагад. Холбоос нь эрх биш: дээд байгууллагын админд харьяа байгууллагын дотор
  гишүүнчлэл, үүрэг, эрх, өгөгдлийн хандалт **өгөөгүй** — санаатайгаар; тэр нь тусдаа шийдвэр.
- **Яагаад:** distribution-ууд группийг дээд tenant ба харьяа tenant-уудаар загварчилдаг ч апп холбоосыг уншиж
  чаддаггүй байв (`tenant_isolation`: дээд байгууллагаас хоосон, харьяа байгууллагаас бусдын мөр), мөн
  холбоос нэг талтай байсан — харьяа байгууллагын админ тавихад дээд байгууллага хэзээ ч зөвшөөрдөггүй,
  өөрийгөө аль ч гишүүнчлэлтэй байгууллагынхаа харьяа гэж зарлаж болдог байв.
- **Хаана:** migration `00208_parent_link_confirmation.sql` — `parent_confirmed_at`, `parent_confirmed_by`
  (NULL-тай, анхдагч утгагүй), FK-ийн хэсэгчилсэн индекс, `parent_link_confirmation_guard` trigger
  (мэдүүлэг солигдоход баталгааг арилгана — FK-ийн `ON DELETE SET NULL`-д ч; tenant болон operator role
  холбоосын гурван баганыг — `parent_tenant_id`, `parent_confirmed_at`, `parent_confirmed_by` — шууд
  бичихгүй, 42501), definer функцүүд `workspace.claim_parent_link` (өөрийгөө нэрлэх, тойргийг нэг хязгаартай
  рекурсив асуулгаар татгалзана), `confirm_parent_link`, `remove_child_link`, `child_links`,
  `administers_organisation`. `tenant_isolation` болон бусад policy өөрчлөгдөөгүй.
  `backend/internal/workspace/profile/{parent_link,organisation_group,organisation,routes}.go`,
  `backend/internal/server/app/capabilities.go`, `backend/pkg/nexus/organisations.go` (+ `testdata/api.txt`,
  `api_changes.txt`), route golden-ууд; `frontend/src/features/profile-detail/{child-links,parent-row,api,profile-detail}.tsx`,
  нүүр хуудас, i18n (`details.group.*`, `details.parent.pending`, audit үйлдлийн нэрс — mn, en);
  баримт: [App бичих](docs/MODULES.md#дээд-ба-харьяа-байгууллага-nexusorggroup),
  [Мэдээлэл ба хуваалцалт](docs/PROFILE_DETAILS.md#дээд-ба-харьяа-байгууллага).
- **Сесстэй холбогдсон функцүүд:** дөрвөн функц tenant role-оос (dbguard) дуудагдахад аргумент дахь хүн
  `app.current_user`, үйлдэж буй байгууллага `app.current_tenant` (мэдүүлэгт харьяа, бусдад дээд
  байгууллага) байхыг шаардана, эс бөгөөс 42501 — `organisation_inbox`, `found_organisation`-ийн хэв маяг.
  Харьяа байгууллагын сесс дээд байгууллагын админы id-г өгөөд өөрийн мэдүүлгийг баталж чадахгүй.
  EXECUTE зөвхөн `gerege_nexus_tenant`-д (`gerege_nexus_api`-аас хассан — SDK-ийн `OrgGroup` өөрийн
  асуулгаар уншдаг). Хоёулангийнх нь админ болох нэг хүн мэдүүлж, баталж болно (хоёр сессээс).
- **Бүртгэл — хоёр талд:** үйлдсэн тал өөрийн мөрд хийсэн хүнтэй — `tenant.parent_claimed`,
  `tenant.parent_withdrawn`, `tenant.child_confirmed`, `tenant.child_declined`, `tenant.child_removed`;
  нөгөө тал хүнгүйгээр, үйлдсэн байгууллагын id-тай — дээд байгууллагад `tenant.child_claimed`,
  `tenant.child_withdrawn`, харьяа байгууллагад `tenant.parent_confirmed`, `tenant.parent_declined`,
  `tenant.parent_removed` (reporting-ийн `auditBothSides`-ийн адил `audit.Record`, нөгөө байгууллагад
  холбож). `claim_parent_link` өмнөх дээд байгууллагыг (`previous_parent`) буцаадаг болсон.
- **Хэрхэн шалгасан:** `backend/internal/workspace/profile/parent_link_db_test.go` — код production-д
  ажилладаг ролиор (`gerege_nexus_api` session, dbguard-аар `gerege_nexus_tenant` / platform path), мөр бүр
  өөрийн tenant-д: батлах / татгалзах / хасах; админ биш, өөр байгууллагын гишүүн, харьяа байгууллага өөрийн
  болон зэрэгцээ мэдүүлгийг, дээд байгууллагын дээд байгууллага — бүгд 403; дээд байгууллага солиход
  баталгаа арилах (FK устгалд ч); өөрийгөө нэрлэх, 2 ба 3 алхамтай тойрог; `Children` зөвхөн
  баталгаажсан+идэвхтэй шууд харьяа; `Parent` батлах хүртэл `false`; функц бүрийг `SET LOCAL ROLE
  gerege_nexus_tenant` + өөр байгууллага / хүнд холбосон GUC-аар шууд дуудахад 42501, зөв сессээс амжилттай
  (`TestTheLinkFunctionsBelieveTheSessionNotTheirArguments`); tenant role холбоосын баганыг шууд бичихэд
  trigger 42501; нөгөө талын audit мөрүүд. `frontend/tests/child-links.test.tsx`.
  Зөвхөн CI дээр гүйнэ — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** мэдүүлэг ирэхэд дээд байгууллагын админд мэдэгдэл (хонх) явуулдаггүй — жагсаалтаас өөрөө
  харна. `backend/internal/workspace/ai/knowledge/pack.json` хуучирсан (docs, route хүснэгт өөрчлөгдсөн) —
  CI-ийн artifact-аас дахин үүсгэнэ.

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

### Security — Байгууллагын холбогчийн OAuth холболт эхлүүлсэн хүний session-д уягдана (2026-11-12)

- **Юу:** `GET /integrations/oauth/callback` нь state-ийг зөвхөн тэр холболтыг эхлүүлсэн хүний, тэр
  байгууллага дахь session-тэй хүсэлтэд зарцуулна. Хэн, аль байгууллагад эхлүүлснийг state-ийн мөр
  (`workspace.integration_oauth_states.user_id`, `tenant_id`) аль хэдийн хадгалдаг; callback session cookie-г
  өөрөө уншиж (`auth.SessionStore.Resolve`) тулгана. Session байхгүй, өөр хүнийх, эсвэл ижил хүний өөр
  байгууллагын session бол урьдын алдааны хуудас руу (`connected=0`, шалтгаан нь «өөр нэвтрэлтээр эхэлсэн»)
  буцааж, state-ийг **зарцуулахгүй** — эхлүүлсэн хүн холболтоо дуусгаж чадна.
- **Яагаад:** state нэг удаагийн, PKCE-тэй байсан ч хэн буцаж ирснийг заадаггүй байв — өөр хүний
  зөвшөөрлийн холбоосыг нээсэн хүн өөрийн Drive/Dropbox бүртгэлийг тэр хүний байгууллагад холбож чаддаг байв.
- **Хянагчийн олдвороор засагдсан (2026-11-13):** эхний хувилбар state-ийг `POST /connect`-ийн хариунд
  тогтмол нэртэй `integration_flow` cookie-д тавьдаг байв. Тэр cookie нь connect дуудсан host дээр л
  тогтдог тул callback өөр host дээр (`PUBLIC_ORIGIN` / `INTEGRATION_OAUTH_ORIGIN`) буувал хүрдэггүй, мөн
  зэрэг эхэлсэн хоёр холболт нэг нэгнийхээ cookie-г дарж бичдэг байв. Cookie-г бүрмөсөн авч хаясан:
  - **Олон холболт зэрэг:** state бүр өөрийн мөрөөр тулгагдах тул хоёулаа дуусна.
  - **Өөрийн домэйнтэй distribution:** өөрийн `PUBLIC_ORIGIN`-тэй тул callback нь shell ба session cookie-той
    ижил host дээр буудаг; SameSite=Lax session cookie нь provider-оос буцах top-level GET-д явдаг.
  - **Callback-ийн host-оос өөр host дээр эхлүүлбэл** (нэмэлт alias, төхөөрөмжийн мөр, `INTEGRATION_OAUTH_ORIGIN`
    өөр host-той dev): тэр хүн callback-ийн host дээр мөн нэвтэрсэн (ижил байгууллагад) бол дуусна, үгүй бол
    татгалзана. Callback буцаадаг тохиргооны дэлгэц (`PUBLIC_ORIGIN`) ч тэр session-гүйгээр ажиллахгүй.
    «Callback-ийн host-оор дамжсан GET эхлэл cookie тавиад provider руу чиглүүлэх» хувилбарыг авсангүй: тэр
    холбоос өөрөө дамжуулж болох тул халдлагыг буцааж нээнэ.
- **Зан үйл өөрчлөгдсөн:** зөвшөөрлийн холбоосыг өөр хөтөч рүү хуулбал тэнд ижил хүн, ижил байгууллагад
  нэвтэрсэн бол л дуусна. `INTEGRATION_OAUTH_ORIGIN` дээр хүн нэвтэрсэн байх ёстой (`.env.example`).
- **Хаана:** `backend/internal/workspace/integration/handlers.go` (`startedBySession`, `NewHandler`-д
  `SessionResolver`), `oauth.go` (`startedBy`), `backend/internal/server/app/wire.go`; migration байхгүй.
- **Шалгалт:** `connect_flow_test.go` — session-гүй, байхгүй token, хамт ажиллагчийн, өөр байгууллагын session-тэй
  callback татгалзаж state үлдэнэ, provider-т код илгээгдэхгүй; зэрэг эхэлсэн хоёр холболт хоёулаа `connected=1`;
  эхлүүлсэн session болон callback-ийн host дээрх ижил хүний өөр session хоёулаа дуусгана; connect cookie тавихгүй.
- **Загвар:** хүний MCP холбогчийн урсгал (`person/connector_oauth.go`) кодоо session дотроос дуусгадаг тул
  аль хэдийн уягдсан.

### Security — Клиентийн хаяг `X-Forwarded-For`-оос, `X-Real-IP` зөвхөн түүнгүй үед (2026-11-12)

- **Юу:** `security.ClientIP` итгэмжит proxy-оос ирсэн хүсэлтэд хаягийг `X-Forwarded-For`-ийг баруунаас зүүн
  тийш итгэмжит hop-уудыг алгасан уншиж олно; header олон мөртэй ирвэл бүх мөрийг дарааллаар нь. `X-Real-IP`-г
  зөвхөн `X-Forwarded-For` огт ирээгүй үед уншина. Итгэмжит биш peer-ийн header-ийг урьдын адил үл тооно;
  IPv6-ийн rate-limit түлхүүр (/64) өөрчлөгдөөгүй.
- **Яагаад:** итгэмжит peer-ээс ирсэн `X-Real-IP` `X-Forwarded-For`-ийн алхалтаас өмнө итгэгддэг байсан тул
  тэр header-ийг дарж бичдэггүй proxy-ийн ард дуудагч хаягаа өөрөө сонгож болох байв — үр дүн нь бүх rate
  limiter, аудит, консолын хаягийн жагсаалтад ордог. Мөн `X-Forwarded-For`-ийн зөвхөн эхний мөр уншигддаг байв.
- **Зан үйл өөрчлөгдсөн:** proxy хоёр header-ийг хоёуланг нь илгээдэг бол хаяг одоо `X-Forwarded-For`-оос
  гарна. nginx-ийн `$proxy_add_x_forwarded_for` тохиргоонд үр дүн ижил. `X-Real-IP`-д найдаж, `X-Forwarded-For`-т
  клиентийн бус утга дамжуулдаг proxy-тэй суулгац бол тохиргоогоо шалгана.
- **Хаана:** `backend/internal/platform/security/ratelimit.go`, [`../docs/OPERATIONS.md`](docs/OPERATIONS.md).
- **Шалгалт:** `security_test.go` — `TestClientIPPrefersTheForwardedForWalkOverXRealIP` (header-ийн хослолууд,
  олон мөр, хэрэглэх боломжгүй утга, итгэмжит биш peer, IPv6), `TestClientIPUsesTrustedProxyBoundary` шинэчлэгдсэн.
- **Үлдсэн:** суулгацын nginx vhost (энэ repo-д биш) юу илгээдгийг шалгаагүй.

### Security — Эрх ба нэвтрэх аргын өөрчлөлтийн audit мөр өөрчлөлттэйгөө нэг транзакцид бичигдэнэ (2026-11-12)

- **Юу:** `workspace.audit_events`-ийн мөрийг өөрчлөлтийн транзакц дотор, commit-оос өмнөх сүүлийн
  statement болгон бичдэг `audit.RecordTx(ctx, tx, tenantID, userID, action, resource, details) error`
  нэмэгдсэн. Мөр бичигдэхгүй бол өөрчлөлт буцаагдаж, хүсэлт 500 хариулна — өөрчлөлт ба мөр хоёулаа
  орно, эсвэл аль нь ч орохгүй.
  - Транзакцид шилжсэн: үүрэг үүсгэх, засах, устгах, үүргийн эрх, гишүүний үүрэг, админ болгох
    (гишүүн нэмэх, идэвхжүүлэх) ба хасах (`access.*`, `writeAccessChange` дотор); нууц үг солих, анх
    тавих, сэргээх (`profile.password_*`, `auth.password_set`); хоёр дахь хүчин зүйл асаах, унтраах;
    passkey нэмэх, хасах; дээд байгууллагын мэдүүлэг, батлах, татгалзах, хасах — **үйлдэл хийсэн талын**
    мөр.
  - Best effort хэвээр (`audit.Record`): нэвтрэлт, session, суулгац, OAuth2, профайлын бусад өөрчлөлт,
    мөн холбоосын **нөгөө байгууллагын** мөр. Шалтгаан: dbguard холболтыг нэг байгууллагад холбодог тул
    нэг транзакц нөгөө талын `tenant_isolation`-ыг давахгүй, хоёр chain lock эсрэг дарааллаар авбал
    deadlock болно.
  - `audit.Record`-ийн хугацаа 1 с-ээс 5 с (`writeTimeout`) болсон; бичигдээгүй мөр WARN биш ERROR-оор
    (зөвхөн event-ийн нэр, байгууллагын id) логлогдож, `audit_record_failures_total{event}` тоологч
    нэмэгдэнэ.
- **Яагаад:** audit мөр өөрчлөлтийн дараа pool дээр 1 с-ийн хязгаартай, алдаа нь зөвхөн WARN байсан
  тул ачаалал, түгжээний өрсөлдөөнд эрх, нэвтрэх аргын өөрчлөлтийн мөр чимээгүй алга болж, hash chain
  мөн л зөв шалгагддаг байв (chain нь байгаа мөрүүд дээр). Консолын `operator.Record` аль хэдийн нэг
  транзакцид бичдэг — тэр жишгийг дагав.
- **Түгжээ:** chain-ийн триггер (`workspace.audit_events_chain`) байгууллага тус бүрийн advisory lock
  авна (байгууллагагүй мөрүүд нэг нийтийн `platform` lock). Мөр нь сүүлийн statement тул lock зөвхөн
  commit хүртэл баригдана, түүнийг барьж байхдаа өөр мөрийн түгжээ хүлээхгүй — deadlock-ийн дараалал
  үүсэхгүй. Өрсөлдөөнд lock удаан хүлээвэл (pool-ийн `lock_timeout` 10 с) өөрчлөлт 500-аар буцна.
- **Хаана:** `backend/internal/workspace/audit/audit.go`, `access/access_change.go`, `access/recovery.go`,
  `profile/{password,twofactor,organisation,parent_link}.go`, `auth/passkey.go`,
  `platform/telemetry/business.go`. Migration байхгүй.
- **Шалгасан:** `audit/audit_tx_db_test.go` (tenant role-оор: rollback → мөргүй, commit → нэг мөр, chain
  зөв, өөр байгууллагын мөр 42501), `access/audit_in_tx_db_test.go` (chain lock барьж байхад үүрэг
  үүсгэхэд 500, үүрэг ч, мөр ч үүсээгүй; амжилттай үед яг нэг мөр, chain зөв), `audit/audit_failures_test.go`
  (тоологч). CI дээр.
- **Үлдсэн:** гарын үсгийн ёслол (`signing.completeSigned`) `audit_events`-д бичдэггүй (нотолгоо нь
  `esign_signature_logs`); join request-ээр гишүүн нэмэх, SDK-ийн `SetActive`, хувь хүний API түлхүүр
  `audit_events`-д мөргүй — тусдаа шийдвэр. Тоологчийг alert-д холбоогүй.

### Security — Хандалтын дэлгэц дээр `admin` үүргийг зөвхөн root өгч, хасна (2026-11-12)

- **Юу:** `PUT /admin/access/memberships/{id}/roles` нь гишүүний `admin` үүргийг нэмэх эсвэл хасах
  өөрчлөлтийг зөвхөн тухайн байгууллагын идэвхтэй root-д зөвшөөрнө. Root биш админ хэн нэгэнд `admin` өгөх,
  хэн нэгнээс (root-оос ч) хасахад 403 (`forbidden: only the organisation's root may do this` — root-ийн
  урсгалын хариу). `admin`-д хүрэхгүй үүргийн өөрчлөлт урьдын адил. Root үүргийн хамгаалалт, «дор хаяж нэг
  идэвхтэй админ үлдэнэ» шалгалт хэвээр.
- **Зан үйл өөрчлөгдсөн:** root биш админ хандалтын дэлгэцээр админ томилох, буулгах боломжгүй болсон — үүнийг
  root `/organisation/admins` урсгалаар (e-ID-ээр) эсвэл энэ дэлгэцээр хийнэ.
- **Яагаад:** админ үүрэг root-ийн e-ID урсгалаар (`root_admins.go`) өгөгддөг гэж тогтоосон ч хандалтын дэлгэц
  дээр аль ч админ түүнийг өгч, root-ийн өөрийнх нь админ үүргийг ч хасаж чаддаг байв.
- **Хаана:** `backend/internal/workspace/access/handlers.go` (`HandleSetMembershipRoles`).
- **Шалгалт:** `admin_role_db_test.go` — tenant role-оор (guarded pool): админ → `admin` өгөх 403, root-оос
  хасах 403; root → өгөх, хасах 200; админы бусад үүргийн өөрчлөлт 200. `last_admin_db_test.go` root-оор
  дуудагдахаар шинэчлэгдсэн.
- **Үлдсэн:** энэ дэлгэцээр root өөр хүнд `admin` өгөхөд тухайн хүний e-ID зөвшөөрөл шаардагдахгүй
  (`/organisation/admins`-ийн урилгаас ялгаатай) — тусдаа шийдвэр.

## [1.150.0] - 2026-11-12

### Changed — Цэсний толгой: байгууллагын нэр дээр, платформын нэр зөвхөн хувийн орчинд (2026-11-12)

- Easy самбарын мөр ба сонгодог хажуугийн цэсний толгой нэг зарчимтай: байгууллагын үсгийн дүрс, дээр нь байгууллагын
  нэр, доор нь үлдсэн мэдээлэл (үүрэг, сонгодогт гишүүний тоо). Платформын лого, нэр зөвхөн хувийн орчинд, «Хувь хүн · Эзэн»-ий
  дээр (`features/board/frame.tsx`, `src/shell/layout.tsx`). Өмнө нь самбар байгууллагад ч платформын нэрийг дээр нь
  тавьдаг байв.
- Ажлын орчин сонгох цонхны мөр бүр байшин/хүний дүрсийн оронд үсгийн дүрстэй.
- Үсгийн дүрс (байгууллага, хүн, ажлын орчин) бүх газар дугуй: `.initials` 50%, `Initials`-ийн `square` сонголт хасагдав,
  самбарын мөр, цэсний толгой, ажлын орчны цонх, дансны цэс, утасны хүрээ, профайлын тойм, гишүүд, консолын жагсаалт.
- CI: `icons.generated.ts`-ээс хасагдсан дэлгэцүүдийн `folder-open`, `lock` дүрс хасагдав.

### Changed — Ажлын орчин солиход ижил дэлгэцэндээ үлдэнэ; Easy самбарын тохиргоо цөмийн дэлгэцтэй (2026-11-12)

- **Орчин солих:** ижил дэлгэц шинэ орчинд байвал тэндээ үлдэнэ («Түншлэл», «Харилцаа», «Мэдээлэл ба хуваалцалт»),
  эс бөгөөс ихэр дэлгэц рүү (хувь хүний «Профайл» ↔ байгууллагын `/settings/general`, `/account/settings/…` ↔
  `/settings/…`, самбарын тохиргооны хэсэг), тэр нь ч байхгүй бол шинэ орчны цэсний хамгийн ойрын мөр рүү, эцэст нь
  самбар руу (`shell/switch-landing.ts`, `useTenants().switchTo`).
- **Easy самбарын тохиргоо:** хувь хүн ба байгууллагын «Профайл» нь самбарын өөрийн дэлгэц биш, цөмийн «Профайл»
  (`/account/profile`, `/settings/general`) болов; «Мэдээлэл ба хуваалцалт» нэмэгдэв. Зүүн цэсний мөр нэг мөрт (240px).
- **Easy самбарт цөмийн дэлгэц самбарын загвартай:** таб нь ажлын хэсгийнхтэй ижил дөрвөлжин хавтан (`tabs.css`),
  гарчиг 28px, дүрсгүй, карт 18px булантай (`board-area.css`, `:where` — distribution давна).
- Гарчгийн мөрийн товч дэд гарчгийн мөртэй нэг түвшинд (`items-end`); «Түншлэл»-ийн «Хөгжүүлэгч байгууллага» карт
  нарийн өргөнд товчоо доош нь буулгана.

### Changed — Easy самбарт «Түншлэл» хэсэг, contract.mn-ий зарчмаар (2026-11-12)

- Самбарын дээд цэсний эхний хэсэг «Харилцаа» биш «Түншлэл» боллоо: зүүн цэсэнд «Түншлэл» (`/account/partners`),
  дараа нь «Харилцаа»-ны табууд — түншүүд ба тэдэнтэй хийх харилцаа нэг хэсэгт. Байгууллагын түншийг харах эрхгүй
  (`partners.read`) гишүүнд тэр мөр гарахгүй, таб нь харилцаа руу хүргэнэ (`features/board/frame.tsx`, `board-shell.tsx`).

### Fixed — Цөмийн дэлгэц distribution-ий загварт: картын давхар зай, гарчгийн залгаас (2026-11-12)

- `<Card className="p-0">` (мөн `p-4`, `p-5`) өргөн дэлгэцэд library-ийн `md:p-6`-г арилгадаггүй байсан тул
  «Мэдээлэл ба хуваалцалт», «Үйлчилгээний хүртээл», «Файлын сан», профайлын тойм г.м. карт давхар зайтай
  (24px + 20px) гардаг байв — одоо `padding="none"`.
- Дэлгэцийн гарчиг distribution-д залгаастай: `data-slot` `screen-title`, `screen-title-icon`, `screen-subtitle`
  ([DISTRIBUTION.md](docs/DISTRIBUTION.md#цөмийн-дэлгэц-easy-горимд)); цөмийн саарал token-уудын жагсаалт тэнд.

### Changed — CI: Security ба Downstream-д PR-ийн хуучин гүйлт цуцлагддаг, үлдсэн job бүр хугацааны хязгаартай (2026-11-12)

- **Юу** (workflow тус бүр):
  - [`security.yml`](.github/workflows/security.yml) — `concurrency` (`ci.yml`-ийн хэлбэр): PR-д
    шинэ commit ирэхэд өмнөх head-ийн гүйлт цуцлагдана; `main`-ийн push ба долоо хоногийн хуваарьт
    гүйлт хэзээ ч цуцлагдахгүй, хүлээхгүй (бүлэг нь гүйлтийн өөрийн id). `timeout-minutes: 15` хоёр
    job-д. Path шүүлт **нэмээгүй**: «Vulnerability Check», «Static Security Scan» хоёулаа `main`-ийн
    заавал шалгалт — шүүгдсэн шалгалт хэзээ ч мэдээлдэггүй, PR хүлээсээр үлдэнэ.
  - [`downstream.yml`](.github/workflows/downstream.yml) — мөн тэр `concurrency`,
    `timeout-minutes: 15`. Path шүүлт нэмээгүй: «Minimal distribution» заавал шалгалт.
  - [`distribution-ci.yml`](.github/workflows/distribution-ci.yml),
    [`distribution-security.yml`](.github/workflows/distribution-security.yml) — зөвхөн
    `timeout-minutes` (Build and test 45, Lint 30, хоёр scan 30). `concurrency` **зориуд нэмээгүй**:
    эдгээр нь distribution-ий репогоос дуудагддаг (`workflow_call`) бөгөөд бүлэг нь дуудагчийн
    контекстоор бодогдоно — дуудагч ижил нэртэй бүлэгтэй бол GitHub гүйлтийг deadlock гэж цуцална;
    дуудагчийн `main`-ийн гүйлтээс deploy хамаардаг эсэхийг эндээс харах боломжгүй. Толгойн тайлбарт
    «дуудагч өөрөө зарлана» гэж бичив.
  - [`ghcr-retention.yml`](.github/workflows/ghcr-retention.yml) — `timeout-minutes` (Resolve 10,
    Prune 15). Энэ workflow deploy-ийн concurrency бүлгийг эзэлдэг тул гацсан job дараагийн бүх
    deploy-г барих байв. Бүлэг, runner (`ubuntu-latest`) хэвээр.
  - [`eid-smoke.yml`](.github/workflows/eid-smoke.yml) — **өөрчлөөгүй**: `concurrency`
    (`cancel-in-progress: true`) ба `timeout-minutes: 5` аль хэдийн байсан.
  - `release.yml`, `deploy-dev.yml`-ийн хязгаарууд тус тусын өөрчлөлтөд (release-ийн шалгалт,
    runner-ийн хамгаалалт); `ci.yml` өмнөх өөрчлөлтөөр хийгдсэн. `native-clients.yml`,
    `native-release.yml` энэ өөрчлөлтөд хөндөгдөөгүй (тусдаа ажил).
- **Яагаад:** 2026-11-12-ны шинжилгээгээр Actions-ийн зарцуулалт долоо хоногт ~15,900 «төлбөрт
  дүйцэх» минут (тооцоолол, бодит нэхэмжлэл биш). `ci.yml`-ээс гадна `Security` (PR-д 140 гүйлт / 7
  хоног) ба `Downstream` (207) нь PR-д дараалан түлхэхэд хуучин head дээр дуустлаа ажилладаг байв.
  Хязгааргүй job гацвал GitHub-ийн анхдагч 6 цаг болтол runner-ийг барина.
- **Хаана:** дээрх таван workflow файл. Job-ын нэрс, эрх (`contents: read`), action-ий SHA pin-үүд
  хэвээр; шинэ action нэмээгүй.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. `security.yml`, `downstream.yml` энэ PR-ийн CI-д
  өөрсдөө ажиллана. `distribution-*.yml` (distribution-ий репогоос `@main`-аар дуудагдана) ба
  `ghcr-retention.yml` (хуваарь / гараар) PR дээр ажилладаггүй — **анхны бодит гүйлт нь merge-ийн
  дараа**.
- **Үлдсэн:**
  - Заавал шалгалтуудыг (Security, Downstream) backend өөрчлөгдөөгүй PR дээр алгасуулаагүй: алгассан
    заавал шалгалт «амжилттай» гэж тооцогддог тул буруу шүүлт аюулгүй байдлын хаалгыг чимээгүй
    нээнэ; хэмнэлт нь ийм PR бүрд ~5 минут.
  - `ci.yml`-ийн `Build` job (заавал шалгалт биш) нь `images` job-ын аль хэдийн хөрвүүлдгийг дахин
    хөрвүүлдэг — хасах эсэх шийдэгдээгүй.
  - Хамгийн том хэсэг — PR бүр дээрх native runner-ууд — тусдаа ажлаар хийгдэж байна.

### Fixed — транзакцийн гурван захын тохиолдол: SMS, төхөөрөмжийн grant, хувилбарын pin (2026-11-12)

- **Утасны код — SMS транзакцийн гадна.** `POST /profile/phone/start` кодын мөрийг эхлээд commit хийж,
  дараа нь SMS илгээнэ. Урьд нь gateway-ийн дуудлага (15 с × 2 оролдлого) нээлттэй транзакц дотор явж,
  удаашрахад `idle_in_transaction_session_timeout` (30 с) session-ийг тасалдаг байв — код утсанд
  очсон, мөр нь байхгүй.
  - **Илгээлт бүтэлгүйтвэл:** дөнгөж бичсэн мөрийг устгана (`forgetPhoneCode`, хүсэлтийн цуцлалтаас
    хамаарахгүй, 5 с) — rollback хийдэг байсантай адил, амжилтгүй илгээлт дахин илгээх хүлээлт
    эхлүүлэхгүй, цагийн тоонд орохгүй; хариу урьдын адил 502 `sms_failed` / `sms_rejected`.
    Устгаж чадаагүй бол ERROR бичээд үлдээнэ: кодыг хэн ч аваагүй, мөр хугацаандаа дуусна.
  - **Өөрчлөгдсөн нэг зүйл:** өмнөх код одоо commit-оор хүчингүй болдог тул илгээлт бүтэлгүйтсэн ч
    хүчингүй хэвээр (урьд нь rollback-аар сэргэдэг байв). Хүн дахин код авна.
  - Хугацааг сангийн цагаар тооцдог өнөөдрийн өөрчлөлт хэвээр.
- **Төхөөрөмжийн grant — session олгох үед холболт барихгүй.** `POST /auth/device-grants/refresh`
  grant-ийн мөрийг `FOR UPDATE`-ээр түгжсэн транзакцаа нээлттэй бариад `FirstTenantFor`,
  `IssueSession`-ийг pool-оос **хоёр дахь** холболтоор дууддаг байв: pool-ийн хэмжээтэй тэнцүү тооны
  refresh зэрэг ирэхэд бүгд хоёр дахь холболтоо хүлээж гацна. Одоо: (1) богино транзакцид түгжиж
  шалгаад суллана, (2) транзакцгүйгээр session олгоно, (3) дахин түгжиж **дахин шалгаад** зарцуулж,
  залгамжлагчийг бичнэ. Хоёр шалгалтын хооронд өөр хүсэлт grant-ийг зарцуулсан бол урьдын адил
  давхар хэрэглээ гэж үзнэ: гэр бүл цуцлагдана, олгосон session цуцлагдана, 401.
  - Давхар хэрэглээний үед гэр бүлийг цуцлах commit унавал одоо ERROR бичнэ (урьд нь `_ = tx.Commit`).
- **Хувилбарын pin — upgrade-ийн транзакцид.** Pin-тэй суулгацыг гараар шинэчлэхэд pin нь хувилбартай
  **нэг UPDATE**-ээр шилжинэ. Урьд нь транзакц commit болсны дараа тусдаа statement-ээр бичдэг байсан
  тул хооронд нь унавал суулгац шинэ хувилбар дээр, pin хуучин дээр үлддэг байв. Зөвхөн шинэчилсэн
  аппын pin шилжинэ; дагалдаж шинэчлэгдсэн хамаарлууд, авто-шинэчлэл, суулгалт урьдын адил.
- **Хаана:** [`profile/phone.go`](backend/internal/workspace/profile/phone.go),
  [`auth/device_grant.go`](backend/internal/workspace/auth/device_grant.go) (`withGrant`, `grant.refusal`),
  [`appinstall/installer.go`](backend/internal/workspace/appinstall/installer.go)
  (`installOrUpgradeMovingPin`), [`installer_lifecycle.go`](backend/internal/workspace/appinstall/installer_lifecycle.go).
  Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй:
  `TestAPhoneCodeThatWasNotSentLeavesNothingToWaitFor` (gateway татгалзахад 502, мөр үлдэхгүй, дараагийн
  оролдлого 429 биш 200); `TestADeviceGrantRefreshHoldsNoConnectionWhileItIssuesTheSession` (нэг холболттой
  pool дээр refresh дуусна); `TestAnUpgradeOnPurposeTakesThePinWithTheVersion`; одоо байгаа
  `TestADeviceGrantKeepsAPhoneSignedIn` (зарцуулсан токен гэр бүлийг цуцална) хэвээр ногоон байх ёстой.
- **Үлдсэн:** нэг refresh одоо grant-ийн мөрийг хоёр удаа уншина (хоёр богино транзакц).

### Changed — «Гарын үсэг», «Баримтын сан» дэлгэц хасагдаж, «Түншлэлийн хүсэлт» суурь үйлчилгээ болов (2026-11-12)

- Байгууллагын «Гарын үсэг» үйлчилгээ дэлгэцүүдийн хамт хасагдав (`/signing`: PDF, багц, лог, бодлого, байршил,
  HSM). Хувь хүний «Баримтын сан» (`/account/library`) мөн хасагдав. Гарын үсгийн рэйл ба `/esign/signed` API
  хэвээр — аппууд `pkg/nexus`-ээр ашиглана; хувь хүн «Гарын үсэг зурах» (`/account/sign`)-аар зурна.
  Хуучин `/signing/…`, `/account/library` холбоос `/account/sign` руу шилжинэ.
- «Түншлэлийн хүсэлт» тусдаа цэс байхаа больж, «Үйлчилгээний хүртээл»-ийн дээд талд «Суурь үйлчилгээ» болж
  орлоо — сонголт нь бусад үйлчилгээний адил мөрөнд. `/settings/partners` → `/settings/services`.
- Хувь хүний «Аюулгүй байдал» тусдаа дэлгэц (`/account/settings`) хасагдаж, «Профайл»-ын доор нэг авсаархан
  карт болов: нэвтрэх нэр, нууц үг, passkey, хоёр шатлалт, и-мэйлийн мэдэгдэл, бүртгэл/байгууллага устгах — мөр
  бүр төлөвөө харуулж, дарахад цонх нээгдэнэ. Утас, и-мэйлийн дэд хуудас, Easy горимын
  `/board/settings/security`, «Самбар»-ын хамгаалалтын карт хасагдав; хуучин холбоос «Профайл» руу шилжинэ.
- Хэрэглэгчийн дүрсний «онлайн» ногоон цэг хасагдав.
- «Профайл»-ын нэвтрэх нэр, нууц үг, passkey, хоёр шатлалтын мөр зөвхөн нууц үгээр нэвтрэх асаалттай
  платформ дээр гарна. Хажуугийн цэсний дарсан мөрийн цэнхэр хүрээ хасагдав (гарын фокус дэвсгэрээр харагдана).
- «Холболт» дээрх «Нууцлалын түлхүүр тохируулаагүй байна» (`INTEGRATION_ENCRYPTION_KEY`) анхааруулга хасагдав.

### Changed — Цэсний толгой: байгууллагын нэр дээр, платформын нэр зөвхөн хувийн орчинд (2026-11-12)

- Easy самбарын мөр ба сонгодог хажуугийн цэсний толгой нэг зарчимтай: байгууллагын үсгийн дүрс, дээр нь байгууллагын
  нэр, доор нь үлдсэн мэдээлэл (үүрэг, сонгодогт гишүүний тоо). Платформын лого, нэр зөвхөн хувийн орчинд, «Хувь хүн · Эзэн»-ий
  дээр (`features/board/frame.tsx`, `src/shell/layout.tsx`). Өмнө нь самбар байгууллагад ч платформын нэрийг дээр нь
  тавьдаг байв.
- Ажлын орчин сонгох цонхны мөр бүр байшин/хүний дүрсийн оронд үсгийн дүрстэй (хүнийх дугуй, байгууллагынх дөрвөлжин).
- Үсгийн дүрс (байгууллага, хүн, ажлын орчин) бүх газар дугуй: `.initials` 50%, `Initials`-ийн `square` сонголт хасагдав,
  самбарын мөр, цэсний толгой, ажлын орчны цонх, утасны цэс, консолын байгууллагын жагсаалт.

### Changed — нэвтрэх дэлгэцийн давхардсан зураг нэг болж, shell-ийн hex өнгө тоологддог болсон (2026-11-12)

- **Юу:**
  1. `features/site/login/part-1…6.tsx` нь `features/site/subsystems/part-2…7.tsx`-тэй мөр мөрөөрөө
     ижил байсан (`diff`: файл бүрд зөвхөн толгойн тайлбар ба функцийн нэр). Зургаан файлыг (1 533
     мөр) устгаж, `login/sign-in-frame.tsx` subsystems-ийнхыг импортолдог болов. Зураг өөрчлөгдөөгүй.
  2. `src/shell`-ийн hex өнгөнөөс яг таарах токентой нь ганц — `#e3e8f2` = `--border-input`: орчин
     солигч ба хэрэглэгчийн цэсний хүрээ `border-[#e3e8f2]` → `border-input` (`dark:border-line`
     хэвээр, тиймээс цайвар, бараан хоёрт өнгө яг ижил).
  3. `frontend/tests/shell-hex.test.mjs` — `src/shell`-ийн файл бүрийн hex өнгийн тоог барина: тоо өсвөл,
     жагсаалтад байхгүй файлд hex орвол унана; hex-гүй болсон файл жагсаалтаас гарна.
- **Яагаад:** «зөвхөн токен, hex үгүй» дүрэм (`frontend/CLAUDE.md`) хүрээнд ч зөрчигдсөн, шинээр нэмэгдэхийг
  юу ч барьдаггүй байв; давхардсан artboard-ын засвар нэг хуулбарт л орох эрсдэлтэй байв
  (frontend-ийн шинжилгээ, R6).
- **Тоо:** `src/shell` — 58 hex (44 мөр, 10 файл) → 56 (42 мөр). `src/**/*.tsx` даяар hex-тэй мөр
  2 837 → 2 803.
- **Хаана:** `frontend/src/features/site/login/` (6 файл устсан, `sign-in-frame.tsx`),
  `frontend/src/shell/tenant-switcher.tsx`, `frontend/src/shell/user-menu.tsx`,
  `frontend/tests/shell-hex.test.mjs`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (tsc, vitest, build, Playwright). Хосуудыг
  `diff`-ээр, токены утгыг `globals.css`-ээс (`--color-input` → `--gerege-border-input` →
  `--border-input: #e3e8f2`) уншиж тулгасан.
- **Үлдсэн:** shell-д 56 hex: 23 нь `theme.tsx`-ийн сонгох өнгөний өгөгдөл, 7 нь бусдын лого
  (`provider-mark.tsx`), 26 нь токенгүй 9 өнгө — `#c9d6ff` (7), `#dce5ff` (5), `#0f9e8a` (4), `#f4f6fa` (3),
  `#f6f8ff` (2), `#f3f6fe` (2), `#39415f`, `#6f7894`, `#8a93b0` (тус бүр 1). Эдгээрт токен нэмэх нь
  дизайны шийдвэр (accent-ийн хоёр шугам, «онлайн» ногоон, хоёр токены дундах саарлууд).
  `features/site`-ийн hex, arbitrary класс, gradient, raw `<button>` хөндөгдөөгүй.

### Changed — нэвтэрсэн хүний shell нийтийн хуудсуудтай хамт татагдахаа больсон (2026-11-12)

- **Юу:** `frontend/src/app/providers.tsx` shell-ийг (`shell/layout.tsx` — rail, самбар, Work ба
  board-ын хүрээ, хайлт, хонх, орчин солигч) статик импортоор авдаг байсныг `next/dynamic` болгов.
  Нийтийн хаяг (`isPublicPath`: `/`, `/login`, `/docs`, `/cp`, `/dev`, консолын апп-ууд, `/join/…`
  г.м.) дээр shell-ийн код татагдахгүй; хаалганы цаадах хаяг зурагдах үед л ирнэ.
- **Яагаад:** shell нийтийн замд `children`-ийг шууд буцаадаг ч код нь бүх хуудасны нийтлэг chunk-д
  суудаг байв (frontend-ийн шинжилгээ, R4).
- **Хэрхэн:** нийтийн хаягийн салаа (`ReturnBar` + хуудас) `providers.tsx`-ийн `Frame`-д давхар
  бичигдсэн — дүрэм нь ганц `isPublicPath` хэвээр. `ReturnBar` → `shell/return-bar.tsx`, бүтэн
  дэлгэцийн «ачаалж байна» → `shell/shell-loading.tsx` (shell-ийн код ирэх ба `/auth/me` хүлээх хоёр
  нэг ижил дэлгэцээр харагдана). `shell/layout.tsx` өөрийн `isPublic` салааг хэвээр хадгалсан.
- **Зан төлөв:** хуудсыг шууд нээхэд өөрчлөлтгүй (SSR хэвээр). Нийтийн хуудаснаас хаалганы цаана
  client талаар шилжихэд (нууц үгээр нэвтрээд `router.push`) shell шинээр mount болдог тул `/auth/me`
  ирэх хүртэл хоосон хүрээний оронд «ачаалж байна» дэлгэц харагдана; гарахад shell-ийн төлөв
  (хэрэглэгч, цэс) санах ойд үлдэхгүй.
- **Хаана:** `frontend/src/app/providers.tsx`, `frontend/src/shell/layout.tsx`,
  `frontend/src/shell/return-bar.tsx`, `frontend/src/shell/shell-loading.tsx`,
  `frontend/tests/first-load-weight.test.ts` (статик импорт буцаж ирэхийг барина).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — зөвхөн CI (tsc, vitest, build, Playwright).
  Bundle-ийн хэмжээг хэмжээгүй.
- **Үлдсэн:** (1) `landing.css`-ийг зөвхөн нийтийн route group-д ачаалах алхмыг ХИЙГЭЭГҮЙ — түүний
  толь (`lx-*`, `cp-*`, `--lx-*`) нийтийн group-ээс гадна хэрэглэгддэг: `shared/sign-in-card.tsx`
  (`/login`, дахин нэвтрэх цонх), `shared/landing-kit.tsx` (нэвтэрсэн хүний нүүр, профайл, сан),
  консол/dev/dwh/monitor/backups/MCP-ийн нүүрүүд; `(public)` group-д layout ч байхгүй, `/` нь group-ээс
  гадна. Харин 324 `lx-`/`cp-` классаас 200 орчим нь `src`-д огт дурдагдаагүй (хуучин нүүр хуудасных)
  — үхсэн дүрмийг хасах нь бодит хэмнэлт, гэхдээ build + харааны шалгалт шаардана. (2)
  `providers.tsx`-д `WorkspaceFromLink`, `FreshSignInSheet` (e-ID нэвтрэлттэй) статик хэвээр. (3)
  Маркетингийн сайтыг server component болгох ажил хөндөгдөөгүй.

### Fixed — Суулгах шидтэн алдааг хэлбэрээр нь биш төрлөөр нь ялгадаг болж, модулиудын дараалал тогтворжив (2026-11-12)

- **Юу:**
  - `console/setup`-ийн `refuse` нь «юуг ч ороогоогүй (`errors.Unwrap(err) == nil`) алдаа бол хүнд
    харуулж болно» гэж таадаг байсан — доороос ороолтгүй буцсан алдаа (сүлжээ, сан, audit) мөн юу ч
    ороодоггүй тул текст нь 400-аар шидтэнд гарах боломжтой байв. Одоо зөвхөн `*operator.Refused`
    (`operator.Invalid`-ээр бүтсэн) төрлийн алдааны өгүүлбэр буцна; бусад нь логт бичигдэж тогтмол
    өгүүлбэртэй 500 болно. `operator.NewOperator.validate` ба буруу кодын татгалзал `Invalid` болсон
    (текст хэвээр). `raw_error_text_test.go`-ийн зөвшөөрлийн жагсаалтаас `refuse` хасагдсан.
  - `nexus.List()` map-ийн дарааллаар биш id-аар эрэмбэлж буцаана: замын холболт, migration, ажлын
    бүртгэл boot бүрд, replica бүрд ижил дарааллаар явна.
- **Яагаад:** шинжилгээний R16.
- **Хаана:** `backend/internal/console/setup/setup.go` (+ тест), `console/operator/bootstrap.go`,
  `backend/pkg/nexus/registry.go`, `backend/internal/raw_error_text_test.go`.
- **Хэрхэн шалгасан:** `gofmt -l` хоосон; тестийг PR-ийн CI ажиллуулна.
- **Үлдсэн (зориуд хөндөөгүй):** `requestBodyLimit` POST бүрд `nexus.List()`-ийг алхдаг хэвээр — цөмд
  модуль 0, зардал нь нэг RLock; кэшлэхэд бүртгэл хожим нэмэгдэх тохиолдлын дүрэм хэрэгтэй. Rollback-ийн
  context-ийн нийцгүй байдал нь DB/transaction-ийн ажлын хүрээнд. 15 с-ийн унших timeout ба 16 MB
  upload: nginx request body-г буферлэдэг эсэх нь энэ репогоос харагдахгүй — серверээс шалгах хэрэгтэй.

### Security — битүүмжлэлийн түлхүүрийг солих зам: хуучин түлхүүрээр уншдаг хоёр дахь түлхүүр (2026-11-12)

- **Юу:** `security.Open` одоо хоёр түлхүүр оролдоно. Эхлээд `INTEGRATION_ENCRYPTION_KEY`; GCM-ийн
  шалгалт унавал, шинэ заавал биш `INTEGRATION_ENCRYPTION_KEY_PREVIOUS` тавигдсан бол түүгээр.
  `security.Seal` үргэлж одоогийн түлхүүрээр бичнэ. **Шифрийн хэлбэр өөрчлөгдөөгүй** (nonce ‖ ciphertext,
  түлхүүрийн дугааргүй) — аль түлхүүр битүүмжилснийг GCM-ийн tag хэлнэ.
- **Яагаад:** суулгац ганц түлхүүртэй, солих замгүй байв: түлхүүр солигдох өдөр хадгалсан бүх нууц
  (TOTP, OIDC түлхүүр, холболтын токен) зэрэг уншигдахгүй болдог. Одоо хуучныг унших эрхтэй үлдээж
  байгаад дахин битүүмжилж болно.
- **Хамрах хүрээ:** бүх задлалт `security.Open`-оор дамждаг тул нэг засвар бүгдийг хамарна —
  операторын ба хэрэглэгчийн TOTP (`totp.Open`), OIDC гарын үсгийн түлхүүр, консолын нууцууд
  (`credentials`), байгууллагын холболтын secret/OAuth токен, хүний холболтын токенууд, e-ID v3-ийн
  `sessionSecret`, `nexus.SecretSealer`-ээр битүүмжилдэг app-ууд. (`PUSH_TOKEN_ENCRYPTION_KEY` нь өөр
  түлхүүр, өөр шифр — хөндөөгүй.)
- **Зан төлөв:** `…_PREVIOUS` тавиагүй бол урьдынхтай яг ижил. Хоёр түлхүүр хоёулаа таарахгүй бол
  урьдын алдаа үгчлэн (`the stored credential could not be decrypted (has INTEGRATION_ENCRYPTION_KEY
  changed?)`). Одоогийн түлхүүргүй, зөвхөн `…_PREVIOUS`-тай суулгац урьдын адил түлхүүргүйд тооцогдоно
  (`ErrNoEncryptionKey`). Хуучин түлхүүр үндсэнтэй ижил хэлбэрээр уншигдана (base64/hex 32 байт, эсвэл
  мөр → SHA-256); production-ийн асах шалгалт түүнийг шаардахгүй — үндсэн түлхүүрийг ч асах үед
  шалгадаггүй, хэрэглэх газар бүр шалгадаг хэвээр.
- **Операторт харагдах:** `…_PREVIOUS` тавигдсан үед асахад нэг WARN (`a previous sealing key is
  configured…`; одоогийн түлхүүргүй эсвэл хоёр түлхүүр ижил бол түүнийг хэлнэ), хуучин түлхүүрээр
  анх нээгдэхэд процесс бүр нэг WARN (`a stored credential was opened with the previous sealing
  key…`). Лог-д түлхүүр, нууц хэзээ ч орохгүй — зөвхөн хувьсагчийн нэр.
- **Хаана:** [`security/secretbox.go`](backend/internal/platform/security/secretbox.go)
  (`PreviousEncryptionKeyEnv`, `keyFrom`, `previousKey`, `ReportSealingKeys`),
  [`server/run.go`](backend/internal/server/run.go), [`.env.example`](.env.example),
  [`docs/OPERATIONS.md` — Битүүмжлэлийн түлхүүрийг солих](docs/OPERATIONS.md#битүүмжлэлийн-түлхүүрийг-солих),
  `env_reads_test.go`-ийн тайлбар. Migration, шинэ хамаарал байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр unit
  ([`secretbox_rotation_test.go`](backend/internal/platform/security/secretbox_rotation_test.go)):
  хуучин түлхүүрээр битүүмжилсэн нь солигдсоны дараа нээгдэнэ (`Sealer`-ээр ч); солих үед битүүмжилсэн нь
  шинэ түлхүүрээр бичигдсэн (previous-ийг хассаны дараа нээгдэнэ, хуучнаар ганцаар нээгдэхгүй); хоёр
  буруу түлхүүр → нэг түлхүүртэй үеийн алдаатай үгчлэн ижил; previous-гүй бол солигдсон түлхүүр алдаа
  хэвээр; зөвхөн previous → `ErrNoEncryptionKey`; base64 хэлбэрийн previous.
- **Үлдсэн:** **дахин битүүмжлэх ажил бичигдээгүй.** Хэрэгтэй зүйл: битүүмжилсэн багана бүрийн бүртгэл
  (`operator.operator_accounts.totp_secret`, `registry.user_totp.secret`,
  `registry.oauth2_signing_keys.private_key_pem`, `operator.platform_credentials.ciphertext`,
  `workspace.integrations.secret_ciphertext`/`oauth_ciphertext`, `registry.person_connectors`-ийн
  `token`/`refresh_token`/`client_secret`/`oauth_verifier`; app-уудын өөрийн хүснэгтийг цөм мэдэхгүй тул
  `SecretSealer`-д «дахин битүүмжил» гэсэн гэрээ хэрэгтэй) ба мөр бүрийг нээгээд шинэ түлхүүрээр бичдэг,
  дахин ажиллуулахад аюулгүй багц ажил. Тэр болтол `…_PREVIOUS` хэвээр үлдэнэ. Баримтжуулсан дараалал:
  хоёр түлхүүр уншдаг хувилбарыг гаргах → replica бүрд шинэ түлхүүр + хуучныг `…_PREVIOUS`-д → дахин
  битүүмжлэх → баталгаажуулах (WARN алга болсон) → `…_PREVIOUS`-ийг хасах. `docs/OPERATIONS.md`
  өөрчлөгдсөн тул мэдлэгийн багц (`pack.json`) хуучирсан — CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.

### Added — CI: миграцыг өгөгдөлтэй, өмнөх schema-тай сан дээр шалгадаг «Schema upgrade» job (2026-11-12)

- **Юу:** [`ci.yml`](.github/workflows/ci.yml)-д PR-д л ажилладаг шинэ job. Алхмууд:
  1. `main`-ийн миграцуудыг (PR-ийн merge commit-ийн эхний эцэг, `git archive HEAD^1 backend`)
     `main`-ийн өөрийн `cmd/migrate`-ээр хоосон Postgres-д ажиллуулна — тестийн shard-уудын ижил
     image, ижил тохиргоо.
  2. `main` дахь [`backend/testdata/upgrade/seed.sql`](backend/testdata/upgrade/seed.sql)-ээр мөр
     оруулна: байгууллага + админ гишүүн + профайл, иргэн + гэр + e-ID бичлэг, хоёрын партнер холбоо.
     `psql` нь service контейнерийнх (`docker exec`), runner-ийн image-ээс хамаарахгүй.
  3. PR-ийн `cmd/migrate up`-ийг дээр нь ажиллуулна; алдаа бүр job-ыг унагана.
  4. PR-ийн seed-ийг PR-ийн миграцаар үүссэн хоёр дахь хоосон серверт ажиллуулна — миграц seed-ийг
     хүчингүй болговол дараагийн PR-д биш, тэр PR-даа унана.

  Миграц, `backend/pkg/migrate`, `backend/cmd/migrate`, seed, `ci.yml`-ийн аль нь ч өөрчлөгдөөгүй бол
  эхний алхам үүнийг хэлээд (`::notice::`) Go суулгахгүй, юу ч барихгүй дуусна. Заавал шалгалт **биш**
  (`main`-ийн 14-т нэмээгүй), `main`-ийн push дээр ажиллахгүй. Журам:
  [DEVELOPMENT.md](DEVELOPMENT.md) «Миграцтай PR».
- **Яагаад:** шинжилгээний ops S10 — CI-д schema upgrade-ийн шалгалт байгаагүй. Бүх тест миграцыг
  хоосон санд ажиллуулдаг; default-гүй `NOT NULL` багана, байгаа мөр хангахгүй constraint, хоосон
  хүснэгт гэж тооцсон statement тэнд ногоон гараад анх суулгацын rollout дээр унана.
- **Шийдвэрүүд:**
  - «Өмнөх хувилбар» нь сүүлийн release tag биш, `main`-ийн толгой: суулгац `main`-аас гардаг тул
    түүний барьж буй schema нь тэр; tag татах шаардлагагүй, `fetch-depth: 2` хангалттай (Lint job
    `HEAD^1`-ийг аль хэдийн тэгж уншдаг).
  - Seed-ийг PR-аас биш `main`-аас уншина: суулгацын мөрүүд хуучин schema дор бичигдсэн. Тиймээс
    seed нь зөвхөн өөрийн commit-ийн schema-д хүчинтэй байхад болно, багана өөрчилсөн миграц seed-ээ
    мөн тэр PR-даа засаж чадна.
  - Seed-ийн statement бүр тестийн fixture-д (`last_admin_db_test.go`, `profiledetail_db_test.go`,
    `partners_db_test.go`) superuser-ээр аль хэдийн ажилладаг `INSERT` — уншаад зөв гэдгийг нь
    баталж болох цорын ганц хэлбэр.
  - **Coverage нэмээгүй.** Shard-уудад `-coverprofile` нэмбэл `-race` нь `atomic` горимыг албадаж,
    багц бүрийг тусад нь instrument хийж барина — заавал шалгалтуудыг удаашруулна. Тусдаа job бол
    DB-тэй бүх тестийг тав дахь удаагаа ажиллуулна (~10 runner-минут/PR, хоёр дахь flake гадаргуу);
    гарах тоог босго ч, түүх ч, уншигч ч хэрэглэхгүй. Локалд ажиллуулж үзэх боломжгүй тул
    instrument хийсэн гүйлт бүтэн ногоон гарахыг уншаад батлах аргагүй.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. Workflow-ийг уншиж мөрдсөн: action-ий SHA pin-үүд
  репод байгаа хоёр (`checkout`, `setup-go`), `permissions: contents: read`, `timeout-minutes: 15`.
  Seed-ийн багана, constraint, trigger-ийг `00169_baseline.sql` ба 00170–00207-той тулгасан. Анхны
  бодит гүйлт нь энэ PR-ийн CI (`ci.yml` өөрчлөгдсөн тул job бүтнээрээ ажиллана; `main`-д seed
  хараахан байхгүй тул энэ удаа PR-ийнхийг хэрэглэнэ).
- **Үлдсэн (S10):** coverage (дээрх шалтгаанаар); бодит API-тай full-stack e2e — ажиллаж буй стек,
  тогтвортой fixture шаардана (одоогийн Playwright API-г хуудсанд stub хийдэг). Job-ын хугацаа
  хэмжигдээгүй (тооцоо: шалгах зүйлгүй үед <1 мин, байвал 3–4 мин). Seed-д байхгүй хэлбэрийн мөр,
  том хүснэгт дээрх хугацаа/түгжээг энэ job барихгүй.

### Fixed — `request()` хариугүй дуудлагыг 60 секундэд орхиж, сүлжээний мөрөөр хэлдэг болсон (2026-11-12)

- **Юу:** `frontend/src/shared/api/request.ts` дуудлага бүрд `AbortController`-оор хугацаа тавина:
  анхдагч `REQUEST_TIMEOUT_MS` = 60 с, дуудлага бүр `timeout: <мс>`-ээр өөрийнхийг, `timeout: false`-аар
  хугацаагүйг сонгоно. Хугацаа дуусвал `TimeoutError` шидэгдэж, `describeError` түүнийг
  `base.error.network` («Сүлжээнд холбогдсонгүй…») мөрөөр хэлнэ — дуудагчийн өөрийн цуцлалт
  (`AbortError`) хэвээр, шалтгаантайгаа дамжина.
- **Яагаад:** хариу өгөхгүй холболт (чимээгүй болсон сүлжээ, холболтыг барьсан proxy) дээр дэлгэц
  ачааллын тэмдэгтэйгээ үүрд үлддэг байв (frontend-ийн шинжилгээ, R11).
- **Яагаад 60 с:** API-ийн өөрийн бичих хугацаа 40 с (`backend/internal/server/run.go` `writeTimeout` =
  e-ID-ийн long poll 25 с + 15 с; туслахын хариу дотроо 30 с-д дуусна), хугацааг сунгадаг handler байхгүй.
  Тиймээс сервер үргэлж түрүүлж хариулна, эсвэл холболтоо хаана — клиент хэзээ ч серверээс өмнө
  бууж өгөхгүй. Цаг хариу **эхлэхэд** (толгой ирэхэд) зогсоно: урт таталт (PDF, тайлангийн экспорт)
  таслагдахгүй.
- **Хугацаагүй дуудагчид (`timeout: false`):** файл илгээдэг дөрөв — `esign.upload`, `esign.signFile`,
  `esign.saveToConnector`, `integrations.driveUpload` (илгээх хугацаа нь хүний сүлжээнийх); сервер
  талын дөрөв — `fetchStorefrontOnServer`, `siteStateOnServer`, `consoleURLOnServer`,
  `/.well-known/oauth-authorization-server` (signal-тай fetch-ийг React нэг render дотор давхардуулж
  нэгтгэдэггүй тул хуучин хэвээр нь үлдээв). `timeout: false` үед fetch-д signal огт нэмэгдэхгүй.
- **Хаана:** `frontend/src/shared/api/request.ts`, `frontend/src/shared/api/error.ts`,
  `frontend/src/features/esign/api.ts`, `frontend/src/features/integrations/api.ts`,
  `frontend/src/features/store/storefront.ts`, `frontend/src/shared/setup.ts`,
  `frontend/src/app/.well-known/oauth-authorization-server/route.ts`, тест: `frontend/tests/request.test.ts`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (vitest хуурамч цагтай: анхдагч хугацаа, өөрийн
  хугацаа, `false`, хариу эхлэхэд цаг зогсох, дуудагчийн цуцлалт; tsc). Дуудагчдыг ангиллаар уншсан:
  upload (multipart 4), туслах/AI, тайлан ажиллуулах/экспорт, гарын үсэг (e-ID poll, HSM), blob таталт.
- **Үлдсэн:** сервер талын дөрвөн дуудлага хугацаагүй хэвээр (унтарсан backend дээр SSR хүлээнэ);
  хариуны биеийг унших үе хугацаагүй (толгой ирсний дараа гацсан бие).

### Changed — Release: tag-ийг эхлээд шалгана, CI давсан commit-ийг дахин тестлэхгүй, proxy-ийн алхам хасагдав (2026-11-12)

- **Юу** ([`release.yml`](.github/workflows/release.yml)):
  - **Шинэ эхний job «Check the tag»** (хэдхэн секунд). Гурван зүйлийн аль нэг нь биелээгүй бол
    шалтгаанаа хэлж унана, release гарахгүй, App Store-д мэдэгдэхгүй:
    нэр нь `backend/vX.Y.Z` хэлбэртэй; tag нь **annotated** (GitHub-ийн API-аас асууна — checkout
    түлхсэн tag-ийг commit руу заасан ref болгож татдаг тул локалд бүх tag lightweight харагдана);
    тэр commit-ийн `CHANGELOG.md`-д `## [X.Y.Z]` хэсэг бий. Өмнө нь lightweight tag чимээгүй release
    болдог, хэсэггүй tag «See CHANGELOG.md» гэсэн тэмдэглэлтэй гардаг байв.
  - **`PlatformVersion` tag-аас зөрвөл анхааруулга, алдаа биш.** Хоёр тоог зориуд тулгадаггүй
    ([DISTRIBUTION.md](docs/DISTRIBUTION.md), `release.yml`-ийн «Record both version numbers»);
    тэр шийдвэрийг өөрчлөөгүй.
  - **CI аль хэдийн давсан commit-ийг дахин тестлэхгүй.** Tag-тай commit-ийг `main` руу түлхсэн
    `ci.yml`-ийн амжилттай гүйлт байвал «Verify the tagged commit» алгасагдаж, «Publish» шууд
    ажиллана (`ci.yml`-ийн «Already tested»-ийн хайлтын хэлбэр). Олдохгүй бол — CI дуусаагүй, улаан,
    `main`-ийн толгой байгаагүй commit, эсвэл хайлт өөрөө амжилтгүй — урьдын адил migrate + бүтэн
    `go test -race -p 1 ./...` ажиллана. Job-ын нэрс хэвээр.
  - **«Warm the Go module proxy» алхам хасагдав.** Модуль хувийн тул нийтийн proxy уншиж чадахгүй,
    distribution түүнээс асуудаггүй (`GOPRIVATE`); алхам release бүрд зургаан оролдлого, 2 минутын
    хүлээлт, нэг анхааруулгаар дуусаж, модулийн зам ба хувилбарыг нийтийн үйлчилгээнд хэлдэг байв.
  - **`timeout-minutes`:** Check the tag 5, Verify 40, Publish 10.
- **Журам** ([DEVELOPMENT.md — Release ба deploy](DEVELOPMENT.md#release-ба-deploy), 1 ба 3):
  анхдагч нь release-гүй merge. PR release-тэй байх гурван тохиолдол (distribution хүлээж буй
  өөрчлөлт · даруй авах ёстой аюулгүй байдлын засвар · ажлын багцын төгсгөл, өдөрт ихдээ нэг) ба
  tag-ийг `main`-ийн CI ногоон болсны дараа тавих нь нэг газар бичигдэв.
- **Яагаад:** 2026-10-30 – 11-12-ны 14 хоногт 97 `backend/v*` tag (өдөрт 2–11) гарсан — өөрийн
  «засвар бүрд хувилбар гаргахгүй» дүрмийн эсрэг. Release бүр CI-ийн аль хэдийн шалгасан commit-ийг
  ~13 минут дахин тестэлж, 2 минутыг хэзээ ч амжилтгүй proxy-ийн алхамд зарцуулдаг байв. 97 tag-ийн
  34 нь lightweight (`git for-each-ref refs/tags/backend`).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. `release.yml` зөвхөн `backend/v*` tag дээр ажилладаг
  тул PR-ийн CI түүнийг ажиллуулахгүй — **анхны бодит шалгалт нь merge-ийн дараах эхний release**.
  Хайлтын хэлбэр, action-ий SHA pin-үүдийг `ci.yml`-ээс авсан; шинэ action нэмээгүй. 97 tag бүгд
  `backend/vX.Y.Z` хэлбэртэй, түүвэрлэсэн tag-ууд дээр `PlatformVersion` = tag (`git tag -l`, `git show`).
- **Үлдсэн:**
  - Одоо байгаа tag-ууд хөндөгдөөгүй: 34 lightweight tag хэвээр (сүүлийн хоёр — `1.145.0`, `1.146.0` —
    мөн lightweight), tag-гүй `1.115.0`, `1.115.1`; `1.128.0`, `1.99.0` tag-тай ч GitHub release-гүй
    (сүүлийнх нь 2026-11-12-ны шинжилгээнээс, энэ өөрчлөлтөөр дахин шалгаагүй).
  - Release-ийн давтамж бол дадал, код биш: «өдөрт ихдээ нэг ердийн release» гэсэн тоог эзэн нь
    батлах эсвэл өөрчлөх ёстой. CI үүнийг шалгадаггүй.
  - CI давсан commit дээр release-ийн хуваагдаагүй (нэг сан дээрх) тест ажиллахаа больсон. Тэр гүйлт
    `1.128.0` дээр хуваасан CI-д харагдаагүй тестийн дарааллын хамаарлыг илрүүлж байсан; ийм хамаарал
    одоо зөвхөн CI-гүй commit дээр tag тавихад л харагдана.
  - Tag түлхэгдсэний дараа л шалгагддаг хэвээр: «Check the tag» унасан tag репод үлдэнэ (гараар
    засна).
  - `DEVELOPMENT.md` өөрчлөгдсөн тул commit хийгдсэн `pack.json` хуучирсан — PR-ийн CI-ийн
    «Knowledge pack» artifact-аас шинэчилнэ.

### Fixed — OAuth клиентийн буцах хаягийн жагсаалт тоо, уртын хязгаартай (2026-11-12)

- **Юу:** OAuth/OIDC клиент бүртгэх, засахад (`ssoclients.Service.Normalise`) `redirect_uris` ба
  `post_logout_redirect_uris` тус бүр **50-аас илүүгүй**, хаяг бүр **2048 тэмдэгтээс илүүгүй**. Давбал 400:
  `a client may register at most 50 redirect_uris and 50 post_logout_redirect_uris`,
  `a redirect_uri may be at most 2048 characters` (утгыг нь хариунд буцааж бичихгүй).
- **Яагаад:** schema мөр бүрийн уртыг `varchar(n)`-ээр хязгаарладаг ч `text[]`, `jsonb`, `bytea` баганад
  хязгаар байхгүй (`schema_hygiene_test.go` зөвхөн `text`-ийг шалгадаг). Клиентээс шууд ирдэг `text[]`
  нь энэ хоёр багана; урьд нь зөвхөн хүсэлтийн биеийн 64 KiB хязгаар л барьдаг байв.
- **Шалгаад өөрчлөөгүй (аль хэдийн хязгаартай):** `grant_types`, `scopes` — зөвшөөрөгдсөн толиос л авна,
  давхардал хасагдана; `integrations.config` — бие 32 KiB (`integration/handlers.go`);
  `esign_settings.*` — бие 1 MiB (`signing/esign.go` `decodeJSON`); `audit_events.details`,
  `operator_audit.before/after`, `user_*_identities.claims`, `ai_knowledge.embedding` — сервер өөрөө
  бүтээдэг, клиентийн оролт биш.
- **Хаана:** [`ssoclients/service.go`](backend/internal/workspace/ssoclients/service.go),
  [`errors.go`](backend/internal/workspace/ssoclients/errors.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр `TestWhatARegistrationIsRefusedFor`-ийн дөрвөн
  шинэ мөр ([`service_test.go`](backend/internal/workspace/ssoclients/service_test.go)).
- **Үлдсэн — өгөгдлийн сангийн хязгаар (загвар, энэ багцад хийгээгүй):** амьд өгөгдөл дээр хоёр
  алхмаар, тус тусдаа release-ээр.
  1. Одоо байгаа хамгийн их утгыг хэмжинэ (`SELECT max(cardinality(redirect_uris)),
     max(pg_column_size(details)) …`) — хязгаарыг түүнээс дээш тавина.
  2. Release A — шинэ бичилтийг шалгана, хуучин мөрийг уншихгүй (богино ACCESS EXCLUSIVE):
     - `ALTER TABLE workspace.oauth2_clients ADD CONSTRAINT oauth2_clients_redirect_uris_bound CHECK (cardinality(redirect_uris) <= 50 AND length(array_to_string(redirect_uris, '')) <= 102400) NOT VALID;`
     - `ALTER TABLE workspace.oauth2_clients ADD CONSTRAINT oauth2_clients_post_logout_bound CHECK (cardinality(post_logout_redirect_uris) <= 50 AND length(array_to_string(post_logout_redirect_uris, '')) <= 102400) NOT VALID;`
     - `ALTER TABLE workspace.oauth2_clients ADD CONSTRAINT oauth2_clients_lists_bound CHECK (cardinality(grant_types) <= 16 AND cardinality(scopes) <= 64) NOT VALID;`
     - `ALTER TABLE workspace.report_schedules ADD CONSTRAINT report_schedules_recipients_bound CHECK (cardinality(recipients) <= 50 AND length(array_to_string(recipients, '')) <= 16000) NOT VALID;`
     - `ALTER TABLE workspace.report_schedules ADD CONSTRAINT report_schedules_params_size CHECK (pg_column_size(params) <= 16384) NOT VALID;`
     - `ALTER TABLE workspace.integrations ADD CONSTRAINT integrations_config_size CHECK (pg_column_size(config) <= 65536) NOT VALID;`
     - `ALTER TABLE workspace.audit_events ADD CONSTRAINT audit_events_details_size CHECK (pg_column_size(details) <= 65536) NOT VALID;`
     - `ALTER TABLE operator.operator_audit ADD CONSTRAINT operator_audit_state_size CHECK (pg_column_size(before) <= 262144 AND pg_column_size(after) <= 262144) NOT VALID;`
     - `ALTER TABLE registry.user_eid_identities ADD CONSTRAINT user_eid_identities_claims_size CHECK (pg_column_size(claims) <= 65536) NOT VALID;` (мөн `user_sso_identities`)
     - `ALTER TABLE workspace.esign_documents ADD CONSTRAINT esign_documents_pdf_size CHECK (octet_length(original_pdf) <= 26214400 AND (signed_pdf IS NULL OR octet_length(signed_pdf) <= 31457280)) NOT VALID;` (мөн `esign_sign_sessions`-ийн PDF баганууд, `esign_settings`-ийн jsonb)
  3. Release B — хүснэгт бүрд `ALTER TABLE … VALIDATE CONSTRAINT …;` (SHARE UPDATE EXCLUSIVE,
     бичилтийг зогсоохгүй; хуучин мөр зөрчвөл унана — тиймээс 1-р алхам).
  - `pg_column_size` шахагдсан хэмжээг буцаадаг; яг хэмжээ хэрэгтэй бол `octet_length(col::text)`.
  - `workspace.report_schedules`-ийг цөм өөрөө HTTP-ээр авдаггүй (`nexus.ReportSchedules` гэрээгээр
    модуль бичнэ); апп талын хязгаар тавихад `pkg/nexus`-д шинэ алдаа экспортлох хэрэгтэй тул
    тусдаа ажил.

### Changed — Гадагш дуудлагын хэмжилт дөрвөөс долоон систем болж, баримт яг юу хэмжигддэгийг нэрлэдэг болов (2026-11-12)

- **Юу:** `external_request_duration_seconds{system,operation,status}` дээр гурван систем нэмэгдсэн:
  `gerege_api` (`send_email`, `send_sms` — Gerege API Gateway), `registry` (`catalog`,
  `core_releases` — аппын бүртгэл), `apns` (`push`). Label-ийн олонлог хаалттай хэвээр: URL, хост,
  байгууллага, хэрэглэгч label болохгүй. APNs-ийн хувьд Apple-ийн өгсөн хариу (татгалзсан токен ч)
  амжилттай дуудлага, зөвхөн хариу ирээгүй нь алдаа. Консолын «Гадаад системүүд» жагсаалтад мөн гурав
  нэмэгдсэн (хэмжилтгүй бол `unknown`).
- **Яагаад:** [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) «дуудлага бүр хэмжигдэнэ» гэж байсан ч
  зөвхөн `eid`, `esign`, `gemini`, `emailverify` хэмжигддэг байв (шинжилгээний R13).
- **Хаана:** `backend/internal/platform/telemetry/external.go`, `platform/geregecore/email.go`,
  `platform/sms/sms.go`, `platform/catalog/fetch.go`, `platform/corerelease/corerelease.go`,
  `workspace/pushtokens/apns.go`, `console/observability/observability.go`; баримт —
  `ARCHITECTURE.md` (хэмжигддэг долоо ба хэмжигддэггүй дуудлагын жагсаалт),
  [`RUNBOOKS.md`](docs/RUNBOOKS.md), [`systems/README.md`](docs/systems/README.md),
  [`systems/MONITORING.md`](docs/systems/MONITORING.md).
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`; build ба тестийг PR-ийн CI баталгаажуулна.
- **Үлдсэн:** гарын үсгийн ёслолын TSA/OCSP/CRL/CA дуудлага, Gerege Core-ийн лавлах (олдоогүй гэсэн
  хариу алдаа биш тул тусад нь ангилах хэрэгтэй), консолын GitHub/GitLab дуудлага хэмжигдээгүй.
  Байгууллагын тохируулсан хаяг руу хийх дуудлага (webhook, MCP, OIDC, Drive, Dropbox) зориуд
  орхигдсон — тэдний буруу тохиргоо операторын дохиог өдөөх ёсгүй. `NexusExternalSystem*` дохионы
  дүрэм `system`-ээр бүлэглэдэг бол шинэ гурван системд мөн үйлчилнэ.

### Security — Native клиентийн Release build ажиллах үеийн дарж бичилтийг хүлээж авахаа больсон (2026-11-12)

- **Юу:** гаргасан (Release) build-ийг эхлүүлж байгаа хүн орчны хувьсагч эсвэл хэрэглэгчийн
  тохиргоогоор аппын серверийг сольж, TLS pinning-ийг унтрааж чаддаг байв. Одоо эдгээр нь зөвхөн
  Debug build-д.
  - **macOS, iOS:** `API_BASE_URL` орчны хувьсагчийг `AppConfig.baseURL` зөвхөн `#if DEBUG` дотор
    уншина — нэвтрэлт, ажлын муж, гүүрийн итгэдэг origin гурвуулаа тэр хаягийг дагадаг. Release-д
    хаяг нь Info.plist `BrandHost`. `UserDefaults["security.tlsPinning"] = false` унтраалга
    `PinnedSessionDelegate`-ээс хасагдсан: Release-д pinning үргэлж асаалттай.
  - **Android:** `SharedPreferences["security.tlsPinning"]` унтраалга хасагдсан
    (`TlsPinning.enabled()` = Release build эсэх). Түүнийг бичдэг дэлгэц аппад байгаагүй; серверийн
    хаяг аль хэдийн build-ийн тогтмол.
  - **Windows:** Release build зөвхөн `appsettings.json`-ийг уншина — `DOTNET_ENVIRONMENT` /
    `EIDMNG_ENVIRONMENT`-оор орчин сонгохгүй (үргэлж `Production`), `EIDMNG_…` ба бусад орчны
    хувьсагч, `appsettings.{ENV}.json`, user secrets тохиргооны эх биш; `appsettings.Development.json`
    (`http://localhost:3000`, pinning унтраалттай) Release-ийн гаралтад хуулагдахгүй.
- **Яагаад:** тухайн төхөөрөмж дээр аппыг эхлүүлж чадах (shortcut, launch agent, `defaults write`)
  хэн ч гарын үсэгтэй жинхэнэ аппыг өөрийн сервер рүү зааж, иргэнийг тэнд e-ID-ээр нэвтрүүлж чадна.
- **Хаана:** `native-apps/desktop/macos/Core/Network/AppConfig.swift`, `APIClient.swift` (тайлбар),
  `Infrastructure/Security/Pinning/PinnedSessionDelegate.swift`;
  `native-apps/mobile/android/…/net/TlsPinning.kt`;
  `native-apps/desktop/windows/src/NexusDesktop.Client/Hosting/AppHost.cs`, `NexusDesktop.Client.csproj`;
  [SHELL_CONTRACT §8a](docs/SHELL_CONTRACT.md), [MACOS.md](docs/native/MACOS.md),
  [IOS.md](docs/native/IOS.md), [WINDOWS.md](docs/native/WINDOWS.md),
  [SHELL_KIT.md](docs/native/SHELL_KIT.md), `desktop/macos/SECURITY-HARDENING.md`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. PR-ийн CI: Windows-ийг Release-ээр барьдаг тул
  `AppHost.cs`-ийн Release салаа (`Sources.Clear()` + ганц `appsettings.json`) компайл хийгдэнэ,
  Debug салаа (хуучин мөрүүд, өөрчлөгдөөгүй) хийгдэхгүй. Apple-ийг Debug-ээр барьдаг тул
  `AppConfig`-ийн `#if DEBUG` салаа компайл хийгдэнэ; `PinnedSessionDelegate`-ийн Release салаанаас
  хассан найман мөрийг (`#else` доторх `guard`) **ямар ч PR job компайл хийхгүй** — зөвхөн
  `native-release.yml`. Android-ийг Debug-ээр барина (Kotlin-д нөхцөлт компайл байхгүй тул
  өөрчлөлт бүхэлдээ компайл хийгдэнэ). Ажиллах үеийн зан төлөвийг төхөөрөмж дээр шалгаагүй.
- **Үлдсэн:** TLS шалгадаг proxy-ийн ард ажилладаг хэрэглэгчид native нэвтрэлт хийж чадахгүй
  (өмнөх унтраалга нь UI-гүй, `defaults write`-аар л байсан). Windows-ийн unpackaged exe-ийн
  хажуудах `appsettings.json`-ийг хэрэглэгч засаж чадна — MSIX багцад файл зөвхөн уншигдана.
  `AppConfig.kt`-ийн `prefs()` дуудагчгүй үлдсэн. `BRAND_NAME` орчны хувьсагч (macOS-ийн menu bar
  дахь нэр) хэвээр — харагдах шошго л. Apple-ийн Debug build pin шалгахгүйгээс гадна серверийн
  гэрчилгээг огт үнэлэлгүй хүлээж авдаг (`PinnedSessionDelegate`-ийн `#if DEBUG`) — тайлбар нь
  «системийн trust хэвээр» гэдэг; энэ өөрчлөлтөд хөндөөгүй.

### Fixed — Native клиентүүдийн дунд зэргийн олдворууд: баримт үнэнээ хэлдэг болсон, хатуужилт, CI (2026-11-12)

- **Session хаана амьдардгийг баримт үнэнээр хэлдэг болсон; iOS-д нөөцлөлтөөс хассан.**
  `native-apps/README.md` «Identity нь snapshot, session биш. Bearer token байхгүй» гэдэг байв.
  Бодит байдал: Keychain / Keystore / DPAPI-д зөвхөн identity snapshot (нэр, дугаар) байна; жинхэнэ
  итгэмжлэл болох `session_token` cookie нь webview-ийн cookie санд (Windows-д нэмээд DPAPI vault-д),
  сервер түүнийг Bearer-ээр ч хүлээж авдаг. Биометр/эзний хаалга дэлгэцийг л түгжинэ — cookie-г
  шифрлэхгүй; macOS зөвхөн нээгдэхэд асууна, Windows-д хаалга байхгүй. README-ийн 2-р зарчим одоо
  платформ бүрээр яг тэгж бичсэн ([README](native-apps/README.md), [IOS.md](docs/native/IOS.md),
  [WINDOWS.md](docs/native/WINDOWS.md), `NexusApp.swift`, `AppState.swift`, `WorkAreaSession.swift`-ийн
  тайлбар). Хямд хатуужилт: **iOS** — `Library/Cookies`, `Library/WebKit` хоёр хавтсыг апп эхлэх бүрд
  нөөцлөлтөөс хасна (`WorkAreaSession.excludeFromBackup`, `isExcludedFromBackup`) — шинэ. Аль хэдийн
  байсан нь: гарахад cookie устаж сервер дээрх session дуусдаг (дөрвөн клиент); webview-ийн сан
  аппын хувийн; Android `allowBackup="false"` + `data_extraction_rules.xml`. Хийгээгүй нь: cookie-г
  Keychain/Keystore руу зөөх (дахин загварчлал); webview-ийн санг non-persistent болгох (апп нээх бүрд
  e-ID нэвтрэлт шаардана); macOS-ийн Time Machine-ээс хасах (sandbox-гүй build-д `~/Library/Cookies`
  бусад апптай дундын тул хавтсаар нь хасч болохгүй); Windows-ийн давхар хадгалалт ба эзний хаалга.
  **Шалгасан:** локалд юу ч ажиллуулаагүй; Swift өөрчлөлтийг PR-ийн `macos` job (macOS + iOS Debug
  build) компайл хийнэ. Нөөцлөлтөөс хасагдсан эсэхийг төхөөрөмж дээр шалгаагүй.
- **Платформын матриц: клиент бүрийн зөрүүг хөтлөх нэг файл, CI-д тулгагддаг.** Дөрвөн клиент
  гүүрээр өөр зүйл зарлаж, аюулгүй байдлын өөр шинжтэй (Windows-д эзний хаалга байхгүй, Android,
  Windows-д нууц үгээр нэвтрэлт байхгүй г.м.) атал түүнийг нэг дор харуулах зүйл байгаагүй. Шинэ
  `native-apps/shared/platform-matrix.json`: клиент бүрийн `bridge` (method, event, capability) ба
  арван шинж (pinning, эзний хаалга, snapshot-ийн хадгалалт, session хаана, нөөцлөлт, нууц үгээр
  нэвтрэх, файл оруулах, хадгалах, дэлгэцийн хамгаалалт, anti-tamper); хүснэгт нь
  [SHELL_KIT.md](docs/native/SHELL_KIT.md)-д гараар. `scripts/check-shell-contract.mjs` (`guard`
  job) хоёр зүйлийг тулгана: `bridge` нь клиентийн `shell-manifest` зарлалтай яг таарах, баримтын
  мөр бүр JSON-ий мөртэй үг үсгээр таарах. Шинжийн утга үнэн эсэхийг скрипт шалгаж чадахгүй — гараар.
  **Шалгасан:** локалд юу ч ажиллуулаагүй (node ч); скриптийг уншиж мөрдсөн, хүснэгтийн арван мөрийг
  JSON-ий утгатай `diff`-ээр тулгасан; `guard` job PR дээр гүйнэ. **Үлдсэн:** Windows-ийн файл
  оруулах/хадгалах мөр нь WebView2-ийн анхдагч зан төлөвийн тухай таамаг — төхөөрөмж дээр шалгаагүй.
- **Кодын хажуудах хуучирсан, зөрчилтэй баримтууд.** Мөр бүрийг кодтой тулгаж зассан; зан үйл
  өөрчлөгдөөгүй.
  - `desktop/macos/README.md`: «e-ID Mongolia macOS Desktop» гарчиг, байхгүй `../../server`,
    `../../web` хавтсаар локал туршилт — богино, одоогийн байдлаар дахин бичсэн.
  - `desktop/windows/README.md`: өмнөх бүтээгдэхүүнийг (RP header, HMAC, `PasswordVault`, Windows
    Hello, FCM, `EIDMNG__` угтвар) тайлбарладаг байв — дахин бичсэн; `BACKEND-INTEGRATION.md`-д
    «түүхэн тэмдэглэл» гэсэн толгой.
  - `desktop/macos/SECURITY-HARDENING.md`: «App Sandbox ❌» (асаалттай), «Keychain (bearer +
    device_secret) + HMAC ✅» (тийм зүйл байхгүй — snapshot л), pin багц «LE E7 + E8 завсрын»
    (ISRG Root X1, X2, YE — үндэс л), `enforce()` «dashboard, token sign»-ээс дуудагддаг гэсэн
    (хоёр цэг: эхлэл, `ShellView`).
  - [MACOS.md](docs/native/MACOS.md): pinning «асаасан үед л» (анхдагчаар асаалттай), «App
    Sandbox байхгүй», байхгүй `DashboardPage.swift`, зүүн цэс ба `AppStatusFooter`, snapshot-ийн
    байхгүй талбарууд (`documentNumber`, `certificateLevel`, `loginAt`).
  - [IOS.md](docs/native/IOS.md): «iOS эхлэх бүрд нэвтрэх дэлгэцээс эхэлнэ» (түгжээ
    `restoreSessionFromKeychain`-ийг дууддаг); [ANDROID.md](docs/native/ANDROID.md): дөрвөн
    табтай самбар, `ScannerScreen`, `SavedStore` (кодод алга — хоёр таб: Work, Тохиргоо);
    [WINDOWS.md](docs/native/WINDOWS.md)-ийн толгой; `shared/IPC_CONTRACT.md`-ийн «origin нь
    шугамын domain» (бүх клиент нэг гарал).
  - [native-apps/README.md](native-apps/README.md): «вэб бүрхүүл БИШ» (нимгэн бүрхүүл), «гурван
    клиент» (Windows-тэй дөрөв), «7 хэл» (2), нэрийг `POST /api/dashboard`-аас (poll-ын `identity`-ээс),
    «ширээн дээр PDF гарын үсэг, токен бий» (2026-10-15-нд хасагдсан).
  - Кодын тайлбар: `Endpoints.swift` («Dev нэвтрэх»-ийг зөвхөн Debug санал болгодог гэсэн —
    серверийн `mock` туг шийддэг), `IdentityStore.kt` («Bearer session байхгүй»).
  **Шалгасан:** мөр бүрийг эх файлаас уншиж; холбоосыг PR-ийн `check-doc-links.mjs` шалгана.
  **Үлдсэн:** `native-apps/desktop/macos/CLAUDE.md` (энэ ажлаар хөндөөгүй файл) `L10nCatalog`
  генератор ба `security.tlsPinning` унтраалгыг дурдсан хэвээр — доорх хоёр өөрчлөлтийн дараа
  хуучирсан, хүн засна.
- **TLS pin таарахгүй бол чимээгүй биш, тодорхой; эргүүлэх журам бичигдсэн.** Pinning хэвээр
  (гурван ISRG үндэс, зөвхөн native HTTP дуудлага). Гурван засвар: **macOS/iOS** — pin-ийн
  татгалзал `URLError.cancelled` болж ирдэг, нэвтрэх widget түүнийг цуцлалт гэж үл тоодог байсан
  тул хэрэглэгчид **юу ч гардаггүй** байв; `APIClient` одоо хэн ч цуцлаагүй цуцлалтыг
  `APIError.untrustedServer` («Серверийн гэрчилгээг баталгаажуулж чадсангүй…») болгоно. **Android** —
  OkHttp-ийн англи, гэрчилгээний гинжтэй мессежийн оронд мөн өгүүлбэр (`UntrustedServerException`,
  `Widget_Untrusted`, mn + en). **Windows** — `RequireCertificatePinning=true` атал pin жагсаалт
  хоосон бол чимээгүй системийн trust руу шилждэг байсан (fail open); одоо бүх дуудлагыг
  татгалзаж логт бичнэ, pin таараагүй холболт бүр логт. [SHELL_CONTRACT §8a](docs/SHELL_CONTRACT.md):
  pinning юунаас хамгаалдаг/үгүй, pin амьдардаг зургаан файл, хэзээ эргүүлэх, дөрвөн алхамт дараалал,
  яаралтай тохиолдол. Нөөц pin нэмээгүй: багц аль хэдийн гурван үндэстэй; LE-ээс гадуурх нөөц CA нь
  эзний шийдвэр. **Хаана:** `desktop/macos/Core/Network/APIClient.swift`;
  `mobile/android/…/net/ApiClient.kt`, `ui/EidLoginWidget.kt`, `res/values*/app_strings.xml`;
  `desktop/windows/src/NexusDesktop.Infrastructure/DependencyInjection.cs`. **Шалгасан:** локалд юу
  ч ажиллуулаагүй; гурвуулаа PR-ийн CI-д компайл хийгдэнэ (Swift нь `#if`-ийн гадна, Windows нь
  Release салаа). Pin таарахгүй нөхцлийг аль ч клиент дээр бодитоор үүсгэж шалгаагүй — Debug build
  pin шалгадаггүй. **Үлдсэн:** Windows хэрэглэгчид «сүлжээний алдаа» л харна (шалтгаан логт).
- **Хэн ч хэрэглэдэггүй гаралт хөтөлдөг орчуулгын үлдсэн хоёр генератор хасагдсан.** Өглөөний
  өөрчлөлт (`generated-i18n/`, `sync-i18n.sh`, frontend-ийн экспортлогч) гурван механизмын нэгийг
  хассан; үлдсэн хоёр нь хоосон гаралттай байв: `desktop/macos/scripts/gen_l10n.py` Windows-ийн
  `.resw`-ээс `L10nCatalog.swift` үүсгэдэг — хоёр толь хоёулаа `[:]`; `mobile/android/scripts/gen_from_swift.py`
  тэр каталогоос `eid_strings.xml` үүсгэдэг — файл үүсдэггүй, гэхдээ CI-ийн `android` job скриптийг
  ажиллуулаад `git diff` хийсээр байв. Хоёр скрипт, `L10nCatalog.swift`, CI-ийн хоёр алхам хасагдсан;
  `LocalizationService` каталогоос хайхаа больсон (өөрийн хүснэгт → монгол → түлхүүр — үр дүн ижил,
  каталог хоосон байсан). Баримт, тайлбарт үлдсэн `EidColors.kt`, `eid_strings.xml`, `gen_*`-ийн
  дурдлага зассан ([README](native-apps/README.md), [MACOS.md](docs/native/MACOS.md),
  [IOS.md](docs/native/IOS.md), [ANDROID.md](docs/native/ANDROID.md), `Loc.cs`, `Theme.swift`,
  `themes.xml`, workflow-ийн толгой). Path trigger-т үлдэгдэл байгаагүй. **Шалгасан:** `git grep`-ээр
  `L10nCatalog`, `gen_l10n`, `gen_from_swift`, `generated-i18n`, `sync-i18n` — код, workflow, баримтад
  үлдээгүй (түүхийг хэлсэн мөр ба `desktop/macos/CLAUDE.md`-аас бусад); Swift өөрчлөлтийг `macos` job
  компайл хийнэ. **Үлдсэн:** мөрүүд гурван клиентэд гараар гурав хуулбартай хэвээр, хооронд нь
  тулгах шалгалт байхгүй.
- **Apple клиентийн хувилбар нэг газраас.** iOS-ийн `project.yml` `MARKETING_VERSION 1.0.0` /
  `CURRENT_PROJECT_VERSION 3` гэдэг ч `info.properties`-д хувилбарын түлхүүр байгаагүй тул xcodegen
  `NexusMobile-Info.plist`-д өөрийн анхдагч `1.0` / `1`-ийг бичдэг байв — репогоос барьсан build бүр
  build дугаар 1-тэй. macOS-д тохиргоо build `11`, plist `13` гэж зөрсөн байв. Одоо хоёр клиентэд
  `info.properties` → `CFBundleShortVersionString: $(MARKETING_VERSION)`, `CFBundleVersion:
  $(CURRENT_PROJECT_VERSION)`; хадгалагддаг хоёр plist мөн тэгж; macOS-ийн тохиргоо `13` болсон (plist-д
  явж байсан тоо — ахиулалт биш). Үр дүнд iOS апп `1.0.0 (3)`, macOS `1.1.0 (13)` гэж мэдээлнэ.
  Android (`build.gradle.kts`), Windows (`Package.appxmanifest`) аль хэдийн нэг эхтэй — хөндөөгүй.
  Дөрвөн клиентийн хувилбар хаана амьдардгийг [README](native-apps/README.md) хүснэгтээр бичсэн;
  [MACOS.md](docs/native/MACOS.md)-ийн «1.0.9 (10)» зассан. **Хаана:** `desktop/macos/project.yml`,
  `Info.plist`; `mobile/ios/project.yml`, `NexusMobile-Info.plist`. **Шалгасан:** локалд юу ч
  ажиллуулаагүй; `macos` job хоёр аппыг барина (plist-ийн хувьсагч буруу бол build унахгүй, хоосон мөр
  болно — барьсан аппын plist-ийг уншиж шалгаагүй). **Үлдсэн:** iOS-ийн store-д өмнө нь гараар ямар
  build дугаар илгээснийг мэдэхгүй — дараагийн илгээлтийн өмнө `CURRENT_PROJECT_VERSION`-ийг түүнээс
  дээш болгоно. Windows-ийн assembly-ийн хувилбар (`-Version` өгөөгүй үед `1.0.0`) manifest-ээс
  уншдаггүй хэвээр.
- **Native CI: macOS ба Windows runner зөвхөн native өөрчлөлттэй PR-д асна.** `macos`, `windows`,
  `android` job-ууд шаардлагатай шалгалт тул PR бүрд мэдээлэх ёстой; өмнө нь тэр нь «runner-ийг асаагаад
  алхам бүрийг `if:`-ээр алгасах» замаар хийгддэг байв — вэбийн PR бүр macOS, Windows машин асаадаг.
  Одоо нөхцөл **job-ын түвшинд**: `changes` (ubuntu) шийдэж, native зам хөндөгдөөгүй бол гурван job
  runner-гүйгээр алгасагдана. GitHub job-ын `if:`-ээр алгасагдсан job-ыг «skipped» гэж мэдээлдэг ба
  тэр нь шаардлагатай шалгалтыг хангана (workflow-ийг path-аар шүүхээс ялгаатай нь — тэр нь хэзээ ч
  мэдээлдэггүй, тиймээс workflow-д path шүүлт нэмээгүй). Job-ын нэр, түлхүүр өөрчлөгдөөгүй. Нөхцөл
  `!cancelled() && (needs.changes.result != 'success' || …native == 'true')`: `changes` унавал build-үүд
  алгасагдахгүй, ажиллана — эс бөгөөс эвдэрсэн шийдвэрийн алхам бүх native build-ийг юу ч бариагүй
  ногоон тэмдэг болгоно. Алхам тус бүрийн `if:` хасагдсан. `timeout-minutes`: `guard` 10,
  `native-release.yml`-ийн гурван job 45/30/30 (өмнө хязгааргүй — 6 цаг). **Хаана:**
  `.github/workflows/native-clients.yml`, `native-release.yml`, [SHELL_KIT.md](docs/native/SHELL_KIT.md).
  **Шалгасан:** локалд юу ч ажиллуулаагүй; энэ PR өөрөө native зам хөнддөг тул гурван build бүтнээр
  ажиллана — алгасах салааг (native-гүй PR дээр «skipped» гарч merge нээгдэх) дараагийн вэбийн PR
  дээр л харна. **Үлдсэн (R14-ийн бусад):** runner ба хэрэгсэл хөвдөг (`macos-latest`,
  `windows-latest`, `brew install xcodegen`, `8.0.x`); NuGet-ийн lock файл CI-д хэрэгждэггүй
  (`-p:RestoreLockedMode=false`), `native-release.yml`-ийн Windows job тэр тугийг огт өгдөггүй —
  NU1004-өөр унаж магадгүй (шалгаагүй); Gradle wrapper-т `distributionSha256Sum` алга.

### Changed — CODEOWNERS: `main` одоо хамгаалалттай гэдгийг хэлнэ (2026-11-12)

- **Юу:** `.github/CODEOWNERS`-ийн тайлбарын «өнөөдөр юу ч merge-ийг хаадаггүй, `main` салбар
  хамгаалалтгүй» гэсэн догол мөр (`gh api … 404` нотолгоотой) үнэн байхаа больсон. 2026-11-12-нд
  `main`-д хамгаалалт тавигдсан бөгөөд догол мөр одоо түүнийг хэлнэ:
  - pull request заавал, **0** зөвшөөрөл (approval) — ганц эзэн өөрийн PR-ийг зөвшөөрч чадахгүй тул
    нэг зөвшөөрөл шаардвал merge бүр зогсох эсвэл тойрогдох байсан; code-owner review шаардахгүй;
  - 14 заавал шалгалт, job-ын нэрээр: Lint, Test (1/4)–(4/4), Frontend Build, Shellcheck (`ci.yml`);
    Minimal distribution (`downstream.yml`); macos, windows, android, «Every client with tests runs
    them» (`native-clients.yml`); Vulnerability Check, Static Security Scan (`security.yml`);
  - админд ч хүчинтэй; `main` руу force-push, салбарыг устгах хориотой.
  Мөн: шалгалтууд нэрээр шаардагддаг тул job-ын нэрийг workflow ба хамгаалалтад хамт солино;
  салбар `main`-тай тэнцүү байхыг шаардахгүй («strict» унтраалттай). [`DEVELOPMENT.md`](DEVELOPMENT.md)-ийн
  «`backend/pkg/nexus`-д хүрэх PR» хэсгийн «`main` салбар хамгаалалтгүй» гэсэн мөр мөн засагдав.
- **Яагаад:** тайлбар хоёр дахь удаагаа бодит тохиргооноос зөрсөн (эхлээд хуулагдсан репогийн «13
  шалгалт», дараа нь «хамгаалалтгүй»). Одоо уншиж шалгах командыг хамт бичсэн.
- **Хаана:** `.github/CODEOWNERS` (зөвхөн тайлбар — эзэмшлийн мөрүүд хэвээр), `DEVELOPMENT.md`.
- **Хэрхэн шалгасан:** `gh api repos/gerege-systems/nexus/branches/main/protection`-ийг 2026-11-12-нд
  уншсан: 14 шалгалтын нэрс дээрхтэй яг таарна, `required_approving_review_count: 0`,
  `require_code_owner_reviews: false`, `enforce_admins: true`, `strict: false`, force-push ба устгал
  хориотой. Локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** review хаалт болоогүй хэвээр — хоёр дахь хянагч гарч ирэхэд code-owner review-г
  асаана (CODEOWNERS-ийн тайлбарт). `DEVELOPMENT.md` өөрчлөгдсөн тул commit хийгдсэн `pack.json`
  хуучирсан — PR-ийн CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.

### Changed — давталт доторх хоёр асуулга нэг statement болсон (2026-11-12)

- **Гарын үсгийн багц** (`signing.createBatch`): баримт бүрд нэг `INSERT … SELECT` (100 хүртэл) явдаг
  байсныг нэг statement болгосон — `unnest($2::text[]) WITH ORDINALITY`-г `esign_documents`-тэй нийлүүлж,
  `RETURNING "position"`-оор аль байрлал бичигдсэнийг авна. Байгууллагын эзэмшил, устгагдаагүй,
  гарын үсэг зураагүй гэсэн гурван шалгуур хэвээр join-д байна. Хариу өөрчлөгдөөгүй: авах боломжгүй
  **эхний** баримтыг нэрлэсэн `INVALID_DOCUMENT` 400, багц үлдэхгүй.
- **Эцэг байгууллагын гинж** (`profile.resolveParentTenant`): 32 хүртэл нэг мөрийн уншилтаар дээш алхдаг
  байсныг нэг `WITH RECURSIVE` болгосон; гүний хязгаар (32 байгууллага) ба хариу (409 «the two would
  report to each other») хэвээр.
- **Хөндөөгүй, шалтгаантай:**
  - `appinstall.SyncCatalog` — апп бүрд хоёр upsert. Давталт нь зориуд: нэг апп бичигдэхгүй бол
    бусдыг нь зогсоохгүй (функцийн тайлбар; өмнө нь нэг хуучирсан slug бүх каталогийг унагадаг байсан).
    Нэг statement болговол тэр тусгаарлалт алдагдана.
  - `appinstall.grantAppPermissions` — зөвшөөрөл бүрд 3–5 statement, суулгалтын нэг транзакцид. Нэг
    statement болгох боломжтой ч үр дүн нь яг ижил үлдэхгүй: ижил код хоёр удаа зарлагдвал
    `ON CONFLICT DO UPDATE` нэг мөрийг хоёр удаа хөндөж чадахгүй (21000), одоогийн давталт харин
    дарааллаар нь хэрэглэдэг; алдааны мэдээлэл ч зөвшөөрөл тус бүрээр нэрлэгддэг. Суулгалт ховор,
    зөвшөөрөл цөөн — хэмжилтгүйгээр эрхийн логикийг дахин бичээгүй.
- **Хаана:** [`signing/store_batches.go`](backend/internal/workspace/signing/store_batches.go),
  [`profile/organisation.go`](backend/internal/workspace/profile/organisation.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй:
  [`batch_order_db_test.go`](backend/internal/workspace/signing/batch_order_db_test.go) — **tenant
  ролиор** (dbguard): `RETURNING` нь өөрийн бичсэн мөрийг уншдаг тул grant ба бодлого хоёуланг шаардана;
  дараалал хадгалагдах, өөр байгууллагын баримтыг нэрлэж татгалзах. `TestAParentThatIsAlreadyBelowIsRefused`
  ([`organisation_test.go`](backend/internal/workspace/profile/organisation_test.go)) — хоёр шатны
  цаана хаагдах гинж 409, хаагдахгүй гинж 200. Одоо байгаа `TestABatchCannotBorrowAnotherOrganisationsDocument`,
  `TestABatchRefusesADocumentThatIsAlreadySigned` хэвээр ногоон байх ёстой.

### Changed — регистрийн дугаар, Telegram чатаар хайх хоёр индекс (2026-11-12)

- **Юу:** migration `00207_lookup_indexes.sql` хоёр индекс нэмнэ, өөр юу ч өөрчлөхгүй:
  - `CREATE INDEX IF NOT EXISTS idx_user_eid_identities_reg_number ON registry.user_eid_identities (reg_number);`
  - `CREATE INDEX IF NOT EXISTS idx_person_channels_external_id ON registry.person_channels (external_id);`
- **Яагаад:** хоёулаа гаднаас ирсэн утгаар мөр хайдаг бодит шүүлтүүр, индексгүй байв
  (`user_eid_identities`-д зөвхөн PK `user_id` ба `person_etsi`-ийн unique; `person_channels`-д PK,
  `pair_code`, `(user_id, kind)`):
  - `accounts/preregister.go:60` — `WHERE reg_number = $1 OR person_etsi = $2` (консолоос урьдчилан бүртгэх);
  - `accounts/preregister.go:119` — `WHERE reg_number = $1 AND civil_id IS NULL` (e-ID-ээр анх нэвтрэх хүнийг
    урьдчилсан бүртгэлтэй нь холбох);
  - `person/channels.go:186` — `WHERE kind = 'telegram' AND status = 'connected' AND external_id = $1`
    (Telegram-аас ирсэн мессеж бүр).
- **Амьд сан дээр аюулгүй гэж үзсэн үндэслэл:** `CREATE INDEX` өгөгдлөөс болж унахгүй (unique биш),
  уншилтыг зогсоохгүй, бичилтийг индекс баригдах агшинд л хүлээлгэнэ. Хоёр хүснэгт жижиг: e-ID-ээр
  баталгаажсан хүн бүрд нэг мөр, хүн бүрд суваг тус бүр нэг мөр — мөрийн тоог сан дээр **хэмжээгүй**,
  хүснэгтийн тодорхойлолтоос дүгнэсэн. goose файл бүрийг транзакцид ажиллуулдаг тул `CONCURRENTLY`
  хэрэглээгүй. Migration-ы session одоо `lock_timeout = 10s`-тэй (068): lock авч чадахгүй бол хүлээлгүй унана.
  `Down` нь зөвхөн энэ хоёр индексийг `DROP INDEX IF EXISTS` хийнэ.
- **Хамрахгүй:** консолын `VerifiedPeople` (`console/tenants/directory.go:129`) нэр/имэйлийн `ILIKE '%…%'`-тэй
  `OR`-оор холбогдсон тул энэ индексийг ашиглахгүй — жагсаалт нь `LIMIT 50`, баталгаажсан хүний тоогоор
  хязгаарлагдана. `esign_documents` / `esign_signature_logs`-ийн `lower(col) LIKE '%…%'` хайлтад trigram
  индекс хэрэгтэй (том хүснэгт дээр `CONCURRENTLY`-гүй барих нь бичилтийг удаан хүлээлгэнэ) — энэ багцад
  хийгээгүй; `%`, `_`-ийг escape хийдэггүй нь мөн үлдсэн.
- **Хаана:** [`00207_lookup_indexes.sql`](backend/db/migrations/00207_lookup_indexes.sql).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. CI migration бүрийг шинэ Postgres дээр ажиллуулна;
  [`lookup_indexes_test.go`](backend/db/migrations/lookup_indexes_test.go) хоёр баганаар эхэлсэн
  хүчинтэй индекс байгааг шалгана.
- **Үлдсэн:** `docs/ARCHITECTURE.md`-ийн «37 файл … – 00205» мөр хуучирна (39, 00207) — баримтыг энэ
  өөрчлөлт хөндөөгүй.

### Fixed — холбогчийн «best effort» гурван бичилт унавал лог үлдээнэ (2026-11-12)

- **Юу:** `integration` store-ийн `noteError`, `noteSuccess`, `recordDelivery` гурав өгөгдлийн сангийн
  алдаагаа `_, _ =`-ээр бүрэн хаядаг байв. Одоо тус бүр нэг `WARN` мөр бичнэ (`tenant_id`,
  `integration_id`, `error`; delivery-д `kind`, `outcome`). Алдааг урьдын адил дуудагчид буцаахгүй —
  тэд аль хэдийн болсон илгээлт, эсвэл анхны алдааг тайлагнаж байгаа, энэ бичилт унасан нь түүнийг
  унагаах ёсгүй гэдгийг тайлбарт бичсэн.
- **Яагаад:** холбогчийн дэлгэц сүүлийн амжилттай ping-ийг харуулсаар байхад илгээлт унаж байх, эсвэл
  «юу гарсан бэ» гэдгийг уншдаг delivery логт цоорхой гарах нь ул мөргүй болдог байв.
- **Логт орохгүй:** `detail` (гадны үйлчилгээний хариуны бичвэр), URL, нууц.
- **Хаана:** [`integration/store.go`](backend/internal/workspace/integration/store.go). Migration байхгүй,
  хариу өөрчлөгдөөгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`; зан төлөв өөрчлөгдөөгүй тул шинэ тест байхгүй, CI-ийн
  одоо байгаа `integration` багц ногоон байх ёстой.
- **Үлдсэн:** L6-ийн жагсаалтад ороогүй ч ижил төрлийн хоёр газар бий —
  `appinstall/installer.go`-д админ ролийн уншилт ба «суулгасан эсэх» уншилт аливаа алдааг «мөр алга»
  гэж үздэг (`pgx.ErrNoRows`-оос ялгадаггүй). Хөндөөгүй.

### Security — операторын handover токен хаягийн query-д биш, fragment-д явдаг болсон (2026-11-12)

- **Юу:** `BeginImpersonation` холбоосоо `/impersonate?token=…` биш `/impersonate#token=…` хэлбэрээр
  гаргана. `/impersonate` хуудас токеныг `location.hash`-аас уншина; хуучин console-ийн гаргасан
  холбоос (query) нэг release-ийн турш хэвээр ажиллана, хоёулаа байвал fragment давна. Аль ч
  тохиолдолд токеныг ашиглахаас өмнө хаягаас `history.replaceState`-ээр арилгана.
- **Яагаад:** query нь браузер ба платформын хоорондох proxy бүрийн access log-д бичигддэг; fragment
  серверт огт илгээгддэггүй, Referer-т ч ордоггүй (аюулгүй байдлын шинжилгээ, L4). Серверийн тал
  өмнө нь бэлэн байсан: токен нэг удаагийн, 60 секунд, hash-аар хадгалагддаг, POST-ийн биеэр солигддог.
- **Хаана:** `backend/internal/console/operator/impersonation.go` (нэг мөр),
  `frontend/src/features/auth/handover-token.ts` (шинэ), `frontend/src/app/(auth)/impersonate/page.tsx`,
  тест: `frontend/tests/impersonate-handover.test.tsx` (шинэ),
  `backend/internal/console/tenants/lifecycle_db_test.go`, `frontend/tests/cp/tenant-detail.test.tsx`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (vitest, tsc, go test). Уншиж тулгасан: алдааны
  тайлан (`instrumentation-client.ts` → `bareUrl`) хаягийн query, fragment хоёрыг хоёуланг нь тасалдаг
  ба бүх хуудсанд үйлчилнэ; console холбоосыг `window.open(url, "_blank", "noopener")`-ээр нээдэг.
- **Үлдсэн:** query-ийн нөөц уншилтыг дараагийн release-д хасах (`handover-token.ts`). HTML хариунд
  `Referrer-Policy` толгойг энэ repo тавьдаггүй (зөвхөн API хариунд — `platform/security`); fragment
  Referer-т ордоггүй тул энэ засварт шаардлагагүй, HTML-ийн толгой нь nginx-ийн тохиргооны асуудал.

### Fixed — жинхэнэ `t()` ба алдааны мөрүүд тесттэй болсон; серверийн `code` объектын өөрийн нэртэй давхцахад алдааны мөр эвдэрдэггүй болсон (2026-11-12)

- **Юу:**
  1. `frontend/tests/i18n-provider.test.tsx` (шинэ, 9 тест) — жинхэнэ `I18nProvider`/`t()`: сонголтгүй
     уншигч монголоор, хадгалсан `en` mount-д хэрэгжиж `<html lang>` дагана, хэл сонгоход localStorage
     ба cookie хоёулаа бичигдэнэ, `{brand}`/`{eid}` дамжуулалгүй орлогдоно, дуудагчийн утга давна,
     утга `$&` мэт загвар болж уншигдахгүй, монголгүй түлхүүр англиар, тодорхойгүй түлхүүр өөрөөрөө,
     суулгацын бичвэр зөвхөн өөрийн түлхүүр+хэлд давна, хожим бүртгэгдсэн аппын толь дэлгэцийг дахин зурна.
  2. `frontend/tests/describe-error.test.ts` (+6 тест) — 401/403/404/409/429 нь API-ийн бичвэр биш өөрийн
     мөрөөр, `isUnauthorized`/`errorStatus`, `code` нь статусаас давна, сүлжээний алдаа, мөн
     `describeError`-ийн буцааж болох түлхүүр бүр толинд mn+en-тэй байгаа эсэх.
  3. Засвар: `describeCode` серверийн `code`-ыг энгийн объектоос хайдаг байсан тул `{"code":"constructor"}`
     (`toString`, `__proto__` г.м.) ирвэл `Object`-ийн өөрийн гишүүнийг «түлхүүр» гэж авч, алдааны мөрийн
     оронд функц/объект буцаадаг байв. Одоо зөвхөн өөрийн түлхүүрийг авна.
- **Яагаад:** бүх дэлгэцийн тест `@/shared/i18n`-ийг орлуулагчаар сольдог тул 4 000 гаруй дуудлага дамждаг
  `t()` өөрөө, тэр дундаа англи хэл, шалгагдаагүй байв; `describeError` 4 тесттэй, session дууссан (401)
  мөр нь тестгүй байв (frontend-ийн шинжилгээ, R7).
- **Хаана:** `frontend/tests/i18n-provider.test.tsx`, `frontend/tests/describe-error.test.ts`,
  `frontend/src/shared/api/error.ts` (нэг мөр).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — тестүүд анх удаа CI дээр гүйнэ.
- **Үлдсэн:** даалгаварт жишээ болгосон `request()`-ийн step-up давталт (`tests/request.test.ts`,
  `tests/fresh-sign-in.test.tsx`) ба shell-ийн 401 (`tests/shell-sign-in-area.test.tsx`) аль хэдийн тесттэй
  байсан. Тестгүй хэвээр: PDF дээр тэмдэг байрлуулах (pdf.js), passkey-ээр нэвтрэх урсгал, mini app-ийн
  iframe гүүр (`apps/ext/[slug]`), `shared/package-screen.tsx`, App Store-оос суулгах, роль засах; e2e
  13 хэвээр, бүгд API-г орлуулдаг — бодит гэрээг шалгах тест алга. Axe/харааны шалгалт алга.

### Changed — hook-ийн lint дүрмийн зөрчил тоологдож, `immutability` алдаа болсон (2026-11-12)

- **Тоо (CI-ийн lint, 2026-11-12, нийт 153 анхааруулга → энэ өөрчлөлтийн дараа, уншиж тоолсноор):**

  | Дүрэм | Өмнө | Одоо | Түвшин |
  | --- | --- | --- | --- |
  | `react-hooks/set-state-in-effect` | 96 | 96 | warn |
  | `react-hooks/refs` | 12 | 7 | warn |
  | `react-hooks/purity` | 10 | 5 | warn |
  | `react-hooks/immutability` | 0 | 0 | **error** |

  PR #152-ын «үлдсэн» хэсгийн эхний алхам: анхны тоо бүртгэгдэж, тэг дээр байгаа дүрэм `"error"` боллоо
  (`frontend/eslint.config.mjs`, тоо нь тайлбарт).
- **Зассан (зан төлөв өөрчлөгдөхгүй нь уншаад тодорхой):**
  - `refs` 5: `useUrlState`-ийн анхны `defaults` ref биш, хэзээ ч тавигддаггүй state болсон (render дотор
    ref уншихгүй; `useMemo`/`useCallback`-ийн dependency-д нэмэгдсэн ч identity нь тогтмол);
    `useIdle`, `MenuFits`, `PhoneBack` «сүүлийн handler»-ээ render дотор биш effect дотор ref-д бичнэ
    (уншдаг effect-ээсээ өмнө зарлагдсан тул тэр нь шинэ утгыг авна).
  - `purity` 5: `email-row`, `phone-row`-ийн `useState(Date.now())` → lazy initialiser; `useIdle`-ийн
    `useRef(Date.now())` → `useRef(0)` (эхний tick-ээс өмнө `reset()` тавьдаг).
- **Зориуд хөндөөгүй (зөв засвар нь тодорхой биш):**
  - `set-state-in-effect` 96: бараг бүгд өгөгдөл ачаалах (`void load()`), hydration-ы дараа браузерын
    утга унших (`localStorage`, `window.location`), эсвэл prop солигдоход төлөв цэвэрлэх — «цэвэр
    уламжилсан төлөв» нэг ч байгаагүй. Засвар нь `useResource` / `useSyncExternalStore` / `key` руу
    шилжүүлэх бүтцийн ажил.
  - `refs` 7: `console/app-frame.tsx` (`text.current = t` — хүүхэд компонент render дотроо уншдаг тул
    effect руу зөөвөл хэл солиход хуучин бичвэр үлдэнэ), `esign/document-view.tsx` (render дотор
    дуудагддаг `grab(...)`), `shared/motion/use-tab-direction.ts` ×5 (зориуд render дотор уншдаг).
  - `purity` 5: render дотор `Date.now()`-оор «өчигдөр» / насыг тооцдог тав (`board/me.tsx`,
    `console/operator-dashboard.tsx`, `home/cards.tsx`, `organisation/activity-tab.tsx`,
    `shell/work-tasks.tsx`) — цаг хэрэгтэй, нэг мөрийн засвар биш.
  - `react-hooks/exhaustive-deps`: хадгалсан гаралтад мөрүүд нь байгаагүй тул тоологдоогүй, хөндөөгүй
    (`t`-г dependency-д нэмэх нь толь бичиг ачаалагдахад effect-ийг дахин ажиллуулдаг — өмнө нь
    хоёр удаа алдаа гаргасан хэлбэр).
- **Хаана:** `frontend/eslint.config.mjs`, `frontend/src/shared/hooks/url-state.ts`,
  `frontend/src/features/line/parts.tsx`, `frontend/src/shell/menu-fits.tsx`,
  `frontend/src/shared/phone-bar.tsx`, `frontend/src/features/profile/email-row.tsx`,
  `frontend/src/features/profile/phone-row.tsx`.
- **Хэрхэн шалгасан:** локалд ESLint ажиллуулаагүй — тоо нь CI-ийн lint-ийн хадгалсан гаралтаас, «одоо»
  багана нь уншиж тоолсон. Баталгаа: CI-ийн Lint (`immutability` алдаа болсон тул нэг ч зөрчил байвал
  унана) ба vitest.
- **Үлдсэн:** `set-state-in-effect` 96, `refs` 7, `purity` 5 — тэг болсон дүрэм бүр `"error"` болно.

### Changed — талбарын алдааг тухайн талбар нь хэлдэг болсон: нэвтрэх нэр, нууц үг тавих хуудас, setup wizard (2026-11-12)

- **Юу:** талбар тус бүрийн алдааг аль хэдийн тооцдог хэрнээ тусдаа бичвэрээр харуулдаг байсан гурван
  форм алдаагаа сангийн `Input`-ийн `error` prop-оор дамжуулдаг боллоо (`aria-invalid`,
  `aria-describedby`, талбарын доорх бичвэр; буруу талбарт focus очно, бичиж эхлэхэд алдаа арилна):
  1. **Нэвтрэх нэр** (`features/profile/credentials-section.tsx`): буруу хэлбэр, 409 «өөр хүн авсан»,
     400 — талбарын алдаа. Бусад татгалзал ба «хадгаллаа» нь формын alert хэвээр. Алдаа гарсан үед
     зөвлөмжийн мөр түр нуугдана (талбарын доор нэг л мөр — «Хадгалах» товч байрандаа).
  2. **`/login/set-password`**: «хоёр нууц үг таарахгүй» нь давтах талбарын алдаа — гараар холбосон
     `aria-invalid` / `aria-describedby="password-failure …"` алга болсон; уртын зөвлөмж рүү заасан
     хэвээр. Серверийн татгалзал (код буруу, хугацаа дууссан) дээд alert-д үлдэнэ.
  3. **Setup wizard** (`features/console/setup-wizard.tsx`, ижил хэлбэртэй гэж олдсон): нэр, и-мэйл,
     нууц үгийн урт, давталт, 6 оронтой код — тус бүр өөрийн талбарт. Серверийн татгалзал alert-д.
- **Яагаад:** дээд alert аль талбар буруу болохыг хүнд ч, дэлгэц уншигчид ч хэлдэггүй байв
  (frontend-ийн шинжилгээ, R9 — PR #152-ын үлдсэн хэсэг).
- **Хөндөөгүй:** ганц формын түвшний алдаатай формууд (жишээ нь App Store-ын шалгалтын тэмдэглэл,
  manifest); шалгалтын (validation) дундын давхарга хийгээгүй.
- **Хаана:** дээрх гурван файл + `frontend/src/app/(auth)/login/set-password/page.tsx`; тест:
  `frontend/tests/field-errors-on-the-field.test.tsx` (шинэ), `frontend/tests/setup-wizard.test.tsx`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (vitest, tsc). `Input`-ийн `error` /
  `aria-describedby` нэгтгэлийг `@gerege-systems/ui` 0.17.2-ын эх кодоос уншиж тулгасан.
- **Үлдсэн:** дундын validation давхарга алга хэвээр; `useUnsavedChanges` хоёр формд л.

### Fixed — үлдсэн хугацаанууд өгөгдлийн сангийн цагаар тооцогдоно (2026-11-12)

- **Юу:** session, идэвхгүйн хязгаар, утасны кодын дараа үлдсэн газрууд: аппын цагаар
  (`time.Now().Add(…)`) тооцоод баганад бичиж, уншихдаа сангийн `NOW()`-той харьцуулдаг байсан
  арван гурван бичилтийг өмнөхтэй ижил хэлбэрт оруулав — `NOW() + $n::interval`, урт нь
  `Duration.String()`-ээр. Хариунд хугацаа буцаадаг газар мөрөнд бичигдсэн утгыг `RETURNING`-ээр авна.
  - нэвтрэлт: хоёр дахь хүчин зүйлийн challenge (`registry.login_challenges`), passkey ёслол
    (`registry.passkey_ceremonies`), консолын session (`operator.operator_sessions`);
  - e-ID: урсгалын холбоос (`registry.eid_flows`), RP-ийн session-ий бичлэг ба decoy
    (`registry.eid_rp_pending`), гарын үсгийн ёслолын төлөв (`registry.eid_sign_state`),
    гадны identity-г e-ID-тэй холбох хүлээлт (`registry.identity_binding_sessions`);
  - гарын үсэг: ёслолын хүлээх хугацаа ба тамганы цонх (`workspace.esign_sign_sessions`,
    `createSession`, `beginStamping`);
  - OAuth: холболтын state (`workspace.integration_oauth_states`), SSO-ийн authorization code
    (`workspace.oauth2_authorization_codes`);
  - и-мэйл: хаяг солих код ба баталгаажуулалтын өөрийн хугацаа (`workspace.email_verifications`).
- **Яагаад:** цаг нь зөрсөн replica тэр зөрүүгээр богино эсвэл урт хугацаа гаргадаг, хоёр replica өөр
  хоорондоо ч тохирохгүй. Session-д хийсэн засварын үлдэгдэл.
- **Функцийн signature (дотоод):** `PendingStore.Put` ба `signing.store.beginStamping` агшин биш
  урт авна (`ttl`/`window time.Duration`); `ssoprovider.Store.SaveAuthCode` хугацааг гурав дахь
  аргументаар авна; `emailverify.newVerification.ExpiresAt` → `Lifetime`. `backend/pkg/`-ийн гэрээ
  өөрчлөгдөөгүй.
- **Зан төлөв:** цаг нь таарсан суулгацад ялгаа байхгүй. Буцаадаг хугацааны нарийвчлал наносекундээс
  микросекунд болсон. Migration байхгүй: `eid_flow_open`, `eid_rp_pending_put` функцүүд хэвээр, агшинг
  дуудлагын илэрхийлэл (`NOW() + $3::interval`) тооцно.
- **Зориуд хөндөөгүй (шалтгаантай):**
  - `workspace.oauth2_tokens` (`ssoprovider/token.go`) — хүчинтэй эсэхийг Go талд аппын цагаар шалгадаг
    (`time.Now().After(token.ExpiresAt)`), JWT-ийн `exp`, `expires_in` мөн тэр `now`-оос; сангийн цагтай
    харьцуулдаг нь зөвхөн консолын тоолуур ба 24 цагийн зайтай цэвэрлэгээ. Бичилтийг ганцааранг нь
    шилжүүлбэл шийдвэрлэх шалгалт хоёр цагтай болно.
  - `registry.device_grants` (`auth/device_grant.go`) — бичилт ч, шалгалт ч (`withGrant`) аппын цагаар;
    сангийн цаг зөвхөн 7 хоногийн зайтай цэвэрлэгээнд.
  - `emailverify.recordSent` — үйлчилгээ өөрөө нэрлэсэн агшин (гуравдагч цаг), нэрлээгүй бол мөрийн
    өөрийн (сангийн) утгыг буцааж бичнэ.
  - Гадны provider-ийн токены хугацаа (`integration/oauth.go`, `person/connector_oauth.go`) — Go талд
    аппын цагаар уншина.
  - `operator.stepped_up_at`, `"stepped_up_until"` (`operator/stepup.go`) — хугацааны багана биш тэмдэглэл,
    цонхыг Go талд тооцно.
  - Дахин илгээх завсар ба цагийн квот (`profile/phone.go`, `profile/email.go`, `emailverify.checkQuota`:
    `time.Since(created_at)`) — хугацаа биш; сангийн бичсэн тэмдэглэлийг аппын цагаар хэмждэг, зөрүү нь
    60 секундийн хүлээлтийг тэр хэмжээгээр шилжүүлнэ. `emailverify`-д үүнийг хязгаарласан тайлбартай.
  - Санах ой дахь хугацаанууд (`memo`, TSA-ийн `dead`, decoy-ийн `Until`, mock) — сантай харьцдаггүй.
- **Хаана:** [`auth/secondfactor.go`](backend/internal/workspace/auth/secondfactor.go),
  [`auth/passkey.go`](backend/internal/workspace/auth/passkey.go),
  [`operator/session.go`](backend/internal/console/operator/session.go),
  [`eid/flow/eidflow.go`](backend/internal/platform/eid/flow/eidflow.go),
  [`eid/rp/pending.go`](backend/internal/platform/eid/rp/pending.go),
  [`identity/eid/pending_store.go`](backend/internal/workspace/identity/eid/pending_store.go),
  [`identity/eidmongolia/state.go`](backend/internal/workspace/identity/eidmongolia/state.go),
  [`identity/binding.go`](backend/internal/workspace/identity/binding.go),
  [`signing/store_sessions.go`](backend/internal/workspace/signing/store_sessions.go),
  [`integration/oauth.go`](backend/internal/workspace/integration/oauth.go),
  [`ssoprovider/store_tokens.go`](backend/internal/workspace/ssoprovider/store_tokens.go),
  [`profile/email.go`](backend/internal/workspace/profile/email.go),
  [`emailverify/store.go`](backend/internal/workspace/emailverify/store.go).
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй, `TestASessionExpiresOnTheDatabasesClock`-ийн
  хэлбэрээр (`created_at` нь мөн statement-ийн `NOW()` тул нэг цагаар тооцсон хугацаа
  `created_at + урт`-тай микросекунд хүртэл тэнцүү): `TestALoginChallengeExpiresOnTheDatabasesClock`,
  `TestAnOperatorSessionExpiresOnTheDatabasesClock`, `TestAFlowExpiresOnTheDatabasesClock`,
  `TestAPendingRecordExpiresOnTheDatabasesClock`, `TestCeremonyStateExpiresOnTheDatabasesClock`,
  `TestAParkedIdentityExpiresOnTheDatabasesClock`, `TestACeremonyExpiresOnTheDatabasesClock`,
  `TestAnOAuthStateExpiresOnTheDatabasesClock`, `TestAnAuthorizationCodeExpiresOnTheDatabasesClock`,
  `TestAnEmailChangeCodeExpiresOnTheDatabasesClock`, `TestAVerificationExpiresOnTheDatabasesClock`.
  Одоо байгаа урсгалын тестүүд (нэвтрэлт, гарын үсэг, OAuth, e-ID) шинэ SQL дээр ногоон байх ёстой.
- **Үлдсэн:** `registry.passkey_ceremonies`-д `created_at` багана байхгүй тул түүний бичилтийг «нэг цаг»
  тестээр нотлох боломжгүй — SQL нь бусадтай ижил хэлбэртэй, одоо байгаа passkey-ийн тестүүд л хамарна.
  Дээр «зориуд хөндөөгүй» гэсэн `oauth2_tokens`, `device_grants`-ийг нэг цагт оруулах бол шалгалтыг нь
  SQL руу зөөх тусдаа ажил.

### Fixed — PDF-д гарын үсэг зурах дэлгэц англи хэлээр уншигддаг болсон (2026-11-12)

- **Юу:** гарын үсэг зурах урсгалын зөвхөн монголоор бичигдсэн бичвэрүүд (товч, тайлбар,
  `aria-label`) толь бичигт орж, англи орчуулгатай болов: сонгосон PDF-ийн талбарууд ба «Гарын үсэг
  зурах» товч, хүлээлтийн гурван алхам (`sign-form.tsx`), баримтын харагдац — хуудасны тоо, томруулах,
  e-ID тэмдгийн байрлал, «Бүх хуудсанд», «Хасах» (`document-view.tsx`), гарын үсэг/тамга батлах цонх
  (`adopt-mark.tsx`). Монгол бичвэр үг үсгээрээ хэвээр.
- **Яагаад:** англи хэл сонгосон хүнд гарын үсгийн дэлгэц, түүний дэлгэц уншигчийн нэрс монголоор
  гардаг байв; эдгээр мөр `i18n:check`, суулгацын бичвэр солилт (`copy`)-оос гадуур байсан
  (frontend-ийн шинжилгээ, R5).
- **Хаана:** `frontend/src/shared/i18n/addons/esign-document.ts` (шинэ, 50 түлхүүр — `addons/esign.ts`
  500 мөрийн хязгаарт багтах тул тусдаа файл), `frontend/src/shared/i18n/apps/esign.ts` (хамт бүртгэнэ),
  `frontend/src/features/esign/{sign-form,document-view,adopt-mark}.tsx`,
  `frontend/tests/esign-sign-flow.test.tsx` (товчийг монгол үгээр биш түлхүүрээр олно).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (`tsc`, `i18n:check`, vitest, prettier).
- **Үлдсэн:** (1) `signature-placer.tsx`-ийн `SignaturePlacer` компонентыг хэн ч импортолдоггүй
  (зөвхөн `openPDF` хэрэглэгддэг) — түүний монгол мөрүүд дэлгэцэд гардаггүй тул орчуулаагүй;
  компонентыг устгах эсэхийг шийдэх. (2) Батлагдсан гарын үсгийн зурагт шингэдэг «Гарын үсэг зурсан:»
  ба хоосон тамганы «Нэр» (`adopt-mark.tsx`, canvas) монголоор хэвээр — баримтад үлдэх зураг тул
  хэлийг нь тусад нь шийднэ. (3) `useSay(mn, en)` (17 файлд ~540 дуудлага) ба маркетингийн сайтын
  `features/site/t.ts` толиноос гадуур хэвээр. (4) Англи уншигчид SSR-ийн бичвэр hydrate болтол
  монголоор харагддаг (`I18nProvider` cookie-ийн хэлийг авдаггүй). (5) `request.ts` `"locale"` гэсэн
  түлхүүрийг `LOCALE_KEY`-ийн оронд шууд бичсэн хэвээр.

### Added — Орчны хувьсагч уншдаг багцуудын жагсаалтыг тест барьдаг болж, `.env.example` гүйцэв (2026-11-12)

- **Юу:**
  - `backend/internal/env_reads_test.go` — тестийн биш Go кодыг `go/parser`-оор уншиж, `os.Getenv` /
    `os.LookupEnv`-ийг жагсаалтад (`envReaders`, 45 багц, тус бүр юу уншдагаараа) байхгүй багцаас
    дуудвал унана; юу ч уншихаа больсон багцын мөр үлдвэл мөн унана. Одоогийн байдал: 45 багцад
    182 дуудлага (grep-ээр; тест өөрөө тоог логтоо бичнэ).
  - [`.env.example`](.env.example)-д код уншдаг атлаа мөргүй байсан 67 хувьсагч нэмэгдсэн
    (`PUBLIC_ORIGIN`, `PLATFORM_*`, `AUTH_*_LOGIN`, `SSO_PEERS`, `AI_PROVIDER`, AI-ийн түлхүүрүүд,
    `CONNECTOR_*`, `TELEGRAM_*`, `PACKAGE_*`, migrate/publish хэрэгслийнх, тестийнх). Бүгд
    comment-оор, кодын анхдагч утгатайгаа; нууц утгууд хоосон — файлыг хуулахад зан үйл өөрчлөгдөхгүй.
- **Яагаад:** шинжилгээний R15 — тохиргоо мод даяар тарсан, нэрийн алдаа чимээгүй. Нэг дор төвлөрүүлэх нь
  уншилт бүрийг хөндөх тусдаа ажил; энэ нь түүний өмнөх алхам: тархалт цаашид өсөхгүй.
- **Хэрхэн шалгасан:** жагсаалтыг grep-ээр гаргасан багцуудтай тулгасан (45 = 45); `gofmt -l` хоосон.
  Тестийг PR-ийн CI ажиллуулна.
- **Үлдсэн:** `os.Getenv`-ийг функцийн утгаар дамжуулах (хоёр газар: `ssoclient`, `server`) тестэд
  харагдахгүй. `NEXUS_ISSUER`, `NEXUS_JWKS_URL` нь аппын процессын орчин (runner тавьдаг) тул
  `.env.example`-д ороогүй. Бүх уншилтыг нэг typed тохиргоонд цуглуулах, эхлэхэд юу уншсанаа тайлагнах
  нь хийгдээгүй.

### Security — Deploy-ийн runner-ийг зөвхөн rollout нэхнэ: Lint-ийн шалгалт, хугацааны хязгаар, админы тохиргооны жагсаалт (2026-11-12)

- **Юу:**
  - [`ci.yml`](.github/workflows/ci.yml) — Lint job-д шинэ алхам «Only the rollout asks for the
    app host's runner»: `deploy-dev.yml`-ээс өөр workflow-ийн `runs-on` мөр runner-ийн шошгыг
    (`self-hosted`, `core-dev`) нэрлэвэл, эсвэл `runs-on` олон мөрөөр бичигдсэн бол (шошгыг уншиж
    чадахгүй) PR унана. Lint бол `main`-ийн заавал шалгалт.
  - [`deploy-dev.yml`](.github/workflows/deploy-dev.yml) — `timeout-minutes: 15` (гацсан SSH
    runner болон бүх дараагийн deploy-ийн хүлээдэг concurrency бүлгийг 6 цаг барих байв). Job-ын
    нөхцөл, алхмууд **өөрчлөгдөөгүй**; тайлбарт runner-ийг юу хамгаалдаг, юу хамгаалдаггүйг бичив.
  - [Ажиллагаа — Deploy-ийн runner-ийг хэн ашиглаж болох](docs/OPERATIONS.md#deploy-ийн-runner-ийг-хэн-ашиглаж-болох):
    дүрэм ба админы тавих гурван тохиргоо (хостын нэргүй).
- **Шалгаад өөрчлөөгүй зүйл:**
  - Self-hosted runner нэхдэг workflow ганц `deploy-dev.yml` (`runs-on` бүрийг уншсан);
    `ghcr-retention.yml` аль хэдийн `ubuntu-latest` дээр — шилжүүлэх зүйл байгаагүй.
  - Rollout job `pull_request` / `pull_request_target`-ээр эхлэхгүй: trigger нь `workflow_run`
    (CI дууссан) ба `workflow_dispatch`; `workflow_run`-ийн үед `event == 'push'` шаарддаг тул
    fork-ийн «main» нэртэй салбараас ирсэн PR-ийн CI тооцогдохгүй.
  - `environment: production` job-ын түвшинд тул орчны дүрэм runner-т хүрэхээс өмнө, өөрөөр хэлбэл
    түлхүүр хэрэглэх алхам бүрийн өмнө шалгагдана. Орчны deployment branches аль хэдийн зөвхөн
    `main` (2026-11-12-нд API-аас уншсан).
- **Яагаад:** rollout app host руу runner-ийн өөрийн түлхүүрээр нэвтэрдэг (GitHub-ийн secret биш).
  Тиймээс орчны дүрэм энэ job-ыг хамгаалдаг ч runner-ийг хамгаалдаггүй.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. Lint-ийн шинэ алхам энэ PR-ийн CI-д ажиллана
  (одоогийн workflow-уудад ногоон байх ёстой). `deploy-dev.yml` PR дээр ажилладаггүй — **хугацааны
  хязгаарын анхны бодит гүйлт нь merge-ийн дараах deploy**.
- **Үлдсэн (файлаар хаагдахгүй — админы ажил):** Lint зөвхөн `main` руу чиглэсэн PR-ийг хардаг,
  мөн `runs-on` мөрийг л уншдаг (matrix, оролтоор дамжсан шошгыг харахгүй). Runner group-ийн
  тохиргоо шалгагдаагүй (2026-11-12-ны шинжилгээнд байгууллагын API 403 хариулсан). Тавих тохиргоо ба түлхүүрийг орчны secret болгох
  хувилбар OPERATIONS-ийн дээрх хэсэгт. `docs/OPERATIONS.md` өөрчлөгдсөн тул commit хийгдсэн
  `pack.json` хуучирсан — PR-ийн CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.

### Removed — `.env.example`, скрипт, workflow-ийн тайлбарт үлдсэн хэн ч уншдаггүй тохиргоо, буруу нэр, хуучирсан лавлагаа (2026-11-12)

- **Юу** (зан үйл өөрчлөгдөөгүй; тайлбар, жишээ утга, нэг алхмын нэр):
  - [`.env.example`](.env.example):
    - **Хассан:** «Open Gerege RP-API» хэсэг (`RP_API_UUID`, `RP_API_SECRET`). Нотолгоо: `grep -rI RP_API`
      репо даяар (`backend/`, `frontend/`, `scripts/`, workflow-ууд, `docker-compose.yml`, `deploy/`,
      `docs/`, `native-apps/`) зөвхөн энэ гурван мөрийг олно. e-ID-ийн RP итгэмжлэл нь `EID_RP_UUID`,
      `EID_RP_SECRET` (`backend/internal/platform/credentials/keys.go`).
    - «Nexus Template» → «Gerege Nexus» таван газар: гурав нь тайлбар, хоёр нь жишээ утга
      (`EID_RP_NAME`, `EID_DISPLAY_TEXT`). Кодын анхдагч нь «Gerege Nexus»
      (`config/brand.go`, `identity/eid/eid.go`; [EID.md](docs/systems/EID.md)-ийн хүснэгт) — файлыг
      хуулсан суулгац утсан дээр байхгүй бүтээгдэхүүний нэр харуулдаг байв.
    - «Level 1 of docs/MODULES.md» — тэр баримтад ийм түвшин байхгүй (`docs/`-д «Level N», «Түвшин N»
      олдохгүй); одоо [DISTRIBUTION.md](docs/DISTRIBUTION.md) «Брэнд ба харагдац».
    - Дөрвөн замын route group: `frontend/src/app/{monitoring,dwh,backups,docs}` →
      `(console)/monitoring`, `(console)/dwh`, `(console)/backups`, `(public)/docs`.
  - `scripts/`: `check-doc-links.mjs`-ийн толгойн «Nexus Template» → «Gerege Nexus», мөн «six translated
    READMEs» (орчуулсан README нэг ч байхгүй); `core-release-payload.sh`-ийн тайлбар `Removed`-ийг
    орхисон байсан (код `Fixed|Removed` → `fix`).
  - Workflow-ийн тайлбар:
    - [`ci.yml`](.github/workflows/ci.yml): `lib/apiBase.ts` (байхгүй) →
      `frontend/src/shared/api/base.ts`; `VERSION`-ийг «release workflow нийцүүлдэг» (нийцүүлдэггүй —
      Lint-ийн «The platform version is the newest release» барьдаг); i18n алхмын тайлбар «Warning mode,
      257 keys» гэж байсан ч скрипт дутуу `mn`/`en` бүрд унадаг — тайлбарыг зөв алхам руу нь зөөж,
      нэрийг «Check every key has both languages» болгосон.
    - [`security.yml`](.github/workflows/security.yml): `ci.yml` `install-mode: goinstall` хэрэглэдэг
      гэсэн (одоо `none` + кэштэй `go install`).
    - [`release.yml`](.github/workflows/release.yml): «under CI=true» — `CI`-г ямар ч Go код уншдаггүй
      (`grep 'Getenv("CI")' backend` хоосон), тестийг унагадаг нь `TEST_DATABASE_REQUIRED`.
    - `release.yml`, [`eid-smoke.yml`](.github/workflows/eid-smoke.yml): «plan 7» — төлөвлөгөөний
      баримтууд устсан (`docs/`-д байхгүй).
    - [`distribution-ci.yml`](.github/workflows/distribution-ci.yml): «the ecosystem strategy, §5 rule
      1» — тийм дугаарлалттай баримт репод байхгүй; дүрэм нь DISTRIBUTION.md «Хувилбарыг түгжих».
    - [`ghcr-retention.yml`](.github/workflows/ghcr-retention.yml): image-ийг `deploy-dev.yml`
      түлхдэг гэсэн (түлхдэг нь `ci.yml`-ийн Image job; deploy зөвхөн татна).
- **Яагаад:** шинжилгээний native L5-ын үлдэгдэл — #152, #156 native талыг цэвэрлэсэн; энэ нь репогийн
  үндэс, скрипт, workflow талынх.
- **Хэрхэн шалгасан:** нэр бүрийг grep-ээр, зам бүрийг файл байгаа эсэхээр тулгасан. `.env.example`-ийн
  226 нэрийг `backend/`, `frontend/`, `scripts/`, workflow, compose, `deploy/`-оос хайхад уншигчгүй
  нь зөвхөн дээрх хоёр (`CONNECTOR_*_SHOWN` нь `settings/keys.go`-д нэрээ угсардаг). Локалд юу ч
  ажиллуулаагүй.
- **Хөндөөгүй, шалтгаантай:**
  - `scripts/check-native-tests.mjs`, `check-shell-contract.mjs`, `check-teams-package.mjs`-ийн толгойн
    «Nexus Template» — эдгээр файл өөрчлөгдөхөд `native-clients.yml` асна (эхний хоёр нь macOS, Windows
    runner-ийг); толгойн нэг үгийн төлөө биш, дараагийн native өөрчлөлттэй хамт.
  - `scripts/parity.sh` — хэн ч дууддаггүй, толгой нь «хуучин репо архивлагдмагц устга» гэдэг; архивлагдсан
    эсэхийг энэ ажлаар шалгаагүй.
  - `ci.yml`-ийн `npm run i18n:check -- --warn` — туг уншигдахгүй, гэхдээ `frontend/scripts/i18n-check.mjs`-ийн
    толгой «CI passes it» гэдэг тул хоёуланг хамт засна.
  - `makefile`-ийн `docker-compose` (бусад газар `docker compose`) — Docker Desktop-д ажилладаг, үхсэн биш.
  - `makefile`, `frontend/package.json`-ийн script-үүд: зорилт, хувьсагч бүр хэрэглэгдэж, файл бүр байгаа.
  - `native-clients.yml`, `native-release.yml` — өөр ажлынх.

### Fixed — цөмийн migration нэг дор ганц л ажиллана, lock-ийг 10 секундээс удаан хүлээхгүй (2026-11-12)

- **Юу:** `cmd/migrate` (`pkg/migrate.Run`) цөмийн migration-ыг ажиллуулахдаа
  - холболт бүрд `lock_timeout = 10s` тавина (урьд нь зөвхөн модулийн migration-д байсан);
  - goose-ийн session advisory lock-ийг (`lock.DefaultLockID`, модулийн migration авдагтай **ижил**
    түлхүүр) тусдаа холболт дээр авч, `goose.RunContext` дуустал барина. Lock завгүй бол секунд
    тутам, 5 минут хүртэл шалгаад `another migration run holds the migration lock (waited 5m0s; this
    run applied nothing)` алдаатай, 1 кодоор гарна;
  - `version` команд lock авахгүй (зөвхөн уншина).
- **Яагаад:** цөмийн migration goose-ийн global API-аар, `lock_timeout`-гүй, ямар ч түгжээгүй явдаг
  байв. Хоёр `migrate up` зэрэг эхэлбэл (compose-ийн хоёр хуулбар, deploy-той зэрэгцсэн гар команд)
  хоёулаа ижил хувилбарыг уншаад дараагийн файлыг хоёулаа ажиллуулж, хожигдсон нь нөгөөгийнхөө дөнгөж
  үүсгэсэн зүйл дээр унана. Завгүй хүснэгт дээрх `ALTER TABLE` / `CREATE INDEX` урт транзакцийн ард
  хязгааргүй дараалалд орж, араас нь ирсэн бүх хүсэлтийг зогсооно.
- **Зан төлөв өөрчлөгдсөн:** амьд ачаалалтай хүснэгтийн lock-ийг 10 секундэд авч чадаагүй migration
  одоо `lock_timeout`-оор **унана** (файл нь rollback болно, хүснэгт хэвээр) — deploy улаан болно,
  шалтгааныг (урт транзакц) арилгаад дахин ажиллуулна. Урьд нь чимээгүй хүлээдэг байсан.
- **Хаана:** [`pkg/migrate/migrate.go`](backend/pkg/migrate/migrate.go) — `openForMigration`,
  `withMigrationLock`; модулийн migration мөн тэр `*sql.DB`-г ашиглана. Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй
  [`lock_db_test.go`](backend/pkg/migrate/lock_db_test.go): өөр session lock-ийг барьж байхад `up`
  `errLockHeld`-ээр унах, `version` хүлээхгүй, lock суллагдсаны дараа `up` амжилттай, дууссан run
  lock-оо үлдээхгүй; migration-ы session `SHOW lock_timeout` = `10s`.
- **Үлдсэн (L1-ийн код биш хэсэг):** baseline-ийн тэнцлийг нотлох `scripts/check-migration-baseline.sh`
  репод байхгүй — сэргээх эх байхгүй тул хөндөөгүй; `TestEveryMigrationCanBeRolledBack` зөвхөн
  `-- +goose Down` тэмдгийг шалгадаг; модулийн түүхийн хүснэгт app id-ийн сүүлийн хэсгээр нэрлэгддэг
  (`a.b.billing`, `x.y.billing` нэг түүхтэй) — нэрийг солих нь одоо байгаа түүхүүдийг шилжүүлэх
  ажил; `gerege_nexus_api`, `monitoring` роль нууц үггүй `LOGIN`; deploy-д нөөцлөх алхам байхгүй.

### Fixed — консолд давхардсан оператор, байгууллага 500 биш 409 хариулна (2026-11-12)

- **Юу:** консолын хоёр «шалгаад оруулах» газар давхардлыг unique constraint-ээр шийдэж, 23505-ыг
  өөрийн алдаа руу буулгана (`pgerr.IsUniqueViolation` + constraint-ийн нэр); өмнөх `SELECT EXISTS` нь
  зөвхөн хурдан зам болж үлдэнэ.
  - Оператор нэмэх (`POST` оператор): `idx_operator_accounts_email` → `operator.ErrOperatorExists` → **409**
    `an operator with that address already exists`.
  - Байгууллага нээх: `tenants_slug_key` → `ErrSlugTaken` → **409** `that slug is already in use`.
- **Яагаад:** READ COMMITTED транзакцид зэрэг ирсэн хоёр хүсэлт хоёулаа шалгалтыг давж, хожигдсон нь
  23505-ыг тайлбаргүй 500 болгож авдаг байв. Операторын тухайд хурдан зам нь ч 500 хариулдаг байсан:
  `ErrOperatorExists` ямар ч хүснэгтэд бүртгэлгүй байв.
- **Зан төлөв өөрчлөгдсөн:**
  - давхардсан хаягтай оператор нэмэхэд 500 `that could not be completed` → 409;
  - авсан slug-тай байгууллага нээхэд 400 → 409 (хурдан зам, constraint хоёулаа). Консолын frontend 400-д
    серверийн өгүүлбэрийг, 409-д `base.error.conflict` гэсэн орчуулсан ерөнхий мөрийг харуулдаг тул
    дэлгэц дээрх бичвэр солигдоно. Бөөнөөр нээх (`bulk.go`) статусаар биш `errors.Is(err, ErrSlugTaken)`-ээр
    «exists» гэж тооцдог — өөрчлөгдөөгүй.
- **Хаана:** [`operators/handlers.go`](backend/internal/console/operators/handlers.go) (`insertAccount`,
  `createRefusals`), [`operators/routes.go`](backend/internal/console/operators/routes.go),
  [`tenants/bootstrap.go`](backend/internal/console/tenants/bootstrap.go) (`insertTenant`),
  [`tenants/lifecycle.go`](backend/internal/console/tenants/lifecycle.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй, консолын роль (`gerege_nexus_operator`)-оор:
  [`operators/create_race_db_test.go`](backend/internal/console/operators/create_race_db_test.go),
  [`tenants/create_race_db_test.go`](backend/internal/console/tenants/create_race_db_test.go) —
  шалгалтыг алгасаж давхардлыг шууд оруулахад sentinel буцаж, дэлгэц 409 хариулна.
- **Үлдсэн:** `operator.createOperator` (`bootstrap.go`, CLI ба анхны тохиргооны шидтэн) ижил хэлбэртэй —
  жагсаалтад ороогүй тул хөндөөгүй; анхны операторын замд advisory lock бий.

### Added — зөвшөөрлийн дэлгэц өөрөө бүртгүүлсэн клиентийг «Баталгаажаагүй» гэж тэмдэглэдэг болсон (2026-11-12)

- **Юу:** OAuth зөвшөөрлийн дэлгэц (`/oauth/consent`) клиент динамикаар (өөрөө) бүртгүүлсэн бол гарчгийн
  доор «Баталгаажаагүй» тэмдэг ба нэг өгүүлбэр харуулна: «Энэ апп өөрөө бүртгүүлсэн. Нэр, лого нь
  түүний өөрийнх нь мэдүүлсэн зүйл — платформ шалгаагүй.» Монгол, англи хоёр хэлээр.
- **Яагаад:** дэлгэц дээрх нэр, лого нь клиентийн өөрийнх нь мэдүүлэг — хүн зөвшөөрөхөөсөө өмнө
  үүнийг мэдэх ёстой.
- **Гэрээ:** дэлгэц API-ийн хариуны `dynamically_registered` (boolean) талбарыг уншина. Талбар
  **заавал биш**: байхгүй эсвэл `false` бол тэмдэг гарахгүй — backend-ийн нэмэлт өөрчлөлт ирэхээс өмнө
  ч, дараа ч дэлгэц ажиллана.
- **Хаана:** `frontend/src/features/sso-clients/consent-screen.tsx`,
  `frontend/src/features/sso-clients/api.ts` (`ConsentPrompt`),
  `frontend/src/shared/i18n/addons/sso_clients.ts`, тест: `frontend/tests/oauth-consent.test.tsx`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (vitest: талбар `true` / `false` / байхгүй; tsc;
  i18n:check).
- **Үлдсэн:** backend талбарын нэрийг өөрөөр сонгосон бол `ConsentPrompt` ба дэлгэцийн нэг мөрийг
  тааруулах.

### Security — AI туслахын өөрөө бүртгүүлэлт: унтраалга, хэрэглэгдээгүй бүртгэлийн цэвэрлэгээ, зөвшөөрлийн дэлгэцийн тэмдэг (2026-11-12)

- **Юу:** `POST /oauth2/register` (RFC 7591, MCP-ийн баримтжуулсан нээлттэй урсгал) дээр migration-гүй
  хийж болох гурван зүйл:
  - **Унтраалга.** Шинэ тохиргоо `ai.assistant_registration` (bool, анхдагч `true`; env
    `AI_ASSISTANT_REGISTRATION`; консол → Тохиргоо → AI). Унтраалттай үед endpoint биеийг ч, санг ч
    уншилгүй `403 {"error":"access_denied","error_description":…}` буцаана (RFC 7591-д «бүртгэл
    авдаггүй» гэсэн алдааны код байхгүй тул RFC 6749-ийнх), `/.well-known/openid-configuration`
    `registration_endpoint`-ийг зарлахгүй (RFC 8414-д заавал биш талбар). Өмнө бүртгүүлсэн туслахууд
    ажилласаар.
  - **Цэвэрлэгээ.** OAuth-ийн janitor (`async.Every`, 15 минут) одоо `ConnectorUnusedRetention`-оос
    (30 хоног) хуучин, нэг ч удаа хэрэглэгдээгүй `mcp_` client-ийг устгана
    (`Store.DeleteUnusedConnectors`). «Хэрэглэгдээгүй»-г байгаа баганаас, таамаглалгүй тогтооно —
    бүгд зэрэг үнэн байх ёстой: `last_used_at IS NULL` (token солилцох бүрд бичигддэг), түүний нэр
    дээр `oauth2_tokens`, `oauth2_consents`, `oauth2_authorization_codes`-д мөр байхгүй, мөн
    `created_by IS NULL`, `app_id IS NULL` (өөрөө бүртгүүлсэн client-ийн хэлбэр). Хүн зөвшөөрсөн боловч
    холболтоо дуусгаагүй бүртгэл үлдэнэ.
  - **Зөвшөөрлийн дэлгэц.** `GET /api/v1/oauth2/consent`-ийн хариунд нэмэлт талбар
    **`dynamically_registered`** (boolean, үргэлж байна): client өөрөө бүртгүүлсэн бол `true`.
    Дэлгэц дээрх «шалгагдаагүй client» тэмдэг нь frontend-ийн ажил — энэ өөрчлөлтөд ороогүй.
- **Яагаад:** endpoint нээлттэй, дуудлага бүр мөр бичдэг; өмнө нь зөвхөн хурдыг нь хязгаарласан.
  Оператор хаах арга, бичигдсэн мөрийг буцааж авах зүйл, хүнд «энэ нэрийг хэн ч шалгаагүй» гэж хэлэх
  мэдээлэл гурав дутуу байв.
- **Зан төлөв:** шинэчлэхэд юу ч өөрчлөгдөхгүй (унтраалга асаалттай). Ялгаа нь: 30 хоногоос хуучин,
  огт хэрэглэгдээгүй бүртгэлүүд эхний janitor-ийн гүйлтээр устана — тийм туслах дахин холбогдохдоо
  өөрөө дахин бүртгүүлнэ. Лог: `oauth2 janitor removed assistant registrations nobody used`.
- **Хаана:** [`ssoprovider/connector.go`](backend/internal/workspace/ssoprovider/connector.go)
  (`registrationOpen`, `dynamicallyRegistered`, `ConnectorUnusedRetention`),
  [`connector_sweep.go`](backend/internal/workspace/ssoprovider/connector_sweep.go),
  [`ssoprovider.go`](backend/internal/workspace/ssoprovider/ssoprovider.go) (`StartJanitor`),
  [`discovery.go`](backend/internal/workspace/ssoprovider/discovery.go),
  [`consent.go`](backend/internal/workspace/ssoprovider/consent.go),
  [`settings/keys.go`](backend/internal/platform/settings/keys.go),
  [`.env.example`](.env.example), [AI туслахууд — Аюулгүй байдал](docs/systems/AI_CONNECTORS.md#аюулгүй-байдал).
  Migration, шинэ хамаарал байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр: unit `TestDynamicRegistrationCanBeTurnedOff`
  (403 `access_denied`, discovery-оос хасагдана, анхдагчаар зарлагдана),
  `TestOnlyAnAssistantsOwnRegistrationIsDynamic`; DB-тэй `TestTheJanitorRemovesOnlyRegistrationsNobodyUsed`
  — эхлээд `gerege_nexus_api` role-оор (janitor-ийн прод дахь role; RLS-д token/consent харагдахгүй бол
  бүх бүртгэл «хэрэглэгдээгүй» болох байсан), дараа нь store-оор: хаягдсан нь устана; шинэ, хэрэглэгдсэн,
  зөвшөөрөгдсөн, token-той, мөн өөрөө бүртгүүлээгүй хоёр client үлдэнэ. Бүртгэлүүд endpoint-оор өөрөөр
  нь үүсгэгдсэн (root байгууллагад, прод дээрхтэй ижил). `TestTheConsentPromptSaysWhenAClientRegisteredItself`.
- **Үлдсэн:** зөвшөөрлийн дэлгэцийн тэмдэг (frontend), консолын тохиргооны нэр
  (`cp.setting.ai.assistant_registration` — одоогоор түлхүүрээрээ харагдана). Бүртгэлийг баталгаажуулах
  (software statement, зөвшөөрөгдсөн туслахын жагсаалт) нь загварын шийдвэр, энд ороогүй.
  `docs/systems/AI_CONNECTORS.md` ба тохиргооны жагсаалт өөрчлөгдсөн тул мэдлэгийн багц (`pack.json`)
  хуучирсан — CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.

### Fixed — ARCHITECTURE.md болон кодын тайлбарууд кодоо гүйцэв (2026-11-12)

- **Юу:** зан үйл өөрчлөгдөөгүй, зөвхөн баримт ба тайлбар.
  - [`ARCHITECTURE.md`](docs/ARCHITECTURE.md): «182 өөр замын 75» → 352 / 95 (`routes.txt`-ээс
    тоолсон, «Хэмжсэн хэмжээс» хүснэгттэй ижил); middleware гинжид `EmbedCookies`, `LimitBody`,
    `failClosed` нэмэгдсэн (`server.go`-ийн дарааллаар); цөмийн багцын жагсаалт
    `ls backend/internal/platform`-тай тулгагдсан (байхгүй `eidflow`, `memo`, `appcatalog`, `eidrp`,
    `eidsign`, `gemini` нэрс одоогийн замаар); composition root нь `internal/server`, `pkg/host` нь
    түүний нийтийн хаалга; person-ий import дүрмийг `workspace_layers_test.go` шалгадаг.
  - Кодын тайлбар: `internal/server/run.go` («public package» биш — нийтийн хаалга нь `pkg/host`),
    `workspace/person/person.go` (`planes_test.go` → `workspace_layers_test.go`),
    `server/app/routes.go`, `server/app/capabilities.go`, `pkg/nexus/identity_rails.go` (репод байхгүй
    «ADR 0001 / 0002»-ын ишлэл хасагдсан), `workspace/auth/ratelimits.go`,
    `workspace/profile/organisation.go` (одоо цагаар `internal/apps/...`-ийг заасан хоёр мөр).
- **Яагаад:** шинжилгээний R14. Тоонуудын ихэнх нь #152-д засагдсан; энэ нь үлдсэн хэсэг.
- **Хэрхэн шалгасан:** тоог `routes.txt`-ээс командаар нь тоолсон; `gofmt -l` хоосон.
- **Үлдсэн:** `internal/apps/...`-ийг дурдсан бусад 11 тайлбар нь өнгөрсөн цагийн түүх (хэзээ, хаашаа
  нүүсэн) тул үнэн хэвээр — хөндөөгүй. Тайлбар дахь түүхийн хүүрнэлийг бүхэлд нь цэгцлэх нь тусдаа ажил.

### Fixed — «Дүр ба эрх»-ийн таб бусадтай ижил загвартай (2026-11-12)

- «Дүр ба эрх» хуудасны таб (дүр, ажилтан, матриц, хүсэлт) өөрийн дугуй загвартай байсныг хасаж, бүх газрын табын
  загварт оров: дөрвөлжин товч, сонгосон нь нэр, тоотойгоо, бусад нь зөвхөн дүрс тэмдэг (`src/app/tabs.css`).

## [1.149.0] - 2026-11-12

### Added — «Файлын сан»: холбогдсон Google Drive-ийн файлууд (2026-11-12)

- **Юу:** тохиргоонд «Файлын сан» (Storage) цэс — хувь хүн (`/account/settings/storage`), байгууллага (`/settings/storage`,
  админд) хоёуланд. «Холболт»-д холбогдсон Google Drive бүрийн файлууд (drive.file эрх: энэ платформын хадгалсан нь),
  нээх, татах, шинээр хадгалах. Drive холбогдоогүй бол «Холболт» руу заана.
- Easy самбарын тохиргооны «Хөгжүүлэгч» бүлэг «Файлын сан ба холболт» болж, «Файлын сан» нэмэгдэв.
- **Хаана:** `features/integrations/storage.tsx`, `drive-files-dialog.tsx` (жагсаалт нь `DriveFilesPanel` болж харилцах
  цонх, «Файлын сан» хоёр ашиглана), цэс `workspace/menu` (`settings_storage`, `platform_storage`, `hard-drive` дүрс).
- **Шалгасан:** vitest, menu/appinstall тест; локал хөтөч дээр (Drive-ийн жагсаалт локалд Google-ийн тохиргоогүй тул 503).

### Added — Иргэншил e-ID-ээс, улсын кодын сан (2026-11-12)

- **Юу:** «Иргэншил» (`person.nationality`) e-ID-ийн талбар боллоо — гараар бөглөхгүй, засахгүй, e-ID апп дээр засна.
  e-ID иргэншлийг ISO 3166-1 alpha-3 кодоор (`MNG`) өгнө; нэрийг нь харуулахын тулд улсын кодын сан
  (`registry.countries`, 259 улс, Unicode CLDR 45-ийн монгол, англи нэрээр) өөрт хадгалагдана. Профайл, «Мэдээлэл ба
  хуваалцалт»-д «Монгол ✓» гэж гарна; танигдаагүй код бол кодоороо. Өмнө нь гараар бичсэн утга устгагдсан.
- **e-ID:** person блокийн `nationality` (эсвэл `citizenship`) уншигдаж claims-д хадгалагдана; e-ID одоогоор илгээгээгүй —
  илгээж эхэлмэгц дараагийн нэвтрэлтээс бөглөгдөнө. `pkg/nexus`-ийн SignerIdentity-д нэмээгүй (CODEOWNERS).
- **Хаана:** migration `00206_countries.sql`, `platform/eid` (Identity, session), `identity/eid`, `registry.profile_of`.
- **Шалгасан:** 00206 down/up; profiledetail DB тест («Монгол», баталгаажсан), e-ID session parse тест; локал mock e-ID-ээр.

## [1.148.0] - 2026-11-12

### Changed — Профайл: e-ID-ийн латин нэр, «Миний e-ID» ба «e-ID-тэй холбоотой байгууллага» хасагдав, нэг багана (2026-11-12)

- **Юу:** «Профайл»-ын картад e-ID-ийн бүх мэдээлэл (овог, нэр, ургийн овог, латин нэр, регистр, төрсөн огноо, хүйс,
  иргэний бүртгэлийн дугаар, Gerege ID, гэрчилгээний дугаар) e-ID-ээр баталгаажсан ✓ тэмдэгтэй, дараа нь утас, имэйл, хаяг, ажил. Утга нь e-ID-ийн
  `firstNameEn`/`lastNameEn`-ээс (нэвтрэх бүрт шинэчлэгдэнэ); энд засагдахгүй — хүн e-ID апп дээрээ засна.
- **«Миний e-ID» хэсэг хасагдав** (гэрчилгээ, нэвтрэлт, төхөөрөмж, төлөөлөгч байгууллагын тоо): энэ мэдээллийг e-ID-ийн
  өөрийн платформ харуулна. «e-ID-тэй холбоотой байгууллага» карт ч хасагдав (e-ID-ийн байгууллагаас нээх нь «Бүртгүүлэх»-д хэвээр).
  e-ID холбоогүй хүнд «e-ID-ээ холбох» хэвээр. Хуудас нэг багана, «Харьяалагдах байгууллага»-ын жагсаалт хоёр баганаар.
- **Хаана:** `features/home/profile-screen.tsx` (тоймын мөрүүд); өгөгдөл нь `registry.profile_of`-ийн `person.name_latin`.
- **Шалгасан:** vitest, локал хөтөч дээр.

## [1.147.0] - 2026-11-12

### Security — `?ws=` холбоос байгууллагыг асуулгүй сольдоггүй болсон (2026-11-12)

- **Юу:** `?ws=<байгууллагын id>`-тай хаяг нээхэд shell шууд шилждэг байсныг больж, эхлээд
  асуудаг болов: «Өөр байгууллагын орчинд нээх үү?» цонх байгууллагын нэр ба одоогийн орчныг
  нэрлэнэ, хүн «… руу шилжих» дарсны дараа л session шилжинэ. «Эндээ үлдэх» (эсвэл Escape) —
  шилжихгүй, хаягаас `?ws` л хасагдана. Хүний гишүүнчлэлийн жагсаалтад (`GET /auth/tenants`)
  байхгүй id-д цонх огт гарахгүй.
- **Яагаад:** холбоосыг хэн ч, аль ч сайт дээр бичиж чадна. Сервер гишүүнчлэлийг шалгадаг боловч
  хүн өөрөө сонгосон эсэхийг шалгадаггүй — гадны холбоос дарсан хүн мэдэлгүй өөр байгууллагын
  орчинд орж, дараагийн үйлдлээ тэнд хийх боломжтой байв (аюулгүй байдлын шинжилгээ, L27).
- **Зан төлөв:** «Ирсэн»-ээс байгууллагын дэлгэц рүү заасан мэдэгдэл нээхэд нэг товшилт нэмэгдэнэ.
  Шилжилт татгалзвал (403 г.м.) цонх дотроо шалтгааныг хэлж, хуудас дахин ачаалагдахгүй.
- **Хаана:** `frontend/src/shell/workspace-from-link.tsx`, `frontend/src/shared/i18n/web.ts`
  (`web.view.ws_link_title`, `web.message.ws_link_body`, `web.action.ws_link_switch`,
  `web.action.ws_link_stay` — mn, en).
- **Хэрхэн шалгасан:** `frontend/tests/workspace-from-link.test.tsx` (асуух, зөвшөөрөх, үлдэх,
  аль хэдийн тэнд, гишүүн биш, татгалзсан, нэвтрээгүй) — зөвхөн CI дээр гүйнэ; локалд юу ч
  ажиллуулаагүй.
- **Үлдсэн:** `docs/MODULES.md`-ийн «Байгууллагын дэлгэц рүү заах» мөр «Shell эхлээд тэр
  байгууллага руу шилжинэ» гэж хэвээр байгаа — «эхлээд асууна» болгож засах хэрэгтэй (энэ
  өөрчлөлтөд docs хөндөөгүй).

### Security — Гарах webhook: цагтай гарын үсэг нэмэгдсэн, хуучин толгой хэвээр (2026-11-12)

- **Юу:** нууц түлхүүртэй webhook захиалагч руу илгээх оролдлого бүр одоо гурван толгойтой.
  - `X-ERP-Signature` — **өөрчлөгдөөгүй**: `hex(HMAC-SHA256(secret, body))`.
  - `X-ERP-Timestamp` — шинэ: тухайн оролдлогыг илгээсэн мөч, Unix секунд (аравтын тоо).
  - `X-ERP-Signature-V1` — шинэ: `v1=` + `hex(HMAC-SHA256(secret, timestamp + "." + body))`; `timestamp`
    нь `X-ERP-Timestamp`-ийн тэмдэгтүүд яг тэр хэвээр.
  Нууц түлхүүргүй захиалагчид урьдын адил гарын үсгийн толгой очихгүй. Дахин оролдлого бүр өөрийн
  цаг, өөрийн `v1` гарын үсэгтэй.
- **Яагаад:** хуучин гарын үсэг зөвхөн биеийг хамардаг тул хүлээн авагч нэг удаа хүлээн авсан
  хүргэлтийг дараа нь дахин ирэхэд шинээс ялгах аргагүй байв. Хуучин толгойн утга, утга агуулгыг
  өөрчлөөгүй — одоогийн захиалагч бүр түүгээр шалгадаг тул өөрчлөх нь бүгдийг чимээгүй унагана. Шинэ
  схем тусдаа нэртэй, хувилбарын угтвартай (`v1=`) тул дараагийн схемийг мөн ингэж зэрэгцүүлж нэмнэ.
- **Хүлээн авагч талд:** `X-ERP-Signature-V1`-ийг шалгаж, `X-ERP-Timestamp` өөрийн зөвшөөрөх зөрүүнээс
  (жишээ нь 5 минут) гадуур бол татгалзана. Хийхгүй бол юу ч өөрчлөгдөхгүй — `X-ERP-Signature` урьдын
  адил ажиллана.
- **Хаана:** [`integration.go`](backend/internal/workspace/integration/integration.go)
  (`signDelivery`, `attemptDelivery`). Migration байхгүй. Webhook-ийн гарын үсгийг тайлбарласан баримт
  `docs/`-д одоогоор байхгүй тул баримт өөрчлөөгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ
  [`signature_test.go`](backend/internal/workspace/integration/signature_test.go) (DB шаардахгүй) CI
  дээр ажиллана: хуучин толгойн утга хэвээр, `v1` нь цаг + бие дээр тооцогдсон, цаг өөрчлөгдөхөд `v1`
  өөрчлөгдөж хуучин нь өөрчлөгдөхгүй, нууц түлхүүргүй үед гурван толгой гурвуулаа байхгүй.
- **Үлдсэн:** хуучин (цаггүй) толгойг хасах хугацаа товлоогүй; захиалагчдад зориулсан баримт бичигдээгүй.

### Security — Telegram-ийн launch payload 24 цаг биш, 5 минут хүчинтэй (2026-11-12)

- **Юу:** `POST /api/v1/auth/embed/exchange` Telegram host-ийн `initData`-г `auth_date`-ээс хойш
  5 минутын дотор л хүлээн авна (`telegramMaxAge`); серверийн цагаас урагш 1 минут хүртэлх зөрүүг
  тэвчинэ (`telegramClockSkew`). Гарын үсгийн шалгалт (HMAC, тогтмол хугацаатай харьцуулалт)
  өөрчлөгдөөгүй. Хугацаанаас гадуурх payload урьдын адил дэлгэрэнгүйгүй 401 авна.
- **Яагаад:** launch payload бол нэвтрэх эрх. Нэг өдрийн турш хүчинтэй байсан нь нэг удаа
  ашиглагдсан payload-ыг хожим дахин ашиглах цонхыг шаардлагагүй урт болгож байв. Launch нь хуудас
  нээгдэх мөчид л солигддог тул минут хангалттай.
- **Хэрэглэгчид мэдэгдэх өөрчлөлт:** Telegram дотор session дуусвал (идэвхгүй 90 минут / нийт 12 цаг)
  хуудас хадгалсан `initData`-гаар дахин нэвтэрч чадахгүй — «Нэвтрэх боломжгүй» дэлгэц гарна; mini
  app-ыг хааж дахин нээхэд Telegram шинэ payload гарын үсэглэнэ. Nexus/OIDC ба Teams host-д өөрчлөлт
  байхгүй (тэд шинэ токен авдаг).
- **Хаана:** [`embed.go`](backend/internal/workspace/identity/embed.go) (`telegramMaxAge`,
  `telegramClockSkew`, `verifyTelegramInitData`), [`MINI_APPS.md`](docs/MINI_APPS.md) (хоёр өгүүлбэр).
  Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`embed_test.go`](backend/internal/workspace/identity/embed_test.go): хязгаарын хоёр тал (яг
  5 минут — хүлээн авна, +1 секунд — татгалзана), ирээдүйн зөрүүний хоёр тал, `auth_date`-гүй payload.
- **Үлдсэн:** frontend (`shared/miniapp-guest.ts`, `/embed` хуудас) Telegram-д хуучин payload-ыг дахин
  илгээсээр байна — 401 авмагц «mini app-ыг дахин нээнэ үү» гэж хэлдэг болгох нь тусдаа ажил.
  Ашиглагдсан payload-ыг бүртгэж нэг удаагийн болгох нь хүснэгт шаардах тул хийгээгүй.

### Fixed — Репо шилжсэний дараа хуучирч үлдсэн баримт, тайлбарууд (2026-11-12)

- **Юу:** код, workflow, golden файлтай тулгаж худал болсон мөрүүдийг зассан. Зан үйл өөрчлөгдөөгүй
  (ганц үл хамаарах нь `make seed`, доор).
  - [`ARCHITECTURE.md`](docs/ARCHITECTURE.md): байхгүй `backend/internal/apps` багцыг одоогийн
    зам (`pkg/host` → `internal/server/app`, `registerAppModuleRoutes`)-аар сольсон; «Хэмжсэн хэмжээс»
    хүснэгтийг golden файлаас дахин уншсан — 352 өөр зам (95 нь `/api/platform`), `routes.txt` 423 мөр,
    37 migration файл (`00169_baseline` – `00205`), schema-ийн хүснэгт 36 / 58 / 9. Go ба frontend-ийн
    мөрийн тоо (61.7 мянга г.м.) хасагдсан: өдөр бүр хөдөлдөг тул зөвхөн тоолох команд үлдэв. Golden
    файлыг шинэчлэх командын багц (`./internal/server`) зассан. Ижил тоонууд
    [`DIAGRAMS.md`](docs/DIAGRAMS.md), [`pages.mjs`](docs/mkdocs/pages.mjs)-д.
  - `internal/apps`-ийн одоо цагийн дурдлага [`DEVELOPMENT.md`](DEVELOPMENT.md),
    [`OPERATIONS.md`](docs/OPERATIONS.md), [`MODULES.md`](docs/MODULES.md)-д мөн зассан.
  - [`RUNBOOKS.md`](docs/RUNBOOKS.md): дохионы бүлэг бүр «одоо байршаагүй» гэж тэмдэглэгдэв —
    ажиглалтын стек (Prometheus, Alertmanager, Grafana, Loki) nexus.gerege.net-д байхгүй тул `Nexus…`
    дохиог юу ч илгээдэггүй. Алхмууд устаагүй; эхний тэмдэглэл Grafana/Loki-ийн алхмыг юугаар орлохыг
    хэлнэ (`/metrics`, `docker compose logs`, `/health`, `/ready`). [`DIAGRAMS.md`](docs/DIAGRAMS.md)-ийн
    байршуулалтын диаграмм ба урсгалын тайлбар мөн адил.
  - [`OPERATIONS.md`](docs/OPERATIONS.md), [`DOCS_APP.md`](docs/systems/DOCS_APP.md):
    `docs.nexus.gerege.net` нь статик MkDocs биш, frontend-ийн docs app; байхгүй
    `docs/mkdocs/deploy.sh`, `stage.mjs`-ийн дурдлага хасагдсан.
  - [`catalog/README.md`](catalog/README.md): байхгүй `publish-catalog.yml` workflow-ийн дурдлага
    хасагдсан; «2026-09-21-нээс ганц бичлэг бий» гэсэн хэсэг өнгөрсөн цагт (`apps.json` 10-25-наас `[]`).
  - [`SECURITY.md`](SECURITY.md): дэмжигдэх хувилбар «0.1.x» биш, хамгийн сүүлийн release; төслийн
    нэр `private-gerege-nexus` биш Gerege Nexus. Issue-ийн загварт мөн (Go 1.26, Node 22).
  - `.github/CODEOWNERS`, [`DEVELOPMENT.md`](DEVELOPMENT.md): «13 заавал шалгалт merge-ийг хаадаг»,
    «CODEOWNERS-ийн review заавал» гэсэн нь энэ репод үнэн биш — `main` салбар хамгаалалтгүй,
    ruleset байхгүй (2026-11-12-нд `gh api`-аар шалгасан). Одоо байгаагаар нь бичсэн.
  - Workflow-ийн тайлбар: `deploy-dev.yml` («nexus.gerege.net хаагдсан» → `.mn`),
    `ghcr-retention.yml` (байхгүй «Roll out private Nexus» job, «preflight» job-ийн дурдлага).
    PR-ийн загвараас «New App Module» сонголт хасагдсан — цөмд бизнес модуль нэмэхгүй.
  - `.infisical.json` устсан: репогийн аль ч workflow, скрипт, makefile, баримт түүнийг уншдаггүй
    байсан, зөвхөн нууцын сангийн workspace-ийн танигчийг ил байлгаж байв.
  - `makefile`-ийн `seed`: `SEED_DEMO_DATA=true`-гүй ажилладаг байсан тул юу ч seed хийдэггүй байв
    (`config.SeedingEnabled`). Одоо тавьдаг.
- **Яагаад:** баримтууд кодоос уншиж бичигдсэн, ихэнх нь шинэ; эдгээр нь 2026-10-29-ний репо
  шилжилт, API гарц ба ажиглалтын стекийг хассаны дараа засагдаагүй үлдсэн хэсгүүд. Баримт бинарьт
  мэдлэгийн багц болж ордог тул худал мөр туслахын хариулт болж гардаг.
- **Хэрхэн шалгасан:** мөр бүрийг модтой тулгасан (`routes.txt`, `schema_split_test.go`,
  `backend/db/migrations`, workflow файлууд, `git log`); `docs.nexus.gerege.net`-ийн хариуг нэг удаа
  уншсан (Next.js docs app). Локалд юу ч ажиллуулаагүй — холбоосыг PR-ийн CI
  (`check-doc-links.mjs`) шалгана.
- **Үлдсэн:** `scripts/parity.sh` хэвээр — «хуучин репо архивлагдмагц устга» гэдэг ч
  `nexus-gerege-private` GitHub дээр архивлагдаагүй байна. `ghcr-retention.yml` rollout-ийн
  run-ийн `head_sha`-г image tag гэж үздэг нь `tag` оролттой гар ажиллагаа ба CI-ийн үеэр `main`
  урагшилсан тохиолдолд яг таардаггүй (одоогоор хамгийн шинэ 30 хувилбарыг хадгалдаг нь хамгаална) —
  тайлбарт бичсэн, логик өөрчлөгдөөгүй. Native клиентийн README, `native-clients.yml`-ийн «required
  check» гэсэн тайлбар тусдаа ажилд. `pack.json` хуучирсан — CI-ийн «Knowledge pack» artifact-аас.

### Fixed — e-ID ёслол: PDF-ийн ажил хугацаандаа багтахгүй бол 10 оролдлогоор хаагдана (2026-11-12)

- **Юу:** stamp-ийн оролдлого PDF-ийн ажил хугацаандаа багтаагүйгээр (`eidsign.ErrPDFTooSlow`) дуусвал
  ёслол урьдын адил `stamping` үлдэж backoff-оор давтана — гэхдээ 24 цагийн цонх дуустал биш: 10 дахь
  оролдлого (`stampTimeoutAttempts = 10`, эхнийхээс ойролцоогоор 32 минутын дараа) мөн тэгж дуусвал
  ёслол `failed` / `stamp_unavailable` болж (цонх дуусахад sweep-ийн бичдэг шалтгаантай ижил), гарын
  үсгийн логт нэг мөр бичигдэнэ. TSA, OCSP/CRL-ийн өөрсдийн мэдээлсэн тасалдал (`TSA_UNAVAILABLE`,
  `LTV_UNAVAILABLE`) энэ хязгаарт **орохгүй** — урьдын адил цонхны турш давтагдана.
- **Яагаад:** PDF сан context хардаггүй тул хугацаа дууссан оролдлогын goroutine зогсдоггүй, орхигддог
  (`boundedPDFWork`). Сан өөрөө эргэлдэж гацсан бол оролдлого бүр нэг goroutine үлдээж, backoff-ийн 5
  минутын дээд хязгаараар 24 цагт нэг ёслол ~290 goroutine хуримтлуулах байв. Одоо ёслол бүрд дээд тал
  нь 10.
- **Хэрхэн:** `complete` `ErrPDFTooSlow`-ийг `ErrStampUnavailable` дотор `%w`-ээр хадгалсаар ирсэн тул
  `closingReason` одоогийн оролдлогыг ялгаж чадна. Хаах бичилт өөрийн 5 секундын context-той
  (`stampCloseTimeout`): хугацаа дууссан оролдлогын context аль хэдийн дууссан байдаг тул түүгээр
  бичвэл ёслол хэзээ ч хаагдахгүй.
- **Хязгаарлалт (migration хийгээгүйн үр дагавар):** мөрөнд зөвхөн **бүх** оролдлогын тоо
  (`stamp_attempts`) хадгалагддаг. Тиймээс дүрэм нь «10 дахь ба түүнээс хойших дугаартай оролдлого
  PDF-ийн хугацаа хэтрэлтээр дуусвал хаана» — өмнөх есөн оролдлого нь TSA-ийн тасалдал байсан ч мөн.
  Мөн `ErrPDFTooSlow` нь 25 секундын дотор TSA/OCSP-ийн олон удаагийн (тус бүр 4 секунд) хүлээлт
  нийлж хугацаа дуусгасан тохиолдлыг ч хамарна; сангийн гацалтаас үүнийг ялгах тэмдэг кодод алга.
- **Зан төлөв:** иргэн PIN2-оо оруулсны дараа PDF-ийн ажил ~30 минутын турш 10 удаа хугацаа хэтрүүлбэл
  «тамгыг хүлээж байна» төлөв 24 цаг биш тэр үед алдаагаар дуусна; дахин гарын үсэг зурна.
- **Хаана:** [`stamping.go`](backend/internal/workspace/signing/stamping.go) (`closingReason`,
  `stampFailed`), [`domain.go`](backend/internal/workspace/signing/domain.go),
  [`pades.go`](backend/internal/platform/eid/sign/pades.go) (тайлбар); баримт
  [`OPERATIONS.md`](docs/OPERATIONS.md) «Complete унавал». Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр: `TestClosingReason`-ийн шинэ мөрүүд,
  `pades_test.go` (хугацаа хэтрэлт `ErrPDFTooSlow` нэртэй хэвээр), DB-тэй
  `TestAStampThatKeepsTimingOutClosesItsCeremonyOnTheTenthAttempt` (9 хүртэл `stamping`, 10 дахьд
  дууссан context-той ч `failed`) ба `TestAnOutageIsRetriedPastTheTimeoutLimit`
  ([`stamp_failure_db_test.go`](backend/internal/workspace/signing/stamp_failure_db_test.go)).
- **Үлдсэн:** `docs/` өөрчлөгдсөн тул knowledge pack хуучирсан (CI-ийн artifact-аас).

### Fixed — e-ID ёслол: PDF сангийн ганц panic баталгаажсан гарын үсгийг хаахгүй (2026-11-12)

- **Юу:** stamp-ийн оролдлого PDF сангийн panic-аар дууссан бол ёслол одоо `stamping` хэвээр үлдэж,
  одоогийн backoff-оор (30с → 1м → …) дахин оролдоно. Гурав дахь оролдлого (`stampPanicAttempts = 3`)
  бас panic хийвэл ёслол урьдын адил `failed` / `stamp_state_lost` болж, гарын үсгийн логт нэг мөр
  бичигдэнэ. e-ID state алга болсон зэрэг давтаад засрахгүй алдаа урьдын адил эхний оролдлогоор хаана;
  TSA/OCSP/CRL-ийн тасалдал (`ErrStampUnavailable`) урьдын адил 24 цагийн цонхны турш давтагдана.
- **Яагаад:** `boundedPDFWork` panic-ийг энгийн алдаа болгож буцаадаг, `stamp` түүнийг «state алга
  болсон»-оос ялгадаггүй байсан тул иргэн PIN2-оо оруулж, гарын үсэг нь шалгагдсан ёслолыг ганц
  panic тэр дор нь хаадаг байв. Тэр оролдлого юу ч бичээгүй, гарын үсэг хадгалагдсан хэвээр байдаг.
- **Хэрхэн:**
  - `eidsign.ErrPDFPanicked` — шинэ нэрлэсэн алдаа; `boundedPDFWork` panic-ийн утгыг түүнд ороож буцаана
    (бичвэр нь өмнөхтэй үсэг үсгээр ижил). `complete` → `Stamp` → `StampSigned` гинжээр `%w`-ээр дамжина.
  - `claimStampAttempt` одоо авсан оролдлогын дугаарыг (`stamp_attempts`, эхнийх нь 1; аваагүй бол 0)
    буцаана — query өөрчлөгдөөгүй, `RETURNING stamp_attempts`-ийг өмнө нь хаядаг байсан.
  - `closingReason(err, attempt)` шийднэ: хаах `failure_reason`, эсвэл хоосон (дахин оролдоно).
    `stampFailed` түүнийг бичнэ.
- **Хязгаарлалт (migration хийгээгүйн үр дагавар):** мөрөнд зөвхөн **бүх** оролдлогын тоо
  (`stamp_attempts`) хадгалагддаг, panic-ийн тусдаа тоолуур байхгүй. Тиймээс дүрэм нь «3 дахь ба
  түүнээс хойших дугаартай оролдлого panic хийвэл хаана». Ижил state ижил panic өгдөг ердийн тохиолдолд
  энэ нь яг 3 panic; харин эхлээд TSA-ийн тасалдлыг хэд дахин хүлээсэн ёслол дараа нь panic хийвэл тэр
  эхний panic-аар хаагдана (өмнөх зан төлөвтэй ижил).
- **Хаана:** [`pdf.go`](backend/internal/platform/eid/sign/pdf.go),
  [`pades.go`](backend/internal/platform/eid/sign/pades.go) (тайлбар),
  [`stamping.go`](backend/internal/workspace/signing/stamping.go) (`closingReason`, `stampFailed`),
  [`store_sessions.go`](backend/internal/workspace/signing/store_sessions.go) (`claimStampAttempt`),
  [`domain.go`](backend/internal/workspace/signing/domain.go); баримт
  [`OPERATIONS.md`](docs/OPERATIONS.md) «Complete унавал». Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр: DB-гүй `TestClosingReason`
  ([`stamp_failure_test.go`](backend/internal/workspace/signing/stamp_failure_test.go)),
  `bounded_test.go` ба `pades_test.go`-ийн panic тестүүд одоо `ErrPDFPanicked`-ийг шаарддаг; DB-тэй
  [`stamp_failure_db_test.go`](backend/internal/workspace/signing/stamp_failure_db_test.go) (1, 2 дахь
  panic-ийн дараа `stamping`, 3 дахьд `failed` + логийн нэг мөр; state алга болсон бол эхний оролдлогоор),
  `store_db_test.go`-ийн claim тестүүд оролдлогын дугаарыг шалгана.
- **Үлдсэн:** `docs/` өөрчлөгдсөн тул knowledge pack хуучирсан (CI-ийн artifact-аас).

### Security — e-ID гарын үсгийн ёслол зөвхөн эхлүүлсэн гишүүндээ хариулна (2026-11-12)

- **Юу:** ёслолыг id-аар нь хүрдэг гурван зам — `GET /esign/sign/{id}` (poll),
  `GET /esign/sign/{id}/download`, `POST /esign/sign/{id}/cancel` — одоо зөвхөн тэр ёслолыг эхлүүлсэн
  гишүүнд (`esign_sign_sessions.signer_user_id`) хариулна. Нэг байгууллагын өөр гишүүн, админ, өөр
  байгууллагын хүн гурвуулаа байхгүй id-тай яг ижил `404 NOT_FOUND` авна; бусдын cancel юу ч бичихгүй.
- **Яагаад:** эдгээр зам зөвхөн байгууллагаар шүүдэг байсан тул `signing.sign` эрхтэй өөр гишүүн
  session id-г мэдвэл бусдын ёслолыг үргэлжлүүлэх (poll нь ёслолыг урагшлуулдаг), цуцлах, гарын
  үсэгтэй PDF-ийг татах боломжтой байв.
- **Хэвээр үлдсэн зүйл:** stamp-ийн төлөвийн машин, housekeeping-ийн sweep, багцын тулгалт
  (`settleRunningItems`) `getSession`-ийг урьдын адил хэрэглэнэ — тэд нэг дуудагчийнх биш.
  `completeSigned`, `claimStampAttempt` өөрчлөгдөөгүй. Өөр гишүүний утсан дээр гарын үсэг зуруулах
  (signer ≠ эхлүүлэгч) урсгал хэвээр: poll хийдэг нь эхлүүлэгчийн браузер. Дууссан гарын үсгийг
  байгууллага «Баримтын сан» (`/esign/signed`, `signing.read`) ба логоор урьдын адил харна.
- **Хэрэглэгч анзаарах зүйл:** өөр гишүүний эхлүүлсэн ёслолын холбоосыг (session id) нээсэн гишүүн
  «олдсонгүй» хариу авна. `signer_user_id`-гүй хуучин мөр (байвал) эдгээр гурван замаар хэнд ч
  хариулахгүй; дууссан бол Баримтын сангаас татна.
- **Хаана:** [`store_sessions.go`](backend/internal/workspace/signing/store_sessions.go)
  (шинэ `startedSession`; `sessionSignedPDF` хэрэглэгчийн id авна),
  [`handlers_sessions.go`](backend/internal/workspace/signing/handlers_sessions.go),
  [`docs/SIGNING.md`](docs/SIGNING.md) (нэг догол мөр). Migration байхгүй: багана байсан.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр шинэ
  [`session_owner_db_test.go`](backend/internal/workspace/signing/session_owner_db_test.go):
  handler-ийн түвшинд эхлүүлэгч уншина / татна / цуцална, хамтран ажиллагч, админ, өөр байгууллагын
  гишүүн дөрвөн хүсэлт бүрд үл мэдэгдэх id-тай ижил 404 авч ёслол `pending` хэвээр; store-ийн түвшинд
  tenant role-оор (guarded pool, RLS идэвхтэй) ижил дүрэм, өөр байгууллага энэ байгууллагыг нэрлэсэн ч
  policy-оор харагдахгүй.
- **Үлдсэн:** `docs/SIGNING.md` өөрчлөгдсөн тул мэдлэгийн багц (`pack.json`) хуучирсан — CI-ийн
  «Knowledge pack» artifact-аас шинэчилнэ.

### Security — Гарын үсгийн зургийн URL нэгдсэн хамгаалалтаар явдаг болсон (2026-11-12)

- **Юу:** PDF гарын үсгийн ёслолд **хэрэглэгчийн өгсөн зургийн URL**-ыг (гарын үсэг, тамганы зураг)
  татах хүсэлт платформын ганц хамгаалалт (`netguard`)-ын transport-оор явна. Өөрийн гэсэн тусдаа
  шалгалттай байсан: нэрээр өгсөн хаягийг холбогдсоны **дараа** шалгадаг, мужийн жагсаалт нь
  `netguard`-ынхаас богино байв. Одоо хаягийг сокет холбогдохоос өмнө шалгана; redirect урьдын адил
  дагахгүй, зөвхөн `https`.
- **Яагаад:** дотоод сүлжээ рүү холбогдохгүй гэсэн дүрэм нэг газар бичигдэж, нэг газар шалгагдах ёстой.
  Хуулбар шалгалт хоцордог (энэ нь хоцорсон байв).
- **Оператор анзаарах зүйл:** зургийн хүсэлт `INTEGRATION_ALLOW_PRIVATE_TARGETS`-ийн дүрмийг дагана
  (унтраалга асаалттай үед хувийн сүлжээ нээлттэй, link-local хаалттай хэвээр). Урьдын адил proxy
  хэрэглэхгүй — унтраалга асаалттай үед л орчны proxy-г дагана.
- **Хаана:** [`ssrf.go`](backend/internal/platform/eid/sign/ssrf.go) (`newAssetFetchClient`; өөрийн
  `isDisallowedFetchIP` хасагдсан), [`netguard.go`](backend/internal/platform/netguard/netguard.go)
  (шинэ `Transport()`; `Client` түүн дээр суурилна), [`pades.go`](backend/internal/platform/eid/sign/pades.go)
  (зөвхөн тайлбар), [`.env.example`](.env.example)-ийн тайлбар. Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`eidsign_test.go`](backend/internal/platform/eid/sign/eidsign_test.go): зургийн клиент loopback
  дээр сонсож буй сервер рүү холбогдохоос татгалзаж, хүсэлт серверт хүрэхгүй. Мужуудын хүснэгт
  `netguard_test.go`-д.
- **Үлдсэн:** timestamp ба хүчингүйдлийн хүсэлт (TSA, OCSP, CRL — `pades.go`-ийн `timedClient`)
  **хамгаалалтгүй хэвээр**: урьдын адил `http.DefaultTransport`-оор, орчны proxy-г дагаж явна
  (redirect дагахгүй, 4 секундын хязгаар хэвээр). TSA нь операторын тохиргоо, OCSP/CRL-ийн хаяг үндэсний
  CA-ийн гэрчилгээнээс ирдэг бөгөөд тэр CA-ийн дэд бүтэцтэй зэрэгцэн ажилладаг суулгацад эдгээр нэр
  дотоод хаяг руу тайлагдаж болзошгүй — хамгаалбал гарын үсэг бүр `stamp_unavailable`-аар дуусна.
  Хамгаалахын тулд эхлээд эдгээр host-ын операторын зөвшөөрлийн жагсаалт (allow-list) ба суулгац тэднийг
  хэрхэн тайлдгийг шалгах хэрэгтэй.

### Fixed — тайлагдаагүй advisory lock-той холболт pool руу буцахгүй (2026-11-12)

- **Юу:** session түвшний advisory lock-оор хамгаалагдсан дөрвөн sweep (модулийн үечилсэн ажил,
  тайлангийн хуваарь, аппын авто-шинэчлэл, хуучин e-ID нууц үгийн цэвэрлэгээ) lock-оо тайлж
  чадаагүй бол холболтоо **хаана**. Урьд нь зөвхөн WARN бичээд холболтыг pool руу буцаадаг байв.
- **Яагаад:** session lock нь кодынх биш, холболтынх. Тайлах асуулга холболтыг эвдэлгүйгээр унаж
  болно (цуцлагдсан statement, аль хэдийн дууссан context) — тэр үед pgxpool холболтыг өөрөө
  устгахгүй, lock нь pool тэр холболтыг барьсан хугацааны турш үлдэнэ. Энэ хооронд бүх replica дээр
  `pg_try_advisory_lock` `false` буцааж, sweep хаана ч ажиллахгүй, алдаа ч гарахгүй. Хуучин тайлбар
  «pool холболтыг хаахад lock суллагдана» гэж байсан нь хэзээ гэдгийг хэлээгүй.
- **Хэрхэн:** `dbguard.ReleaseSessionLock(ctx, conn, key)` — unlock амжилтгүй бол
  `conn.Conn().Close` дуудна (5 секундын хязгаартай). Хаагдсан холболтыг pgxpool `Release` дээр
  pool-д буцаалгүй устгадаг, сервер session-тэй нь хамт lock-ийг суллана. Алдаа дуудагчид буцаж,
  урьдын адил **нэг** WARN мөр болно («…could not release … lock», одоо «its connection was closed
  instead» гэсэн шалтгаантай).
- **Хаана:** [`sessionlock.go`](backend/internal/platform/dbguard/sessionlock.go) (шинэ);
  дуудагчид [`modulejobs.go`](backend/internal/server/modulejobs/modulejobs.go),
  [`scheduler.go`](backend/internal/workspace/reporting/scheduler.go),
  [`autoupdate.go`](backend/internal/workspace/appinstall/autoupdate.go),
  [`eid_password.go`](backend/internal/workspace/accounts/eid_password.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй
  `TestALockThatCannotBeReleasedGoesWithItsConnection`
  ([`sessionlock_db_test.go`](backend/internal/platform/dbguard/sessionlock_db_test.go)): дууссан
  context-оор unlock унахад холболт хаагдсан байх, өөр session lock-ийг авч чадах; амжилттай
  тайлалт холболтыг нээлттэй үлдээх.
- **Үлдсэн:** unlock-ийн context урьдын адил `context.WithoutCancel`, клиент талын хугацааны
  хязгааргүй; энэ засвар түүнийг өөрчлөөгүй.

### Security — Товлосон тайлан зөвхөн байгууллагын идэвхтэй гишүүдэд явна (2026-11-12)

- **Юу:** товлосон тайлан ажиллах бүрд хүлээн авагчдын жагсаалтыг шүүнэ (`memberRecipients`): зөвхөн тухайн
  байгууллагын идэвхтэй гишүүний (`workspace.memberships.active`, `registry.users.active`) бүртгэлийн
  хаягтай (`registry.users.email`) тэнцэх хаяг үлдэнэ. Харьцуулалт том/жижиг үсэг, захын хоосон зайг
  үл харгалзана; давхардсан хаягт нэг л мэйл.
  - Зарим хаяг алгасагдсан бол тайлан үлдсэн гишүүдэд явж, `last_status = 'SENT'`,
    `last_error = "sent; N recipient(s) skipped: not an active member of the organisation"`.
  - Нэг ч гишүүн үлдээгүй бол тайлангийн query **ажиллахгүй** (тоо сангаас уншигдахгүй),
    `last_status = 'FAILED'`, `last_error = "no recipient is an active member of the organisation"`.
  - Аудитын `reports.scheduled_run` бичлэгт `recipients` нь бодитоор илгээсэн тоо, шинэ `skipped` нь
    алгассан тоо. Логт зөвхөн тоо бичигдэнэ, хаяг биш.
- **Яагаад:** жагсаалтад бичсэн дурын гадны хаяг руу байгууллагын тоо хуваарь амьд байх хугацаанд
  ажиллах бүрд явдаг байв; ажиллах үеийн дахин шалгалт зөвхөн хуваарь үүсгэсэн хүний гишүүнчлэлийг
  хардаг байсан. Гишүүнчлэл бол платформ өөрөө баталж чадах цорын ганц холбоо: байгууллага тэр хүнийг
  элсүүлсэн, гишүүнчлэлийг хаахад дараагийн ажиллагаанаас мэйл зогсоно.
- **Зан төлөв өөрчлөгдсөн:** гишүүн биш хаяг (гадны аудитор, нийтийн шуудангийн хайрцаг, харилцагч) руу
  товлосон тайлан **явахаа болино**. Хуваарийн дэлгэц дээр `last_error`-оос шалтгаан харагдана.
  Гараар татаж авах экспорт өөрчлөгдөөгүй.
- **Бүтээгдэхүүний шийдвэр хүлээж буй:** энэ бол хамгийн явцуу аюулгүй анхдагч. Байгууллагын өөр аргаар
  баталсан хаяг (`workspace.email_verifications` — харилцагчийн хаяг ч тэнд орно), гишүүний
  баталгаажсан хаягийн шаардлага, эсвэл админ зөвшөөрсөн гадны хаягийн жагсаалтыг зөвшөөрөх эсэхийг
  код шийдэх боломжгүй тул нэмээгүй.
- **Хаана:** [`scheduler.go`](backend/internal/workspace/reporting/scheduler.go)
  (`memberRecipients`, `keepMembers`, `skippedNote`, `produceAndDeliver`, `run`); баримт
  [`REPORTS.md`](docs/REPORTS.md) «Хүргэлт ба экспорт». Migration байхгүй. Хуваарь хадгалах зам
  (`nexus.ReportSchedules`) өөрчлөгдөөгүй — жагсаалт урьдын адил хадгалагдана, шүүлт илгээх үед.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр: DB-гүй
  [`scheduler_recipients_test.go`](backend/internal/workspace/reporting/scheduler_recipients_test.go)
  (хүснэгтэн тест) ба DB-тэй `TestAScheduledReportGoesOnlyToActiveMembers`
  ([`scheduler_runtime_db_test.go`](backend/internal/workspace/reporting/scheduler_runtime_db_test.go)):
  гишүүн, хуучин гишүүн, өөр байгууллагын гишүүн, гадны хаяг. Одоо байсан
  `TestAScheduledRunChecksAgainAtRunTime`-ийн хүлээн авагч гишүүний хаяг болсон.
- **Үлдсэн:** `docs/` өөрчлөгдсөн тул `backend/internal/workspace/ai/knowledge/pack.json` хуучирсан —
  CI-ийн artifact-аас дахин оруулна.

### Security — Цөмийн эрхийн хаалга root-only эрхэд админыг шууд нэвтрүүлэхгүй (2026-11-12)

- **Юу:** `auth.Handlers.RequirePermission` (цөмийн өөрийн route-уудын хаалга) админыг эрхийн хайлтгүйгээр
  нэвтрүүлдэг хэвээр — гэхдээ шаардаж буй код нь root-only (`nexus.IsRootOnly`) бол админ ч гэсэн
  эрхийн сангаас асуугдана. Тэр эрхийг зөвхөн root үүрэг эзэмшдэг тул root нэвтэрнэ, root биш админ
  `403 forbidden: <код> required` авна. Энгийн кодод юу ч өөрчлөгдөөгүй (админ хайлтгүй нэвтэрнэ).
- **Яагаад:** SDK-ийн `nexus.RequirePermission` энэ ялгааг аль хэдийн хийдэг байсан, цөмийн хаалга
  хийдэггүй байв — хоёр хаалга нэг асуултад өөр хариулж байсан. Одоо хоёулаа нэг шийдвэрийг
  (`claims.IsAdmin && !nexus.IsRootOnly(code)`) ашиглана.
- **Одоогийн нөлөө:** цөмд энэ хаалгаар шалгадаг гурван код (`messages`-ийн хариулах эрх, join request
  шийдэх эрх, SSO клиентүүд) аль нь ч root-only биш тул өнөөдөр хэн нэгний хандалт өөрчлөгдөхгүй —
  далд зөрүүг хаасан засвар. `RequirePermissionOrOwnHome` өөрийн хувийн орон зайд эзнийг урьдын адил
  нэвтрүүлнэ.
- **Хаана:** [`auth/middleware.go`](backend/internal/workspace/auth/middleware.go)
  (`RequirePermission`). `backend/pkg/nexus`-ийн экспортын гадаргуу өөрчлөгдөөгүй. Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`require_permission_root_test.go`](backend/internal/workspace/auth/require_permission_root_test.go):
  root-only код зарласан туршилтын модультай — эрхгүй админ 403, эрхтэй root (админ мөн/биш) 200,
  энгийн код өмнөхтэй адил (админд сан асуугдахгүй), тохиолдол бүрд `nexus.RequirePermission`-ий
  хариутай тулгана.
- **Үлдсэн:** хоёр хаалга нэг функцэд нэгтгэгдээгүй (алдааны хариу, route-ийн зарлалт өөр) — шийдвэр л
  нэг болсон.

### Security — Тайлангийн CSV: томьёо шиг харагдах бичвэр нүд бичвэр хэвээр нээгдэнэ (2026-11-12)

- **Юу:** тайлангийн CSV экспортын (дэлгэцээс татах ба хуваарьт тайлангийн хавсралт — хоёулаа нэг
  бичигч) бичвэр нүд `=`, `+`, `-`, `@`, tab, CR эсвэл LF-ээр эхэлбэл урд нь нэг апостроф (`'`) авна.
  Баганын гарчиг мөн адил. Тоо хэвээр: `number` / `money` / `percent` төрлийн багана ба өөрөө тоон
  төрөлтэй утга (нийлбэрийн мөр орно) хасах тэмдэгтэйгээ тоо хэвээр бичигдэнэ (`-1500.00`).
- **Яагаад:** хүснэгтийн програм ийм тэмдэгтээр эхэлсэн нүдийг томьёо гэж уншдаг, тайлангийн бичвэр
  нүдэнд бүртгэлд хэн нэгний бичсэн утга ордог. Апостроф нь OWASP-ийн CSV экспортын зөвлөмж;
  таслал, хашилтын quoting-ийг `encoding/csv` урьдын адил хийнэ.
- **Хэрэглэгч анзаарах зүйл:** хасах тэмдгээр эхэлсэн **бичвэр** (жишээ нь бичвэр баганад хадгалсан
  «-12.50», «+976…» утасны дугаар) CSV-д апострофтой гарна. XLSX экспорт өөрчлөгдөөгүй — тэнд бичвэр
  нүд анхнаасаа бичвэр төрлөөр бичигддэг.
- **Хаана:** [`export.go`](backend/internal/workspace/reporting/export.go) (`csvCell`, `csvText`,
  `exportCSV`). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ
  [`export_csv_test.go`](backend/internal/workspace/reporting/export_csv_test.go) (DB шаардахгүй) CI
  дээр ажиллана: тэмдэгт бүрийн хүснэгт, тоо тоо хэвээр, файлыг буцааж уншихад гарчиг, мөр, нийлбэр
  зөв баганадаа.
- **Үлдсэн:** CSV бичдэг бусад газар энэ засварт ороогүй. Backend:
  `signing/handlers_logs.go` (гарын үсгийн лог — баримтын нэр, хүний нэр ордог) мөн адил
  саармагжуулалтгүй. Frontend: `features/work/results.tsx`-ийн `tableToCSV` саармагжуулдаггүй;
  `features/board/report.tsx`-ийн `saveCsv` ба `features/console/audit-action`-ын `auditCSV` нь
  `= + - @`-г хамардаг ч tab/CR-ийг хамардаггүй.

### Security — Хүсэлтийн хязгаар: IPv6 хаягийг /64 сүлжээгээр нь тоолно (2026-11-12)

- **Юу:** хаягаар тоолдог бүх хязгаарлагч (нэвтрэх, e-ID, токен, консол, модулийн `nexus.RateLimiter`,
  e-ID push-ийн «дугаар + хаяг» хос) одоо түлхүүрээ `security.RateLimitKey`-ээр гаргана.
  - IPv4 — урьдын адил хаяг бүр тусдаа.
  - IPv6 — хаягийн эхний 64 бит (`2001:db8:1:2::/64`); нэг сүлжээний бүх хаяг нэг төсөв хуваана.
  - IPv4-ийг IPv6 хэлбэрээр бичсэн хаяг (`::ffff:a.b.c.d`) — тэр IPv4 хаяг өөрөө.
  - Хаяг биш утга — өөрчлөгдөхгүй.
- **Яагаад:** IPv6 хэрэглэгчид оператороос дор хаяж /64 сүлжээ олгогддог тул яг хаягаар тоолох нь нэг
  хэрэглэгчид хязгааргүй олон төсөв өгдөг байв.
- **Өөрчлөгдөөгүй:** `security.ClientIP` (аудит, консолын хаягийн жагсаалт, proxy-д итгэх дүрэм) яг
  хаягаа буцаасаар; зөвхөн хязгаарлагчийн түлхүүр өөр. Redis дэх түлхүүрийн нэр IPv6-д `…/64` төгсгөлтэй
  болсон — хуучин тоолуурууд цонхоо дуусаад өөрсдөө арилна.
- **Анзаарагдах зүйл:** нэг /64 сүлжээнд суудаг олон IPv6 хэрэглэгч (байгууллагын сүлжээ, гар утасны
  оператор) нэг төсөв хуваана — IPv4 NAT-ын ард суудаг хэрэглэгчидтэй ижил.
- **Хаана:** [`ratelimit.go`](backend/internal/platform/security/ratelimit.go) (`RateLimitKey`,
  `RateLimitMiddleware`), [`sharedlimit.go`](backend/internal/platform/security/sharedlimit.go),
  [`push_limit.go`](backend/internal/workspace/identity/push_limit.go),
  [`modulehost.go`](backend/pkg/appsdk/modulehost/modulehost.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ
  [`ratelimit_key_test.go`](backend/internal/platform/security/ratelimit_key_test.go) CI дээр
  ажиллана: түлхүүрийн хүснэгтэн тест, мөн нэг /64-ийн хоёр хаяг нэг төсөв зарцуулж, өөр /64 ба IPv4
  хөрш тусдаа төсөвтэйг middleware-ээр.
- **Үлдсэн:** хязгаарлагчийн санах ойн хүснэгтэд дээд хэмжээ тавиагүй (3 минут тутмын цэвэрлэгээ хэвээр);
  proxy-д итгэх дүрмийн тусдаа олдворыг энд хөндөөгүй.

### Security — Нэвтрэх аргыг бүртгэлд холбох урсгал зөвхөн өөрийн хуудаснаас эхэлнэ (2026-11-12)

- **Юу:** `GET /api/v1/auth/google/link` ба `GET /api/v1/auth/{facebook,x,github,apple,…}/link`
  одоо хамгийн түрүүнд хүсэлтийг энэ суулгацын хуудас гаргасан эсэхийг шалгана
  (шинэ `security.OwnNavigation`): `Sec-Fetch-Site: same-origin`, эсвэл (`same-site` ба уг толгойг
  илгээдэггүй хуучин хөтөчид) `Referer`-ийн origin нь `ALLOWED_ORIGINS`-д байх буюу хүсэлтийн `Host`-той
  тэнцэх. `cross-site`, `none` (хаяг шууд нээгдсэн, native shell-ийн нээсэн холбоос) ба ямар ч баримтгүй
  хүсэлт `/profile?link_error=not_from_this_site` руу буцна; flow cookie тавигдахгүй, provider руу
  явахгүй.
- **Яагаад:** native апп-уудын шинжилгээний олдвор (deep link ба брэндийн өргөн App Link prefix)
  «`SameSite=Strict`-ийг тойрно» гэж бичсэн боловч кодтой тулгахад хүний session cookie зориуд
  **`SameSite=Lax`** (`auth/cookies.go` — SSO-ийн буцах navigation-д хэрэгтэй), өөрөөр хэлбэл дээд
  түвшний GET-д cookie аль ч сайтын холбоосоор аль хэдийн дагалддаг; deep link үүн дээр юу ч нэмэхгүй.
  Хамгаалалт нь cookie биш, `security.CSRFMiddleware` (GET-ээс бусад бүх method). Тиймээс асуулт нь
  «төлөв өөрчилдөг GET байна уу» болсон. Backend-ийн бүх GET route-ийг шалгахад уншихаас өөр зүйл
  эхлүүлдэг нь энэ хоёр handler: зөвхөн session cookie-д тулгуурлаж, бүртгэлд шинэ нэвтрэх арга
  нэмэх урсгалыг эхлүүлдэг байв. Бусад нь: `/oauth2/logout` аль хэдийн `id_token_hint` шаарддаг;
  e-ID-ийн poll GET-үүд (админ урилга, bind, гарын үсэг) таашгүй session id-тай, эхлэл нь POST;
  provider-ийн callback-ууд flow cookie + state-ээр хөтөчтэй холбогдсон; операторын консол тусдаа
  host дээр, cookie нь `Strict`, GET-үүд нь зөвхөн уншина.
- **Зан төлөв:** профайлын хуудаснаас товч дарж эхлүүлэх урсгал хэвээр (same-origin navigation).
  Хаягийг гараар бичих, хавчуурга, өөр сайтын холбоос, deep link-ээр эхлүүлэх боломжгүй болсон.
  Одоогийн frontend-д энэ route-ыг дууддаг товч байхгүй тул харагдах өөрчлөлт алга.
- **Хаана:** [`csrf.go`](backend/internal/platform/security/csrf.go) (`OwnNavigation`),
  [`google.go`](backend/internal/workspace/identity/google.go) (`HandleGoogleLinkStart`),
  [`social.go`](backend/internal/workspace/identity/social.go) (`socialLinkStart`). Migration байхгүй.
  `native-apps/` хөндөөгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр (DB шаардахгүй):
  [`own_navigation_test.go`](backend/internal/platform/security/own_navigation_test.go) (хүснэгт),
  [`link_start_origin_test.go`](backend/internal/workspace/identity/link_start_origin_test.go)
  (хоёр handler татгалзах ба өөрийн хуудаснаас дараагийн шалгалт руу нэвтрэх). DB-тэй
  `google_link_e2e_test.go`-ийн «товч» одоо `Sec-Fetch-Site: same-origin` илгээнэ.
- **Үлдсэн (клиент талд):** deep link-ээр ирсэн замыг webview-д ачаалахдаа `/api/`, `/oauth2/` угтвартай
  замыг клиент өөрөө татгалзах, брэндийн App Link prefix-ийг аль болох явцуу байлгах нь
  `native-apps/`-ийн ажил. URL-ийн параметрээр ачаалах үедээ үйлдэл хийдэг frontend хуудсууд
  (жишээ нь `?ws=`) тусдаа олдвор (frontend).

### Changed — API-ийн pool-ийн холболт бүр `lock_timeout = 10s`-тэй (2026-11-12)

- **Юу:** pool-ийн холболт бүрд `statement_timeout`, `idle_in_transaction_session_timeout`-ийн
  хажууд гурав дахь session default — `lock_timeout = 10s` (`poolLockTimeout`) — тавигдана.
  Холболтын параметр тул асуулга бүрд нэмэлт өртөггүй. Орчны хувьсагчаар тохируулагдахгүй;
  lock-ийг удаан хүлээх ёстой код өөрийн транзакцад `SET LOCAL lock_timeout` тавина.
- **Яагаад:** урьд нь lock хүлээсэн statement-ийг зөвхөн `statement_timeout` (15 с) таслаж, 57014
  («цуцлагдсан асуулга») болж харагддаг байв — удаан асуулгаас ялгагдахгүй. Мөн
  `DB_STATEMENT_TIMEOUT=0` үед, эсвэл өөрийн транзакцад `statement_timeout`-ийг өсгөсөн урт ажил
  (байгууллага устгах, metering, тайлан) дотор lock-ийн хүлээлт огт хязгааргүй байв.
- **Яагаад 10 секунд:** миграцийн өөрийн хязгаартай (`migrationLockTimeout`, `pkg/migrate`) ижил,
  `statement_timeout`-оос бага. Түүнээс богино бол миграцийн `ALTER`-ийн ард дараалсан уншигч
  миграц бууж өгөхөөс өмнө өөрөө унах байсан.
- **Зан төлөв (оператор анзаарах):** lock-ийг 10 секундээс удаан хүлээсэн statement одоо
  **55P03** (`lock_not_available`, «canceling statement due to lock timeout») алдаагаар, урьдынхаас
  5 секундын өмнө унана; хэрэглэгчид урьдын адил ерөнхий 500. `statement_timeout`-ийг унтраасан
  суулгац, урт ажлууд дотор lock-ийн хүлээлт анх удаа хязгаартай болно.
- **Миграцид нөлөөгүй:** платформын миграц pool ашигладаггүй (`pkg/migrate` өөрийн холболттой,
  модулийнх `lock_timeout=10s`); API доторх модулийн миграц pool-ийн тохиргоог хуулж
  `lock_timeout`-оо өөрөө дарж бичдэг (`migrationConnConfig`) — утга нь мөн 10 с.
- **Acquire бүрийн нэмэлт round trip — хэвээр үлдээсэн:** `dbguard`-ийн `PrepareConn` холболт авах
  бүрд `set_config('role' …)`-ийг нэг удаа илгээдэг. Үүнийг «холболт аль хэдийн зөв role-той» гэсэн
  клиент талын санах ойгоор алгасах нь баталгаатай биш: session-ий `role`, `app.current_tenant`-ийг
  холболт дээр ажилласан дурын statement (`set_config(…, false)`, `RESET ROLE`, `DISCARD ALL`)
  өөрчилж чадна, тэгвэл алгассан холболт өмнөх хүсэлтийн tenant-тай очно — энэ багцын хаах гэсэн
  яг тэр алдаа. Тиймээс илүүдэл гэж батлах боломжгүй, хасаагүй.
- **Хаана:** [`pool.go`](backend/internal/server/pool.go), `.env.example` (тайлбар). Migration
  байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр `TestPooledConnectionsBoundLockWaits` ба
  DB-тэй `TestThePoolsLockTimeoutReachesTheSession` (session `lock_timeout = 10s`,
  `statement_timeout = 15s` гэж мэдээлэх) —
  [`pool_test.go`](backend/internal/server/pool_test.go).

### Fixed — Далд табд асуухгүй, алдаа гарвал удаашрах polling (2026-11-12)

- **Юу:** давтан асуудаг зургаан газар нэг дүрмээр ажилладаг болов (`usePoll` / `startPoll`):
  таб далд үед асуухгүй, буцаж ирэхэд тэр дор нь асууна; өмнөх хүсэлт дуусаагүй бол давхар
  явуулахгүй; асуулт амжилтгүй болбол дараагийн хүлээлт хоёр дахин уртасна (дээд тал нь 1 минут),
  амжилттай болмогц хэвийн хэмнэлдээ орно.
  - мэдэгдлийн хонх (60 с), мониторингийн `useSeries` / `useHealth` (60 с), консолын нүүр (60 с),
    консолын цэсний alert-ийн тоо (60 с), backups (60 с) — өмнө нь далд табд ч асуудаг байв;
  - мессежийн thread (4 с) — далд табд асуудаггүй байсан ч алдаа гарахад 4 секунд тутам
    давтсаар байв; одоо 8 → 16 → 32 → 60 с.
- **Яагаад:** шөнөжин онгорхой орхисон далд таб бүр минут тутам сервер рүү асуудаг, сервер
  саатсан үед thread бүр 4 секунд тутам дахин оролддог байсан (frontend-ийн шинжилгээ, R11).
- **Хаана:** `frontend/src/shared/hooks/use-poll.ts` (шинэ), `frontend/src/shell/notification-bell.tsx`,
  `frontend/src/features/monitor/parts.tsx`, `frontend/src/app/cp/page.tsx`,
  `frontend/src/features/console/console.tsx`, `frontend/src/features/backups/use-backups.ts`,
  `frontend/src/features/messages/thread.tsx`.
- **Хэрхэн шалгасан:** `frontend/tests/use-poll.test.ts` (далд таб, буцаж ирэх, удаашрах, давхар
  явуулахгүй, зогсоход timer ба listener арилах, hook-ийн идэвхтэй/идэвхгүй төлөв); одоо байгаа
  `messenger.test.tsx`-ийн 4 секундын polling-ийн шалгалтууд хэвээр — бүгд зөвхөн CI дээр гүйнэ;
  локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** `request()` хугацааны хязгааргүй хэвээр. Бүх хүсэлтэд нэг хязгаар тавибал урт
  ажиллагаа (PDF оруулах, туслахын хариу, тайлан татах) тасрах тул дуудлага бүрийн хязгаарыг
  тусад нь шийдэх хэрэгтэй; polling-ийн хувьд «давхар явуулахгүй» дүрэм гацсан хүсэлт дээр
  хүсэлт овоорохыг зогсоосон. Мессежийн жагсаалтын 30 секундын асуулга (`messenger.tsx`) ба
  `features/home/use-live.ts` өөрийн (далд табд асуудаггүй) кодтойгоо үлдсэн.

### Security — Хүний connector-ийн OAuth: state 15 минут амьдарна, хаягууд https байна (2026-11-12)

- **Юу:** «Work»-ийн сангийн connector-т нэвтрэх урсгалд (`/work/connectors`) хоёр хязгаар нэмэгдсэн.
  - Нэвтрэлтийн `state` одоо гарсан мөчөө өөртөө агуулна (`<секунд, 36-тын тоо>.<санамсаргүй хэсэг>`)
    ба `connectorStateTTL` = 15 минутаас хэтэрсэн бол `POST …/connectors/callback` хэзээ ч гараагүй
    state-тэй адил `404` өгч, хадгалсан `oauth_state`, `oauth_verifier`-ийг арилгана. Байгууллагын
    connector-ийн `oauthStateTTL`-тэй ижил хугацаа.
  - Үйлчилгээний өөрөө нэрлэсэн хаягууд (resource metadata, authorization server metadata,
    `authorization_endpoint`, `token_endpoint`, `registration_endpoint`) `https` байх ёстой, хэрэглэгчийн
    нэр/нууц үг агуулаагүй, 500 тэмдэгтээс урт биш. Энгийн `http`-г зөвхөн `ENVIRONMENT` нь `development`
    эсвэл `test` үед зөвшөөрнө (`config.IsProduction`). Шалгалт дуудлага бүрийн өмнө (`getJSON`,
    `register`, `exchange`) хийгддэг тул хуучин хадгалсан `token_endpoint`-оор токен сэргээх ч хамрагдана.
- **Яагаад:** state хэзээ ч хуучирдаггүй байсан — дуусаагүй нэвтрэлтийн state ба битүүмжилсэн verifier
  мөрөнд хязгааргүй үлдэж, хэдэн өдрийн дараа ч дуусгаж болдог байв. Connector-ийн өөрийн хаяг `https`
  байх ёстой (DB-ийн CHECK) боловч түүний нэрлэсэн OAuth хаягуудад тийм шаардлага байгаагүй, ингэснээр
  код, verifier, токен шифрлэгдээгүй сувгаар явах боломжтой байв.
- **Зан төлөв:** нэвтрэлтийг эхлүүлээд 15 минутаас удсан хүн «Холбох»-ыг дахин дарна. Энэ хувилбар
  гарах мөчид явж байсан (хуучин хэлбэрийн state-тэй) нэвтрэлт мөн дахин эхэлнэ. `http` OAuth хаяг
  нэрлэдэг үйлчилгээ прод-д холбогдохгүй.
- **Хаана:** [`connector_oauth.go`](backend/internal/workspace/person/connector_oauth.go)
  (`newState`, `stateLive`, `secureEndpoint`, `finishOAuth`). Migration байхгүй:
  `registry.person_connectors`-д хугацааны багана алга тул хугацааг state-ийн утгад хадгалсан — зөвхөн
  хадгалсантай яг тэнцүү state хүлээн авагддаг тул түүнээс уншсан цаг нь серверийн өөрийн бичсэн цаг.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ тестүүд CI дээр ажиллана:
  [`connector_oauth_test.go`](backend/internal/workspace/person/connector_oauth_test.go) (state-ийн
  цонхны хүснэгт, хаягийн хүснэгт, гурван дуудлага `http` хаягаас татгалзах) ба DB-тэй
  `TestAConnectorSignInLeftTooLongIsNotFinished`
  ([`connectors_db_test.go`](backend/internal/workspace/person/connectors_db_test.go)).
- **Үлдсэн:** redirect-ээр `https`-ээс `http` рүү буух тохиолдлыг энэ засвар хаагаагүй (`netguard`
  клиентийн redirect-ийн дүрэм тусдаа ажил). Код солилцоо амжилтгүй болсон state хугацаа дуустал
  дахин ашиглагдах боломжтой хэвээр.

### Security — багцын DB role-ийн нууц үг SQL-ийн бичвэрт орохгүй (2026-11-12)

- **Юу:** package-runner багцын role-ийг бэлдэхдээ `ALTER ROLE … PASSWORD`-д нууц үгийг өөрийг нь
  биш, түүний **SCRAM-SHA-256 verifier**-ийг (`SCRAM-SHA-256$4096:<salt>$<StoredKey>:<ServerKey>`)
  илгээнэ. PostgreSQL ийм хэлбэрийн утгыг дахин hash хийлгүй тэр чигээр нь хадгалдаг — өөрөө
  тооцоолох байсан зүйлийг нь л урьдчилж өгч байгаа хэрэг. Literal-ийг гараар `'%s'` болгож биш,
  pgx-ийн өөрийн quoting-оор (simple protocol-ийн аргумент) бичвэрт оруулна.
- **Яагаад:** utility statement bind параметр авдаггүй тул бичвэр нь серверт бүтнээрээ очно. Урьд нь
  тэр бичвэрт цэвэр нууц үг байсан: серверийн лог (`log_statement = ddl`/`all`, алдаатай
  statement), `pg_stat_statements` түүнийг харуулж чадна. Нууц үг hex тул injection байгаагүй ч
  quoting нь гар аргаар байв.
- **Хэрхэн:** `scramVerifier` (stdlib `crypto/pbkdf2`, шинэ хамааралгүй). Salt нь нууц үгтэй адил
  `PACKAGE_SECRET`-ээс гарна (`passwordSalt`) — deploy бүрийн өмнөх бэлтгэл яг ижил statement
  илгээнэ; SCRAM-ийн salt нууц биш (сервер нэвтрэх оролдлого бүрд өгдөг). Нууц үг өөрөө өөрчлөгдөөгүй,
  зөвхөн багцын `DATABASE_URL`-д явна.
- **Шалгасан зүйл (өөрчлөлтгүй):** package-runner-ийн pool tracer/query logger-гүй
  (`pgxpool.New`), pgx-ийн алдаа statement-ийн бичвэрийг агуулдаггүй (зөвхөн серверийн мессеж +
  SQLSTATE) — тиймээс `operator.packages.last_error` болон лог руу бичвэр очдоггүй. Кодод энэ тухай
  тайлбар нэмсэн.
- **Зан төлөв (оператор анзаарах):** role-ийн хадгалагдсан нууц үг одооноос үргэлж SCRAM хэлбэртэй.
  `password_encryption = md5`-тай хуучин серверт урьд нь md5 hash хадгалагддаг байсан бол дараагийн
  deploy-оор SCRAM болно; `pg_hba.conf`-ийн `md5` арга SCRAM verifier-тэй автоматаар SCRAM-аар
  ажилладаг тул багцын драйвер SCRAM дэмждэг л байх ёстой (pgx, libpq ≥ 10 дэмждэг). PostgreSQL 14+
  анхдагчаар аль хэдийн SCRAM тул ихэнх суулгацад ялгаагүй.
- **Хаана:** [`runner.go`](backend/internal/server/packagerunner/runner.go) (`provision`,
  `passwordSalt`, `scramVerifier`). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`; RFC 7677-ийн жишээ векторыг (`pencil`) гараар
  тооцож серверийн гарын үсэг `v=6rriTRBi…` таарсныг тулгасан. CI дээр
  `TestTheVerifierIsTheOneSCRAMDescribes`, DB-тэй
  `TestAPackagesPasswordReachesTheDatabaseOnlyAsItsVerifier` (`pg_authid.rolpassword` нь илгээсэн
  verifier-тэй байт байтаар тэнцүү) ба хуучин `TestAPackagesRoleOwnsItsSchemaAndNothingElse`
  (буцсан хаягаар нууц үгээрээ нэвтэрч чадах) —
  [`runner_test.go`](backend/internal/server/packagerunner/runner_test.go).
- **Үлдсэн:** цэвэр нууц үг контейнерийн орчинд (`DATABASE_URL`) байсаар — Docker-ийн
  `inspect`-ээр харагдана; энэ нь загварын хэсэг. `provision`-ийн бусад statement role-ийн нэрийг
  `'%s'`-ээр оруулдаг хэвээр — нэр нь нууц биш, slug-ийн regex-ээр хязгаарлагдсан.

### Security — багцын `DATABASE_URL` эзний хаягаас юу ч авахгүй, role нь шалгагдана (2026-11-12)

- **Юу:** package-runner багцад өгөх `DATABASE_URL`-ийг эзний (owner) хаягийн хэрэглэгч/нууц үгийг
  сольж биш, **нэрлэсэн хэсгүүдээс** угсарна (`packageDSN`): багцын role ба нууц үг, host:port
  (`PACKAGE_DB_HOST` эсвэл эзний холболтын host/port), өгөгдлийн сангийн нэр, мөн эзний хаяг URL
  бөгөөд `sslmode` нэрлэсэн бол зөвхөн тэр. Хаяг өгөхийн өмнө role-ийг сангаас асууж
  (`assertPackageRole`), багцын role-оос илүү бол татгалзана.
- **Яагаад (баталгаажсан):** хуучин код `url.Parse(эзний DSN)` → `u.User` солих байсан тул эзний
  хаягийн үлдсэн бүх зүйл контейнерийн орчинд очдог байв:
  - query string-ийн бүх параметр — `options`, `search_path` (role-ийн `ALTER ROLE … SET
    search_path`-ийг дарна), `application_name`, `sslcert`/`sslkey`/`sslrootcert`-ийн зам;
  - `?user=…&password=…` хэлбэрийн эзний нэвтрэх эрх — pgx-д query нь authority-г дардаг тул багц
    **эзнээр** холбогдох байсан;
  - keyword хэлбэрийн DSN (`host=… user=… password=…`) солих authority-гүй тул эзний нууц үгтэй
    бүтнээрээ (эвдэрхий URL болж) очдог байсан;
  - `url.Parse` унавал алдааны бичвэр нь DSN өөрөө — `operator.packages.last_error` ба лог руу.
  Ердийн `postgres://user:pass@host/db?sslmode=…` хэлбэрт нууц үг алдагддаггүй байсан; role-ийн загвар
  өөрөө (тусдаа role, өөрийн schema, `NOINHERIT`, `_tenant` дэд role) зөв тул migration, загварын
  өөрчлөлт шаардаагүй.
- **Role-ийн шалгалт:** `SUPERUSER`/`BYPASSRLS`/`CREATEROLE`/`CREATEDB`/`REPLICATION` атрибутгүй,
  өөрийн `<role>_tenant` ба `gerege_nexus_public`-аас **өөр ямар ч role-ийн гишүүн биш**
  (`pg_has_role … 'MEMBER'`, шууд ба дамжсан), өөрийн schema-аас өөр schema эзэмшдэггүй, сангийн
  эзэн биш байх. Зөрвөл `refused: role … is a member of …` г.м. алдаа `last_error`-т бичигдэж,
  контейнер асахгүй.
- **Зан төлөв (оператор анзаарах):**
  - эзний DSN-ээс багцад `sslmode`-оос өөр параметр дамжихгүй. `sslrootcert`-ийн зам дамжихгүй
    тул `verify-ca`/`verify-full` үед багц өөрийн image-ийн root CA-аар шалгана;
  - эзний DSN keyword хэлбэртэй бол `sslmode` дамжихгүй (драйверын анхдагч);
  - runner unix socket-оор холбогддог бөгөөд `PACKAGE_DB_HOST` хоосон бол бэлтгэл тодорхой алдаагаар
    зогсоно (урьд нь ажиллахгүй хаяг үүсдэг байсан);
  - багцын role-д гараар өөр role олгосон суулгацад дараагийн deploy татгалзана — тэр эрхийг
    `REVOKE` хийх хэрэгтэй.
- **Хаана:** [`runner.go`](backend/internal/server/packagerunner/runner.go) (`provision`,
  `assertPackageRole`, `packageDSN`, `ownerSSLMode`). Migration, баримтын өөрчлөлт байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр `TestAPackagesAddressCarriesNothingOfTheOwners`
  (query дахь нэвтрэх эрх, `options`/`search_path`, keyword хэлбэр, `PACKAGE_DB_HOST`, IPv6, сангийн
  нэргүй хаяг, unix socket) ба DB-тэй `TestARoleThatIsMoreThanAPackagesIsRefused` (платформын
  tenant role-ийн гишүүн, хоёр дахь schema-ийн эзэн → хаяг өгөхгүй; буцаасны дараа дахин ажиллана) —
  [`runner_test.go`](backend/internal/server/packagerunner/runner_test.go). Хуучин
  `TestAPackagesRoleOwnsItsSchemaAndNothingElse` шинэ хаягаар нэвтэрнэ.
- **Үлдсэн:** `PGSSLMODE` орчны хувьсагчаар тавьсан эзний `sslmode` багцад дамжихгүй (урьд нь ч
  дамждаггүй байсан). Role өөрийн schema-аас гадуур хүснэгт эзэмшдэг эсэхийг шалгаагүй — зөвхөн
  schema ба сангийн эзэмшил.

### Fixed — Байгууллагагүй session «өөрийн гэр» шалгуурт 500 биш 403 авна (2026-11-12)

- **Юу:** аль ч байгууллагад үйлдээгүй (person scope, `WorkspaceID` хоосон) session
  `RequirePermissionOrOwnHome` (хөгжүүлэгчийн `/dev` замууд) эсвэл `RequireAdminOrOwnHome`
  (интеграцийн замууд)-ийн ард байгаа замд хүрэхэд одоо 403 авна — шалгуур бүрийн ердийн биетэй:
  `forbidden: <эрхийн код> required`, `forbidden: tenant administrator role required`.
- **Яагаад:** хоёр шалгуур хоосон workspace id-г `::uuid` болгож асуудаг байсан тул өгөгдлийн сан
  татгалзаж, хариу нь 500 болдог байв. Татгалзал нь эрхийн асуудал, серверийн алдаа биш; 500 нь алдааны
  тоолуур, логийг бохирдуулж, клиентэд «дахин оролд» гэсэн буруу дохио өгдөг.
- **Хэрхэн:** [`middleware.go`](backend/internal/workspace/auth/middleware.go) — хоёр шалгуур
  workspace хоосон үед асуулга хийхээс өмнө шийднэ: эрхийн шалгуур шууд 403, админы шалгуур
  `RequireAdmin`-д (өгөгдлийн сангүй) шилжүүлнэ. `RequirePermission` өөрөө өөрчлөгдөөгүй. Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ
  [`own_home_person_scope_test.go`](backend/internal/workspace/auth/own_home_person_scope_test.go)
  (DB шаардахгүй) CI дээр ажиллана: хоёр шалгуур 403 + ердийн бие, дараагийн handler дуудагдаагүй, эрхийн
  сан асуугдаагүй, нэвтрээгүй хүсэлт 401 хэвээр. Одоо байгаа `own_home_db_test.go` өөрчлөгдөөгүй.
- **Үлдсэн:** `RequirePermission`-ийг шууд (own-home хувилбаргүй) хэрэглэдэг замд байгууллагагүй,
  админ биш session хүрвэл эрхийн сангийн асуулга хоосон workspace id авсаар байгаа — энэ засварын
  хүрээнээс гадуур, тусад нь шалгах хэрэгтэй.

### Changed — Release ба changelog-ийн журам нэг болов (2026-11-12)

- **Юу:** [`changelog.d/README.md`](changelog.d/README.md) фрагментуудыг «тусдаа PR-аар нэгтгэ» гэж,
  [`DEVELOPMENT.md`](DEVELOPMENT.md) «feature PR-ийн сүүлийн commit болгон нэгтгэ, тусдаа release
  PR нээхгүй» гэж хоёр өөр зүйл хэлж байв. Одоо хоёулаа багийн бодитоор дагадаг нэг журмыг хэлнэ:
  1. feature PR-ийн сүүлийн commit (`release: X.Y.Z`) — `node scripts/changelog.mjs collect`,
     `## [X.Y.Z] - YYYY-MM-DD` гарчиг, `PlatformVersion`;
  2. merge commit дээр **annotated** tag `backend/vX.Y.Z` (командыг нь бичсэн) — `release.yml`
     GitHub release гаргана; lightweight tag тавихгүй, гарчигтай хувилбар бүр tag-тай;
  3. засваруудын багц PR зөвхөн фрагментуудтайгаа, release-гүй merge болж болно — фрагментууд
     `main`-д үлдэж дараагийн release-ийн `collect`-д орно.
  `scripts/changelog.mjs`-ийн тайлбар («run it in its own pull request») мөн зассан; скриптийн код
  өөрчлөгдөөгүй. README-ийн «CI» хэсэг guard юуг шалгадаг, юуг шалгадаггүйг (фрагмент байхыг
  шаарддаггүй) хэлнэ.
- **Яагаад:** зөрчилтэй хоёр заавар байхад аль нь хүчинтэй нь тодорхойгүй; бодит түүх нь
  DEVELOPMENT.md-ийнх (жишээ нь `release: 1.145.0` нь feature PR-ийн сүүлийн commit, 2026-11-12-ны
  засварын багцууд фрагментуудтайгаа merge болсон). Tag-ийн хэлбэрийг журамд бичээгүй байсан тул
  холилдсон: `backend/v*` 96 tag-ийн 63 нь annotated, 33 нь lightweight.
- **Хаана:** [`changelog.d/README.md`](changelog.d/README.md) («Нэгтгэх», «CI»), [`DEVELOPMENT.md`](DEVELOPMENT.md)
  («Release ба deploy» 1, 3), `scripts/changelog.mjs` (тайлбар).
- **Хэрхэн шалгасан:** `git log`, `git for-each-ref refs/tags`, `CHANGELOG.md`-ийн гарчгууд,
  `scripts/changelog.mjs`-ийн guard-ийн логиктой тулгасан. Локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** одоо байгаа tag-ууд хөндөгдөөгүй — 33 lightweight tag хэвээр, `CHANGELOG.md`-д гарчигтай
  гурван хувилбар tag-гүй (`1.82.0` — репо шилжихийн өмнөх суурь, `1.115.0`, `1.115.1`). Tag үүсгэх,
  зөөх нь энэ өөрчлөлтийн ажил биш. Guard бичлэг байхыг шаарддаггүй хэвээр; `CHANGELOG.md` (одоо ~260 KB) хурдан
  өсдөг — хуваах эсэх шийдэгдээгүй.

### Security — OAuth client-ийн нээлттэй бүртгэл өөрийн, бага төсөвтэй болсон (2026-11-12)

- **Юу:** `POST /oauth2/register` (AI туслахын өөрийгөө бүртгэх зам, RFC 7591) одоо `/oauth2/token`-ийн
  төсвийг (хаяг тутамд минутад 600) биш, өөрийн төсвийг зарцуулна: хаяг тутамд минутад 10, burst 10
  (`ssoprovider.RegistrationRatePerMinute`, `RegistrationBurst`); Redis байвал суулгацын хэмжээнд
  (`oauth2-register`). Хэтэрвэл 429.
- **Яагаад:** бүртгэл нэвтрэлтгүй нээлттэй бөгөөд амжилттай дуудлага бүр үүсгэн байгуулагч байгууллагын
  дор нэг client мөр бичдэг. Токены төсөв нь олон хэрэглэгчийн өмнөөс ярьдаг серверт зориулагдсан тул
  мөр үүсгэх замд хэт өгөөмөр байв.
- **Хаагаагүй, яагаад:** бүртгэлийг анхдагчаар хаах (хөгжүүлэгчийн session, initial access token эсвэл
  тохиргооны унтраалга шаардах) нь баримтжуулсан урсгалыг эвдэнэ — Claude, ChatGPT, Gemini CLI, Claude
  Code нь MCP серверт ямар ч итгэмжлэлгүйгээр өөрсдийгөө бүртгэдэг
  ([AI туслахаас Nexus руу илгээх](docs/systems/AI_CONNECTORS.md)). Client-д «идэвхгүй / батлагдаагүй»
  төлөв схемд байхгүй. Одоо байгаа хамгаалалт хэвээр: callback зөвхөн туслахын өөрийн хост эсвэл
  loopback, эрх тогтмол (`openid profile offline_access nexus.send`), хүн өөрөө нэвтэрч зөвшөөрнө.
- **Анзаарагдах зүйл:** нэг хаягаас минутад 10-аас олон туслах холбогдвол 429 авна. Туслахын серверүүд
  бүх хэрэглэгчийнхээ өмнөөс цөөн хаягаас ирдэг тул тоог түүнд тааруулсан.
- **Хаана:** [`ratelimit.go`](backend/internal/workspace/ssoprovider/ratelimit.go),
  [`routes.go`](backend/internal/workspace/ssoprovider/routes.go) (`ProtocolRoutes` гурав дахь
  хязгаарлагч авна), [`app/routes.go`](backend/internal/server/app/routes.go),
  [`route_chains.txt`](backend/internal/server/app/testdata/route_chains.txt) — гараар засав:
  `/oauth2/register` `own#2` хэвээр (одоо өөрийн хязгаарлагч), `/oauth2/revoke` ба `/oauth2/token`
  `own#3` болсон. Баримт: `docs/systems/AI_CONNECTORS.md`-ийн нэг мөр. Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ
  [`registration_limit_test.go`](backend/internal/workspace/ssoprovider/registration_limit_test.go)
  (DB шаардахгүй) ба `TestTheMiddlewareChainsAreTheOnesOnRecord` CI дээр ажиллана.
- **Үлдсэн (шийдвэр хэрэгтэй):** өөрөө бүртгүүлсэн client-ийг зөвшөөрлийн дэлгэц дээр «баталгаажаагүй»
  гэж тэмдэглэх (frontend), нэг ч удаа ашиглагдаагүй `mcp_` client-ийг хугацаатай цэвэрлэх, эсвэл
  бүртгэлийг тохиргоогоор унтраах боломж — аль нь ч энд хийгдээгүй. Мэдлэгийн багц (`pack.json`)
  баримтын мөр өөрчлөгдсөн тул хуучирсан; CI-ийн «Knowledge pack» job-оос авч шинэчилнэ.

### Security — Алдааны түүхий бичвэр хариунд очихгүй; үүнийг тест барина (2026-11-12)

- **Юу:** доод давхаргын (өгөгдлийн сан, гадны сервер, сүлжээ) алдааны бичвэрийг клиент рүү тэр чигт нь
  дамжуулдаг дөрвөн газрыг зассан. Статус кодууд хэвээр, шалтгаан нь логт.
  - Байгууллагын интеграцийн OAuth callback — буцах холбоосын `reason` нь одоо зөвхөн хүнд зориулж
    бичсэн хоёр татгалзлын аль нэг (холбоос хугацаа дууссан / аль хэдийн ашиглагдсан; provider `state`,
    `code` буцаагаагүй). Бусад алдаанд `reason` байхгүй — дэлгэц өөрийн ерөнхий мэдэгдлээ харуулна.
  - Хүний connector-ийн нэвтрэлт эхлүүлэх, дуусгах (`/me/connectors/{id}/connect`, `/me/connectors/callback`)
    — 400-ийн мэдэгдэл шалтгаангүй, тогтмол өгүүлбэр.
  - Консолын «агуулахаас асуух» — загварын бичсэн SQL ажиллаагүй үед 400 хэвээр, гэхдээ өгөгдлийн
    сангийн алдааны бичвэргүй (`the query did not run; the server log has the reason`).
- **Яагаад:** ийм бичвэр хүснэгт, constraint-ийн нэр, хүрч чадаагүй хост, provider-ийн хариуг агуулдаг —
  дуудагчид хэрэггүй, системийн дотоод бүтцийг харуулдаг мэдээлэл.
- **Шалгаад засаагүй (зөв байсан):** хариунд `err.Error()` өгдөг үлдсэн 22 функц бүгд кодын өөрийн
  бичсэн татгалзал (sentinel, баталгаажуулалтын мэдэгдэл) дамжуулдаг — тус бүрийг эх сурвалжаар нь
  шалгаж, шалтгаантай нь тестийн жагсаалтад бичсэн.
- **Хамгаалалт:** шинэ [`raw_error_text_test.go`](backend/internal/raw_error_text_test.go)
  (`TestNoAnswerCarriesARawErrorText`, `server_errors_test.go`-ийн хэв маягаар, синтаксийн мод дээр):
  хариу бичдэг дуудлагад (`httpx.Error/ErrorCode/JSON`, `nexus.Error/JSON`, `http.Error`,
  `http.Redirect`, `writeOAuthError`) `err.Error()`, мөн татгалзал үүсгэгчид (`invalid`,
  `operator.Invalid`, `BadRequest`, …) `err` өөрийг нь өгвөл унана; зөвшөөрөгдсөн газрууд шалтгаантай
  жагсаалтад, хэрэггүй болсон мөр ч тестийг унагана.
- **Анзаарагдах зүйл:** оператор «агуулахаас асуух» дэлгэц дээр SQL яагаад ажиллаагүйг харахгүй — backend
  логоос (`dwh: a model's query did not run`) харна. Интеграц холбох амжилтгүй болоход хэрэглэгч ихэнх
  тохиолдолд ерөнхий мэдэгдэл харна.
- **Хаана:** [`integration/handlers.go`](backend/internal/workspace/integration/handlers.go)
  (`connectFailureReason`), [`integration/oauth.go`](backend/internal/workspace/integration/oauth.go),
  [`person/connectors.go`](backend/internal/workspace/person/connectors.go),
  [`dwh/ask.go`](backend/internal/console/dwh/ask.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`; хамгаалалтын тестийн жагсаалтыг эх кодын текстэн
  хайлтаар тулгасан (Go-оор ажиллуулаагүй). CI дээр: дээрх бүтцийн тест ба
  [`errors_test.go`](backend/internal/workspace/integration/errors_test.go)
  (`TestAFailedConnectCarriesBackOnlyARefusalWrittenForThePerson`).
- **Үлдсэн:** туслахын connector хэрэгслийн алдаа загварт очдог бичвэр (`ai/connectors.go`), шидтэний
  системийн шалгалтын `detail` (зөвхөн тохируулаагүй суулгацад) — HTTP хариуны `error` биш тул энэ
  дүрэмд ороогүй; мөн callback-ийн `error` query параметр дэлгэц рүү тэр чигтээ очдог хэвээр.

### Security — Гарах хүсэлтийн хамгаалалт: гурван зай хаагдсан (2026-11-12)

- **Юу:** байгууллагын админ эсвэл хүн өөрөө бичсэн хаяг руу (webhook, REST холбогч, MCP холбогч)
  сервер холбогдохдоо хэрэглэдэг ганц хамгаалалт (`netguard`) гурван газар чангарсан.
  - **Нэмэгдсэн муж.** IPv4 хаягийг IPv6 дотор тээдэг хэлбэрүүд одоо дотоод сүлжээнд тооцогдоно:
    `2002::/16` (6to4), `2001::/32` (Teredo), `::/96` (IPv4-compatible), `64:ff9b:1::/48` (локал NAT64).
    Zone-той IPv6 хаяг (`…%eth0`) мужийн шалгалтыг тойрохгүй.
  - **Proxy.** Хамгаалалт бүтэн үед (`INTEGRATION_ALLOW_PRIVATE_TARGETS` тавиагүй) эдгээр хүсэлт
    орчны `HTTP_PROXY` / `HTTPS_PROXY`-оор явахгүй, шууд холбогдоно. Proxy-оор явбал сервер зөвхөн
    proxy-ийн хаягийг хардаг, хүсэлт үнэндээ хаана буухыг шалгаж чаддаггүй байв.
  - **Унтраалга.** `INTEGRATION_ALLOW_PRIVATE_TARGETS=true` нь хамгаалалтыг бүхэлд нь унтраахаа больж,
    зөвхөн хувийн сүлжээг (loopback, RFC 1918, CGNAT, unique-local) нээнэ. Link-local муж
    (`169.254.0.0/16`, `fe80::/10` — үүлэн орчны instance metadata) ба `fd00:ec2::254` унтраалгатай ч
    татгалзагдана.
- **Яагаад:** хамгаалалт нь сокет холбогдох гэж буй хаяг дээр шийддэг (нэр, аравтын/наймтын бичлэг
  ямар ч байсан эцэст нь тэр хаяг болно), гэхдээ дээрх гурван замаар тэр шийдвэрийг тойрох эсвэл огт
  хийлгэхгүй байх боломж үлдсэн байв.
- **Оператор анзаарах зүйл:** интернэт рүү зөвхөн proxy-оор гардаг суулгац унтраалгыг асаасан байх
  ёстой (proxy нь дотоод хаяг тул урьд нь ч тэгэх шаардлагатай байсан); нийтийн хаягтай proxy-г
  унтраалгагүй хэрэглэж байсан бол одоо шууд холболт хийгдэнэ. Унтраалга асаалттай үед proxy юунд
  хүрэхийг proxy өөрөө шийднэ.
- **Хаана:** [`netguard.go`](backend/internal/platform/netguard/netguard.go) (`reservedPrefixes`,
  `neverReachable`, `Refused`, `control`, `proxy`), [`.env.example`](.env.example)-ийн тайлбар.
  Migration байхгүй, `docs/` өөрчлөөгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ
  [`netguard_test.go`](backend/internal/platform/netguard/netguard_test.go) (DB шаардахгүй) CI дээр
  ажиллана: муж бүрийн хүснэгт (хил залгаа нийтийн хаягууд нээлттэй хэвээр), dialer-ийн шийдвэр,
  унтраалгатай үед хувийн сүлжээ нээлттэй ба metadata хаалттай, proxy зөвхөн унтраалгатай үед.
- **Үлдсэн:** хадгалах үеийн шалгалт (`integration.checkTargetHost`) унтраалгатай үед link-local
  хаягийг тэр дор нь хэлэхгүй — холбогдох үед татгалзана. `docs/`-д гарах хүсэлтийн хамгаалалтыг
  тайлбарласан хэсэг байхгүй тул баримт нэмээгүй.

### Fixed — Native клиентүүд ба тэдний хэрэгслийн долоон жижиг засвар (2026-11-12)

- **MSIX-ийн нууц үг (Windows).** `tools/pack-msix.ps1` PFX-ийн нууц үгийг `signtool /p <нууц үг>`
  гэж процессын аргументаар дамжуулдаг байв — тэр хэрэглэгчийн бусад процесс уншиж чадна. Одоо
  PFX-ийг SecureString-ээр `Cert:\CurrentUser\My`-д түр импортлож, `signtool /sha1 <thumbprint>`-ээр
  зураад, импортолсноо (хувийн түлхүүртэй нь) устгана. Нууц үг: `-PfxPassword`, эс бөгөөс
  `CODESIGN_PFX_PASSWORD` орчны хувьсагч, эс бөгөөс асууна. Дуудагч workflow байгаагүй.
- **`print.system` (macOS).** Гүүр `window.print()`-ийг ажиллуулаад JS алдаа гараагүй л бол
  «амжилттай» гэж хариулдаг байв; WKWebView дотор тэр дуудлага юу ч нээдэггүй, sandbox-д хэвлэх
  entitlement ч алга. `ShellManifest.macOS` method, capability хоёрыг зарлахаа больсон, switch-ийн
  салаа хасагдсан — вэб тал reject аваад бусад клиент дээрхтэй адил fallback-аа ажиллуулна. Гэрээ
  (`shell.ts`, хувилбар 1.6) өөрчлөгдөөгүй; [SHELL_CONTRACT §9](docs/SHELL_CONTRACT.md)-ийн
  хүснэгт зарлалыг дагасан. Вэб талд дуудагч байгаагүй.
- **Нэр нь амласнаас их байсан (Windows).** `RaspService` → `StartupProbe` (`IStartupProbe`,
  `StartupSnapshot`, namespace `Security.Startup`, үйл явдал `startup.debugger`): эхлэхэд exe-ийн
  hash ба debugger төлөвийг бичээд л үргэлжилдэг, ажиллах үед юуг ч хамгаалдаггүй. Зан төлөв
  өөрчлөгдөөгүй. `FileAuditLog`-ийн тайлбар «append-only», «90 хоног хадгална», «гарын үсэг
  нэмэгдэнэ» гэдэг байсан — файл нь хэрэглэгчийн профайл дахь гарын үсэггүй энгийн JSON-lines,
  хуучныг нь юу ч устгадаггүй; тайлбар ба [WINDOWS.md](docs/native/WINDOWS.md) одоо тэгж хэлнэ.
- **`SecurityGuard` (macOS).** Injection шалгалт `frida`, `reveal`, `substitute` зэрэг үгийг
  ачаалагдсан image бүрийн (аппын өөрийн executable орно) БҮТЭН замаас хайж, таарвал чимээгүй
  гардаг байв — ийм нэртэй home хавтас, диск аппыг эхлэхэд нь унтраана. Одоо зөвхөн image-ийн
  файлын нэрийг тулгаж, аль image (эсвэл `DYLD_INSERT_LIBRARIES`) шалтгаан болсныг `os.Logger`-т
  бичиж, гарч буйгаа хэлээд гарна. Гарын үсгийн шаардлага хөндөгдөөгүй. Баримт «session устгана»
  гэдэг байсан нь кодод байгаагүй — зассан ([MACOS.md](docs/native/MACOS.md),
  `SECURITY-HARDENING.md`).
- **Уншигчгүй тохиргоо, буруу нэр, хуучирсан тайлбар.** `native-apps/shared/app_config.json`
  (уншигчгүй) устсан. `native-apps/generated-i18n/` (2 хэл × 369 түлхүүр)-ийг ямар ч клиент
  уншдаггүй байсан тул хавтас, `native-apps/sync-i18n.sh`, CI-ийн шалгах алхам, түүнд зориулсан
  path trigger-үүд хасагдсан (дөрвөн клиентэд уншуулахаас бага өөрчлөлт). Windows-ийн CI матриц
  `-p:FormFactor`-ийг ямар ч төсөл уншдаггүй тул `Desktop`/`Kiosk` нь нэг build-ийг хоёр удаа
  хийдэг байв — нэг job болсон (нэр нь `windows`). `SecurityPins.intermediatePins` → `rootPins`
  (ISRG үндсүүдийг барьдаг). `ApiClient.kt`-ийн тайлбар байхгүй `/api/status` route ба «~1 секунд»
  гэдэг байсан — `/api/v1/auth/eid/poll`, 25 секунд хүртэл.
- **Teams-ийн багц CI-д.** `scripts/teams-package.mjs`-ийг зөвхөн хүн гараар ажиллуулдаг байв. Шинэ
  `scripts/check-teams-package.mjs` багцыг барьж manifest-ийн талбар, уртын хязгаар, орлуулаагүй
  тэмдэг, архив дахь manifest ба хоёр дүрс (192×192, 32×32)-ийг шалгана — `native-clients.yml`-ийн
  `guard` job-ын алхам, action ба нууцгүй. Manifest-ийн `privacyUrl`/`termsOfUseUrl` сайтын үндэс
  рүү заадаг байсныг `/privacy`, `/terms` болгосон.
- **`scripts/parity.sh` хэвээр үлдсэн.** Репо шилжүүлэх үеийн нэг удаагийн хэрэгсэл (хуучин репотой
  тулгадаг), толгойдоо «хуучин репо архивлагдмагц устга» гэдэг; хуучин репо архивлагдаагүй байгаа
  тул устгаагүй. Дуудагч (makefile, workflow, баримт) алга; нэр нь native-ийн нийцлийг шалгадаг мэт
  уншигддаг ч тэр биш.
- **Хаана:** `native-apps/desktop/windows/tools/pack-msix.ps1`, `tools/README.md`;
  `native-apps/shared/GeregeShellKit` (`ShellManifest.macOS`, тест), `desktop/macos/Features/Platform/PlatformView.swift`;
  `desktop/windows/src/NexusDesktop.Infrastructure/Security/Startup/StartupProbe.cs`, `Audit/FileAuditLog.cs`,
  `DependencyInjection.cs`, `Client/App.xaml.cs`, `Application/Abstractions/IAuditLog.cs`;
  `desktop/macos/Infrastructure/Security/Integrity/SecurityGuard.swift`, `Pinning/PinnedSessionDelegate.swift`;
  `mobile/android/…/net/ApiClient.kt`; `native-apps/teams/manifest.template.json`;
  `.github/workflows/native-clients.yml`; `scripts/check-teams-package.mjs`;
  [SHELL_KIT.md](docs/native/SHELL_KIT.md), [TRANSLATION.md](docs/TRANSLATION.md),
  [DISTRIBUTION.md](docs/DISTRIBUTION.md).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — зөвхөн CI (`native-clients.yml`: `guard`, `macos`,
  `windows`, `android`). `pack-msix.ps1`-ийг ямар ч workflow ажиллуулдаггүй тул Windows машин дээр
  гараар туршаагүй хэвээр. `SecurityGuard`-ийн Release-д л компайл хийгддэг мөрүүд
  (`#if !DEBUG`) PR-ийн CI-д (Debug build) компайл хийгдэхгүй — `native-release.yml` л барина.
- **Үлдсэн:** frontend-ийн экспортлогч (`frontend/scripts/export-native-auth-i18n.mjs`,
  `npm run i18n:export-native`) уншигчгүй үлдсэн. `pack-msix.ps1` `signtool` олдохгүй бол гарын
  үсэггүй MSIX гаргадаг, тогтмол нэр нь `eid-mongolia-setup.msix` хэвээр. macOS-д жинхэнэ хэвлэлт
  (`WKWebView.printOperation` + хэвлэх entitlement) хийгдээгүй — дуудагч гарвал тусдаа ажил.
  Windows-ийн үйл явдлын файлыг гарын үсэгтэй/гинжтэй болгоогүй, хуучин файлыг цэвэрлэдэггүй.
  Windows-ийн job-ын нэр `windows (Desktop)`/`windows (Kiosk)`-оос `windows` болсон: branch
  protection-д required check болгохдоо шинэ нэрийг заана.

### Removed — Native клиентийн орчуулгын экспортлогч (2026-11-12)

- **Юу:** `frontend/scripts/export-native-auth-i18n.mjs` ба `npm run i18n:export-native` устсан.
- **Яагаад:** гаралтыг нь (`native-apps/generated-i18n/`, Android `auth.xml`, iOS `Login.xcstrings`)
  ямар ч клиент уншдаггүй — native клиентийн нэвтрэх дэлгэцийн мөр клиент бүрт гараар бичигдсэн.
  Түүнийг дууддаг `native-apps/sync-i18n.sh` ба CI-ийн шалгах алхам мөн өдөр native талын
  өөрчлөлтөөр (`2026-11-12-native-low.md`) хасагдсан тул экспортлогч дуудагчгүй үлдсэн байв.
- **Хаана:** `frontend/scripts/export-native-auth-i18n.mjs` (устсан), `frontend/package.json`,
  `frontend/src/shared/i18n/addons/home.ts` (тайлбар). `scripts/i18n-layout.mjs` хэвээр —
  `i18n:check` түүнийг уншдаг.
- **Хэрхэн шалгасан:** `git grep`-ээр: frontend дотор өөр ишлэл алга. Локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** энэ өөрчлөлт native талын өөрчлөлттэй **хамт** нэгтгэгдэх ёстой — түүнгүйгээр
  `native-apps/sync-i18n.sh` ба `native-clients.yml`-ийн guard алхам устсан скриптийг дуудна.
  `docs/TRANSLATION.md` («Native клиентийн мөр»), `docs/native/SHELL_KIT.md` экспортлогч
  «frontend-д үлдсэн» гэж бичсэн хэвээр — засах хэрэгтэй (энэ өөрчлөлтөд docs хөндөөгүй).

### Fixed — «Дор хаяж нэг админ» хамгаалалт зөвхөн идэвхтэй гишүүнчлэлийг тоолно (2026-11-12)

- **Юу:** гишүүний үүргийг солих хоёр хаалга — байгууллагын өөрийн эрхийн дэлгэц
  (`PUT /api/v1/admin/access/memberships/{id}/roles`) ба консолын `SetMemberRoles` — `admin` үүргийг авахын өмнө
  «өөр админ үлдэж байна уу» гэж асуухдаа одоо **идэвхтэй** гишүүнчлэлтэй (`memberships.active`), идэвхтэй
  `admin` үүрэгтэй хүнийг л тоолно. Өмнө нь идэвхгүй болгосон админ «үлдсэн админ»-д тооцогдож, сүүлчийн
  идэвхтэй админаас үүргийг нь авч болдог байв. Хариу өөрчлөгдөөгүй: `409 the tenant must keep at least
  one administrator` / консолд `ErrLastAdministrator`.
- **Зэрэгцээ хүсэлт:** хоёр хаалга хоёулаа өөрчлөлтийн transaction дотроо байгууллага тус бүрийн нэг
  advisory түгжээг (`access.admins:<tenant>`) авдаг болсон. Хоёр админ бие биеэ зэрэг бууруулах, эсвэл нэг
  нь дэлгэцээс, нөгөө нь консолоос бууруулах үед хоёр дахь нь эхнийхийг commit болтол хүлээж, шинэ
  төлөв дээр шалгана. Консолын хуучин мөрийн түгжээ (`registry.tenants … FOR UPDATE`) хэвээр.
- **Яагаад:** идэвхгүй гишүүн тухайн байгууллагад нэвтэрч чадахгүй (session тайлах query `active`-ийг
  шаарддаг) тул түүнийг үлдсэн админ гэж тооцвол байгууллага удирдах хүнгүй үлдэнэ.
- **Хаана:** [`access/handlers.go`](backend/internal/workspace/access/handlers.go)
  (`HandleSetMembershipRoles`, `adminSetLockSQL`; «админ мөн үү»-г `auth.HoldsAdminSQL`-ээр),
  [`console/tenants/members.go`](backend/internal/console/tenants/members.go). Migration байхгүй,
  шинэ хүснэгт/эрх шаардаагүй (уншдаг хүснэгтүүд өмнөхтэй ижил).
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй тестүүд:
  [`last_admin_db_test.go`](backend/internal/workspace/access/last_admin_db_test.go) (хоёр админ, нэг
  нь идэвхгүй → идэвхтэйг бууруулахад 409, үүрэг хэвээр; идэвхгүйг бууруулахад 200; нөгөөг идэвхжүүлсний
  дараа бууруулахад 200; ганц үлдсэнийг бууруулахад 409) ба
  [`directory_db_test.go`](backend/internal/console/tenants/directory_db_test.go) (консолын талд мөн
  адил тохиолдол).
- **Үлдсэн:** гишүүнчлэлийг идэвхгүй болгох зам (`directory.SetActive`) энэ түгжээг авдаггүй, өөрийн
  шалгалттай — бууруулалт ба идэвхгүй болголт яг зэрэг таарах нь хаагдаагүй. Root-ийн
  `DELETE /organisation/admins/{user}` зориуд хязгааргүй (root админуудыг нэрлэдэг). Зэрэгцээ хоёр
  хүсэлтийн тест бичээгүй (түгжээ нь `quota`-гийн хэв маяг).
- **Review-ийн дараа:** консолын `SetMemberRoles` түгжээг эрхийн дэлгэцтэй ижил дарааллаар авдаг болсон —
  эхлээд advisory түгжээ (`access.admins:<tenant>`), дараа нь `registry.tenants … FOR UPDATE`. Өмнө нь
  консол мөрийг эхэлж түгжээд advisory-г хүлээдэг, эрхийн дэлгэц advisory-г аваад `access_change_events`-ийн
  FK-ээр тэр мөрийг хүлээдэг байсан тул оператор ба админ нэг байгууллагад зэрэг үүрэг солиход deadlock
  (`40P01` → 500) гарах боломжтой байв. Түлхүүр хоёр газарт ижил бичигддэг; дарааллыг хоёр газарт
  тайлбараар тэмдэглэсэн. Зэрэгцээ хүсэлтийн тест бичээгүй хэвээр.

### Security — Нийтийн «элсэх хаалга» хаалттай байгууллагыг байхгүй нэртэй адил хариулна, хязгаартай болсон (2026-11-12)

- **Юу:**
  - `GET /api/v1/join/{slug}` (нэвтрэлтгүй) — зөвхөн **нээлттэй** хаалга 200-аар хариулна (нэр, асуулгын
    талбарууд, урьдын адил). Түдгэлзүүлсэн, устгагдаж буй, эсвэл админ нь иргэдэд хаасан
    (`join_policy = closed`) байгууллага одоо хэн ч эзэмшээгүй нэртэй **яг адил** хариу авна:
    404, `{"error":"no organisation answers to that name"}`. Өмнө нь 200, нэр, `accepting: false` буцаадаг байв.
  - Тэр зам ба `POST /api/v1/me/join-requests` хоёр хаягаар тоолох нэг төсөвтэй болсон: минутад 60,
    burst 30 (`nexus.RateLimit` — платформын одоо байгаа хязгаарлагч; Redis байвал суулгацын хэмжээнд).
- **Яагаад:** хаалга session шаарддаггүй тул нэр туршаад хариуны ялгаанаас суулгац дээрх байгууллагуудыг —
  хаалттай, түдгэлзсэнийг нь ч — нэрээр нь жагсааж болдог байв, хязгааргүйгээр.
- **Анзаарагдах зүйл:**
  - Хаалттай байгууллагын QR / холбоосоор орсон хүн «Энэ байгууллага одоогоор гишүүн авахгүй байна» биш,
    «Ийм байгууллага олдсонгүй» гэсэн мэдэгдэл харна (frontend-ийн `/join/[slug]` хуудас `door === null`
    салбараараа; хуудас `name`, `accepting`, `fields`-ийг уншдаг — нээлттэй хаалганд өөрчлөлтгүй).
  - Нэг хаягаас минутад 60-аас олон хүсэлт ирвэл 429; хуудас үүнийг мөн «олдсонгүй» гэж харуулна.
  - Нэвтэрсэн хүн `POST /me/join-requests`-ээр хаалттай байгууллагаас асуувал шалтгааныг урьдын адил
    (409 `not_accepting_members`) авна.
- **Хаана:** [`handlers.go`](backend/internal/workspace/person/handlers.go) (`Routes`, `HandleDoor`).
  `Store.Door` өөрчлөгдөөгүй. Route хүснэгт (`routes.txt`) өөрчлөгдөөгүй — зам нэмэгдээгүй; хүний модны
  middleware-ийн golden байхгүй. Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ
  [`door_db_test.go`](backend/internal/workspace/person/door_db_test.go) CI дээр (тестийн DB)
  ажиллана: нээлттэй хаалга нэрээ хэлнэ; хаасан / түдгэлзсэн / устгагдаж буй гурав нь байхгүй нэртэй
  статус, биеэрээ яг ижил, нэр нь хариунд байхгүй.
- **Үлдсэн:** нээлттэй хаалга зорилгоороо нэрээ хэлсээр байгаа — нэр таах оролдлогыг одоо зөвхөн төсөв
  хязгаарлана. Хаалттай хаалганы мэдэгдлийг нэвтэрсэн хүнд тусад нь харуулах нь frontend-ийн шийдвэр.

### Security — `/health` хувилбарыг, `/setup/status` консолын хаягийг нэвтрээгүй хүнд хэлэхгүй (2026-11-12)

- **Юу:**
  - `GET /health` — хэнд ч `{"status":"ok"}` (HTTP 200 хэвээр). `platform_version` ба `version` талбар
    зөвхөн амьд session-тэй дуудагчид очно: хүний session (cookie эсвэл `Authorization: Bearer`), эсвэл
    консолын хост дээрх операторын session. Хариу `Cache-Control: no-store`-той.
  - `GET /api/v1/setup/status` — `required`, `launched` хэвээр. `console_url` зөвхөн (a) суулгац
    тохируулагдаагүй үед (`required: true` — анхны операторыг шидтэн рүү чиглүүлэхэд хэрэгтэй), эсвэл
    (b) амьд session-тэй дуудагчид очно.
  - `GET /api/platform/v1/setup/status` (консолын хост, host gate-ийн ард) — өөрчлөгдөөгүй.
- **Яагаад:** хувилбарын дугаар ба консолын хаяг хоёулаа нэвтрээгүй хэнд ч очдог байв. Эхнийх нь
  суулгац юугаар засагдаагүйг, хоёр дахь нь удирдлагын самбар хаана байгааг хэлдэг.
- **Шалгасан хэрэглэгчид:**
  - `deploy-dev.yml` (`curl -fsS …/health`, public HTTPS-ийн 200), `docs/RUNBOOKS.md`-ийн `curl` —
    зөвхөн статус код уншдаг; **эвдрэхгүй**. `release.yml`, `eid-smoke.yml`, `scripts/` `/health`-ийн
    талбар уншдаггүй. `native-apps/`-д хэрэглэгч олдоогүй.
  - Frontend `api.platformHealth` (`frontend/src/shared/api/client.ts`, `credentials: "omit"`) →
    `shell/system-status.tsx`, `shell/work-area-mark.tsx`, `shell/phone-frame.tsx`,
    `features/line/kiosk-line.tsx`: cookie илгээдэггүй тул **хувилбарын мөр алга болж, зөвхөн нэр
    харагдана** (эвдрэхгүй, хоосон утгыг аль хэдийн тооцсон). Сэргээхэд тэр дуудлагыг cookie-тэй болгох
    нэг мөрийн frontend засвар хэрэгтэй — энэ PR-д хийгээгүй.
  - Frontend `/setup/status`: `app/page.tsx`, `shared/setup.ts`-ийн `siteStateOnServer` (`required`,
    `launched`) — хэвээр. `consoleURLOnServer` → `/opening` хуудас: тохируулагдаагүй суулгацад холбоос
    хэвээр; тохируулсан боловч нээгээгүй суулгацад **холбоосгүй, нэрээр** (хуудас хоосон утгыг тооцсон).
    `settings/integrations` хуудас (нэвтэрсэн хэрэглэгч, cookie-тэй) — хэвээр. Консолын
    `cp.setupStatus()` — консолын хостын зам, хэвээр.
- **Хэрхэн:** [`server.go`](backend/internal/server/server.go) — `healthHandler`,
  `carriesLiveSession` (session middleware-үүдээс зөвхөн «өнгөрөх үү» гэдгийг асууна; cookie ч,
  `Authorization` ч үгүй хүсэлтэд өгөгдлийн сан руу огт хандахгүй, тусгаарлалт шалгагдаагүй үед мөн);
  [`console/service.go`](backend/internal/console/service.go) — `SessionGate`;
  [`setup.go`](backend/internal/console/setup/setup.go) — `DiscloseConsoleTo`, `handleStatus`.
  Migration, шинэ тохиргоо байхгүй; route хүснэгт өөрчлөгдөөгүй.
- **Анхаарах:** session-тэй `/health` дуудлага session-ийг «идэвхтэй» гэж тоолно (бусад нэвтэрсэн
  хүсэлтийн адил). Probe-ууд итгэмжлэлгүй тул тэдэнд хамаагүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр:
  [`health_test.go`](backend/internal/server/health_test.go) (DB шаардахгүй),
  [`hardening_test.go`](backend/internal/server/hardening_test.go)
  (`TestHealthNamesTheBuildOnlyToSomebodySignedIn` — угсарсан router, жинхэнэ session),
  [`setup_test.go`](backend/internal/console/setup/setup_test.go)
  (`TestThePublicStatusKeepsTheConsoleAddressFromAStranger`).
- **Үлдсэн:** frontend-ийн `platformHealth`-ийг cookie-тэй болгох; `/metrics` (тусдаа, Medium олдвор)
  build-ийн мэдээллийг нэвтрэлтгүй өгсөөр байгаа.
- **Review-ийн дараа:** frontend-ийн `api.platformHealth`-аас `credentials: "omit"`-ийг хассан
  ([`client.ts`](frontends/classic/src/shared/api/client.ts)) — `request()` анхдагчаараа cookie илгээдэг тул
  нэвтэрсэн хүнд хувилбарын мөр буцаж харагдана; нэвтрээгүй хүнд өмнөх шиг зөвхөн нэр. Прод-д `/health`
  ижил origin; хөгжүүлэлтэд (`:3000` → `:8080`) router-ийн CORS (`AllowCredentials: true`,
  `ALLOWED_ORIGINS`-ийн жагсаалт) `/health`-ийг мөн хамардаг. Дээрх «хувилбарын мөр алга болно» ба
  «Үлдсэн»-ий эхний зүйл үүгээр хаагдсан.

### Removed — Frontend-ийн жижиг үлдэгдлүүд (2026-11-12)

- **Юу:**
  - Зөвхөн redirect хийдэг гурван хуудсыг (`/security`, `/identity`, `/subsystems`) устгаж,
    `next.config.ts`-ийн `redirects()`-д шилжүүлэв. `/platform` ба `/trust` нь өөр redirect-ээр
    дамжилгүй шууд `/about#…` руу очно. Сайтын `/subsystems#core`, `/identity#idp` гэсэн гурван
    дотоод холбоос шууд `/about#core`, `/about#idp` болов.
  - Хүний нүүрний «Жишээ» гэсэн хэтэвчийн картыг (зохиомол үлдэгдэл, гүйлгээ) хасав; «Танд хийх
    зүйл» карт бүтэн өргөнөөр.
  - Хэн ч импортолдоггүй гурван файлыг устгав: `features/auth/sign-in.ts`,
    `features/line/locale-picker.tsx`, `shared/motion/index.ts`.
  - Давхардсан туслахууд нэг газартай болов: `stripPort` (3 хуулбар → `shell/control-plane-host.mjs`),
    `colorScheme` (2 → `shared/color-scheme.ts`), `isSitePath` (5 → `shared/notification-asks.ts`).
  - Work-ийн яриаг хадгалж чадаагүй бол (`startWorkTask` / `keepWorkTurn` унавал) чимээгүй өнгөрөхгүй,
    анхааруулга (toast) гарна.
  - `frontend/AGENTS.md`-ийн route group хүснэгтэд `(board)` нэмж, `(public)`-ийн жишээнээс
    `/trust`-ийг `/about` болгов.
- **Яагаад:** frontend-ийн шинжилгээний R12. Redirect-only хуудас streaming layout-тай үед 200 +
  клиент талын шилжилтээр хариулдаг (төслийн өөрийн дүрэм: «зөвхөн redirect хийдэг хуудас бол
  хуудас биш»); цөм хэтэвчийн тоо баримтгүй байж зохиомол дүн харуулж байв.
- **Хаана:** `frontend/next.config.ts`, `frontend/src/app/(public)/{security,identity,subsystems}`
  (устсан), `frontend/src/features/home/home-board.tsx`, `frontend/src/features/work/work-home.tsx`,
  `frontend/src/shared/i18n/addons/home.ts` (`home.work.unkept`), дээр нэрлэсэн туслахуудын файлууд,
  `frontend/AGENTS.md`.
- **Хэрхэн шалгасан:** зөвхөн уншиж (импорт бүрийг grep-ээр) — локалд юу ч ажиллуулаагүй; CI-ийн
  typecheck, lint, vitest, build шалгана.
- **Үлдсэн:** `shared/i18n/apps/index.ts`-ийг үлдээсэн (17 layout-ын тайлбар ба `docs/TRANSLATION.md`
  түүнийг толь бичгийн бүртгэл гэж заадаг). Нүүрний «Мөнгө илгээх», «Төлбөр нэхэх» идэвхгүй товч
  хэвээр. `features/line/line.css`-ийн `.ln-langs` загвар хэрэглэгчгүй үлдсэн. `SITE_PATHS`-д гурван
  хуучин зам хэвээр (хор хөнөөлгүй: redirect нь shell-д хүрэхээс өмнө хариулна).

### Changed — Hook-ийн lint дүрэм, талбарын алдаа, layout-ын хэмжээ: гурван эхний алхам (2026-11-12)

Frontend-ийн шинжилгээний R8, R9, R10 — гурвуулаа **хэсэгчлэн** шийдэгдсэн, үлдсэнийг доор бичив.

- **Hook-ийн lint дүрэм (R8).** `react-hooks/set-state-in-effect`, `immutability`, `refs`, `purity`
  дөрөв `"off"` байснаа `"warn"` боллоо (`frontend/eslint.config.mjs`). Унтраалттай үед хэдэн зөрчил
  үлдсэнийг хэн ч тоолдоггүй байв; одоо `npm run lint` бүрд тоо нь хэвлэгдэнэ, CI анхааруулгаар
  унахгүй. Тоо бол ratchet: шинэ код нэмэхгүй, засаж буй файл өөрийнхөө зөрчлийг арилгана, тэг
  болсон дүрэм `"error"` болно. Энэ өөрчлөлтөөр хоёр зөрчил арилсан: `messages/thread.tsx` render
  дотор ref-д бичдэг байсан (effect руу шилжсэн), `board/me-profile.tsx` effect дотор state тавьдаг
  байсан (`useMemo` болсон).
  - **Үлдсэн:** зөрчлийн анхны тоог CI-ийн lint-ийн гаралтаас авч бүртгэх (локалд ESLint
    ажиллуулаагүй тул тоо мэдэгдээгүй); дүрэм тус бүрийг тэг рүү буулгаж `"error"` болгох.
- **Талбарын алдаа (R9).** Дундын форм талбар бол сангийн `Input` — түүний `error` prop нь
  `aria-invalid`, `aria-describedby` ба талбарын доорх бичвэрийг нэг дор холбодог боловч нэг ч форм
  түүнийг дамжуулдаггүй байв (74 формд ганц `aria-invalid`). Одоо хоёр форм дамжуулдаг: хүний
  нууц үгийн цонх (`features/profile/password-dialog.tsx`: богино → шинэ нууц үгийн талбар,
  таарахгүй → давтах талбар; буруу талбарт focus очно) ба операторын нууц үгийн цонх
  (`features/console/profile-account.tsx`). Серверийн татгалзал л формын дээд alert-д үлдэнэ.
  Шинэ хамаарал нэмээгүй. `frontend/tests/password-dialog-field-errors.test.tsx` талбар invalid
  болж, бичвэр рүүгээ зааж, хүсэлт явахгүйг шалгана (зөвхөн CI дээр).
  - **Үлдсэн:** дундын шалгалтын (validation) давхарга алга хэвээр — дүрмүүд форм бүрд гараар;
    бусад формуудын талбарын алдаа (жишээ нь `profile/credentials-section.tsx`-ийн нэвтрэх нэр,
    `login/set-password`-ийн гараар холбосон `aria-invalid`) `error` prop руу шилжээгүй;
    `useUnsavedChanges` хоёр формд л хэвээр.
- **Том файл (R10).** `frontend/src/shell/layout.tsx`-ээс платформын мэдэгдлийн мөрийг
  (`PlatformNotices` — засвар үйлчилгээ, операторын зарлал) өөрийн файл
  `frontend/src/shell/platform-notices.tsx` руу гаргав: төлөвгүй, зөвхөн `notices`-оос зурдаг хэсэг.
  `tests/structure-allowlist.json`-ийн `layout.tsx`-ийн хязгаар 2277 → 1474 (бодит уртад нь)
  болж, ratchet одоо үнэхээр барина. Зан төлөв өөрчлөгдөөгүй; `tests/me-contract.test.tsx` мөрийг
  хэвээр шалгана.
  - **Үлдсэн:** `layout.tsx` 1,474 мөр хэвээр (session-ий хаалга, таван frame, хайлт, drawer) —
    төрөл шалгагчгүйгээр том хуваалт хийгээгүй; 61 `page.tsx` 30 мөрийн дүрмээс урт хэвээр.
    Хязгаар яг таарсан тул `layout.tsx`-д мөр нэмсэн өөр салбартай нэгтгэхэд тоог шинэчлэх хэрэгтэй.

### Security — Файлын сан: app өөрийн хадгалсан файлаа л уншина (2026-11-12)

- **Юу:** `nexus.Files()`-ийн `Open` / `Stat` одоо байгууллагаас гадна **app-аар** шүүнэ. App gate-ийн
  ард ирсэн хүсэлт (`nexus.AppID(ctx)` хоосон биш) зөвхөн тэр app-ын хадгалсан файлыг (`app_id` таарсан)
  ба app-гүй хадгалагдсан файлыг (`app_id IS NULL`) уншина. Нэг байгууллагын өөр app-ын файлд
  `ErrFileNotFound` — байхгүй id-тай яг ижил хариу. App gate-ийн гаднах дуудагч (платформ өөрөө, арын
  ажил) урьдын адил байгууллагын бүх файлыг уншина.
- **Яагаад:** `workspace.files.app_id` анхнаасаа бичигддэг байсан ч уншихад хэрэглэгддэггүй, зөвхөн
  «хэн хадгалсан» тэмдэглэл байв. Тиймээс нэг app-ын замаар өөр app-ын файлын id-г өгөхөд, тэр app-д
  эрхгүй гишүүнд ч файл нээгддэг байв.
- **App зохиогч анзаарах зүйл:** өөр app-ын gate-ийн ард хадгалсан файлыг id-аар нь нээдэг app одоо
  `ErrFileNotFound` авна. Арын ажлаас (gate-гүй context) хадгалсан файл `app_id`-гүй тул app бүрд
  уншигдсан хэвээр — тийм файлыг app-даа хамааруулахыг хүсвэл хадгалахдаа
  `nexus.WithAppID(ctx, <app id>)`-тай context өгнө. Жагсаах, устгах үйлдэл санд байхгүй (зөвхөн нэмэгдэнэ).
- **Хаана:** [`files.go`](backend/internal/workspace/files/files.go) (`get`),
  [`pkg/nexus/files.go`](backend/pkg/nexus/files.go) (зөвхөн тайлбар — экспортолсон гадаргуу
  өөрчлөгдөөгүй, `testdata/api.txt` хэвээр), [`docs/MODULES.md`](docs/MODULES.md) (нэг мөр).
  Migration байхгүй: `app_id` багана (`varchar(64)`) байсан.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`files_db_test.go`](backend/internal/workspace/files/files_db_test.go)-ийн шинэ тест guarded
  pool-оор (tenant role, RLS идэвхтэй): хадгалсан app ба платформ нээнэ, өөр app `Open` / `Stat`-д
  `ErrFileNotFound`, app-гүй файл гурвууланд нь уншигдана.
- **Үлдсэн:** app-гүй (`app_id IS NULL`) файл байгууллагын app бүрд нээлттэй хэвээр — арын ажлаас
  хадгалаад өөрийн замаар буцааж өгдөг app-ыг эвдэхгүйн тулд. Чангалах бол эхлээд distribution-ий
  app-ууд gate-гүй хадгалдаг эсэхийг тулгах хэрэгтэй. `docs/MODULES.md` өөрчлөгдсөн тул мэдлэгийн багц
  (`pack.json`) хуучирсан — CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.

### Fixed — session ба утасны кодын хугацаа өгөгдлийн сангийн цагаар тооцогдоно (2026-11-12)

- **Юу:** гурван газар аппын цагаар (`time.Now()`) тооцсон агшинг сангийн `NOW()`-той харьцуулдаг
  байсныг нэг цаг — сангийнх — болгов:
  - `SessionStore.Create`: `expires_at = NOW() + $7::interval`, утгыг `RETURNING`-ээр буцааж авна
    (cookie-ийн хугацаа мөрөнд бичигдсэнтэй яг ижил);
  - `SessionStore.Resolve`: идэвхгүйн хязгаар нь аппаас ирсэн агшин биш, урт —
    `last_seen_at > NOW() - $2::interval` (унтраасан үед `NULL`, асуулга салаалахгүй хэвээр);
  - `HandleStartPhone`: утасны кодын `expires_at = NOW() + $5::interval`, хариуны `expires_at`
    мөрөөс.
- **Яагаад:** `expires_at`, `last_seen_at`-ийг уншихдаа сангийн `NOW()`-той харьцуулдаг. Бичихдээ
  аппын цаг хэрэглэвэл цаг нь зөрсөн replica тэр зөрүүгээр богино эсвэл урт session/код гаргана,
  хоёр replica өөр хоорондоо ч тохирохгүй. Консолын session-ий идэвхгүйн шалгалт
  (`operator/session.go`) аль хэдийн ийм хэлбэртэй байсан.
- **Зан төлөв:** цаг нь таарсан суулгацад ялгаа байхгүй. `expires_at`-ийн нарийвчлал
  наносекундээс микросекунд болсон (сангийн утга).
- **Хаана:** [`session.go`](backend/internal/workspace/auth/session.go) (`nullableTime`
  хэрэггүй болж хасагдсан), [`phone.go`](backend/internal/workspace/profile/phone.go).
  Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй
  `TestASessionExpiresOnTheDatabasesClock`
  ([`session_clock_db_test.go`](backend/internal/workspace/auth/session_clock_db_test.go)) ба
  `TestAPhoneCodeExpiresOnTheDatabasesClock`
  ([`phone_db_test.go`](backend/internal/workspace/profile/phone_db_test.go)): `created_at` нь
  мөн statement-ийн `NOW()` тул нэг цагаар тооцсон хугацаа `created_at + хугацаа`-тай микросекунд
  хүртэл тэнцүү — аппын цагаар тооцсон бол хэзээ ч тэнцэхгүй. Идэвхгүйн хязгаарыг хуучин
  `session_idle_test.go` (31 минут → татгалзах, 20 минут → зөвшөөрөх, унтраасан → зөвшөөрөх)
  шинэ SQL дээр шалгана.
- **Үлдсэн (энэ засварт ороогүй):** `time.Now().Add(…)`-оор хугацаа тооцдог бусад газар — хайлтаар
  олсон жагсаалт, тус бүрийг нь уншиж баталгаажуулаагүй —
  `auth/passkey.go:157`, `auth/secondfactor.go:168`, `identity/binding.go:67`,
  `identity/eidmongolia/state.go:47`, `integration/oauth.go:90`, `ssoprovider/authorize.go:277`,
  `profile/email.go:309`, `emailverify/emailverify.go:236`, `signing/store_sessions.go:67`,
  `signing/stamping.go:44`, `platform/eid/flow/eidflow.go:125`, `console/operator/session.go:83`,
  `console/operator/stepup.go:86`; мөн `profile/phone.go`, `profile/email.go`-ийн дахин илгээх
  завсар (`time.Since(created_at)`). `appinstall`-ийн `updated_at`/`installed_at`/үйл явдлын цаг
  (10 орчим газар) нь хугацаа биш, бүртгэлийн тэмдэглэл тул хөндөөгүй.

### Security — Алдааны тайланд хаягийн fragment явахгүй; role-ийн id кодлогдоно; `form-action` нарийссан (2026-11-12)

- **Юу:**
  - Хөтчийн алдааны тайлан (Sentry, DSN тавигдсан үед л) хаягаас query-гээс гадна fragment-ийг
    (`#…`) ч тайрдаг болов — `request.url`, breadcrumb-ийн `url`/`from`/`to`, мөн `Referer` толгой.
  - Хандалтын удирдлагын таван дуудлага (`decideJoinRequest`, `updateRole`, `deleteRole`,
    `setRolePermissions`, `setMembershipRoles`) id-г замд `encodeURIComponent`-оор оруулна.
  - CSP-ийн `form-action` нь зөвхөн `'self'` боллоо. Өмнө нь `connect-src`-тэй нэг жагсаалт
    хуваалцаж API-ийн origin, консолын хост, Sentry-ийн ingest хостыг ч зөвшөөрдөг байв.
- **Яагаад:** embed-ийн launch token хаягийн fragment-д түр байдаг (`src/shared/miniapp-guest.ts`),
  `?`-гүй хаягт `stripQuery` түүнийг огт тайрдаггүй байсан. Кодлогдоогүй id нь замд сегмент, query
  нэмж чадна. Frontend-ийн нэг ч форм `action`/`method`/`target` заадаггүй (76 форм, бүгд script-ээр
  `request()`-ээр илгээдэг) тул форм өөр origin руу илгээх шаардлага байхгүй (аюулгүй байдлын
  шинжилгээ, L29).
- **Нарийсгаагүй нь:** `frame-src https:` (суулгасан mini app-ийн `launch_url`-ийг frame-д зурдаг —
  `apps/ext/[slug]`) ба `img-src https:` (байгууллагын лого, OAuth клиентийн лого, аппын дүрс,
  киоскийн медиа) хоёулаа кодод хэрэглэгддэг тул хэвээр.
- **Хаана:** `frontend/src/shared/bare-url.ts` (шинэ), `frontend/src/instrumentation-client.ts`,
  `frontend/src/shared/api/client.ts`, `frontend/src/proxy.ts`.
- **Хэрхэн шалгасан:** `frontend/tests/error-report-and-csp.test.ts` (fragment тайрах, `beforeSend`
  ба `beforeBreadcrumb`, id нэг сегмент, `form-action 'self'`, нэг ч форм action заадаггүйг эх
  кодоос) — зөвхөн CI дээр гүйнэ; локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** feature-ийн API файлуудад (`features/*/api.ts`, 12 файл, ~65 мөр) id кодлогдоогүй
  хэвээр — id-ууд серверээс ирдэг UUID тул эрсдэл бага, тусдаа цэвэрлэгээ.
  `docs/systems/SUBDOMAINS.md`-ийн «CSP» мөр `form-action`-д консолын хост нэмэгддэг гэж бичсэн
  хэвээр — засах хэрэгтэй (энэ өөрчлөлтөд docs хөндөөгүй).

### Security — Deploy-ийн хост, хэрэглэгч, зам репоос гарч орчны хувьсагч болов (2026-11-12)

- **Deploy хийхээс өмнө хийх зүйл (merge-ээс ӨМНӨ):** репогийн админ GitHub-ийн `production` орчинд
  (Settings → Environments → production → Environment variables) гурван хувьсагч тавина:
  `DEPLOY_SSH_HOST` (app host — runner-аас хүрдэг нэр эсвэл хаяг), `DEPLOY_SSH_USER` (runner-ийн
  түлхүүрээр нэвтэрдэг хэрэглэгч), `DEPLOY_STACK_DIR` (compose stack-ийн үнэмлэхүй зам). Тавиагүй бол
  merge-ийн дараах анхны deploy эхний алхам дээрээ дутуу хувьсагчийн нэрийг хэлж унана — юу ч
  гарахгүй, ажиллаж буй хувилбар хөндөгдөхгүй.
- **Юу:** [`deploy-dev.yml`](.github/workflows/deploy-dev.yml) app host-ын дотоод хаяг, SSH
  хэрэглэгч, stack-ийн хавтсыг шууд бичсэн байсныг `vars.DEPLOY_SSH_HOST`, `vars.DEPLOY_SSH_USER`,
  `vars.DEPLOY_STACK_DIR`-ээс уншдаг болов; runner ба app host-ын нэрс тайлбараас хасагдав. Шинэ эхний
  алхам («Check the rollout target is configured») хувьсагч бүр тавигдсан, энгийн нэр/зам хэлбэртэй
  эсэхийг шалгана — утгууд app host дээрх командын мөрөнд ордог тул. Гараар ажиллуулахад бичдэг `tag`
  оролт ч мөн image tag хэлбэртэй эсэхээр шалгагдана (өмнө нь шалгалтгүйгээр алсын shell-ийн мөрөнд
  ордог байв). Алдааны мөр нэрийг хэлнэ, утгыг хэвлэхгүй. Job-ын нэр («Roll out to core-dev»),
  concurrency бүлэг, нийтийн шалгалт (`https://nexus.gerege.net`) хэвээр.
- **Баримт:** [`RUNBOOKS.md`](docs/RUNBOOKS.md), [`OPERATIONS.md`](docs/OPERATIONS.md),
  [`DEVELOPMENT.md`](DEVELOPMENT.md)-ээс app host-ын нэр, хостингийн pool-ийн нэр, stack-ийн бодит
  зам, өөр системийн хостын хоч хасагдаж `<app-host>`, `<deploy-user>`, `/opt/<stack>` гэсэн ерөнхий
  хэлбэрээр бичигдэв; [`AI.md`](docs/systems/AI.md)-ийн жишээ дотоод хаяг `<ai-host>` болов.
  Алхмууд хэвээр уншигдана. Дүрэм OPERATIONS-ийн «Байршуулалт»-д: хостын нэр, хаяг, хэрэглэгч,
  замыг баримт, кодод бичихгүй.
- **Яагаад:** эдгээр нь нууц үг биш ч сүлжээг дүрсэлдэг. Баримтууд туслахын мэдлэгийн багцад
  (`pack.json`, бинарьт шингэдэг — distribution бүр авч явна) ордог, мөн баримтын app
  (`docs.nexus.gerege.net`) тэднийг нэвтрэлтгүй үйлчилдэг; workflow файлыг хост ажиллуулдаг хүмүүсээс
  олон хүн уншдаг.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй; PR-ийн CI (холбоос шалгагч, shellcheck). Deploy
  workflow PR дээр ажилладаггүй тул анхны бодит шалгалт нь merge-ийн дараах deploy — хувьсагчдыг
  түрүүлж тавих шалтгаан.
- **Үлдсэн:** git-ийн түүх дахин бичигдээгүй — өмнөх commit-ууд хуучин утгуудыг агуулсан хэвээр
  (`deploy-dev.yml`, `docs/RUNBOOKS.md`-ийн түүх). Commit хийгдсэн `pack.json` энэ PR-ийн CI-ийн
  «Knowledge pack» artifact-аас шинэчлэгдэх хүртэл хуучин мөрүүдийг агуулна. Хувьсагчдын утга
  run-ийн логт (алхмын `env` толгойд) харагдана — нуух шаардлагатай бол орчны secret болгоно.
  Runner-ийн шошго (`core-dev`) workflow-д хэвээр: job-ын нэр, concurrency бүлгийг
  `ghcr-retention.yml` нэрээр нь уншдаг.

### Security — Урилга/сэргээх кодын татгалзал нэг хариутай, нууц үг хаягтайгаа ижил байж болохгүй (2026-11-12)

- **Юу:** `POST /api/v1/auth/credential/redeem-code`
  - Кодтой холбоотой гурван татгалзал — хаягт хүчинтэй grant байхгүй, код буруу, код хүчингүй болсон —
    одоо **нэг хариу**: `410` + `{"error":"that code is not right or is no longer valid; check it or ask
    for a new one"}`. Өмнө нь буруу код `400`, бусад нь `410` байв.
  - Эдгээр татгалзал бүгд хүсэлт ирснээс хойш дор хаяж 1 секундэд хариулна (`redeemRefusalFloor`).
    Зөвхөн хүчинтэй grant-тай үед баталгаажуулалтын үйлчилгээ рүү сүлжээний дуудлага явдаг байсан тул
    хариуны хугацаа өөрөө ялгаа гаргаж байв.
  - Нууц үгийн бодлого: урт (≥10) дээр нэмээд нууц үг нь тухайн хаягтай, эсвэл `@`-ийн өмнөх нэртэй
    ижил (том жижиг үсэг үл харгалзан) бол `400` `choose a password that is not your e-mail address`.
    Хүсэлтэд ирсэн хаягтай харьцуулдаг тул бүртгэл байгаа эсэхээс хамаарахгүй.
- **Яагаад:** буруу кодын `400` зөвхөн хүлээгдэж буй урилга/сэргээлттэй хаягт л гардаг байсан тул хариу нь
  аль хаяг grant хүлээж байгааг хэлж байв. Нийтлэг нууц үгийн жагсаалт репод байхгүй, шинэ хамаарал
  нэмээгүй тул бодлогод зөвхөн гадны дуудлагагүй ганц шалгалт нэмэгдсэн.
- **Хэрэглэгчид мэдэгдэх өөрчлөлт:** `/login/set-password` хуудас `410`-ыг «Код хүчингүй болсон эсвэл
  оролдлого дууссан. Админаас шинэ код хүснэ үү.» гэж харуулдаг — код буруу бичсэн хүн ч одоо энэ
  бичвэрийг харна (grant хэвээр, зөв кодоор дахин оролдоход болно). Буруу оролдлого бүр ~1 секунд
  хүлээлгэнэ.
- **Хаана:** [`recovery.go`](backend/internal/workspace/access/recovery.go) (`codeRefused`,
  `redeemRefusalFloor`, `waitOut`, `passwordNamesTheAccount`),
  [`handlers_service.go`](backend/internal/workspace/access/handlers_service.go) (`refusalFloor`).
  Migration байхгүй. Хурдны хязгаарлалт (нэвтрэлтийн budget) хэвээр.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`recovery_test.go`](backend/internal/workspace/access/recovery_test.go): буруу код, хүчингүй код,
  grant-гүй хаяг гурав ижил status/бие/Content-Type-тай, буруу код ба grant-гүй хаяг хоёулаа доод
  хугацааг хүлээнэ; буруу код grant-ийг зарцуулахгүй; нууц үгийн дүрмийн хүснэгт; `waitOut`. Frontend-ийн
  тестүүд энэ endpoint-ийн хариуг түгждэггүй (`frontend/tests`-д зөвхөн замын нийтийн эсэх шалгагддаг).
- **Үлдсэн:** frontend-ийн `auth.message.code_dead` бичвэрийг «код буруу эсвэл хүчингүй болсон; шалгаад
  дахин оролдох, эсвэл шинэ код хүсэх» утгатай болгох (тусдаа ажил). Баталгаажуулалтын үйлчилгээ
  унасан үеийн `502` зөвхөн хүчинтэй grant-тай үед гардаг хэвээр. Үйлчилгээний дуудлага 1 секундээс удвал
  хугацааны ялгаа үлдэнэ. Нийтлэг нууц үгийн жагсаалт нэмээгүй.
- **Review-ийн дараа:** `auth.message.code_dead` бичвэрийг хоёр хэлээр зассан — «Код буруу эсвэл хүчингүй
  болсон байна. Шалгаад дахин оролдоно уу, эсвэл админаас шинэ код хүснэ үү.» / «That code is not right or
  is no longer valid. Check it and try again, or ask your administrator for a new one.»
  ([`auth.ts`](frontends/classic/src/shared/i18n/addons/auth.ts)). Түлхүүрийг зөвхөн `/login/set-password`
  хэрэглэдэг; хуучин бичвэрийг түгжсэн тест байхгүй. Дээрх «Үлдсэн»-ий эхний зүйл үүгээр хаагдсан.

### Changed — CI: shellcheck-ийн таталт дахин оролддог, PR-ийн хуучин гүйлт цуцлагддаг, job бүр хугацааны хязгаартай (2026-11-12)

- **Юу** ([`ci.yml`](.github/workflows/ci.yml)):
  - **Shellcheck.** Тогтоосон хувилбарын (v0.11.0) архивыг гүйлт бүр github.com-оос дахин
    оролдлогогүйгээр татдаг байв. Одоо архив кэшлэгдэнэ (`actions/cache`, түлхүүр нь хувилбар ба
    sha256), кэш байхгүй үед л татна, татахдаа 6 удаа 10 секундийн зайтай дахин оролдоно. sha256 нь
    кэшээс ирсэн ч, татсан ч шалгагдана. Runner-ийн өөрийн shellcheck-ийг зориуд хэрэглээгүй хэвээр:
    хувилбар нь өөр олдвор өгдөг (job-ын тайлбарт).
  - **`concurrency`.** Pull request-д шинэ commit ирэхэд өмнөх head-ийн гүйлт цуцлагдана (бүлэг нь
    PR-ийн дугаар). `main`-ийн push-ийн гүйлт хэзээ ч цуцлагдахгүй, хүлээхгүй: бүлэг нь гүйлтийн өөрийн
    id тул хоёр гүйлт нэг бүлэгт орохгүй — merge бүрийн image өөрийн SHA-гаар баригдаж, `deploy-dev.yml`
    ба «Already tested» үүнд тулгуурладаг.
  - **`timeout-minutes`.** Хязгааргүй байсан долоон job-д: Already tested 5, Lint 15, Test 25,
    Frontend Build 25, Build 10, Image 30, Shellcheck 10 минут (2026-11-12-нд хэмжсэн ердийн хугацаа:
    4.5 / 7 / 10 / 2 / 4 мин, 6 сек — тус бүрийн хоёр дахинаас их). «Knowledge pack» аль хэдийн 10.
  - Job-ын нэрс, эрх (`contents: read`), action-ий SHA pin-үүд хэвээр; шинэ action нэмээгүй.
- **Яагаад:** 2026-11-05, 2026-11-08-нд `main`-ийн CI-ийн хоёр улаан гүйлт хоёулаа shellcheck-ийн
  таталт байсан (`curl: (22) … 504`) бөгөөд тус бүр тэр commit-ийн deploy-г алгасуулсан. PR-д
  дараалан түлхэхэд хуучин head-ийн гүйлт дуустлаа ажиллаж runner эзэлдэг байв. Хязгааргүй job
  гацвал GitHub-ийн анхдагч 6 цаг болтол runner ба PR-ийг барина.
- **Хаана:** `ci.yml`; [`DEVELOPMENT.md`](DEVELOPMENT.md) («Release ба deploy»-ийн хугацааны мөр).
- **Хэрхэн шалгасан:** локалд ажиллуулаагүй — энэ PR-ийн CI өөрөө шалгуур (Shellcheck job кэшгүй
  анхны гүйлтдээ татаж, sha256 тулгана). Хоёр улаан гүйлтийн унасан алхам ба алдааны мөрийг run-ийн
  логоос уншсан.
- **Үлдсэн (энэ өөрчлөлтөд хийгээгүй):**
  - Тохиргооны ажил, файл биш (репогийн админ): `main`-д салбарын хамгаалалт / ruleset ба заавал
    шалгалтууд (одоо нэг ч шалгалт merge-ийг хаадаггүй); secret scanning + push protection;
    Dependabot security updates; Actions-ийн `sha_pinning_required`.
  - Шалгалтын цоорхой: бүтэн стекийн e2e тест (Playwright API-г stub хийдэг); байршсан schema-аас
    дээшлүүлэх тест ба expand/contract дүрмийн шалгалт (CI зөвхөн хоосон сан дээр migrate хийдэг);
    coverage хэмжилт; frontend-ийн хамаарлын audit, CodeQL, container image scan, image-ийн
    SBOM/гарын үсэг; workflow доторх shell-ийн lint (actionlint); Docker суурь image digest-ээр
    тогтоогоогүй, `dependabot.yml`-д `docker` ecosystem алга.
  - Бусад workflow-ийн job-ууд (`security.yml`, `downstream.yml`, `release.yml`, `deploy-dev.yml`,
    `ghcr-retention.yml`, `distribution-*.yml`) `timeout-minutes`-гүй хэвээр; `security.yml`,
    `downstream.yml`-д PR-ийн `concurrency` алга.

### Fixed — Каталог sync: registry-гүй суулгацын татгалзал 409 биш 422 (2026-11-12)

- **Юу:** registry тохируулаагүй (каталогоо файлаас уншдаг) суулгацад `POST /api/platform/v1/catalog/sync`
  одоо `422 Unprocessable Entity` буцаана; биеийн бичвэр хэвээр
  (`this deployment reads its app catalog from a file; there is no registry to sync with`).
- **Яагаад:** консолын frontend API-ийн өөрийн бичвэрийг зөвхөн 400 ба 422-д харуулдаг
  (`frontend/src/shared/api/error.ts`), 409-д «зөрчил гарлаа» гэсэн ерөнхий мөр тавьдаг. Тиймээс
  оператор sync яагаад болоогүйг хардаггүй байв. Энэ татгалзал нь өөр хэн нэгний өөрчлөлттэй мөргөлдсөн
  зөрчил биш, «энэ суулгацад хийх боломжгүй хүсэлт» — 422 утгаараа ч илүү таарна.
- **Хаана:** [`handlers.go`](backend/internal/console/catalog/handlers.go) (`failSync`). Зөвхөн backend;
  frontend, migration өөрчлөгдөөгүй. Бусад алдаа урьдын адил логлогдсон 500.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`handlers_test.go`](backend/internal/console/catalog/handlers_test.go)-ийн
  `TestASyncWithNoRegistryIsARefusalNotAServerError` одоо 422 ба тэр бичвэрийг шаардана.
- **Үлдсэн:** sync функц огт холбогдоогүй үеийн `501` (`syncCatalogFn == nil`) ижил бичвэртэй боловч
  frontend түүнийг мөн ерөнхий мөрөөр харуулна — энэ засварын хүрээнд ороогүй.

### Security — Брэндийн theme CSS-д `</style` байвал бүхэлд нь татгалзана (2026-11-12)

- **Юу:** deployment-ийн оруулсан theme CSS (`BRAND_THEME_CSS_FILE` / `BRAND_THEME_CSS`) дотор хаах
  style tag таарвал (том жижиг үсэг, tag доторх зай, мөр шилжилт хамаарахгүй — `<\s*/\s*style`)
  CSS-ийг цэвэрлэхгүй, бүхэлд нь хэрэглэхгүй: `theme.css` хоосон буцаж, сайт цөмийн өөрийн
  төрхөөр зурагдана, серверийн логт анхааруулга бичигдэнэ.
- **Яагаад:** өмнө нь `</style`-ийг нэг удаагийн `replace`-ээр хасдаг байсан тул давхарласан
  `<</style/style>` нь хассаны дараа `</style>` болж үлддэг байв — `<style>` элемент эрт хаагдаж,
  үлдсэн бичвэр markup болно (аюулгүй байдлын шинжилгээ, L25). Оруулагч нь оператор, script-үүд
  nonce-оор түгжигдсэн тул нөлөө бага; гэхдээ token-ийн блокт энэ дараалал байх шалтгаан огт үгүй
  тул аврах зүйлгүй. Сервер талд ижил цэвэрлэгээ байхгүй — засвар зөвхөн энд.
- **Хаана:** `frontend/src/shell/brand-theme.ts` (`sanitise`); дуудагч `frontend/src/app/layout.tsx`
  хоосон CSS-ийг аль хэдийн «style блокгүй» гэж авдаг тул өөрчлөгдөөгүй.
- **Хэрхэн шалгасан:** `frontend/tests/brand-theme-sanitise.test.ts` — хүснэгтэн тест (энгийн,
  давхар ба гурав давхар, холимог үсэг, зай/мөр шилжилттэй tag; цэвэр оролт хэвээр, зөвхөн төстэй
  бичвэр хэвээр) — зөвхөн CI дээр гүйнэ; локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** алга.

### Changed — цөмийн дэлгэц distribution-ий загвараар; энгийн дөрвөлжин товч (2026-11-12)

- **Easy горимд цөмийн дэлгэц distribution-ий CSS-ийг авна:**
  - Ажлын хэсгийн дэлгэцүүдийн үлдсэн hex өнгө token болов (success, warning, danger, line, subtle, accent…) — distribution-ий
    `brand/theme.css`-ийн token тэдэнд хүрнэ.
  - Цөмийн ажлын хэсгийн дүрэм (`src/app/tabs.css`) `:where()` дотор — жин нь тэг, `theme.css` ямар ч сонгогчоор давна.
  - Самбарын ажлын хэсэг `data-board-area` шинжтэй (`features/board/frame.tsx`) — distribution цөмийн дэлгэцийг тэнд
    өөрийн CSS-ээр өөрчилнө. Дүрэм: [DISTRIBUTION.md](docs/DISTRIBUTION.md) «Цөмийн дэлгэц Easy горимд».
- **Товч:** 3D (градиент, гэрэлтэлт) хасагдаж хавтгай, энгийн дөрвөлжин (10px булан) — contract.mn-ий «Шинэ гэрээ»-ний
  хэмжээгээр: 40px өндөр, 6px завсар, үндсэн товч 800 жинтэй; landing-ийн товч ч ижил.
- Шалгасан: vitest 608/608, хөтөч дээр Nexus-ийн харагдац өөрчлөгдөөгүй (харилцаа, мэдээлэл ба хуваалцалт, профайл).

### Security — Хадгалсан argon2id hash-ийн параметр дээд хязгаартай болсон (2026-11-12)

- **Юу:** `security.CheckPasswordHash` хадгалсан hash-аас уншсан параметрийг тооцоолохоос **өмнө** шалгана:
  санах ой ≤ 64 MiB (`argonMaxMemory`), давталт ≤ 10 (`argonMaxTime`), зэрэгцээ урсгал ≤ 16
  (`argonMaxLanes`), давсны урт 8–64 байт (`argonMinSaltLen`/`argonMaxSaltLen`); түлхүүрийн урт урьдын
  адил 16–64. Хязгаараас гадуур hash-тай харьцуулалт буруу нууц үгтэй адил `false` буцаана (нэвтрэлт
  ердийн 401), бүртгэлд шалтгааныг нэрлэсэн нэг `WARN` мөр бичигдэнэ — hash, давс, түлхүүр бичигдэхгүй.
- **Яагаад:** параметр нь hash-ийн мөр дотор явдаг, мөр нь баганаас уншигддаг. Дээд хязгааргүй үед нэг
  мөр нэг нэвтрэлтэд хэдий хэмжээний санах ой, процессорын цаг зарцуулахыг шийдэж байв.
- **Нийцэл:** энэ build-ийн бичдэг hash (19 MiB, t=2, p≤2, давс 16, түлхүүр 32) хязгаар дотор; bcrypt
  hash хөндөгдөөгүй. Зардлыг ирээдүйд өсгөх зай үлдсэн — 64 MiB-аас дээш гаргах бол `argonMaxMemory`-г
  хамт өсгөнө.
- **Хаана:** [`password.go`](backend/internal/platform/security/password.go) (`argonParams`,
  `checkArgon2id`, `refusedStoredHash`). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`password_bounds_test.go`](backend/internal/platform/security/password_bounds_test.go): параметр
  бүрийн хязгаарын хоёр тал — зөв түлхүүртэй hash хязгаар дээр таарч, нэг алхам давмагц татгалзагдана;
  татгалзал яг нэг удаа, hash-ийн хэсэггүй бүртгэгдэнэ.
- **Үлдсэн:** бүртгэлийн мөр хэний hash болохыг нэрлэдэггүй (энэ функц хэрэглэгчийг мэдэхгүй) — дуудагчийн
  амжилтгүй нэвтрэлтийн бичлэгээс харна.

### Security — API-ийн хариунаас хуучирсан `X-XSS-Protection` толгой хасагдсан (2026-11-12)

- **Юу:** Go API-ийн хариу бүрд очдог `X-XSS-Protection: 1; mode=block` толгойг хасав. Бусад нь яг
  хэвээр: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `X-Frame-Options`, `Content-Security-Policy`, `Permissions-Policy`, production-д
  `Strict-Transport-Security` (утга, нөхцөл өөрчлөгдөөгүй).
- **Яагаад:** тэр толгойн асаадаг шүүлтүүрийг хөтчүүд хассан; одоо ч дэмждэг хуучин хөтчид
  `mode=block` нь өөрөө хуудсыг буруу ажиллуулах арга болдог. Скриптийг хязгаарлах ажлыг CSP хийдэг.
- **Зориуд нэмээгүй:**
  - `Cross-Origin-Opener-Policy` — redirect дээр ч мөрдөгддөг; `/oauth2/auth` нь redirect-ээр хариулдаг
    хөтчийн зам тул түүнийг popup-аар нээсэн relying party эсвэл mini app opener-оо алдана.
  - `Cross-Origin-Resource-Policy` — API файл, зураг ч өгдөг; аль origin тэднийг харуулдгийг
    ([Mini app](docs/MINI_APPS.md)-ийн frame, developer/assistant хост) нэг ерөнхий толгой мэдэхгүй.
    Эргэлзээтэй тул хөндөөгүй; хариу нь зөвхөн өөрийн origin-д гэдгийг мэддэг handler өөрөө тавьж болно.
  - HSTS-ийн `preload`, API CSP-ийн `style-src 'unsafe-inline'` — өөрчлөөгүй (эхнийх нь домэйн эзний
    шийдвэр, хоёр дахь нь модулийн `/r/` хуудсуудад хэрэгтэй эсэхийг шалгаагүй).
- **Анзаарагдах зүйл:** толгой шалгадаг гадны scanner `X-XSS-Protection` байхгүйг мэдээлж болно — энэ нь
  зориудынх. Next-ийн HTML хариу, nginx-ийн толгой энэ өөрчлөлтөд хамаарахгүй.
- **Хаана:** [`security.go`](backend/internal/platform/security/security.go) (`HeadersMiddleware`).
  Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр:
  [`security_test.go`](backend/internal/platform/security/security_test.go)
  (`TestHeadersMiddlewareLeavesOutTheHeadersThatWouldHarm` — гурван толгой гурван төрлийн зам дээр
  байхгүй; `Referrer-Policy`-ийн утга) ба
  [`hardening_test.go`](backend/internal/server/hardening_test.go) (угсарсан router дээр
  `X-XSS-Protection` байхгүй).
- **Үлдсэн:** frontend-ийн proxy ба nginx-ийн толгой (HTML хариуны HSTS / nosniff / Referrer-Policy) —
  тусдаа эзэнтэй, энд хөндөөгүй.

### Security — Баталсан гарын үсгийн зураг хөтөчид үлдэхгүй болсон (2026-11-12)

- **Юу:** гарын үсэг зурахад баталдаг («Гарын үсгээ батлах», «Тамга батлах») зураг `localStorage`-д
  биш, тухайн табын `sessionStorage`-д, баталсан хүний id-тай хамт хадгалагддаг болов. Гарахад
  (`signOut`, киоскийн `endSession`) устна; өөр хүн нэвтэрсэн бол уншигдахгүй. Хуучин хувилбарын
  `localStorage["esign-adopted"]` түлхүүр модуль ачаалагдах үед устгагдана.
- **Яагаад:** зураг `localStorage`-д хэрэглэгчээр ялгагдахгүй, гарсны дараа ч үлддэг байсан —
  нийтийн компьютер дээр дараагийн хүн өмнөх хүний гарын үсгийн зургийг авч чадах байв (аюулгүй
  байдлын шинжилгээ, L28).
- **Яагаад `sessionStorage` (санах ой биш):** утсан дээр e-ID-ээр зурахад таб e-ID апп руу гараад
  буцаж шинээр ачаалагддаг (Web2App) — санах ойд байвал баримт бүрд дахин батлуулах болно.
- **Зан төлөв:** таб хаагдах, гарах, эсвэл шинэ табд нээхэд гарын үсгээ дахин батална. «Миний гарын
  үсэг» (`/board/settings`) мөн адил зөвхөн тухайн табын зургийг харуулна.
- **Хаана:** `frontend/src/shared/adopted-mark.ts` (шинэ: `loadAdopted`, `saveAdopted`,
  `forgetAdopted`), `frontend/src/features/esign/adopt-mark.tsx`, `sign-form.tsx`,
  `frontend/src/features/board/me-profile.tsx`, `frontend/src/shell/sign-out.ts`,
  `frontend/src/features/line/parts.tsx`.
- **Хэрхэн шалгасан:** `frontend/tests/adopted-mark.test.ts` (session-д хадгалах, өөр хүн уншихгүй,
  гарахад устах, хуучин түлхүүр устах) — зөвхөн CI дээр гүйнэ; локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** гарын үсгийг төхөөрөмж бүрд авч явах бол хүний профайлд (сервер талд) хадгалах
  тусдаа ажил.

## [1.146.0] - 2026-11-12

### Fixed — e-ID ёслол дуусах ба баримт «гарын үсэгтэй» болох нь нэг транзакц (2026-11-12)

- **Юу:** e-ID-ийн stamp амжилттай болсны дараах хоёр бичилт — ёслолыг `completed` болгох
  (`esign_sign_sessions`) ба баримтыг `SIGNED` болгох (`esign_documents`) — одоо шинэ
  `store.completeSigned` дотор нэг транзакцаар commit болно: хоёулаа бичигдэнэ, эсвэл аль нь ч
  бичигдэхгүй. Транзакц дотор зөвхөн хоёр `UPDATE` (ба юу ч хөдлөөгүй үед баримтын төлөвийг унших нэг
  `SELECT`) явна; e-ID руу хандах, PDF боловсруулах ажил бүгд түүнээс өмнө дууссан байдаг. Хуучин
  `completeSession` устсан; `markSigned` (HSM зам) өөрчлөгдөөгүй, зөвхөн `UPDATE` нь pool ба транзакцын
  аль алин дээр ажилладаг `signDocument` болж салсан.
- **Яагаад:** хоёр бичилт тус тусдаа autocommit statement байсан. Хооронд нь процесс зогсох, 25 секундын
  хугацаа дуусах, эсвэл хоёр дахь нь сангийн алдаа өгөхөд ёслол `completed`, баримт `PENDING` хэвээр
  үлддэг байв. Дахин оролдлого зөвхөн `state = 'stamping'` ёслолыг авдаг тул үүнийг юу ч засдаггүй,
  баримтыг дахин гарын үсэг зуруулахаар илгээж болдог байсан (гарын үсэгтэй PDF өөрөө ёслолын мөрөнд
  хадгалагдаж үлддэг тул алга болдоггүй).
- **Зан төлөв:**
  - Бичилт амжилтгүй болбол ёслол `stamping` хэвээр үлдэж, дараагийн ээлжит оролдлого (poll эсвэл 5
    минутын sweep, одоогийн backoff-оор) дахин хийнэ. `eidsign` бэлэн болсон баримтыг хадгалдаг тул
    давтан оролдлого ижил байтыг авна — e-ID дээр хоёр дахь stamp хийгдэхгүй. Алдаа давтагдсаар stamp-ийн
    цонх дуусвал ёслол хуучин журмаараа `failed` (`stamp_unavailable`) болж хаагдана.
  - Зэрэг хоёр оролдлого (эхний stamp ба sweep, эсвэл хоёр backend): ёслолын `UPDATE` нь
    `state IN ('pending','stamping')` нөхцөлтэй бөгөөд мөрийн түгжээг commit хүртэл барина. Хоёр дахь нь
    хүлээгээд, ёслол дууссаныг хараад юу ч бичихгүй буцна (алдаа биш).
  - Нэг баримт дээрх хоёр ёслол: баримтын `UPDATE` нь `status <> 'SIGNED'` нөхцөлтэй. Хоёр дахь ёслол
    `completed` болж, урьдын адил «superseded» гэж логлогдоно; эхний гарын үсэг хэвээр.
  - Ёслол явж байх хооронд баримт архивлагдсан бол ёслол `completed` болж (PDF ёслолын мөрөнд),
    гарын үсгийн логт `OK` + «document archived…» тайлбартай, аудитад `esign.document_signed` +
    `document_archived: true`-тай бичигдэнэ. Өмнө нь энэ тохиолдолд ёслол `completed` болоод алдаа
    буцааж, лог ба аудитад юу ч бичигддэггүй байв.
  - Баримтын бичилт тогтмол алдаа өгдөг бол (одоогийн оролтоор боломжгүй — гарын үсэг зурагчийн
    талбарууд ижил хэмжээтэй баганаас ирдэг) гарын үсэгтэй PDF ёслолын мөрөнд биш, зөвхөн `eidsign`-ий
    төлөвт үлдэнэ.
  - `documents_signed_total`: e-ID замд одоо `completeSigned` дотор тоологдоно — баримтад бичигдсэн бол
    `ok`, транзакц алдаа өгсөн оролдлого бүрд `error`.
- **RLS:** транзакц багцын бусад транзакцтай адил `s.db.Begin(ctx)`-ээр нээгдэнэ. `dbguard` холболтыг
  pool-оос авах мөчид (`PrepareConn`) role ба `app.current_tenant`-ийг тогтоодог тул транзакцын бүх
  statement нэг холболт, нэг binding дээр явна: poll-оос `gerege_nexus_tenant`, sweep-ээс платформын зам.
- **Хаана:** [`backend/internal/workspace/signing/store_sessions.go`](backend/internal/workspace/signing/store_sessions.go)
  (`completeSigned`, `signInCeremony`),
  [`store_documents.go`](backend/internal/workspace/signing/store_documents.go) (`signDocument`),
  [`stamping.go`](backend/internal/workspace/signing/stamping.go) (`stamp`). Migration байхгүй.
  HSM зам (`handlers_hsm.go`) ёслолын мөр бичдэггүй, ганц `UPDATE`-тэй тул хоёр алхамт хэлбэр түүнд
  байхгүй — хөндөөгүй.
- **Хэрхэн шалгасан:** `gofmt -l .`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` локалд ногоон. Шинэ
  [`completion_db_test.go`](backend/internal/workspace/signing/completion_db_test.go)-ийн долоон тест
  `TEST_DATABASE_URL` шаарддаг тул локалд алгасагдсан, **зөвхөн CI дээр ажиллана**: хоёр бичилт хоёулаа
  орох ба давтан дуудлага юу ч дахин бичихгүй; хоёр дахь бичилтэд сангийн алдаа (`22001`) гаргахад аль нь ч
  орохгүй, дараагийн оролдлого хоёуланг бичих; нэг ёслолыг найман зэрэг оролдлого нэг л удаа бичих; нэг
  баримтын хоёр ёслолоос нэг нь `signed`, нөгөө нь `superseded`; архивлагдсан баримт; `dbguard`-тай
  pool-оор `gerege_nexus_tenant` role дор (өөр байгууллагын session юу ч хөдөлгөхгүй, өөрийнх нь хоёуланг
  бичнэ); мөн mock e-ID-тэй `stamp`-ийг бүтнээр нь (алдаа → `stamping` хэвээр → ээлж ирэхэд зэрэг хоёр
  дуудлагаас нэг нь авч, гарын үсэг нэг удаа логлогдоно).
- **Үлдсэн:**
  - Хуучин кодоор гацсан мөр (ёслол `completed`, баримт `PENDING`) үлдсэн байж болно. Sweep-д автомат
    засвар **нэмээгүй**: энэ нөхцөлийг дэмжих индекс алга (баримтын `status`, ёслолын
    `state = 'completed'` аль алинд нь) тул 5 минут тутам бүх байгууллагын баримт эсвэл ёслолыг бүтнээр
    нь уншина, индекс нэмэхэд migration хэрэгтэй; дээр нь энэ засвараас хойш ийм мөр шинээр үүсэхгүй —
    нэг удаагийн цэвэрлэгээ. Оператор дараахыг superuser эсвэл `BYPASSRLS`-тэй role-оор ажиллуулна:
    хоёр хүснэгт `FORCE ROW LEVEL SECURITY`-тэй, policy нь зөвхөн апп-ын role-уудад бичигдсэн тул
    хүснэгтийн эзэн ч policy-гүй бол алдаагүйгээр 0 мөр харна — `SET row_security = off` нь тэр үед
    чимээгүй шүүхийн оронд алдаа өгүүлнэ. (**Энэ query-нүүдийг санд ажиллуулж шалгаагүй**; `UPDATE`-ийн
    мөрийн тоо эхний query-гийн ялгаатай баримтын тоотой тэнцэхийг харж байж `COMMIT` хийнэ.)

    ```sql
    SET row_security = off;

    -- Илрүүлэх
    SELECT s.tenant_id, s.id AS session_id, d.id AS document_id, s.completed_at
      FROM workspace.esign_sign_sessions s
      JOIN workspace.esign_documents d ON d.id = s.document_id AND d.tenant_id = s.tenant_id
     WHERE s.state = 'completed' AND s.signed_pdf IS NOT NULL
       AND d.status <> 'SIGNED' AND d.deleted_at IS NULL
     ORDER BY s.completed_at;

    -- Засах: баримт бүрд хамгийн эрт дууссан ёслолынх нь гарын үсгийг бичнэ
    BEGIN;
    UPDATE workspace.esign_documents d
       SET status = 'SIGNED', provider = 'EID', signed_pdf = s.signed_pdf,
           signer_name = s.signer_name,
           signer_reg_no = substring(s.signer_etsi from position('-' in s.signer_etsi) + 1),
           signer_etsi = s.signer_etsi, on_behalf_of_etsi = s.on_behalf_of_etsi,
           on_behalf_of_name = s.on_behalf_of_name, signed_at = s.completed_at
      FROM (SELECT DISTINCT ON (document_id) document_id, tenant_id, signed_pdf, signer_name,
                   signer_etsi, on_behalf_of_etsi, on_behalf_of_name, completed_at
              FROM workspace.esign_sign_sessions
             WHERE state = 'completed' AND signed_pdf IS NOT NULL AND document_id IS NOT NULL
             ORDER BY document_id, completed_at) s
     WHERE d.id = s.document_id AND d.tenant_id = s.tenant_id
       AND d.status <> 'SIGNED' AND d.deleted_at IS NULL;
    COMMIT;
    ```

  - Commit санд орсон боловч хариу нь клиентэд хүрээгүй (хугацаа яг дууссан) тохиолдолд ёслол ба баримт
    хоёулаа зөв бичигдсэн байх боловч гарын үсгийн лог ба аудитын мөр бичигдэхгүй — аудит commit-ийн
    дараа best-effort бичигддэг нь тусдаа олдвор, энд хөндөөгүй.

### Fixed — Апп дотор файл хадгалах, оруулах ажилладаг болсон (2026-11-12)

- **Юу:** вэбийн `saveBlob` (гарын үсэгтэй PDF, гарын үсгийн лог ба тайлангийн CSV, Drive-ийн файл)
  бүрхүүл `fs.save` зарласан үед гүүрийн `fs.saveAs`-ээр — бүрхүүлийн өөрийн «хадгалах» цонхоор —
  явдаг болов; хөтөч дээр ба `fs.save` зарлаагүй бүрхүүлд (Windows) өмнөх `<a download>` хэвээр.
  macOS бүрхүүл `fs.saveAs`-ийг хэрэгжүүлж (`NSSavePanel`) зарладаг болсон. `<input type="file">`
  macOS (`WKUIDelegate`-ийн open panel) ба Android (`WebChromeClient.onShowFileChooser`) дээр
  системийн файл сонгогчийг нээдэг болсон.
- **Яагаад:** `saveBlob` нь `blob:` хаягтай холбоос дардаг байв. Apple-ийн бүрхүүлүүд тэр шилжилтийг
  навигацийн дүрмээр хаядаг, Android WebView-д таталт хүлээн авагч байхгүй — иргэн гарын үсэг зурсан
  баримтаа апп дотроос хадгалж чаддаггүй, алдаа ч гардаггүй байсан. `fs.saveAs` iOS, Android дээр
  хэрэгжсэн боловч вэб талд нэг ч дуудагчгүй байв. macOS ба Android-ийн webview өөрийн файл
  сонгогчгүй тул «Файл сонгох» дарахад юу ч болдоггүй байсан.
- **Зан төлөв:** хүн хадгалах цонхыг хаавал (`Cancelled`) алдаа биш. 15 MB-аас их файл (гүүрийн
  хязгаар; гарын үсгийн PDF 25 MB хүртэл байж болно), эсвэл бүрхүүл бичиж чадаагүй бол `saveBlob`
  reject хийж, дуудагч өөрийн алдааны төлөвөө үзүүлнэ — холбоос руу буцахгүй, учир нь тэр нь апп
  дотор чимээгүй хаягдана. Файл сонгогч зөвхөн гол frame-д өөрийн origin байх үед нээгдэнэ
  (`WorkAreaPolicy.acceptsFileChooser`, Swift ба Kotlin дээр ижил тесттэй); навигацийн allowlist
  өөрчлөгдөөгүй. Гэрээний хувилбар 1.6 хэвээр: шинэ method, capability алга — macOS байгаа
  method-ыг хэрэгжүүлсэн, §5-д 15 MB ба `Cancelled`-ийг бичсэн.
- **Хаана:** `frontend/src/shell/save-blob.ts` (`shared/`-аас зөөсөн: `shared` нь `shell`-ийг
  импортолж болохгүй), `frontend/src/features/integrations/drive-files-dialog.tsx` (өөрийн хуулбарыг
  хассан), дуудагчдын `await`; `native-apps/desktop/macos/Features/Platform/PlatformView.swift`,
  `native-apps/shared/GeregeShellKit` (`ShellManifest.macOS`, `WorkAreaPolicy`);
  `native-apps/mobile/android/…/ui/PlatformScreen.kt`, `DocumentTools.kt`, `shell/WorkAreaPolicy.kt`;
  [SHELL_CONTRACT §5, §8.9, §9](docs/SHELL_CONTRACT.md), [MACOS.md](docs/native/MACOS.md),
  [ANDROID.md](docs/native/ANDROID.md).
- **Хэрхэн шалгасан:** `frontend/tests/save-blob.test.ts` (хөтөч, `fs.save`-гүй бүрхүүл, гүүрээр
  хадгалах, цуцлах, алдаа, 15 MB) — CI дээр гүйнэ. `swift test` (GeregeShellKit, 25 тест) ба macOS
  эх кодын төрөл шалгалт (`swiftc -typecheck`, SDK 15.2 ба 26) локалд ногоон.
  `node scripts/check-shell-contract.mjs`, `gen-shell.mjs` (үүсгэгдсэн файл өөрчлөгдөөгүй),
  `check-native-tests.mjs`, `check-doc-links.mjs` ногоон. Kotlin (`WorkAreaPolicyTest`,
  `AcceptedMimeTypesTest`) ба vitest зөвхөн CI дээр. Төхөөрөмж дээр гараар туршаагүй.
- **Үлдсэн:** микрофон (`/work`-ийн дуут даалгавар, `getUserMedia`) ба вэбийн камер (QR скан) апп
  дотор ажиллахгүй хэвээр — гурван платформд шинэ зөвшөөрөл, macOS-д sandbox entitlement, store-ийн
  нууцлалын мэдүүлэг шаардах тул тусдаа өөрчлөлт. 15 MB-аас том файлыг апп дотор хадгалах зам алга.
  Windows өөрчлөгдөөгүй (WebView2 өөрийн таталт, файл сонгогчтой). `document.scan`-ийг вэб талд
  дуудах функц одоогоор алга.

### Security — Production орчинд `SEED_DEMO_DATA` үл хэрэгсэгдэнэ (2026-11-12)

- **Юу:** прод-д туг үл хэрэгсэгдэж, ERROR лог бичнэ. `config.SeedingEnabled()` production орчинд
  `SEED_DEMO_DATA` = `true`/`1`/`yes` байсан ч `false` буцаана — demo бүртгэл үүсэхгүй, backend хэвийн
  асна. Асах үед нэг удаа `ERROR` мөр гарна (`SEED_DEMO_DATA refused in production; the demo account
  is not created`) — `MockEnabled`-ийн загвараар. `.env.example` тугийг `false`-оор өгдөг болов.
  `docker-compose.yml` (локал хөгжүүлэлт) өмнөх шигээ өөрөө асаана.
- **Яагаад:** seeder нь `admin@example.com`-ыг энэ репод бичигдсэн нууц үгтэй үүсгэж, хоёр demo
  байгууллагын админ ба үүсгэн байгуулагч (root) болгодог — boot бүрд. Цорын ганц хамгаалалт нь
  opt-in байсан бөгөөд `.env.example` тугийг асаалттай тараадаг байсан тул түүнээс хуулсан production
  `.env` мэдэгдэж буй нэвтрэлттэй асах байв. Хаалттай горимд зөвхөн анхааруулга бичигддэг байсан.
- **Зан үйл өөрчлөгдсөн:** production суулгацын `.env`-д `SEED_DEMO_DATA=true` үлдсэн бол шинэчлэлтийн
  дараа backend асна, гэхдээ туг үл хэрэгсэгдэж demo бүртгэл үүсэхгүй, лог-д дээрх `ERROR` мөр гарна.
  Засах: мөрийг хасах эсвэл `false` болгох. Өмнө нь үүссэн demo бүртгэл өөрөө устахгүй — production
  дээр байвал нууц үгийг нь солих эсвэл бүртгэлийг хаах хэрэгтэй. `.env.example`-ээс хуулсан локал
  `.env`-тэй `docker compose up` одоо demo бүртгэл үүсгэхгүй (compose тэр файлыг уншдаг); хэрэгтэй бол
  локал `.env`-дээ `SEED_DEMO_DATA=true` тавина.
- **Хаана:** [`mock.go`](backend/internal/platform/config/mock.go) (`SeedingEnabled` — тугийг уншдаг
  ганц газар), [`production.go`](backend/internal/platform/config/production.go)
  (`reportRefusedDemoSeeding`), [`.env.example`](.env.example). Migration байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** PR-ийн CI. Тестүүд `TestProductionStartsWithoutTheDemoAccountItAskedFor`
  (production-д `true`/`1`/`YES` үед асна, `ERROR` бичнэ, seed хийхгүй) ба
  `TestTheDemoAccountIsSeededOnlyOutsideProduction` (development/test-д туг асаалттай үед л seed).
- **Үлдсэн:** байхгүй. [`OPERATIONS.md`](docs/OPERATIONS.md) «Production орчны асахгүй тохиргоонууд»
  хэсгийг `2026-11-12-knowledge-pack-in-ci.md` фрагментын өөрчлөлттэй хамт зассан.

### Fixed — «Work»-ийн жагсаалт, Telegram webhook алдаагаа залгихаа больсон; хуваарь, суваг, хуудас, түлхүүрийн анхны тестүүд (2026-11-12)

- **Юу:**
  - Хуудас, API түлхүүр, хуваарь, сувгийн жагсаалтын дөрвөн гар `rows.Next()` гогцоо `pgx.CollectRows`
    болсон. Амжилттай хариу өөрчлөгдөөгүй (хоосон үед `"items":[]` хэвээр).
  - Telegram webhook (`POST /api/v1/channels/telegram/webhook`, нийтийн): холбох үеийн сангийн алдааг
    хүнд «код буруу» гэж хэлээд 200 хариулдаг, холбогдсон чатыг хайх болон ажил үүсгэх үеийн алдааг
    чимээгүй 200 хариулдаг байв. Одоо гурвуулаа шалтгаанаа логлоод **500** хариулна
    (`failed to pair the channel` · `failed to read the channel` · `failed to keep the task`) —
    Telegram 2xx-ээс бусад хариуг дахин хүргэдэг тул мессеж алдагдахгүй. Уншигдахгүй update, текстгүй
    мессеж, ажил болж чадахгүй текст зориуд 200 хэвээр (дахин хүргэсэн ч ижил).
  - `telegramSay`: илгээж чадаагүй бол (сүлжээ, 200-аас өөр хариу) Warn түвшинд логлоно, webhook-ийг
    унагахгүй. HTTP клиентийн алдаа хаягаа иш татдаг, хаяг нь ботын токеныг агуулдаг тул зөвхөн
    шалтгааныг нь логлоно. Тайлбар нь «Telegram-ыг хүлээхгүй» гэж худал хэлдэг байсныг зассан
    (5 секунд хүртэл хүлээнэ).
  - `nextRun`: сар бүрийн хуваарь 31-нд ажилласны дараа `AddDate(0, 1, 0)`-оор «2-р сарын 31» буюу
    3-р сарын 3 болж, 2-р сарыг алгасдаг байв. Одоо дараа сарын мөн өдөр, тийм өдөр байхгүй бол
    сүүлийн өдөр.
  - Холбох код: хүн дахин код авахад мөрийн `created_at` шинэчлэгддэггүй байсан тул анх код авснаас
    хойш нэг хоног өнгөрсөн бол шинэ код тэр дороо «хугацаа дууссан» болдог байв. Одоо код бүр өөрийн
    нэг хоногтой.
- **Яагаад:** Эдгээр нь модны бусад хэсгийн мөрддөг жишгээс доогуур, тестгүй хамгийн шинэ код байсан
  (backend-ийн шинжилгээний R7). Дундаас нь тасарсан урсгал богино жагсаалт мэт харагддаг, залгисан
  алдаа хэрэглэгчийг буруутгадаг эсвэл мессежийг чимээгүй гээдэг.
- **Хаана:** [`channels.go`](backend/internal/workspace/person/channels.go),
  [`work_tools.go`](backend/internal/workspace/person/work_tools.go),
  [`schedules.go`](backend/internal/workspace/person/schedules.go) (`nextRun` ба жагсаалт л;
  давталтыг эхлүүлдэг код хөндөгдөөгүй). Миграц, шинэ хамааралгүй.
- **Хэрхэн шалгасан:** Сангүй ажилладаг тестүүд — `schedules_test.go` (`nextRun`-ийн хүснэгт: өдөр, сар,
  жил, өндөр жилийн зааг, бүсийн өдөр, цаг шилжих Нью-Йорк, 31-ний сар бүр; `validSchedule`),
  `work_public_test.go` (багцын жинхэнэ route хүснэгтээр: `/api/v1/me/` доорх бүх зам сессгүйд 401,
  хоёр нийтийн зам өөрөө хариулдаг; webhook-ийн нууц буруу/дутуу/илүү/өөр газар бол 404; уншигдахгүй
  update 200; сан унасан үед 500 бөгөөд логт нууц, токен, чат, текст ороогүй), `channels_test.go`
  (бот хариулаагүй нь токенгүйгээр логлогддог). Сантай тестүүд (зөвхөн CI) — `channels_db_test.go`,
  `schedules_db_test.go`, `work_tools_db_test.go`. `gofmt -l`, `go vet ./...`, linux/amd64 build,
  `CGO_ENABLED=0 go test ./...`.
- **Үлдсэн:** `runDueSchedules` `Begin`/асуулга/`Commit`-ийн алдаанд чимээгүй буцдаг хэвээр (давталтын
  код зэрэгцээ өөр ажилд байгаа). Сар бүрийн хуваарь анхны өдрөө хадгалдаггүй тул 31 → 28 болсны
  дараа 28-ндаа үлдэнэ; засахад багана хэрэгтэй. `telegramSay` синхрон хэвээр. `person.Store`-ыг
  хуваагаагүй.

### Security — App-ийн route бүр хэн дуудаж болохоо хэлдэг болов; хэлээгүйг платформ нэрлэнэ (2026-11-12)

- **Юу:** `pkg/nexus`-д route-ийн зарлалт нэмэгдэв. Route нь gate-ийн ард эрхтэй
  (`RoutePermissionPrefix` эсвэл route дээрх `nexus.RequirePermission`), эсвэл gate-ийн ард
  `nexus.MembersOnly()` (аппыг суулгасан байгууллагын гишүүн бүр), эсвэл gate-гүй `nexus.Public()`
  (session-гүй, зориуд) байж хэн дуудаж болохоо хэлнэ; `RegisterPersonRoutes`-ийн person gate
  өөрөө зарлалт. Юу ч хэлээгүй route-ыг платформ эхлэхдээ апп бүрээр нэг `WARN` мөрөөр нэрлэнэ
  (`a module's routes do not say who may call them`, `app_id`, `count`, `routes`), шинэ
  `nexustest.RequireDeclaredRoutes(t, m)` тийм route бүрд аппын тестийг унагана.
- **Яагаад:** `RegisterRoutes` үндсэн router-ыг авдаг тул gate-ийг мартсан route session-гүй
  хариулна, gate-ийн ард эрхгүй үлдсэн route-ыг байгууллагын гишүүн бүр дуудна — аль нь ч build,
  тест унагадаггүй байв. Цөмийн route-уудыг `route_policy_test.go` барьдаг; distribution-д тийм
  шалгалт байгаагүй (backend шинжилгээ R11).
- **App зохиогч / distribution юу хийх вэ:** **ажиллуулахын тулд юу ч хийх шаардлагагүй.** Экспортын
  signature өөрчлөгдөөгүй, route бүр өмнөх шигээ хариулна (өчигдөр 200 өгдөг байсан route өнөөдөр
  403 өгөхгүй), хуучин хэв маяг (`AccessPolicy`-ийн угтвар, route дээрх `RequirePermission`)
  өөрчлөлтгүйгээр зарлалт гэж уншигдана. Шинэчилсний дараа эхлэлийн логт дээрх `WARN` гарвал
  нэрлэгдсэн route бүрд `nexus.RequirePermission`, `nexus.MembersOnly()` эсвэл `nexus.Public()`-ийн
  тохирохыг нэмнэ, CI-даа `nexustest.RequireDeclaredRoutes`-ийг дуудна. Handler дотроо эрхээ
  шалгадаг route `nexus.MembersOnly()`-оор тэмдэглэгдэнэ; өөрийн бичсэн middleware зарлалт болохгүй.
- **Зан төлөв:** зарлалтыг middleware-ийн буцаасан handler-аас уншина (`nexus.RouteAccessOf`) —
  chi route бүртгэхдээ хийдэг дуудлагыг л давтана, хүсэлт явуулахгүй, app-ийн handler ажиллахгүй.
  `nexus.MembersOnly()` нь gate нэвтрүүлээгүй хүсэлтэд 401 өгнө (шинэ API, gate-ийн гадна мартагдсан
  ч нээгдэхгүй). `RequirePermission`-ий хариу өөрчлөгдөөгүй. Хуудас (`/r/…`) ба консолын route
  шалгагдахгүй — тэдгээрийн mount-ыг платформ өөрөө хаадаг.
- **Хаана:** [`routeaccess.go`](backend/pkg/nexus/routeaccess.go) (`Public`, `MembersOnly`,
  `RouteAccess`, `RouteAccessOf`, `Gap`, `GateHandler`, `GateWorkspace`, `GatePerson`),
  [`permission.go`](backend/pkg/nexus/permission.go),
  [`nexustest/http.go`](backend/pkg/nexustest/http.go),
  [`appinstall/gate.go`](backend/internal/workspace/appinstall/gate.go) (хоёр gate тэмдэглэгдэв),
  [`server/app/route_access.go`](backend/internal/server/app/route_access.go),
  [`server/app/routes.go`](backend/internal/server/app/routes.go);
  [`api.txt`](backend/pkg/nexus/testdata/api.txt) шинэчлэгдсэн (зөвхөн нэмэлт);
  [App бичих](docs/MODULES.md#route-бүр-хэн-дуудаж-болохоо-хэлнэ). Migration байхгүй, хувилбар
  ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` (DB шаарддаг тестүүд алгасагдсан), өөрчлөгдөөгүй
  `backend/testdata/canary` шинэ SDK-тэй тестээ давсан. Шинэ тестүүд:
  `TestARouteSaysWhoMayCallItOrIsNamed`, `TestReadingADeclarationServesNothing`,
  `TestTheMarkersServeWhatTheyDeclare`, `TestADeclaredPermissionIsEnforcedBeforeTheHandler`
  (`pkg/nexus`); `TestTheKitNamesARouteThatDoesNotSayWhoMayCallIt` ба хоёр хамтрагч
  (`pkg/nexustest`); `TestTheRoutesAModuleLeavesUndeclaredAreNamed`,
  `TestAPermissionPrefixDeclaresEveryRouteBehindTheGate`,
  `TestStartUpNamesUndeclaredRoutesAndStillMountsThem` (`internal/server/app`, DB-гүй).
  `TestADeclaredPermissionIsEnforcedInFrontOfTheHandler` (бодит session, DB шаардана) локалд
  ажиллаагүй — CI-д ажиллана.
- **Үлдсэн:** хэлээгүй route-ыг татгалзах (mount хийхгүй байх) нь одоо ажиллаж буй аппыг эвдэх
  өөрчлөлт тул хийгээгүй — одоогоор зөвхөн сануулга ба аппын тест.
  `pkg/appsdk/modulehost` өөрийн gate-ийг тэмдэглээгүй, эхлэлийн сануулга гаргахгүй.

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
- **Хаана:** [`me.go`](backend/internal/workspace/auth/me.go) (хариу нь `map`-ийн оронд `meResponse`
  struct), [`accessmode.go`](backend/internal/workspace/auth/accessmode.go) (`readOnlyRefusal`,
  `noticeKindMaintenance`), [`error.ts`](frontends/classic/src/shared/api/error.ts),
  [`access.ts`](frontends/classic/src/shell/access.ts). `frontend/src/shell/layout.tsx` өөрчлөгдөөгүй.
- **Гэрээний тест:** хоёр талын уншдаг НЭГ fixture —
  [`testdata/me.json`](backend/internal/workspace/auth/testdata/me.json),
  [`testdata/maintenance_refusal.json`](backend/internal/workspace/auth/testdata/maintenance_refusal.json).
  Backend: [`me_contract_test.go`](backend/internal/workspace/auth/me_contract_test.go) жинхэнэ
  struct-ийг marshal хийж fixture-тэй яг тэнцүүг шалгана (DB-гүй);
  [`me_contract_db_test.go`](backend/internal/workspace/auth/me_contract_db_test.go) засварын горим
  асаалттай, зарлалтай үед жинхэнэ `HandleMe` ба `RefuseIfReadOnly`-ийн гаралт fixture-ийн хэлбэртэй
  (түлхүүр, төрөл), kind нь fixture-ийнхтэй ижил болохыг шалгана. Frontend:
  [`me-contract.test.tsx`](frontends/classic/tests/me-contract.test.tsx) тэр fixture-ээр бүрхүүлийг зурж гурван
  мөр гарч, засварынх нь хар мөр болохыг, мөн `Identity`-ийн талбарууд fixture-ийн түлхүүртэй яг
  таарахыг шалгана; [`describe-error.test.ts`](frontends/classic/tests/describe-error.test.ts) 503-ын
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

### Changed — Мэдлэгийн багцыг CI дахин үүсгэж artifact болгон өгнө (2026-11-12)

- **Юу:** `ci.yml`-д «Knowledge pack» (`knowledge-pack`) job нэмэгдэв. PR бүрд `backend/`-д
  `go run ./cmd/knowledge-pack` ажиллуулж, гарсан `pack.json` commit хийгдсэнээс зөрвөл түүнийг
  `knowledge-pack` нэртэй artifact болгон (3 хоног) хадгалж, татах командыг run-ийн summary-д бичнэ:
  `gh run download <run-id> -n knowledge-pack -D backend/internal/workspace/ai/knowledge`. Зөрөөгүй бол
  юу ч хадгалахгүй. Job хоёр тохиолдолд ногоон — хуучирсан багцыг барих шалгуур нь хэвээр
  `TestThePackIsTheCheckoutsKnowledge`; энэ job бол засах арга, хоёр дахь хаалт биш. Тестийн
  хэсгүүдээс хамааралгүй (`needs` байхгүй) тул тест улаан үед ч ажиллана; `main`-ийн push дээр
  ажиллахгүй.
- **Яагаад:** багцыг үүсгэх команд хөгжүүлэгчийн машин дээр ажиллах ёстой байсан; локалд юу ч
  ажиллуулдаггүй орчноос баримт зассан PR багцаа шинэчлэх замгүй болсон. CI өөрөө commit хийдэггүй:
  `GITHUB_TOKEN`-оор хийсэн push workflow эхлүүлдэггүй тул PR-ийн head шалгагдаагүй үлдэнэ, мөн
  workflow-ууд зориуд `contents: read` эрхтэй.
- **Хамт зассан баримт:** [`OPERATIONS.md`](docs/OPERATIONS.md) «Production орчны асахгүй
  тохиргоонууд» хэсэг `SEED_DEMO_DATA`-г «асахгүй» жагсаалтад тоолсон хэвээр байв. Одоо бодит зан
  үйлийг хэлнэ: production-д туг үл хэрэгсэгдэж, demo бүртгэл үүсэхгүй, нэг `ERROR` мөр гарна,
  backend асна (`config.SeedingEnabled`, `reportRefusedDemoSeeding`).
- **Хаана:** [`ci.yml`](.github/workflows/ci.yml) (`knowledge-pack` job),
  [`DEVELOPMENT.md`](DEVELOPMENT.md) («Мэдлэгийн багц»), [`docs/systems/AI.md`](docs/systems/AI.md),
  [`docs/OPERATIONS.md`](docs/OPERATIONS.md). Код, migration өөрчлөгдөөгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** PR-ийн CI — энэ өөрчлөлт өөрөө баримт зассан тул job анхны гүйлтдээ artifact
  гаргах ёстой.
- **Үлдсэн:** энэ commit-ийн дараах `pack.json` хуучирсан; job-ын artifact-аас татаж commit хийнэ.

### Security — Impersonation: оператор хүний өөрийн бүртгэлд юу ч өөрчилж чадахгүй (2026-11-12)

- **Юу:** оператор хэн нэгний өмнөөс орсон (impersonation) session `/api/v1/me/*` ба
  `/api/v1/person/apps/*` модонд зөвхөн уншина (`GET`, `HEAD`). Бусад бүх method `403`
  `not available while an operator is acting as this person` — `RefuseImpersonated`-ийн бусад газар
  өгдөг хариутай яг ижил. Үүнээс гадна бүртгэлээ устгахаар товлох (`POST /api/v1/me/deletion`) ба
  үүсгэн байгуулсан байгууллагаа устгахаар товлох (`POST /api/v1/me/organisations/{id}/deletion`)
  одоо сүүлийн 10 минутад хийсэн нэвтрэлт шаардана (`nexus.RequireFreshSignIn`).
- **Яагаад:** `/api/v1/me` мод зөвхөн session middleware-ийн ард байсан, `/person/apps`-ийн
  өөрчлөлтүүд ч мөн. 30 минутын цонхонд оператор тухайн хүний бүртгэлийг болон түүний үүсгэн
  байгуулсан байгууллагыг устгахаар товлох, мэдэгдлийн суваг холбох, хувийн API түлхүүр ба connector
  нэмэх, хүний апп суулгах боломжтой байв — суваг, түлхүүр хоёр нь цонхноос урт насална. Энэ нь
  `auth.RefuseImpersonated`-ийн тайлбарт бичсэн дүрэмтэй зөрчилдөж байсан; модулийн route-ууд
  (`appinstall/gate.go`) үүнийг аль хэдийн хийдэг байсан. Устгалыг хуучин cookie-гоор товлож болдог
  байсан нь тусдаа цоорхой.
- **Зан үйл өөрчлөгдсөн:**
  - Impersonation дор «Ажил» (task, төсөл, хуудас, skill, хуваарь), мэдэгдлийг уншсан болгох,
    имэйлийн мэдэгдэл хаах, нэгдэх хүсэлт илгээх, RP хүсэлт зэрэг `/me` доторх бүх бичилт `403`
    болно. Унших нь хэвээр.
  - Устгалыг товлоход session 10 минутаас хуучин бол `403 fresh_sign_in_required` ирж, shell дахин
    нэвтрэх хуудсыг (passkey эсвэл e-ID) нээгээд хүсэлтийг давтана. Буцаах
    (`DELETE …/deletion`) нь хамгаалах үйлдэл тул шаардахгүй. Passkey ч, e-ID ч үгүй бүртгэл гараад
    дахин нэвтэрсний дараах 10 минутад товлоно.
- **Хаана:** шинэ `auth.RefuseImpersonatedWrites`
  ([`middleware.go`](backend/internal/workspace/auth/middleware.go)) — route бүрд биш, бүлэг дээр:
  `/api/v1/me`-д composition root-ийн `personGate`
  ([`server.go`](backend/internal/server/server.go); person feature өөр workspace feature импортлохгүй
  тул тэнд нийлнэ), `/person/apps`-д [`routes.go`](backend/internal/workspace/appinstall/routes.go)-ийн
  бүлэг. Step-up: [`handlers.go`](backend/internal/workspace/person/handlers.go). Баримт:
  [`IDENTITY.md`](docs/IDENTITY.md) «Impersonation». Migration байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` (DB шаарддаг тестүүд локалд алгасагдсан). DB-гүй шинэ тестүүд:
  `TestRefuseImpersonatedWritesRefusesEverythingButReads`,
  `TestThePersonsTreeRefusesEveryWriteToAnImpersonatedSession` (person-ийн route хүснэгтийг алхаж
  бичилт бүрийг асууна), `TestPersonAppWritesRefuseAnImpersonatedSession`;
  [`route_chains.txt`](backend/internal/server/app/testdata/route_chains.txt) дахин бичигдсэн
  (`/person/apps`-ийн 7 мөр). DB-тэй `TestAnImpersonatedSessionIsRefusedWhatChangesThePerson` одоо
  жинхэнэ router-ийн route хүснэгтийг алхаж хоёр модны бичилт бүрийг шалгадаг — тэр модонд бүлгээс
  гадуур нэмсэн бичилт түүн дээр унана; үүнийг зөвхөн CI баталгаажуулна.
- **Үлдсэн:** package апп-ийн proxy (`/api/v1/apps/{slug}/*`) энэ засварын хүрээнд ороогүй.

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
- **Хаана:** [`mock.go`](backend/internal/platform/config/mock.go) — `IsProduction()` хэвээр ганц
  шийдвэрийн цэг, хэрэглэгч талд шинэ шалгалт нэмээгүй; [`production.go`](backend/internal/platform/config/production.go)
  (`reportUnrecognisedEnvironment`). Нэрлэсэн орчин: [`ci.yml`](.github/workflows/ci.yml),
  [`release.yml`](.github/workflows/release.yml), [`downstream.yml`](.github/workflows/downstream.yml),
  [`distribution-ci.yml`](.github/workflows/distribution-ci.yml) (`ENVIRONMENT: test`),
  [`makefile`](makefile) (`dev-backend`, `seed` → `development`; `test` → `test`),
  [`dev-packages.sh`](scripts/dev-packages.sh). Баримт: [`.env.example`](.env.example),
  [`OPERATIONS.md`](docs/OPERATIONS.md) «ENVIRONMENT хувьсагч», [`README.md`](README.md),
  [`DEVELOPMENT.md`](DEVELOPMENT.md), [`SECURITY.md`](SECURITY.md). Migration байхгүй, хувилбар ахиагүй.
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

### Fixed — Нэг panic платформын үечилсэн ажлыг бүрмөсөн, чимээгүй зогсоодог байсан (2026-11-12)

- **Юу:** үечилсэн ажил бүр шинэ `async.Every` / `async.EveryFunc`-ээр явдаг болов. Ажиллагаа бүр
  тус тусдаа recover-тэй: panic нь stack-тайгаа нэг лог мөр болж, тоологдоод, ажил дараагийн
  ээлжиндээ дахин ажиллана. Context цуцлагдмагц дараагийн tick-ийг хүлээлгүй зогсоно, нэг ажил
  өөртэйгөө давхцахгүй, унтрах үеийн `async.Wait` түүнийг хүлээнэ.
- **Яагаад:** давталтууд `async.Go` дотор гараар бичсэн ticker байсан бөгөөд `async.Go`-ийн recover
  бүх давталтыг нэг дор ороодог. Тиймээс нэг ээлжийн panic нэг лог мөр үлдээгээд тэр ажлыг
  процесс дахин асах хүртэл зогсоодог байв — session цэвэрлэгээ, гарын үсгийн stamp-ийн давталт,
  байгууллага устгах sweep, хэрэглээний тооцоо, тохиргооны refresh. «Энэ ажил ажиллахгүй байна»
  гэдгийг хэлэх хэмжүүр ч байгаагүй.
- **Шилжүүлсэн ажлууд (21 давталт, 23 ажил):** `platform-settings-refresh`,
  `feature-flags-refresh`, `platform-credentials-refresh` (нэг `reloader`), `core-release-watch`,
  `report-scheduler`, `esign-housekeeping` (stamp-ийн давталттай нь), `eid-state-housekeeping`,
  `session-housekeeping`, `notification-mail`, `work-schedules`, `integration-housekeeping`,
  `oauth2-janitor`, `ai-memory`, `catalog-sync`, `default-apps-sweep`,
  `email-verification-housekeeping`, `notification-push`, `impersonation-sweep`,
  `identity-binding-sweep`, `dwh-load`, `control-plane-deletion-sweep`, `usage-metering`,
  `control-plane-session-housekeeping`. Интервал, context, хийх ажил, лог мөрүүд хэвээр; эхлээд
  ажиллаад дараа нь хүлээх эсэх (`RunFirst`), минутын эхэнд тааруулах (`Aligned`, тайлангийн
  хуваарь), ээлж бүрд хүлээх хугацааг дахин асуух (`EveryFunc`: каталогийн sync-ийн тохиргоо,
  тооцооны шөнийн 01:10) нь өмнөх шигээ.
- **Цагийн жижиг зөрүү:** `core-release-watch`, `dwh-load` өмнө нь ажил дууссанаас хойш интервал
  хүлээдэг байсан, одоо бусадтай адил тогтмол хэмнэлтэй (үе нь ажлын үргэлжлэх хугацаагаар
  богиносно). `catalog-sync` интервалын тохиргоог tick дээр биш, sync дууссаны дараа уншина.
  `ai-memory`, `integration-housekeeping`-ийн ticker эхний ажиллагааны өмнөөс тоологдоно.
- **Хэмжүүр:** `periodic_job_runs_total{job,result}` (`ok|error|panic`) ба
  `periodic_job_last_success_timestamp_seconds{job}` (процесс асснаас хойш амжилтгүй бол `0`).
  Тоолуур нь `async` дотор, `telemetry` scrape хийх үед уншина — `telemetry` аль хэдийн `async`-аас
  хамаардаг тул эсрэгээр импортлох боломжгүй. Алдаагаа өөрөө лог бичээд буцаадаггүй sweep-үүд
  `error`-оор тоологдохгүй: тэдгээрт `ok` нь «panic-гүй дууссан».
- **Хөндөөгүй:** `modulejobs` (ажиллагаа бүр аль хэдийн recover, timeout, `module_job_runs_total`,
  `operator.module_jobs`-тэй), `dbguard.ProbeUntilEnabled` (ажил биш — guard асмагц дуусдаг давталт),
  `memo`-гийн sweep ба rate limiter-ийн цэвэрлэгээ (context-гүй `async.Daemon`, instance бүрд нэг;
  `Every` нь унтрах үед хүлээгддэг), `cmd/package-runner`-ийн үндсэн давталт (panic процессыг
  чанга унагаж, supervisor дахин асаана).
- **Хаана:** [`every.go`](backend/internal/platform/async/every.go),
  [`collectors.go`](backend/internal/platform/telemetry/collectors.go); бүтцийн тест
  [`goroutines_test.go`](backend/internal/goroutines_test.go) — `internal/platform/async`-аас
  гадуурх тестийн бус кодод `time.NewTicker`/`time.Tick` байвал унана (зөвшөөрөгдсөн гурав
  шалтгаантайгаа жагсаалтад). Баримт: [Ажиллагаа — Хэмжүүр](docs/OPERATIONS.md#хэмжүүр).
  Migration байхгүй, шинэ хамаарал байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l .`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` (DB шаарддаг тестүүд алгасагдсан),
  `go test -count=20 ./internal/platform/async/` ба `-race`. Туслахын тестүүд `testing/synctest`-ийн
  хуурамч цаг дээр: panic хийсэн ээлжийн дараа ажил үргэлжилнэ, цуцлахад tick хүлээлгүй зогсож drain
  буцна, давхцахгүй, `RunFirst`/`Aligned`/`EveryFunc`-ийн цаг, тоолуур ба сүүлийн амжилт хөдөлнө;
  `telemetry`-д хоёр хэмжүүрийн нэр, төрөл, label ба утга.
- **Үлдсэн:** хэмжүүр дээр дохио (alert) нэмээгүй — ажил бүрийн интервал өөр тул босгыг ажил
  тус бүрээр тавих хэрэгтэй. `golangci-lint`/`staticcheck` локалд байхгүй, CI дээр шалгагдана.

### Changed — дээд мөр ба бүртгэлийн цэс: contract.mn-ий загвараар, утас компьютер хоёуланд (2026-11-12)

- **Дээд мөр:** лого (дарвал зүүн цэс нээгдэнэ), платформын нэр, доор нь ажлын орчны нэр; баруун талд хонх
  (уншаагүй мэдэгдлийн тоотой) ба бүртгэлийн товч тус тусдаа, цэнхэр дээр тунгалаг дөрвөлжин (`shell/phone-frame.tsx`).
- **Гарах** зөвхөн бүртгэлийн цэсэнд: зүүн цэс болон «Аюулгүй байдал»-аас хасагдав.
- Тохиргооны дэлгэцийн гарчиг цэсний нэртэйгээ ижил («Аюулгүй байдал», «Дүр ба эрх»).
- **Табууд** (бүх газар): цайвар мөрөн дотор дөрвөлжин товч; сонгосон нь нэртэйгээ, бусад нь зөвхөн дүрс тэмдэгтэй
  (нэр нь tooltip, уншигчид хэвээр; «Харилцаа»-ын уншаагүйн тоо буланд). `src/app/tabs.css`, `shared/messages-shell.tsx`.
- **Утасны «Тохиргоо»:** «Хуулийн мэдээлэл / Ерөнхий» хураангуй дэлгэц хасагдаж, Easy самбарын тохиргоо шиг тохиргооны
  дэлгэцүүд дээд талдаа дүрс-товчны эгнээтэй болов (`shell/workspace-phone.tsx`); `/settings/general` утсан дээр ч профайлыг харуулна.
- Хувийн профайлын картын зураг дөрвөлжин; нарийн дэлгэцэд бөглөсөн хувийн мөр нэрийн доор тусдаа мөрөнд.
- Утсан дээр хувь хүний «Самбар», «Профайл» жинхэнэ дэлгэцээ харуулна: тусдаа «Сайн байна уу» утасны нүүр хасагдав.
- Хувь хүний ажлын орчин «Миний гэр» биш «Хувь хүн» гэж нэрлэгдэнэ.
- **Бүртгэлийн цэс** contract.mn-ийнх шиг (утас, компьютер): нэр, имэйл; «Ажлын орчин» карт — хувь хүнийх «Хувийн / Хувь хүн»
  (дарвал popup); «Тохиргоо»; «Тусламж ↗» (BRAND_DOCS_URL байвал); «Хэл», «Загвар» (хэл бүртгэлд хадгалагдана); «Ажлын орчин» карттай ижил хэлбэрийн улаан «Гарах».
- Толгойн бичиг: хувь хүнд платформын нэр, доор нь «Хувь хүн · үүрэг»; байгууллагад байгууллагын нэр, доор нь үүрэг ба бусад.
- Бүртгэлийн цэсний «Тохиргоо» профайл дээр буух (хувь хүн — «Профайл», байгууллага — байгууллагын «Профайл»).
- Толгойд Nexus-ийн логоны оронд ажлын орчны үсэг (хувь хүнийх — өөрийн нэрийн, байгууллагынх — байгууллагын).
- **Ажлын орчин солих** нь дэлгэцийн голд гарах popup (доороос гарах sheet биш), утас компьютер хоёуланд
  (`shell/workspace-dialog.tsx`).
- **Компьютер:** дээд мөр ба хажуугийн самбарын толгой брэндийн өнгөтэй (утасных шиг), товчнууд тунгалаг
  (`src/app/shell-head.css`; «Харагдах байдал»-аар өөр загвар сонгосон бол тэр нь хүчинтэй). Таблетын доод «Нүүр» мөр хасагдав. Лого цагаан дугуй дэвсгэртэй; хайлт дөрвөлжин дүрс-товч (дарвал эсвэл ⌘K-ээр нээгдэнэ);
  хөгжүүлэлтийн «Edge харагдац» товч хасагдав.
- **Компьютер (бусад):** хажуугийн самбарын толгойд сэлгэгч биш — лого, платформын нэр, доор нь ажлын орчин ба үүрэг.
  Rail-ийн тэмдэг, нарийн дэлгэцийн сэлгэгч хасагдав. Баруун дээд буланд «Ажил», хонх дөрвөлжин товч, бүртгэлийн товч хуучнаараа (зураг, бүтэн нэр, үүрэг);
  профайлын цэсэнд «Ажлын орчин» карт (дарвал popup).
- Шалгасан: vitest 562/562, утасны өргөнд (420px) хөтөч дээр.

## [1.145.0] - 2026-11-12

### Fixed — Хяналтгүй goroutine-ууд: гарын үсгийн эхний stamp процессыг унагаж болох байсан (2026-11-12)

- **Юу:** `async.Go`-г (recover + унтрах үеийн хүлээлт) тойрсон дөрвөн goroutine түүгээр явдаг болов:
  гарын үсгийн ёслолын эхний stamp оролдлого (`esign-first-stamp`), гарын үсэгтэй баримтыг e-ID-д
  бүртгэх (`eidsign-register`), цөмийн шинэ хувилбар ажиглагч (`core-release-watch`), «Ажил»-ын
  хуваарийн давталт (`work-schedules`). `pades.Complete` одоо `Prepare`-тэй ижил `boundedPDFWork`
  дотор ажиллана: PDF сангийн panic тухайн оролдлогын алдаа болж буцна.
- **Яагаад:** эхний stamp HTTP recoverer-ийн гадна, нүцгэн `go` дотор ажилладаг байсан тул
  `pades.Complete` доторх panic бүх процессыг унагах байв (багц өөрөө үүнийг `pdf.go`-д тэмдэглэсэн
  боловч зөвхөн `Prepare`-ийг хамгаалсан). Дөрвөөс аль нь ч унтрах үед хүлээгддэггүй байсан тул
  pool нь явж буй stamp-ийн доороос хаагдаж болох байв. Дүрэм зөвхөн тохиролцоо байсан, шалгадаг
  тест байгаагүй.
- **Зан төлөв:** panic → `ErrStampUnavailable` биш энгийн алдаа, тэгэхээр ёслол `failed`
  (`stamp_state_lost`) болж хаагдана — ижил төлөвийг ижил panic руу 24 цагийн турш дахин оруулахгүй.
  Хугацаа дуусах (дуудагчийн 25 с, эсвэл дуудагч хугацаагүй бол шинэ 1 минутын хязгаар) →
  `ErrStampUnavailable`, өмнөх шигээ дахин оролдоно; бэлтгэсэн төлөв хэвээр. Ёслолын төлөвийн машин
  өөрчлөгдөөгүй.
- **Хаана:** [`stamping.go`](backend/internal/workspace/signing/stamping.go),
  [`pades.go`](backend/internal/platform/eid/sign/pades.go),
  [`eidsign.go`](backend/internal/platform/eid/sign/eidsign.go),
  [`corerelease.go`](backend/internal/platform/corerelease/corerelease.go),
  [`schedules.go`](backend/internal/workspace/person/schedules.go); шинэ бүтцийн тест
  [`goroutines_test.go`](backend/internal/goroutines_test.go) — `internal/platform/async`-аас
  гадуурх тестийн бус кодод нүцгэн `go` байвал унана. Зөвшөөрөгдсөн ганц тохиолдол:
  `boundedPDFWork` (өөрийн recover-тэй, panic-ийг хүлээж буй дуудагчид алдаа болгож өгдөг, timeout
  үед зориуд орхигддог). Migration байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `staticcheck` (хөндсөн багцууд), `go test ./...` (DB шаарддаг тестүүд алгасагдсан). Шинэ тестүүд:
  `TestAPanicWhileCompletingIsAnErrorAndNotAnOutage`,
  `TestRunningOutOfTimeWhileCompletingKeepsTheSignatureForARetry`, `TestGoroutinesStartThroughAsync`
  (түр нүцгэн `go` нэмж улайдгийг нь баталсан).
- **Үлдсэн:** давталт доторх panic нэг log мөр үлдээгээд тэр давталтыг процессын турш зогсоодог
  хэвээр (`async.run` бүх функцийг нэг recover-ээр хамардаг) — тусдаа олдвор. `completeSession` ба
  `markSigned` хоёр тусдаа statement хэвээр — мөн тусдаа олдвор.
- **Review-ийн дараа:** `boundedPDFWork`-ийн recover одоо panic-ийн stack-ийг (`debug.Stack()`,
  `stack` талбар) Error түвшинд нэг мөр логлоно — `pades.Complete` хүсэлтийн зам дээр ч энэ
  goroutine дотор ажилладаг болсноор HTTP recoverer-ийн барьдаг байсан stack алдагдсан байв. Зөвхөн
  frame-үүд; panic-ийн утга буцах алдаанд хэвээр, баримтын агуулга логт орохгүй. Тест:
  `TestBoundedPDFWorkSurvivesAPanickingParser`.

### Fixed — Сессийг шалгаж чадаагүй үед 401 биш 503 (2026-11-12)

- **Юу:** Сессийн мөрийг өгөгдлийн сангаас уншиж чадаагүй (pool дүүрсэн, statement timeout,
  сан түр салсан) хүсэлтэд одоо `503 {"error":"the session could not be checked; try again"}`
  хариулж, шалтгааныг хүсэлтийн `request_id`-тай нь нэг удаа логлоно. Хүчингүй, хугацаа нь дууссан
  сесс (`ErrSessionInvalid`) өмнөх шигээ 401, бие нь өөрчлөгдөөгүй. Консолын `RequireOperator`
  ийм үед cookie-г цэвэрлэхээ больсон.
- **Яагаад:** `SessionStore.Resolve` хоёр тохиолдлыг ялгаж буцаадаг байсан ч middleware хоёуланг
  нь 401 болгож, юу ч логлодоггүй байв. Баталгаажсан хүсэлт бүр эндээр дамждаг тул сангийн нэг
  удаашрал бүх хэрэглэгчид «гарсан» мэт харагдаж, сервер талд шалтгаан үлддэггүй байсан. Консол
  талд логлодог байсан боловч 401 хариулаад cookie-г устгадаг тул оператор осол дундуур үнэхээр
  гарч байв.
- **Хаана:** [`backend/internal/workspace/auth/middleware.go`](backend/internal/workspace/auth/middleware.go)
  (`refuseUnresolved`), [`backend/internal/console/operator/middleware.go`](backend/internal/console/operator/middleware.go).
  Frontend өөрчлөгдөөгүй: бүрхүүл 401-ээс өөр алдаанд сессээ хадгалж, дахин оролдох мөр харуулдаг.
- **Хэрхэн шалгасан:** `session_unresolved_test.go` (хоёр багцад) — 401 салаа ба бие нь хэвээр,
  хаагдсан pool-той middleware 503 хариулж дараагийн handler-т хүрэхгүй, cookie хөндөгдөхгүй,
  лог нэг мөр, сессийн токен логт ороогүй. `gofmt`, `go vet`, linux/amd64 build.
- **Үлдсэн:** Ижил төрлийн боловч өөр хэлбэртэй газрууд хөндөгдөөгүй: OAuth2-ын bearer токен ба
  client-ийн хайлт (`ssoprovider/resource.go`, `token.go`) сангийн алдааг `invalid_token` /
  `invalid_client` гэж хариулдаг; `ssoprovider.currentUser`, Google/social холболтын эхлэл сангийн
  алдааг «нэвтрээгүй» гэж уншдаг.

### Changed — README-г шинэчилсэн (2026-11-12)

- **Юу:** README-ийн танилцуулгыг дахин бичив: платформ юу болох, юунаас бүтдэг (хүснэгт),
  суулгац/баримт/журмын холбоос, Security ба Native clients badge, «Хувь нэмэр» хэсэг.
  «Репогийн бүтэц» одоогийн модтой таарахаар засагдсан (`internal/` = platform, workspace, console,
  server; `frontend/src/` = app, features, shared, shell; `brand/`, `changelog.d/`, `native-apps/teams`).
  Node.js-ийн шаардлага CI-ийн хувилбартай (22) таарсан.
- **Яагаад:** бүтцийн хэсэг хуучирсан (`kernel`, `operator`, `person`, `components/`, `lib/` гэсэн
  хавтас одоо байхгүй), шинээр ирсэн хүн платформ юу хийдгийг эхний дэлгэцээс олж харахгүй байв.
- **Хаана:** [`README.md`](README.md). Код өөрчлөгдөөгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `node scripts/check-doc-links.mjs`; хавтас бүрийг `ls`-ээр тулгасан.

### Fixed — 500 хариулдаг handler бүр шалтгаанаа логлодог болсон (2026-11-12)

- **Юу:** Алдааг хаяад 500 хариулдаг байсан 104 газар одоо уг алдааг хүсэлтийн context-той
  (`request_id`, `tenant_id`) нэг удаа логлоно. Шинэ `httpx.ServerError(w, r, err, message)` нь
  `httpx.Error(w, 500, message)`-тэй яг ижил хариу бичээд өмнө нь логлодог; 90 газар түүн рүү
  шилжсэн. `person`-ий `workFailure` (51 дуудлага) ба `taskFailure` (6 дуудлага)-ийн default салаа
  мөн логлодог болж, хүсэлтийг параметрээр авдаг болсон. Хариуны статус, бие нэг ч газар
  өөрчлөгдөөгүй — зөвхөн лог нэмэгдсэн.
- **Яагаад:** Access log зөвхөн статус, route-ийг бичдэг, алдааны мөрдөгч зөвхөн panic-ийг хардаг
  тул эдгээр 500-ийн шалтгааныг прод дээр дахин үүсгэж байж л олдог байв.
- **Хаана:** [`backend/internal/platform/httpx/httpx.go`](backend/internal/platform/httpx/httpx.go)
  (`ServerError`); `backend/internal/workspace/` доторх `access`, `appinstall`, `auth`, `identity`,
  `integration`, `person`, `profile`, `ssoclients`, `ssoprovider`, мөн
  `backend/internal/console/operator/eid.go`. Алдааны утгагүй зургаан газар (e-ID урсгалын болон
  сессийн store тохируулагдаагүй) тогтмол мөр логлоно. `appinstall/packages_proxy.go` алдааг өөрийг
  нь биш `app_id`-г логлоно: `url.Parse`-ийн алдаа endpoint-ийг бүтнээр нь иш татдаг.
- **Хэрхэн шалгасан:** `httpx/servererror_test.go` (хариу `Error`-ынхтай байт бүрээр ижил, лог нэг
  мөр, `request_id`-тай, хүсэлтийн токен ороогүй), `person/work_failure_test.go` (гурван салаа).
  Шинэ харуул [`backend/internal/server_errors_test.go`](backend/internal/server_errors_test.go)
  нь `internal/`, `pkg/`-ийн тест биш файл бүрийн синтаксийн модоор явж, 500-г нэрлэсэн мөрийн өмнө
  тухайн блокт `slog`-ийн Warn/Error дуудлага байхыг шаарддаг; нэг газрыг буцааж эвдээд улайхыг
  нь шалгасан. `gofmt -l`, `go vet ./...`, linux/amd64 build, хөндсөн багцуудын тест.
- **Review-ийн дараа:** клиент өөрөө тасалсан хүсэлт (`context.Canceled`) серверийн алдаа биш тул
  `httpx.ServerError`, мөн сессийн 503 зам (`workspace/auth/middleware.go`,
  `console/operator/middleware.go`) шинэ `httpx.LogFailure`-ээр ижил мөр, ижил талбартайгаар Info
  түвшинд логлоно; хугацаа дуусах (`DeadlineExceeded`) Error хэвээр, хариу өөрчлөгдөөгүй. Тест:
  `TestServerErrorLogsAClientThatWentAwayAtInfo`, `TestALookupTheClientAbandonedIsLoggedAtInfo`.
  `HandleAIForecast` `httpx.ServerError` руу шилжиж (статус, бие хэвээр), харуулын «мэдэгдэж буй
  цоорхой» мөр устсан; оронд нь `ServerError` өөрөө жагсаалтад орсон (логийг `LogFailure` бичдэг).
- **Үлдсэн:** Өмнө нь логлодог байсан 172 газар `slog.Error`-оор, хүсэлтийн context-гүй бичдэг тул
  мөрөнд нь `request_id` байхгүй. Харуул хувьсагчаар дамжсан статус, бусад 5xx-ийг харахгүй.

### Fixed — хоосон апп каталогийг «ачаалаагүй» гэж үзэхээ больсон (2026-11-12)

- **Юу:** апп авч явдаггүй distribution дээр операторын консолын App Store-ийн замууд
  (`GET /api/platform/v1/apps`, `/apps/menus`, `/catalog/local`, `/catalog/global`) 500 буцааж,
  log-д `the app catalog has not been loaded yet` гэж бичдэг байсныг зассан. Одоо хоосон жагсаалт буцаана.
- **Яагаад:** каталогийг локал апп-уудтай нэгтгэдэг `withLocal` нь bundled файл, кодоор бүртгэсэн
  локал апп, ачаалсан жагсаалт гурвуулаа хоосон үед `nil` буцаадаг, харин `ListApps` нь `nil`-ийг
  «каталог хараахан ачаалагдаагүй» гэж уншдаг байв. Каталог хадгалах ганц цэг (`remember`) үргэлж
  `withLocal`-оор дамждаг тул нэгтгэл хэзээ ч `nil` буцаахгүй болгосноор файл, registry, дискний cache
  гурван замд «ачаалсан боловч хоосон» нь «огт ачаалаагүй»-тэй андуурагдахгүй. Огт ачаалаагүй
  provider өмнөх шигээ алдаа буцаана.
- **Хаана:** [`backend/internal/platform/catalog/local_apps.go`](backend/internal/platform/catalog/local_apps.go),
  тест нь [`source_test.go`](backend/internal/platform/catalog/source_test.go). Migration, API-ийн
  хэлбэр өөрчлөгдөөгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** шинэ тест `TestAnEmptyCatalogIsLoadedNotMissing` (`[]` файл, локал апп байхгүй →
  `ListApps` хоосон жагсаалт, алдаагүй), `TestAProviderThatNeverLoadedSaysSo` (ачаалаагүй provider алдаа
  буцаана); `gofmt -l .`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./internal/platform/catalog/... ./internal/console/...`.

### Fixed — registry тохируулаагүй үед каталог sync 500 биш, ойлгомжтой татгалзал буцаана (2026-11-12)

- **Юу:** `POST /api/platform/v1/catalog/sync` нь registry тохируулаагүй (каталогоо файлаас уншдаг)
  суулгац дээр 500 буцааж, log-д `control plane: could not sync the catalog` гэж ERROR бичдэг байв.
  Одоо 409 ба `this deployment reads its app catalog from a file; there is no registry to sync with`
  гэсэн мессежийг ердийн алдааны дугтуйгаар (`{"error": …}`) буцаана, ERROR log бичихгүй.
  Бусад бүх sync-ийн алдаа өмнөх шигээ log-той 500.
- **Яагаад:** registry байхгүй нь серверийн гэмтэл биш, суулгацын мэдэгдэж буй төлөв. Алдааг
  бичвэрээр нь биш, `catalog.ErrNoRegistry` sentinel-ээр (`errors.Is`) таньдаг болгосон.
- **Хаана:** [`backend/internal/platform/catalog/source.go`](backend/internal/platform/catalog/source.go)
  (`ErrNoRegistry`), [`fetch.go`](backend/internal/platform/catalog/fetch.go),
  [`backend/internal/console/catalog/handlers.go`](backend/internal/console/catalog/handlers.go)
  (`failSync`). Migration байхгүй, frontend өөрчлөгдөөгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `TestASyncWithNoRegistryIsARefusalNotAServerError` (409 + мессеж, ERROR log
  хоосон; өөр алдаа → 500 + log), `TestRefreshWithNoRegistryIsRecognisable`; `gofmt -l .`,
  `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./internal/platform/catalog/... ./internal/console/...`.
- **Үлдсэн:** консолын frontend 409-д API-ийн мессежийг биш, ерөнхий «зөрчил» бичвэрийг харуулдаг
  (`frontend/src/shared/api/error.ts`) — энэ өөрчлөлтөөр хөндөөгүй.

### Fixed — Туслахын хүсэлт серверийн write deadline-аас өмнө дуусдаг болсон (2026-11-12)

- **Юу:** загвар асуудаг таван маршрут (`POST /api/v1/ai/copilot`, `/chat`, `/stt`, `/tts`,
  `/translate`) хүсэлт бүрд нэг нийт төсөвтэй болов — `ai.RequestTimeout` = 30 с. Handler-ийн
  эхний мөрөөс тоолж, загварын бүх тойрог, давталт, tool ба connector-ийн дуудлагыг нэг context
  deadline хамарна. Төсөв дуусвал handler ажлаа зогсоож `502` + код `ai_unavailable` хариулна
  (клиент үүнийг аль хэдийн монгол/англиар харуулдаг); шалтгаан логт нэг мөр —
  `the assistant ran out of time to <үйлдэл>`, хүсэлтийн `request_id`-тай. Бусад алдааны мөр ч
  одоо хүсэлтийн context-той бичигдэнэ.
- **Яагаад:** серверийн write deadline 40 с, харин `/ai/chat` синхрон бөгөөд хязгааргүй байсан:
  4 хүртэл тойрог, тойрог бүр 3 оролдлого × 60 с, дээр нь connector тус бүр 20 с. 40 с-ээс удсан
  хариу сокет дээр алга болж (хөтөч nginx-ийн 502-ыг авна), write deadline хүсэлтийн context-ийг
  цуцалдаггүй тул handler үргэлжлүүлэн загвараас асууж, хэн ч хүлээж авахгүй хариунд token,
  квот зарцуулдаг байв. e-ID poll, HSM хоёрт ийм хязгаар, тест байсан; LLM замд байгаагүй.
- **Хаана:** `backend/internal/workspace/ai/handlers.go` (`RequestTimeout`, `bounded`),
  `backend/internal/workspace/ai/fail.go`, тестүүд `backend/internal/workspace/ai/deadline_test.go`
  ба `backend/internal/server/timeouts_test.go`; баримт [AI](docs/systems/AI.md)
  («Хүсэлтийн нийт төсөв»), үүнтэй хамт `knowledge/pack.json`. Migration, API-ийн хэлбэр,
  frontend өөрчлөгдөөгүй; stream нэмээгүй.
- **Хэрхэн шалгасан:** `TestTheAssistantGivesUpBeforeTheWriteDeadline` — `ai.RequestTimeout`
  write deadline-аас 5 с-ээс бага зайтай болбол унана. `TestASlowModelIsAnsweredWithATimeoutNotWaitedFor`
  — хариулдаггүй загвартай таван handler тус бүр төсөв дотроо `502 ai_unavailable` өгч, загварыг
  нэг л удаа асууж, нэг л мөр лог бичиж, хариунд дотоод алдааны текст оруулахгүй.
  `TestTheBudgetCoversEveryRoundOfARequest` — дуудлага бүр нь хурдан боловч tool асуусаар байдаг
  загвар бүх тойргоо гүйцээхгүй. Хязгаарыг түр авч хаяхад гурван тест гурвуулаа унасан.
  `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...` цэвэр. DB шаардсан тестүүд
  локалд ажиллаагүй (CI дээр ажиллана).
- **Үлдсэн:** 30–40 с-д багтаж ирдэг байсан хариу одоо `502` болно — практикт хэдэн хүсэлт 30 с
  давдгийг прод-ын `external_request_duration_seconds`-ээс хэмжээгүй. Context-ийг үл хэрэгсдэг
  app-ын tool (`nexus.AssistantTool.Call`) төсвөөс цааш ажиллаж болно — платформын өөрийн
  дуудлагууд (загвар, DB, MCP connector) бүгд context дагадаг. Консолын `dwh` асуулт
  (`internal/console/dwh/ask.go`) мөн загварыг синхрон дууддаг бөгөөд энэ засварт ороогүй.
- **Review-ийн дараа:** `GET /api/v1/ai/stock-forecast` (`HandleAIForecast`)-ийг шалгасан — загвар
  дууддаггүй, app-ын `stock_forecast` tool-ийг шууд дууддаг (энэ репод тийм app байхгүй тул 404),
  тиймээс `bounded` төсөв тавиагүй; зөвхөн 500-ийн шалтгааныг логлодог болсон.

### Added — мэдээлэл ба хуваалцалт: нэг кодтой мэдээлэл, зөвшөөрлөөр хуваалцах (2026-11-12)

- **Юу** (migration 00205, MyInfo, X-Road-ийн «нэг удаа» зарчмаар): хувь хүн, байгууллагын гэрээ, албан бичиг,
  бүртгэлд хэрэгтэй мэдээлэл платформ даяар нэг кодтой (`registry.profile_fields`, 62 код), нэг удаа бөглөнө.
  e-ID-ийн person блок ба гэрчилгээ бүхэлдээ баталгаажсан утга болно (овог, нэр, ургийн овог, латин нэр, регистр,
  төрсөн огноо, хүйс, иргэний бүртгэлийн дугаар, Gerege ID, гэрчилгээний дугаар); «Байгууллагын профайл» ба
  бүртгэлийн утас, имэйлийг хуулбарлахгүй уншина (`registry.profile_of`). Локал mock e-ID нь бодит session-ий
  person блокийг бүтнээр нь буцаана.
- **Цэс:** «Миний тохиргоо» / «Байгууллагын тохиргоо» › «Мэдээлэл ба хуваалцалт» (`/account/profile-details`):
  мэдээлэл, бөглөсөн хувь, «Хүсэлт», «Хуваалцсан», «Авсан».
- **Хуваалцах:** түнш «Түншлэл» дэлгэцээс багц («Гэрээ байгуулах», «Албан бичиг», «Гишүүнчлэлийн бүртгэл»,
  «Төлбөр, нэхэмжлэл», «Холбоо барих»), зорилго, хугацаатай хүснэ; эзэн зөвшөөрнө, цуцална; уншилт бүр бүртгэгдэж
  эзэн «Хэн уншсан»-аас харна.
- **3 хүртэл хувилбар** (хаяг, банк, ажил/боловсрол, яаралтай үед), нэг нь «Идэвхтэй» — хүсэлт, маягт түүнийг
  ашиглана. **Нэмэлт талбар:** хүн, байгууллага өөрөө үүсгэнэ; түрүүлж үүсгэсэн нь кодыг тодорхойлж, дараагийнх нь
  дахин ашиглана (түнш ч хүсэж болно). e-ID-ээс бусад бүх мэдээлэл устгагдана.
- **Хаяг жагсаалтаас:** аймаг/нийслэл, сум/дүүрэг, баг/хороог Үндэсний статистикийн хорооны хамгийн сүүлийн
  жагсаалтаас (1212.mn, DT_NSO_0300_004V5, 2026-04-10: 22 аймаг/нийслэл, 339 сум/дүүрэг, 1853 баг/хороо) хайж
  сонгоно; нэрээс гадна MNS 5641 кодыг (`*.address.admin_code`: аймаг 2, сум 4, баг 6 оронтой) хадгална. Хувь хүний
  «Мэдээлэл ба хуваалцалт», «Байгууллагын профайл» хоёуланд (`tenant_profiles.admin_unit_code`). Өмнө гараар бичсэн
  нэр жагсаалттай таарвал код нь өөрөө олдоно.
- **Маягт урьдчилан бөглөх:** элсэх маягтын асуулт профайлын кодтой холбогдоно (`shared/profile-prefill.ts`).
- **Профайлын хуудас:** хувь хүн, байгууллагын профайлын дээд хэсэгт энэ мэдээллээс уншсан тойм карт
  (`shared/profile-overview.tsx`).
- **Утас, имэйл баталгаажуулах** нь «Мэдээлэл ба хуваалцалт»-ийн «Утас», «Имэйл» мөрөнд («Баталгаажуулах» / «Солих»)
  шилжив; «Миний тохиргоо» цэсний тусдаа хоёр мөр хасагдав.
- **«Хувийн тохиргоо» карт хасагдав** (профайл, утасны тохиргоо): нэр e-ID-ээс ирдэг тул засахгүй, цагийн бүс
  Улаанбаатар, хэлийг хэрэглэгчийн цэснээс сонгоно — сонголт нь бүртгэлд хадгалагдаж имэйл, мэдэгдэл тэр хэлээр ирнэ.
- **Нэг л газар засна:** байгууллагын бүртгэлийн мэдээлэл (нэр, регистр, хаяг, холбоо барих, лого, толгой
  байгууллага) зөвхөн «Мэдээлэл ба хуваалцалт»-д засагдана. Байгууллагын «Профайл» (цэсэнд хувь хүнийхтэй адил нэртэй)
  бүх мэдээллийг нэг картад харуулж, дээрээ «Core-оос шинэчлэх», хажуудаа бүрэн байдал ба «Засах» товчтой.
- **Байгууллага e-ID-ээр баталгаажна:** байгууллага бүр e-ID-ээр (улсын бүртгэлд захирлаар нь) нээгддэг тул
  албан ёсны нэр, регистр нь хүний e-ID-ийн талбар шиг «e-ID баталгаажсан» тэмдэгтэй, гараар засагдахгүй
  (`eid_vouched`; өөрчлөгдөх зам нь «Core-оос шинэчлэх»). Профайлын карт «e-ID баталгаажсан» тэмдэгтэй, баталгаажсан утга
  бүр ✓ тэмдэгтэй — хувь хүний профайлтай адил.
- **Захирал, гарын үсэг зурах эрхтэй хүмүүс e-ID-ээс:** байгууллага нээхэд үүсгэгчийн e-ID-ээс захирлын нэр,
  албан тушаал, регистр, утас автоматаар бөглөгдөнө. Нэр, албан тушаал, регистр нь «e-ID баталгаажсан», гараар засаж устгахгүй — зөвхөн e-ID-ээр шинэчлэгдэнэ; утсыг гараар засна. «Удирдлага, хариуцсан хүн»
  хэсгийн «e-ID-ээс шинэчлэх» товч e-ID-ээс дахин асууж, улсын бүртгэлд захирал гэж нэрлэгдсэн бол захирлын мэдээллийг
  шинэчилнэ. «Төлөөлж гарын үсэг зурах эрхтэй» нь тусдаа карт, хүн бүр мөр тус бүрдээ; гараар бөглөгдөхгүй: платформд e-ID-ээр бүртгэлтэй хүмүүсээс
  e-ID энэ регистрийг төлөөлнө гэж хэлсэн нь (хүн бүрийн төлөөллийг e-ID-ээс уншсан бүрт хадгална,
  `registry.eid_representations`) «e-ID баталгаажсан» тэмдэгтэй гарна.
- «Мэдээлэл ба хуваалцалт»-д e-ID-ээр баталгаажсан бүх мэдээлэл дээд талд «e-ID-ээр баталгаажсан» картад нэгдэж, гараар
  засах мэдээлэл доор нь хэсэг хэсгээрээ байрлана (хувь хүн, байгууллага хоёуланд).
- **Байгууллагын имэйл баталгаажна:** «Мэдээлэл ба хуваалцалт»-ийн «Имэйл» мөрөөс хаяг руу код илгээж, кодоор
  баталгаажуулсны дараа хадгална; сервер баталгаажаагүй хаягийг хүлээн авахгүй (`email_unverified`), баталгаажсан нь
  «Баталгаажсан» тэмдэгтэй.
- «Миний тохиргоо» дахь «Бүртгүүлэх», «Нэгдэх» товч нэг мөрөнд.
- **«Миний аппууд» картад «Устгах»:** хүнд App Store байхгүй тул түүнд суусан аппыг (жишээ нь «Баримт бичиг»)
  хасах газар байгаагүй. Одоо «Профайл»-ын «Миний аппууд» картаас баталгаажуулаад устгана; цэснээс шууд хасагдана.
  Платформын цөмийн апп устгагдахгүй.
- «Ажилтан» хуудасны «Хүн урих» товч «Ажилтан урих» болов.
- Дүрэм: [PROFILE_DETAILS.md](docs/PROFILE_DETAILS.md).
- Шалгасан: 00205 down/up; profiledetail DB тест 3 (эх сурвалж бүр, эрх, хуваалцах-унших-бүртгэл-цуцлах, RLS),
  joinform тест; локал хөтөч дээр бөглөх, хүсэх, зөвшөөрөх, авсан мэдээлэл харах, профайлын тойм.

## [1.144.0] - 2026-11-12

### Added — үйлчилгээний хүртээл: Ажилтан, Түнш, Нийтийн (2026-11-12)

- **Тохиргоо** (migration 00204, `registry.service_audience`): «Байгууллагын тохиргоо» › «Үйлчилгээний хүртээл»
  (`/settings/services`, админ) — үйлчилгээ бүрийг Ажилтан (анхдагч), Түнш эсвэл Нийтийн болгоно.
- **Гадны үйлчилгээ:** «Үйлчилгээ» дэлгэцэд «Бусад байгууллагын үйлчилгээ» хэсэг — бусад байгууллагын нийтийн, мөн
  түншийн үйлчилгээ. «Хүсэлт илгээх» нь үйлчлэгчийн «Ирсэн хүсэлт»-д (Батлах / Татгалзах), хүсэгчийн «Илгээсэн»-д
  гарна; шийдвэрийг мэдэгдэнэ. Хүртээлийг өгөгдлийн сан шалгана (жагсаалт ба хүсэлт). API: `/offerings`. Дүрэм:
  [REQUESTS.md](docs/REQUESTS.md).
- Шалгасан: 00204 down/up, offerings DB тест 2 (хүртээл бүр, энгийн гишүүн 403/404, RLS), menu тест; локал хөтөч дээр
  нийтийн үйлчилгээ харагдах, түншийнх нуугдах, хүсэлт илгээх, «Ирсэн хүсэлт»-ээс батлах, мэдэгдэл.

## [1.143.0] - 2026-11-12

### Added — «Түншлэлийн хүсэлт» тохиргоо: хүсэлтийг хэрхэн зөвшөөрөх; «Хэрэглэгчид» нь «Ажилтан» (2026-11-12)

- **Тохиргоо** (migration 00203, `registry.tenants.partner_policy`): «Байгууллагын тохиргоо» › «Түншлэлийн хүсэлт»
  (`/settings/partners`, `partners.manage`). Зөвхөн түншлэлийн хүсэлтэд хамаарна. Slack Connect шиг гурван сонголт:
  «Админ, менежер бүгдийг зөвшөөрнө» (анхдагч), «Байгууллагаас ирснийг автоматаар» (хувь хүнийхийг админ, менежер),
  «Бүгдийг автоматаар». Шууд зөвшөөрөгдвөл тэр талд «таны түнш боллоо» мэдэгдэл. Хүний гэрт тохиргоо байхгүй.
  Дүрэм: [PARTNERS.md](docs/PARTNERS.md).
- **Нэр:** цэсний «Түнш» нь «Түншлэл», түүний «Ирсэн хүсэлт» tab нь «Түншлэх хүсэлт» («Харилцаа»-ны хүсэлтээс ялгаж); байгууллагын
  цэс, эрхийн дэлгэцийн tab, board дахь «Хэрэглэгчид» нь «Ажилтан» (en: Staff).
- **Талбарын фокус:** идэвхтэй оролтын талбар давхар зураастай байсныг нэг зураас болгов (`frontend/src/app/field-focus.css`):
  хүрээ нь 2px accent, гадна цагираггүй. Товч, холбоос, «хүчтэй фокус» горим хэвээр.
- Шалгасан: 00203 down/up, partners DB тест (гурван сонголт, хувь хүний гэр 400), menu тест; локал хөтөч дээр
  тохиргооны хуудас, хадгалалт, цэс.

## [1.142.0] - 2026-11-12

### Added — түншүүдийн мессеж, хөгжүүлэгч байгууллагад түншийн хүсэлт (2026-11-12)

- **Мессеж** (Slack Connect шиг, migration 00201): идэвхтэй түнш хоёр байгууллага эсвэл хоёр хүн «Харилцаа»-нд
  нэг `partner` яриатай; тал бүр өөрийн нэрээр бичнэ (байгууллагынх нь байгууллагын нэрээр, бичсэн ажилтан жижгээр).
  Хүн↔байгууллага түншүүд `org` thread-ээ хэрэглэнэ: түнш болсон байгууллага түүнийг өөрөө нээж эхэлж бичнэ. Түншлэл
  дуусвал яриа зөвхөн уншигдана. «Түнш» дэлгэцэд «Мессеж бичих», «Шинэ яриа» цонхонд «Түншүүд» хэсэг.
- **Хөгжүүлэгч байгууллага** (root, migration 00202): «Түнш» дэлгэцийн дээд хэсэгт «Түнш болох хүсэлт илгээх» карт
  (`GET /partners/developer`); лавлахаас нуугдсан ч хүсэлт хүлээн авна.
- Дүрэм: [MESSAGES.md](docs/MESSAGES.md), [PARTNERS.md](docs/PARTNERS.md).
- Шалгасан: шинэ DB-д 00201–00202 down/up; messages DB тест (шинэ 4), partners DB тест (шинэ 1), frontend messenger
  тест (шинэ 2); локал хөтөч дээр байгууллага↔байгууллага мессеж хоёр талаас, хөгжүүлэгч байгууллагад хүсэлт.

## [1.141.0] - 2026-11-12

### Added — footer-т YouTube суваг (2026-11-12)

- `BRAND_YOUTUBE_URL`: өгвөл нүүр хуудасны footer-ийн «НӨӨЦ» хэсэгт YouTube сувгийн холбоос гарна, хоосон бол
  юу ч гарахгүй (`frontend/src/features/site/site-footer.tsx`, [DISTRIBUTION.md](docs/DISTRIBUTION.md)).
  nexus.gerege.net-д `https://www.youtube.com/@gerege-nexus`.
- Шалгасан: локал дээр утга өгч footer-т холбоос гарахыг; frontend брэнд тестүүд.

### Added — «Түнш»: байгууллага ба хүмүүсийн харилцан зөвшөөрсөн холбоо (2026-11-12)

- **Юу:** хоёр ажлын орчинд «Харилцаа»-ны дараа «Түнш» цэс (`/account/partners`). Тал нь байгууллага эсвэл хувь
  хүн: org↔org, org↔хүн, хүн↔хүн. LinkedIn-ий холболт шиг хүсэлт → зөвшөөрөх/татгалзах → дуусгах; хоёр тал зэрэг
  хүсвэл шууд түнш болно. Дагагч (follow) байхгүй. Тал бүрийн хувийн шошго.
- **Ажилтан ба түнш:** ажилтан хананы дотор (гишүүнчлэл, эрх), түнш гадна (эрх, өгөгдөлгүй). Хүн өөрийн
  байгууллагын түнш болохгүй (409).
- **Холбоо барих мэдээлэл:** идэвхтэй түншлэлд л, тал бүр хуваалцахаа сонгоно. Байгууллага профайлаа анхдагчаар
  хуваалцана, хүн өөрөө асаана; хуурамч имэйл хэзээ ч гарахгүй.
- **Хайлт:** байгууллагыг нэрээр (`GET /partners/directory`), хүнийг зөвхөн `@username` эсвэл баталгаажсан утсаар.
- **Хаана:** migration 00200 (`registry.partnerships`, definer функцүүд, `partners.read`, `partners.manage`),
  `backend/internal/workspace/partners`, `frontend/src/features/partners`. Дүрэм: [PARTNERS.md](docs/PARTNERS.md).
- Шалгасан: шинэ DB-д migrate (down/up), partners DB тест 8, backend бүх тест, frontend 558/558; локал хөтөч дээр
  хүн→байгууллага, байгууллага↔байгууллага хүсэлт, мэдэгдэл, ажлын орчин солих, зөвшөөрөх, шошго, холбоо барих карт.

### Changed — AI туслахын хуудас ба MCP сервер суулгацын нэрээр ярина (2026-11-12)

- **Юу.** `/assistants` (MCP хостын нүүр) хуудас «Nexus», «Gerege Nexus» гэж кодод бичсэн 44 газраа
  брэндээс уншдаг болов: холбогчийн нэр нь `brand.name`, хүний чатад хэлэх үг («… руу явуул») нь
  `spokenName(brand)`, терминалын заавар дахь серверийн нэр нь тэр үгийн нэг үгт хэлбэр
  (`nexus`, `vending-mn`). API-ийн MCP сервер ч мөн: `serverInfo.title`, `instructions`,
  `resource_name` нь `config.BrandName()`; хэрэгслийн `title`, `description`, хариуны мөрүүд
  («Saved in …») нь `config.BrandShortName()`.
- **Яагаад.** Distribution (vending.mn) дээр энэ хуудас «Nexus руу явуул» гэж зааж, холбогчийг
  «Gerege Nexus» гэж нэрлүүлж байв. Хуудасны үгийг дангаар нь солих нь заавар худал болгоно:
  хуудас «нэрийг дурдвал туслах хэрэгслээ сонгоно» гэдэг, туслах харин хэрэгслийг тайлбараар нь
  сонгодог. Тиймээс хоёр талыг хамт өөрчлөв.
- **Хэвээр үлдсэн.** Хэрэгслийн нэр `send_to_nexus`, scope `nexus.send`, `serverInfo.name`
  (`gerege-nexus`): аль хэдийн холбосон connector тэр нэрээр дууддаг. Анхдагч брэндийн хуудас ба
  хэрэгслийн тайлбар үг үсгээр хэвээр — nexus.gerege.net нь `BRAND_NAME="Gerege Nexus"`-тэй,
  товч нэргүй (launcher-ийн `shortName` нь бүтэн нэр) тул хуудас `shortName`-ийг шууд биш,
  `spokenName`-ээр уншина: анхдагч брэнд «Nexus», бусад нь өөрийн товч нэр.
- **Хаана.** `frontend/src/features/received/mcp-landing.tsx`, `mcp-guides.tsx`,
  `frontend/src/shared/brand.ts` (`spokenName`), `frontend/src/app/(public)/assistants/page.tsx`
  (табын гарчиг); `backend/internal/workspace/person/received.go`,
  `backend/internal/platform/config/brand.go` (`BrandShortName`);
  [AI_CONNECTORS.md](docs/systems/AI_CONNECTORS.md) «Нэр суулгацынх».
- **Хэрхэн шалгасан.** `frontend/tests/mcp-landing-brand.test.tsx` (анхдагч брэнд, Vending.mn),
  `backend/internal/workspace/person/received_test.go` (анхдагч тайлбар үг үсгээр, Vending.mn-д
  нэр солигдож хэрэгслийн нэр хэвээр). Өөрчлөлтийн өмнөх ба дараах хуудасны бичвэрийг анхдагч
  брэндээр монгол, англи хоёр хэлээр render хийж харьцуулахад байт байтаараа ижил.
- **Үлдсэн.** API товч нэрийг мэдэхгүй (`BRAND_SHORT_NAME` зөвхөн frontend-д очдог) тул
  `BRAND_NAME` ба `BRAND_SHORT_NAME` нь өөр distribution дээр хуудас товч нэрээр, хэрэгслийн
  тайлбар бүтэн нэрээр ярина. Distribution-д шинэ core tag-аар хүрнэ.

## [1.140.0] - 2026-11-11

### Added — Teams: олон байгууллагын апп (2026-11-11)

- `EMBED_HOSTS`-ийн `teams` төрөлд `"tenant":"organizations"` — Teams Store-д гаргасан (multitenant)
  апп: ямар ч байгууллагын Entra ID токен өөрийн tenant-ын issuer-ээр шалгагдаж, холбоос тэр issuer-ийн
  дор хадгалагдана, тиймээс нэг tenant-аас шилжихэд өмнөх холбоос алдагдахгүй. Нэвтрэхийн өмнө e-ID-ээр
  нэг удаа холбох дүрэм хэвээр (`backend/internal/workspace/identity/embed.go`,
  [MINI_APPS.md](docs/MINI_APPS.md#microsoft-teams)).
- Шалгасан: `go test ./internal/workspace/identity` (issuer сонголт, холбоосын түлхүүр, tenant-гүй токен).

## [1.139.0] - 2026-11-11

### Fixed — өөрийн thread-д өөрөө хариулахгүй (2026-11-11)

- 1.137-д (`4a41d9c4`, migration 00198) хариулах эрхтэй ажилтан өөрийн иргэний thread-ээ байгууллагын талаас
  харж, байгууллагын нэрээр хариулдаг болсон байв. Буцаав: тэр thread байгууллагын «Харилцаа»-нд гарахгүй, түүнд
  бичсэн бүхэн иргэнийх (`as_tenant` false). Migration 00199 нь 00197-ийн `registry.post_message`-ийг сэргээнэ;
  аль хэдийн бичигдсэн мессежийг хөндөхгүй. Дүрэм: [MESSAGES.md](docs/MESSAGES.md).
- Шалгасан: шинэ DB-д 199 хүртэл migrate хийж, `internal/workspace/messages` DB тестүүд.

### Changed — «Мессеж» нь «Харилцаа» боллоо, board дээр header-ийн хэсэг, нүүр хуудас (2026-11-11)

- **Нэр:** цэс, header, хуудасны гарчиг дахь «Мессеж» нь «Харилцаа» (en: Communication) болов
  (`backend/internal/workspace/menu/menu.go`, `messages.view.title`). Ярианы tab нь «Мессеж» хэвээр.
- **Board (Easy):** header-ийн хэсгүүд Харилцаа · Үйлчилгээ · Самбар · Тохиргоо. Харилцаа нь board-ын
  нүүр: Classic самбар (`/account/dashboard`, `/organisation/dashboard`) болон лого тийш хүргэнэ.
  Таван tab нь board-ын бусад дэлгэцийн адил зүүн цэс (`features/board/side-menu`), утсан дээр tile-ийн мөр.
- **Classic:** tab-ууд гарчгийн доор нэртэй, хүсэлтийн төлөвийн шүүлтүүр тэр мөрийн төгсгөлд, хоёулаа
  нэг загвартай (`shared/messages-shell`). Цэсэнд «Үйлчилгээ» «Хэрэглэгчид»-ийн дээр.
- **Утас:** ажлын орчин солих нь header-ээс дансны цэсний «Ажлын орчин солих» мөр рүү шилжив
  (`shell/phone-account-menu`); header-т орчны нэр зөвхөн мэдээлэл болж үлдэнэ.
- **Header:** хонхны хажуудах мессежийн товч (`shell/messages-button.tsx`) хасагдав: Харилцаа нь цэсний хэсэг,
  уншаагүйн тоо «Мессеж» tab болон board-ын header дээр.
- **Board-ын гарчиг:** Харилцаа, Үйлчилгээ хоёрын гарчиг нь Тохиргооных шиг зүүн цэсний нээлттэй мөрийн нэр, доор нь тэр мөр юу агуулдгийг хэлсэн тайлбар.
- Шалгасан: локал дээр Classic, board, утасны өргөнөөр; frontend 565/565, backend menu тест.

## [1.138.0] - 2026-11-11

### Changed — «Мессеж»: бүх tab нэг хүрээнд (2026-11-11)

- **Юу:** «Мессеж» хуудас 2026-11-ийн загвараар:
  - зүүн баганад хайлт, tab бүрийн товч («+» шинэ яриа, «бүгдийг уншсан»), таван tab icon-оор (нэр нь hover дээр,
    мессежийнх уншаагүйн тоотой), доор нь жагсаалт; баруун баганад сонгосон зүйл;
  - «Ирсэн / Илгээсэн хүсэлт»: гарчгийн хажууд төлөвийн шүүлтүүр, дэлгэрэнгүйд хүлээн авагч/илгээгч, апп, огноо,
    төлөв, хариу ба үйлдэл; илгээсэнд «Явц»;
  - «Мэдэгдэл»: сонгоход уншсан болно, баруун талд агуулга ба «Аппад нээх»;
  - «AI-аас ирсэн»: зүйл баруун талд нээгдэнэ (хуулах, устгах), жагсаалтын доор «AI туслахаа холбох».
    `/account/received/<id>` нь `/account/messages/received?i=<id>` руу шилжинэ;
  - яриа: өдрийн тусгаарлагч, шинэ бөмбөлөг, «Илгээх» товч.
  - Утсанд нэг багана: жагсаалт эсвэл сонгосон зүйл «← Буцах»-тай.
- **Хаана:** `frontend/src/shared/messages-shell.tsx` (хүрээ), `shared/request-table.tsx`, `features/messages/*`,
  `features/home/notifications.tsx`, `features/received/received.tsx`. Tab-уудын хуучин мөр (`messages/layout.tsx`) хасагдсан.
- **Шалгасан:** `tsc`, `eslint`, `prettier`, vitest 565/565; локал хөтөч дээр таван tab.

### Added — App Store илгээлт: и-мэйлээр нэвтрэх, Mac App Store sandbox (2026-11-10)

- **Юу:** iOS «Gerege Nexus» (mn.gerege.nexus.ios, 1.0.0 build 2 — Xcode renumbered the upload) ба macOS «Gerege Nexus Work» (mn.gerege.nexus.desktop,
  1.1.0 build 13) App Store-д review-д илгээгдэв.
  - Хоёр аппын нэвтрэх дэлгэцэнд «И-мэйлээр нэвтрэх» (`PasswordLoginSheet.swift`, `POST /api/v1/auth/login`) —
    Apple-ийн шалгагч e-ID эзэмшиж чадахгүй тул review данс (appreview@gerege.mn) үүгээр нэвтэрнэ.
  - macOS: App Sandbox (network client, user-selected/downloads файл), `LSApplicationCategoryType` = business — Mac App
    Store-ийн шаардлага. Developer ID түгээлтийн `ExportOptions.plist` хэвээр.
- **Шалгасан:** iOS simulator, macOS Debug build; App Store Connect upload VALID.

## [1.137.0] - 2026-11-11

### Changed — Цэс, «Мессеж», самбарын бүтэц (2026-11-11)

- **«Үйл явдал» хасагдсан:** түүний tab-ууд «Мессеж» дотор: «Мессеж», «Ирсэн хүсэлт», «Илгээсэн хүсэлт», «Мэдэгдэл»,
  гэрт мөн «AI-аас ирсэн» (`/account/messages/{inbox,outbox,notifications,received}`). Хуучин `/account/requests/*`
  хаягууд шинэ tab руу шилжинэ. Утасны доод мөрнөөс ч хасагдсан.
- **Header:** мессежийн товч сүүлийн 8 яриаг popup-аар харуулна. Хонхны «Бүх мэдэгдэл харах» → «Мэдэгдэл» tab;
  хонхон дахь хүсэлт (`ask`) → «Ирсэн хүсэлт».
- **Цэс:**
  - хувийн гэрийн «Нүүр» → «Самбар»;
  - байгууллагад «Хэрэглэгчид» (`/settings/members`, tab-гүй, зөвхөн гишүүдийн жагсаалт) «Үйлчилгээ»-ний дээр;
  - «Гишүүд ба эрх» → «Дүр ба эрх» (зөвхөн дүр ба матриц, зөвхөн админ). Нэгдэх хүсэлтийг «Ирсэн хүсэлт»-д шийднэ;
  - «Байгууллагын профайл» хуудаснаас «Үндсэн тохиргоо» (цагийн бүс, хэл, валют) карт хасагдсан (утсанд хэвээр);
  - «Элсэх QR ба маягт» тусдаа дэлгэц (`/settings/join`), «Байгууллагын профайл»-ын доор, зөвхөн админ;
  - «Гарын үсэг» (`/signing`) цэснээс гарч «Үйлчилгээ»-д карт болсон (`signing.read`).
- **Хувийн самбар:** «Тойм» ба «Үйл явдал» tab. «Үйл явдал» нь зөвхөн өөрийн үйлдэл. «Миний аппууд» карт хасагдсан
  (аппууд цэсэнд); хэтэвч ба «Танд хийх зүйл», «Нэвтрэлт ба хамгаалалт» ба байгууллагууд тус бүр хоёр багана.
- **Байгууллагын самбар:** «Үйл явдал» tab-д хувийн мэдэгдэл харагдахаа больсон. «Гишүүн урих» болон гишүүдийн
  холбоосууд «Хэрэглэгчид» (`/settings/members`) руу очно.
- **«Хэрэглэгчид»:** «Хүн урих» товч — байгууллагын элсэх холбоосыг хуулах эсвэл «Элсэх QR ба маягт» руу.
- **«Үйлчилгээ»:** гэрт «Гарын үсэг зурах», «Баримтын сан»; байгууллагад «Гарын үсэг». Easy горим ижил гурвыг л
  харуулна (Easy-д зориулсан бусад картууд хасагдсан).
- **Мессеж — өөрийн thread:** хариулах эрхтэй ажилтан өөрийн иргэний яриагаа байгууллагын талд ч харж, байгууллагын
  ажлын орчноос бичвэл байгууллагын нэрээр хариулна (migration 00198, `registry.post_message`).
- **Шалгасан:** menu, appinstall, access, messages DB тест, migration up/down, `tsc`, `eslint`, vitest 565/565.

## [1.136.0] - 2026-11-11

### Changed — Байгууллагын самбарын эхний tab «Тойм» (2026-11-11)

- **Юу:** `/organisation/dashboard`-ийн эхний tab «Профайл» биш «Тойм» гэж нэрлэгдэнэ (desktop ба утас).
- **Хаана:** `core.dashboard.overview` түлхүүр.

### Changed — «Мессеж» дотор Ирсэн, Илгээсэн хүсэлт, Мэдэгдэл tab (2026-11-11)

- **Юу:** `/account/messages` дээр дөрвөн tab: «Мессеж», «Ирсэн хүсэлт» (`/account/messages/inbox`), «Илгээсэн хүсэлт»
  (`/account/messages/outbox`), «Мэдэгдэл» (`/account/messages/notifications`). Сүүлийн гурав нь «Хүсэлт»-ийн
  жагсаалттай яг адил (`features/home/inbox`, `outbox`, `notifications`).
  `/account/requests/*` хэвээр.
- **Хаана:** `frontend/src/app/(account)/account/messages/layout.tsx`, `shared/settings-tabs.ts` (`MESSAGES_TABS`).

### Changed — OAuth зөвшөөрлийн дэлгэцийн шинэ загвар (2026-11-11)

- **Юу:** `/oauth/consent` шинэ загвараар:
  - апп → платформ гэсэн icon, «<Апп>-д нэвтрэх үү?» гарчиг, ямар хаяг (redirect URI-ийн host) нэвтрэхийг хүсэж буйг заана;
  - нэвтэрсэн хүний нэр, и-мэйл, «Солих» (гараад, нэвтэрч, яг энэ хүсэлт рүү буцна);
  - эрх бүр icon, богино гарчиг, тайлбар, scope нэртэй;
  - тэнцүү «Татгалзах / Зөвшөөрөх», буцах хаяг ба нууц үг хуваалцахгүй гэсэн тэмдэглэл, хөлд нууцлал, нөхцөл, тусламж.
- **API:** `GET /api/v1/oauth2/consent` нэмж `user_name`, `user_email`, scope бүрт `title`, `title_mn` буцаана.
  `pkg/nexus.SSOScope` өөрчлөгдөөгүй.
- **Хаана:** `backend/internal/workspace/ssoprovider/{consent,scopes,rail}.go`,
  `frontend/src/features/sso-clients/consent-screen.tsx` (route нь хэвээр).
- **Шалгасан:** ssoprovider DB тест, `tsc`, `eslint`, vitest 565/565 (хоёр өөрчлөлтөд).

## [1.135.1] - 2026-11-10

### Removed — Нэвтрэх хуудаснаас «Элсэх QR» тайлбар (2026-11-10)

- **Юу:** Нэвтрэх хуудасны хажуугийн баганаас «Элсэх QR `/join/<slug>`» карт хасагдсан. Байгууллагын нэгдэх QR өөрөө
  хэвээр, зөвхөн нэвтрэх дэлгэц дээрх тайлбар нь хасагдсан.
- **Хаана:** `frontend/src/features/site/login/sign-in-column.tsx`.
- **Шалгасан:** `tsc`, `eslint`, vitest 564/564, `format:check`.

## [1.135.0] - 2026-11-10

### Added — Мессеж: ажилтнуудын чат ба иргэн байгууллагад бичих (2026-11-10)

- **Юу:** Цөмийн built-in чадвар (апп биш). Хоёр төрлийн яриа:
  - нэг байгууллагын ажилтнууд 1:1 эсвэл бүлгээр чатлана;
  - иргэн жагсаалтад байгаа дурын байгууллагад бичнэ, `messages.reply` эрхтэй ажилтнууд (анхдагчаар manager, мөн админ)
    байгууллагын нэрээр хамтдаа хариулна. Иргэн хариуг байгууллагын нэрээр, доор нь ажилтны нэрийг жижгээр харна.
- **Хамгаалалт:** migration 00197 — гурван хүснэгт RLS-тэй, хэн уншихыг `registry.may_read_conversation` ганцаараа шийднэ;
  бичих бүх үйлдэл SECURITY DEFINER функцээр (блок, 60 секундэд 30 мессеж). Өөр байгууллага, эрхгүй гишүүн thread харахгүй.
- **Хаана:** цэсэнд «Мессеж» (хоёр workspace), `/account/messages` (хоёр багана, утсанд жагсаалт → thread),
  header-т уншаагүйн тоо, «Байгууллагад нэгдэх» хайлтад «Мессеж бичих». Мэдэгдэл хонхонд — уншаагүй багц бүрт нэг.
- **API:** `/api/v1/messages/…` ([docs/MESSAGES.md](docs/MESSAGES.md)).
- **Шалгасан:** backend бүх тест (test DB, RLS-ийг tenant role-оор; иргэний мессеж зөвхөн `messages.reply` эзэмшигчид мэдэгдэл
  болж очих, энгийн гишүүнд харагдахгүй байх тест), frontend `tsc` + 564 тест, `format:check`.

## [1.134.0] - 2026-11-10

### Added — Апп-д зориулсан гурван ерөнхий чадвар (2026-11-10)

- **Юу:** `pkg/nexus`-д нэмэлт (эвдэхгүй) өөрчлөлт. Тусдаа repo-д бичигдсэн апп (жишээ нь Мессеж апп `mn.gerege.messenger`)
  платформын хүснэгтэд хандалгүйгээр ашиглана:
  - `UserClaims.Name` — дуудагчийн нэр (session-ийн одоо байгаа асуулгаас, impersonation үед тухайн хүнийх);
  - `nexus.Organisations` (`Find`, `Search`, `ByID`) — жагсаалтад байгаа байгууллагыг slug, нэрээр олох
    (хаалттай, түдгэлзсэн, sandbox, устгагдах гэж буй, хүний гэр олдохгүй); `nexustest.NewHome`;
  - `MenuDefinition.Badge` — `/api/…` зам; бүрхүүл 30 секунд тутам `{count}`-ийг уншиж цэсний мөр, tile дээр харуулна.
- **Бүрхүүл:** апп-ийн frame дэлгэц (`/apps/frame/…`, `/account/frame/…`) хуудасны query-г `/r/…` руу дамжуулна (`ws`-ээс бусад),
  мэдэгдлийн холбоос тухайн зүйлийг шууд нээнэ.
- **Баримт:** `docs/MODULES.md` «Цэсний badge», `docs/SHELL_CONTRACT.md` frame-ийн query.
- **Шалгасан:** `go vet`, `pkg/nexus` golden, person/menu/auth/appinstall/server тест, frontend `tsc` + 545 тест, `format:check`.

## [1.133.12] - 2026-11-10

### Changed — «eID» биш «e-ID» гэж бичнэ (2026-11-10)

- **Юу:** Хэрэглэгчид харагдах бүх текст (frontend i18n, сайт, алдааны мессеж, native апп), баримт, кодын тайлбарт «eID» → «e-ID»,
  «eID Mongolia» → «e-ID Mongolia». Кодын нэрс (`EIDWidget`, `EID_*`, `eid`) хэвээр.
- **Хөндөөгүй:** `backend/db/migrations` (аль хэдийн ажилласан), өмнөх CHANGELOG бичлэгүүд.
- **Шалгасан:** `go build`, `go vet`, eID/operator/accounts/knowledge тест, AI мэдлэгийн багц дахин үүсгэсэн, frontend `tsc` + 540 тест, doc link шалгалт.

## [1.133.11] - 2026-11-10

### Changed — «Бидний тухай» нэг хуудас (2026-11-10)

- **Юу:** Нийтийн сайтын «Дэд системүүд», «Танилт», «Аюулгүй байдал» гурвыг `/about` («Бидний тухай») нэг хуудсанд
  нэгтгэв; цэс, footer-т нэг мөр. Хуучин `/subsystems`, `/identity`, `/security` нь `/about#subsystems|identity|security` руу шилжинэ.
- **Хаана:** `frontend/src/features/site/about-page.tsx`, гурван page компонент зөвхөн хэсгээ зурна, `site-header.tsx`, `site-footer.tsx`.
- **Шалгасан:** `tsc`, `eslint`, `tests/public-routes.test.ts`.

## [1.133.10] - 2026-11-10

### Added — Үйлчилгээний нөхцөлийн хуудас (2026-11-10)

- **Юу:** Нийтийн сайтад `/terms` (Үйлчилгээний нөхцөл · Terms of Service), монгол ба англиар; footer-т холбоос.
- **Яагаад:** Facebook, Google, X зэрэг нэвтрэх үйлчилгээ, цаашдын төслүүд Terms URL шаарддаг.
- **Хаана:** `frontend/src/features/site/legal-page.tsx` (`TermsPage`), `app/(public)/terms`, `shell/public-routes.ts`.
- **Шалгасан:** `tsc`, `eslint`, `tests/public-routes.test.ts`.

## [1.133.9] - 2026-11-10

### Added — Нууцлалын бодлого ба мэдээлэл устгуулах хуудас (2026-11-10)

- **Юу:** Нийтийн сайтад `/privacy` (Нууцлалын бодлого) ба `/data-deletion` (Мэдээлэл устгуулах),
  монгол ба англиар. Footer-ийн «Нөөц» хэсэгт холбоос. Холбоо барих хаяг `privacy@gerege.mn`.
- **Яагаад:** Meta Facebook Login аппыг Live болгоход Privacy Policy URL ба Data Deletion
  Instructions URL заавал шаарддаг; nexus.gerege.net дээр хоёулаа 404 байсан.
- **Хаана:** `frontend/src/features/site/legal-page.tsx`, `app/(public)/privacy`, `app/(public)/data-deletion`,
  `shell/public-routes.ts` (`SITE_PATHS`).
- **Шалгасан:** `tsc`, `eslint`, `tests/public-routes.test.ts`.

## [1.133.8] - 2026-11-09

### Changed — Easy горимын самбар Contract MN-ий загвараар (2026-11-09)

- **Юу:**
  - `/board`-ийн header брэндийн өнгөн дэвсгэртэй болсон. Лого цагаан дугуй дээр, хонх ба account
    тунгалаг товч. Цэс гурав болсон: «Үйлчилгээ» (нүүр, нэвтэрсний дараа энд ирнэ), «Самбар», «Тохиргоо».
  - «Самбар» хуучин «Нүүр», «Тайлан» хоёрыг нэгтгэнэ. Зүүн цэстэй: «Тойм», «Тайлан».
  - Байгууллагын тохиргооны цэс бүлэгтэй болсон: «Байгууллага» (Профайл, Хэрэглэгчид ба эрх, Нэгдэх хаалга),
    «Төлбөр» (Төлбөр, багц), «Хөгжүүлэгч» (Холболт, API). «Үндсэн тохиргоо» board-оос хасагдсан; цагийн бүс,
    хэл, валют Classic-ийн `/settings/general`-д хэвээр.
  - Шинэ «Төлбөр, багц» дэлгэц: операторын тогтоосон хязгаар (хэрэглэгч, хадгалах сан, сарын AI дуудлага),
    тус бүрийн одоогийн хэрэглээ, энэ сарын үйлдлийн тоо. Зөвхөн уншина — төлбөр төлөх нь аппын ажил.
    Backend: `GET /api/v1/tenant/plan`, ямар ч гишүүнд.
  - «Хэрэглэгчид ба эрх»-ээс үүргийн картууд хасагдсан (эрхийн матриц хэвээр).
  - Account цэсний хэл, загвар, самбарын сонголт шошготой, бүтэн өргөн бөөрөнхий мөр болсон; «Ажлын орчин»
    цонх жижгэрч, байгууллагууд нэг жагсаалтад орсон.
  - Утсан дээрх доод цэс хөвөгч, бүдэг шилэн бөөрөнхий хэлбэртэй болсон: board болон workspace,
    console-ийн утасны frame.
  - Account цэсний «Ажлын орчин» карт хулганаар заахад дэвсгэргүй болдог байсныг засав:
    `var(--surface)` гэх тодорхойлогдоогүй хувьсагч ашигладаг байсан. Картын булан 16px болсон.
- **Яагаад:** Contract MN-ий самбарыг жишээ болгож авсан.
- **Хаана:** `frontend/src/features/board/{frame,side-menu,dash-menu,me,me-report,org,overview,settings,me-settings,board-shell,billing,people,workspace-popup}.tsx`,
  `frontend/src/features/board/api.ts`, `backend/internal/workspace/profile/tenant_plan.go`,
  `frontend/src/shared/tab-pill.ts`, `frontend/src/shell/{phone-frame,user-menu,layout}.tsx`.
- **Хэрхэн шалгасан:** `tsc`, `eslint`, `prettier`, `vitest` (540 тест); `TestTheTenantPlan` (квотгүй →
  хязгааргүй; квоттой → хязгаар ба зөвхөн өөрийн байгууллагын хэрэглээ), middleware-ийн бичлэг шинэчлэгдсэн. Локал дээр 390, 900, 1024, 1366
  өргөнд цайвар, бараан горимоор screenshot авч харсан.
- **Үлдсэн:** Workspace-ийн утасны frame-ийг локал дээр нээж харж чадаагүй, `/work` session-ийг дуусгадаг.
  Зөвхөн кодын шалгалттай.

### Fixed — AI санах ой нэргүй гарын үсэг дээр зогсдоггүй болсон (2026-11-09)

- **Юу:** Гарын үсгийн мөрийн `signer_name` эсвэл `on_behalf_of_name` NULL байхад AI санах ойн
  шинэчлэл бүхэлдээ «cannot scan NULL into *string» алдаагаар зогсдог байсан. Одоо хоосон утгаар уншина.
- **Хаана:** `backend/internal/workspace/ai/memory/memory.go`, тест `memory_test.go`.
- **Хэрхэн шалгасан:** Тест засваргүйгээр унаж, засвартай давсан (`TEST_DATABASE_URL`-тэй).

## [1.133.7] - 2026-11-09

### Fixed — Хэрэглэгч тасалсан хүсэлт алдаа болж тоологдохоо больсон (2026-11-09)

- **Юу:** Хүсэлтийн context цуцлагдсан, өөрөөр хэлбэл client хариуг хүлээлгүй тасарсан бол access log ба
  `http_server_request_duration_seconds` түүнийг 499 гэж бичнэ. Энэ нь 5xx биш тул INFO түвшинд бичигдэнэ.
  `ObserveExternal` цуцлагдсан гадаад дуудлагыг `status="error"` гэж тоолохоо больсон. eID-ийн
  «session poll failed» WARN ч цуцлалт дээр бичигдэхгүй. Хугацаа дуусах (deadline) нь өмнөх шигээ алдаа хэвээр.
- **Яагаад:** Иргэн eID-ийн long-poll-ын үеэр tab-аа хаах эсвэл цуцлахад poll `context canceled`-ээр
  тасардаг. Үүнийг eID-ийн алдаа гэж тоолж, 502 гэж бичдэг байв. Сүүлийн 7 хоногт nexus-ийн 12 poll
  алдаа бүгд ийм байв, petronet-д 9. Ачаалал бага үед хэдхэн ийм тасралт хангалттай:
  `NexusExternalSystemFailing` (eid) болон `NexusAPIErrorBudgetBurningFast` хоёулаа хуурамчаар өдөөгдөнө.
- **Хаана:** `backend/internal/platform/telemetry/{metrics,logging,external}.go` (`responseStatus`),
  `backend/internal/workspace/identity/eid/eid.go`.
- **Хэрхэн шалгасан:** Шинэ хоёр тест (`TestCancelledExternalCallIsNotAnError`, `TestClientGoneIsNot5xx`)
  засваргүй үед унаж, засвартай давна. `go test ./...` бүгд давсан. Шалтгааныг Loki-ийн 7 хоногийн лог ба
  Prometheus-ийн `external_request_duration_seconds`-аас тогтоосон.
- **Үлдсэн:** `/profile/eid/{resource}` дээр «eid person record refused by the CA» (403 → 502) гарсаар
  байна. Энэ нь RP-ийн эрхийн тохиргооны асуудал, өөрчлөөгүй.

## [1.133.6] - 2026-11-09

### Removed — Embed хостын тусдаа «утасны апп» shell (2026-11-09)

- **Юу:** `embed.*` хост дээр гардаг тусдаа shell (өөрийн header, tab bar, «Тохиргоо» таб, 480px багана) болон
  `src/shell/embed-settings.tsx` устав. Embed хост одоо ердийн responsive layout-аар гарна: утсанд mobile, өргөн
  дэлгэцэнд desktop. Гэрийн утасны дэлгэц embed-ийн онцгой нөхцөлгүй болов; edge views-ийн «Mini app» карт хасагдав.
- **Яагаад:** Mobile responsive layout өөрөө embed-ийн харагдац болно — хоёр дахь shell давхардал байв.
- **Үлдсэн:** `/embed` нэвтрэх хаалга (`POST /auth/embed/exchange`) хэвээр — хостын launch-ийг session болгоно.
- **Хаана:** `frontend/src/shell/layout.tsx`, `src/shared/hooks/use-phone.ts`,
  `src/features/home/person-home-mobile.tsx`, `src/features/line/edge-views.tsx`.
- **Шалгасан:** `tsc`, vitest 540/540, eslint, prettier.

## [1.133.5] - 2026-11-09

### Fixed — Модулийн хуудас камер ашиглаж чадна (2026-11-09)

- **Юу:** Модулийн өөрийн хуудас (`/r/…`) одоо `Permissions-Policy: camera=(self)` авч, бүрхүүлийн frame нь
  `allow="camera"`-тэй боллоо. Скан хийх дэлгэц (жишээ нь MedIS Мөшгөлтийн савлагаа уншуулах) камераа нээж чадна.
  Бусад бүх хариу `camera=()` хэвээр, гуравдагч этгээдийн мини апп (`/apps/ext/…`) төхөөрөмжийн эрхгүй хэвээр.
- **Яагаад:** Цөм бүх хариунд `camera=()` илгээдэг байсан тул frame доторх скан дэлгэц камер нээж чадахгүй байв.
- **Хаана:** `backend/internal/platform/security/security.go`, `frontend/src/shell/module-frame.tsx`.
- **Шалгасан:** `TestOnlyModulePagesMayBeFramedAndOnlyByThisOrigin` (камер `/r/`-д л), `tsc`.

## [1.133.4] - 2026-11-09

### Changed — Хамаарлын шинэчлэл (2026-11-09)

- **Юу:** Dependabot-ийн дөрвөн PR (#116 Go, #117 next 16.4.5, #118 GitHub Actions, #119 frontend npm 12 багц)
  нэг PR-д нэгтгэгдэв.
- **Шалгасан:** `go build`, `go test ./...`, `tsc`, vitest 540/540, eslint (0 алдаа), prettier.

## [1.133.3] - 2026-11-09

### Changed — Баталгаажуулах кодын захиа HTML болов (2026-11-09)

- **Юу:** И-мэйл солих кодын захиа брэндийн гарчиг, өнгөт тууз, голд нь том тод код, «Кодыг хэнд ч бүү дамжуул»
  анхааруулга, яагаад ирснийг хэлсэн тайлбартай HTML захиа болов (англи хураангуйтай). Gmail зэрэг нь кодыг таньж
  «Copy code» гаргана. Хаяг солигдсон тухай захиа ижил хэлбэртэй. Gateway-ээр явдаг бусад энгийн текст захиа
  (тайлан, мэдэгдэл) одоо escape хийгдэж, мөр шилжилтээ хадгална (`<br>`).
- **Яагаад:** Gateway-ийн `body` нь HTML тул энгийн текстийн мөрүүд нийлж, код бусад үгтэй холилдож байв.
- **Хаана:** `../backend/internal/workspace/profile/mail.go` (шинэ), `profile/email.go`,
  `../backend/internal/platform/geregecore/email.go` (`Email.HTML`), `../backend/internal/server/app/wire.go`.
- **Шалгасан:** `TestCodeLetter`, `TestHTMLBody` (шинэ), profile/geregecore/server тест.

### Changed — «Апп болгож суулгах» тайлбартай хуудас болов (2026-11-09)

- **Юу:** Дэлгэц бүрийн буланд хөвж байсан «Апп болгож суулгах» товч хасагдлаа. Оронд нь хувийн тохиргооны цэсэнд
  «Холболт»-ын доор «Апп болгож суулгах» (`/board/settings/install`) хуудас нэмэгдэв: яагаад суулгах, энэ
  төхөөрөмж дээр хэрхэн — хөтөч суулгаж чадвал «Суулгах» товч, iPhone/iPad дээр алхам алхмаар заавар, бусад
  хөтөчид цэснээс суулгах арга (Chrome/Edge, Android, Safari Mac, Firefox), суусан бол «суусан байна».
- **Яагаад:** Хөвөгч товч дэлгэцийн агуулгыг халхалж, юу хийхийг тайлбарладаггүй байв.
- **Хаана:** `frontend/src/features/board/me-install.tsx` (хуучин `src/shell/install-app.tsx`),
  `me-settings.tsx`, `src/app/providers.tsx`, `src/shared/i18n/addons/board.ts`.
- **Шалгасан:** `tsc`, vitest 540/540, prettier.

### Fixed — Самбарын «Холболт» хуудас орчуулгын түлхүүр харуулдаг байв (2026-11-09)

- **Юу:** `/board/settings/integrations` ба байгууллагын самбарын «Холболт», «API» хуудсанд `integrations.view.title`
  мэт түлхүүр гарч байсныг засав — одоо монгол, англи бичвэр гарна.
- **Яагаад:** Эдгээр хуудас `(account)`/`(organisation)` route-ийн page-ийг шууд дууддаг тул тухайн route-ийн
  `layout.tsx` (толь ачаалагч) ажилладаггүй байв.
- **Хаана:** `frontend/src/app/(board)/board/settings/[[...part]]/page.tsx`,
  `frontend/src/app/(board)/board/org/settings/[[...part]]/page.tsx`.
- **Шалгасан:** `tsc`, vitest 540/540.

## [1.133.2] - 2026-11-09

### Fixed — Passkey нь нэр, нууц үгийн нэвтрэлтийг дагана (2026-11-09)

- **Юу:** `auth.username_login` унтраалттай бол `auth.passkey_login` асаалттай байсан ч passkey унтарна: нэвтрэх
  картанд товч гарахгүй, `/auth/passkey/*` ба шинэ passkey бүртгэх `/profile/passkeys/begin`, `/profile/passkeys`
  403 `sign_in_method_disabled` буцаана. Профайлын Passkey карт, утасны тохиргооны мөр, нүүрний «Passkey нэмэх»
  санал ба хамгаалалтын мөр нуугдана. Бүртгэсэн passkey-үүд устахгүй.
- **Яагаад:** Нэр, нууц үгийн нэвтрэлтгүй суулгац дээр passkey тусдаа нэвтрэх зам болж үлдэж байв.
- **Хаана:** `../backend/internal/workspace/auth/signin_methods.go`, `../backend/internal/workspace/identity/routes.go`,
  `../backend/internal/platform/settings/keys.go`, `frontend/src/features/profile/passkeys-section.tsx`,
  `settings-phone.tsx`, `frontend/src/features/home/home-board.tsx`.
- **Шалгасан:** `TestPasskeyFollowsUsername` (шинэ), auth/identity тест, `tsc`, vitest, prettier.

## [1.133.1] - 2026-11-09

### Changed — Бүртгэлийн цэсэнд «Миний профайл» хасагдаж, «Тохиргоо» ганцаар үлдсэн (2026-11-09)

- **Юу:** Бүртгэлийн цэснээс «Миний профайл» мөр хасагдаж, «Тохиргоо» ганцаар үлдсэн. Энэ нь дараах гурван цэст хамаатай:
  ширээний цэс, утасны цэс, embed-ийн тохиргоо. Утасны цэс одоо «Мэдэгдэл», «Тохиргоо», «Гарах» гэсэн мөрүүдтэй.
  Easy горимын (`/board`) цэсэнд аль хэдийн зөвхөн «Тохиргоо» байсан тул өөрчлөгдөөгүй.
- **Яагаад:** Хоёр мөр нэг дэлгэц болсон байсан. Хэрэглэгчийн хүсэлтээр (gerege.net) энгийн нь болох «Тохиргоо»-г
  үлдээсэн.
- **Хаана:** `frontend/src/shell/user-menu.tsx`, `phone-account-menu.tsx` (`PROFILE_HREF` хасагдсан),
  `embed-settings.tsx`, `frontend/tests/phone-account-menu.test.tsx`.
- **Хэрхэн шалгасан:** `tsc --noEmit`, `eslint`, `vitest run`.
- **Үлдсэн:** `/account/dashboard` хуудас хэвээр, «Нүүр»-ээр хүрнэ.

### Fixed — Нэвтрэх хуудасны багана бараан горимд уншигддаг болсон (2026-11-09)

- **Юу:** `/login`-ийн баруун багана `html.dark` үед theme-ийн `card` дэвсгэр, `foreground` бичгийг авна. «Нүүр»
  холбоос, тусламжийн тэмдэг, зохиогчийн эрхийн мөр мөн токен өнгөтэй болсон. Зүүн талын зураг ба хэлний
  сэлгэгч цайвар хэвээр. Цайвар горимд юу ч өөрчлөгдөөгүй.
- **Яагаад:** Login artboard цайвар бөгөөд баганыг `#ffffff` дэвсгэр, `#2b3664` бичгээр хатуу зурсан, харин
  доторх маягт (гарчиг, шошго, талбар) theme-ийн токен ашигладаг. Бараан горимд гарчиг, шошго цагаан багана
  дээр цайвар өнгөөр гарч уншигдахгүй байв. Системийн өнгийг дагадаг distribution (vending.mn) дээр илэрсэн;
  бүрхүүлд бараан горим сонгоод гарсан хэн ч мөн адил харна.
- **Хаана:** `frontend/src/features/site/login/sign-in-column.tsx` (`dark:` variant-ууд), PR #114.
- **Хэрхэн шалгасан:** `prettier --check`, `tsc --noEmit`, `eslint`, `vitest run`; dev сервер дээр `/login`
  1440px — бараан: багана `rgb(21, 29, 68)`, гарчиг `rgb(238, 241, 251)`; цайвар: өмнөх шигээ.
- **Үлдсэн:** `/opening`, `/login/bind` өөр frame (`features/auth/sign-in-frame`) ашигладаг — шалгаагүй.

## [1.133.0] - 2026-11-09

### Added — Суурь (core) аппыг консолоос тохируулах (2026-11-09)

- **Юу:** Оператор App Store-ын байгууллагын аппыг «Эрх» цонхноос **«Суурь апп»** болгож болно. Суурь апп нь
  `platform.Options.CoreApps`-ийн адил бүх байгууллага, хүн бүрийн гэрт өөрөө суугдана. Зөвшөөрлийн жагсаалт ба
  audience түүнийг хаахгүй, админ унтрааж, хасаж чадахгүй. Хадгалмагц тухайн replica шууд суулгана. «Бүгд»
  эсвэл «Зөвхөн сонгосон» руу буцаахад апп энгийн апп болж, суулгалт нь хэвээр үлдэнэ. Дэлгүүрт «Суурь апп»
  тэмдэгтэй харагдана.
- **Яагаад:** Суурь аппыг өмнө нь зөвхөн distribution-ий код (`CoreApps`) зарладаг байсан тул нэмэх, хасах бүрд
  release, deploy хийх шаардлагатай байв. Default ба суурь аппын sweep file горимд зөвхөн асахад ажилладаг
  байсан тул deploy-оос хойш үүссэн байгууллагад тэдгээр апп суудаггүй байв. Одоо sweep минут тутам, хоёр горимд
  хоёуланд нь ажиллана.
- **Хаана:** migration `00196_core_apps.sql` (`registry.core_apps`),
  `backend/internal/workspace/appinstall/core.go`, `backend/internal/console/catalog/audience.go`
  (`PUT /catalog/audience/{id}` `{"core": true}`, зөвхөн байгууллагын апп), `local.go` (`core`),
  `frontend/src/features/console/app-audience.tsx`, `app-store.tsx`, `../docs/DISTRIBUTION.md`, `../docs/APPS.md`.
- **Шалгасан:** `TestAnAppTheConsoleMadeCoreIsEveryOrganisations` (шинэ), appinstall/console/migrations DB тест,
  vitest 540/540, `tsc`, eslint.

## [1.132.1] - 2026-11-09

### Fixed — Суулгасан апп утсан дээр: header, tab, гарах (2026-11-09)

- **Юу:** Easy горимын header гүйлгэхэд дээшээ алга болдог байсан — одоо дээд талд наалдаж үлдэнэ. Утасны доод
  tab жижиг байсан (52px, 11.5px) — classic shell-ийнх шиг 64px, 13px, дүрс 24px. Суулгасан аппаас (PWA) гарахад
  landing руу биш нэвтрэх хуудас (`/login`) руу очно. iPhone/iPad дээр «Апп болгож суулгах» юу ч хийдэггүй мэт
  байсан (iOS хуудаснаас суулгах цонх нээхийг зөвшөөрдөггүй) — одоо дарахад 4 алхамтай дэлгэрэнгүй заавар нээгдэнэ;
  хөвөгч карт утасны доод tab-ын дээгүүр биш, дээр нь гарна.
- **Хаана:** `frontend/src/features/board/frame.tsx`, `frontend/src/shell/sign-out.ts`,
  `frontend/src/shell/install-app.tsx`, `frontend/src/shared/i18n/web.ts`.
- **Шалгасан:** `tests/sign-out.test.ts` (шинэ тохиолдол); vitest 540/540, `tsc`, eslint, prettier.

## [1.132.0] - 2026-11-09

### Added — «Апп болгож суулгах»: платформыг хөтчөөс апп болгож суулгах (2026-11-08)

- **Юу:** `public/sw.js` болон `app/manifest.ts` байсан ч worker-ийг хэн ч бүртгэдэггүй, суулгах товч
  байхгүй байсан. Одоо хуудас ачаалагдсаны дараа worker бүртгэгдэнэ (зөвхөн production), дэлгэцийн баруун
  доод буланд хөвөгч «Апп болгож суулгах» санал гарна (цэсэнд нэмэгдэхгүй; ✕-ээр хаавал дахин гарахгүй): Chrome / Edge / Android дээр хөтчийн өөрийн суулгах цонх, iPhone / iPad
  дээр «Хуваалцах → Нүүр дэлгэцэд нэмэх» заавар; суусан эсвэл аль нь ч боломжгүй бол харагдахгүй. Суусан апп нүүр (landing) хуудсаар биш хүний
  нүүрээр (`/account/dashboard`; Easy горимд `/board`, нэвтрээгүй бол нэвтрэх) нээгдэнэ — distribution
  (contract.mn) `/`-д өөрийн landing тавьдаг.
- **Хаана:** `frontend/src/shared/pwa.ts` (`useInstall`, `useServiceWorker`), `frontend/src/shell/install-app.tsx`,
  `frontend/src/app/providers.tsx`, `frontend/src/app/manifest.ts`, `frontend/src/shared/i18n/web.ts`.
  Бүтээгдэхүүн (contract.mn г.м) өөрийн цэсэнд `useInstall()`-ийг шууд ашиглана.
- **Шалгасан:** `tests/pwa.test.ts`; vitest бүхэлдээ 539/539, `tsc`, eslint, prettier.

### Changed — Одоо байгаа хаягаа баталгаажуулах боломж (2026-11-08)

- **Юу:** `POST /profile/email/start` дансны одоо байгаа хаягийг үргэлж `email_unchanged`-аар татгалздаг байсан тул
  баталгаажаагүй хаягаа батлах арга байгаагүй. Одоо баталгаажаагүй бол тэр хаяг руу ч код илгээнэ (батлахад
  хаяг өөрчлөгдөхгүй, `VERIFIED` болно); баталгаажсан бол өмнөх шигээ `email_unchanged`.
- **Хаана:** `backend/internal/workspace/profile/email.go`.
- **Шалгасан:** `TestTheAddressHeldIsVerifiedByItsCodeThenRefused`; profile-ийн и-мэйлийн тестүүд бүгд (11) DB-тэй.

### Added — eID-ийн хүний мэдээлэл модульд (2026-11-08)

- **Юу:** `nexus.SignerIdentity`-д `CivilID`, `FamilyName`, `FirstNameEn`, `LastNameEn`, `BirthDate`, `Gender` нэмэгдэв —
  eID буцаадаг ч adapter хаядаг байсан хүний өөрийн мэдээлэл. Гэрээний талыг (иргэний бүртгэл, ургийн овог, төрсөн
  огноо, хүйс) баримтад бичих модульд хэрэгтэй. Танилтын арга, баталгаажуулалт, цаг зэрэг платформынх хэвээр үлдэнэ.
- **Хаана:** `backend/pkg/nexus/identity_rails.go`, `backend/internal/workspace/identity/eid/nexus_adapter.go`,
  `backend/pkg/nexus/testdata/api.txt`, `api_changes.txt`.
- **Шалгасан:** `go test ./pkg/nexus ./internal/workspace/identity/eid`.

## [1.131.1] - 2026-11-08

### Fixed — Core апп консолын жагсаалтаас үл хамааран нээлттэй (2026-11-08)

- **Юу:** `platform.Options.CoreApps`-ийн апп бүх байгууллагад суудаг ч gate (`AppInstalled`), цэс, дэлгүүр,
  автомат шинэчлэлт консолын зөвшөөрлийн жагсаалт (`registry.tenant_app_access`) ба org audience-ийг дахин
  уншиж хаадаг байв — суусан апп `403` өгнө (api.gerege.mn дээр `mn.gerege.api.gateway`). Одоо `allowedSQL`
  ба `allowance.has` core аппыг үргэлж зөвшөөрнө.
- **Distribution:** апп-аа бүх байгууллагын суурь болгохдоо `host.Options.CoreApps`-д нэрлэнэ
  ([DISTRIBUTION.md](docs/DISTRIBUTION.md)).
- **Шалгасан:** `TestAllowedAppsACoreAppIsOpenWhateverTheList`, appinstall/menu/console/server DB тест.

## [1.131.0] - 2026-11-08

### Added — Консолд анх нэвтрэхэд хөгжүүлэгч байгууллагын анхны админыг eID-ээр (2026-11-08)

- **Юу:** оператор консол руу нэвтэрмэгц хөгжүүлэгч (root) байгууллагад идэвхтэй админ байхгүй бол «Хөгжүүлэгч
  байгууллагын анхны админ» цонх eID QR-ийг шууд харуулна; баталсан хүн платформын хүн, root-ийн админ болно.
  «Дараа» — дараагийн нэвтрэлт хүртэл. Түр токен үгүй: операторын session ба `tenant.create` эрхийн доор.
- **Хаана:** `console/tenants/root_admin.go` (`GET/POST /api/platform/v1/root-admin`, админ байвал 409),
  `tenants.GrantRootAdmin`; `features/console/root-admin-prompt.tsx`, `app/cp/layout.tsx`.
- **Нэр:** «Профайл ба eID» → «Профайл» (цэс, дэлгэцийн гарчиг).
- **Шалгасан:** консол ба server DB тест (шинэ `TestTheRootTenantsFirstAdmin`), route table, frontend 537 тест,
  tsc, prettier, eslint, i18n. Браузерт бүтэн урсгалыг туршаагүй.

## [1.130.1] - 2026-11-08

### Fixed — Easy горимын толгой: нэг мөр, таблетын дүрсний цэс (2026-11-08)

- **Толгой давхарлахгүй:** дунд өргөнд хонх, бүртгэлийн товч доод мөр рүү унадаг байсан; толгой нэг мөрөнд, нэр
  1024px-ээс харагдана, брэнд шаардлагатай үед тасарна.
- **Цэс:** desktop — текст таб; таблет (768–1024px) — саарал саванд идэвхтэй нь нэртэй, бусад нь дүрс tile; утас —
  доод таб мөр. Зүүн цэсийн мобайл мөр ижил загвартай.
- **52px:** «Үндсэн тохиргоо»-ны dropdown 44px байсныг 52 болгов (браузерт хэмжиж шалгасан).
- **Шалгасан:** frontend 537 тест, `tsc`, prettier, eslint, i18n.

## [1.130.0] - 2026-11-08

### Changed — Easy горим: board-ийн дэлгэцүүд, ажлын орчны дүрэм (2026-11-08)

- **Нэр:** Custom самбар → **Easy горим** («Самбар: Classic | Easy»; дотоод утга `custom` хэвээр).
- **ДҮРЭМ** (`CLAUDE.md`, `docs/DISTRIBUTION.md`): Easy горимыг distribution бүр дураараа өөрчилж, өөрийнхөөрөө
  customize хийж болно; цөмд хоёр нөхцөл үлдэнэ — хуудас солиход ажлын орчин өөрөө солигдохгүй, эрхийг сервер шийднэ.
- **Ажлын орчин өөрөө солигдохгүй:** байгууллагын board хуудсууд хувийн орчноос автоматаар шилжүүлдэг байсныг
  авав; толгой, брэндийн доорх мөр, баруун доод булангийн watermark үргэлж session-ий бодит орчныг харуулна
  (хувийн орчинд «Эзэн»).
- **Шинэ дэлгэцүүд:** Мэдэгдэл (`/board/notifications`), Хэрэглэгчид ба эрх + эрхийн матриц
  (`/board/org/settings/access`), байгууллагын нүүр (`pulse.tsx`), Нүүр (ContractMN-ийн санаагаар), Тойм
  (хугацааны харьцуулалт), хувийн ба байгууллагын үйлчилгээний каталог (`catalog.tsx`).
- **Зүүн цэс** (`side-menu.tsx`): тохиргоо, тайлан, үйлчилгээ, мэдэгдэлд; мобайл дээр дүрсний мөр; утсан дээр доод
  таб мөр.
- **Хэмжээ:** бүх товч, талбар, таб, сонгогч 52px; бүртгэлийн цэсний карт, мөрүүд ижил.
- **Засвар:** `/join` (404) холбоос; «Хэрэглэгчид ба эрх»-д үүрэг uuid-ээр гарч байсан.
- **Шалгасан:** frontend 537 тест, `tsc`, prettier, eslint; локалд браузераар.

## [1.129.0] - 2026-11-08

### Changed — Custom самбар (board) платформын суурь загвартай боллоо (2026-11-08)

- **Юу:** `/board` нь ContractMN-ийн сайтын бүтцээр шинээр зурагдав — бизнесийн функцгүй, зөвхөн
  платформын нийтлэг зүйлс. Дээд мөр: лого, «Нүүр · Үйлчилгээ · Тайлан · Тохиргоо» (хоёр талд ижил),
  хонх, хэрэглэгчийн цэс. Байгууллагын таб, хэсгийн мөр хасагдаж, ажлын орчныг цэсний «Ажлын орчин»
  картаас popup-аар солино.
- **Тайлангийн загвар** (`features/board/report.tsx`): толгой + хугацаа сонгогч, KPI, самбар, сар бүрийн
  график, нэгтгэлийн мөр, CSV — distribution бүр өөрийн тайланг үүгээр барина. Үүгээр: «Би» нүүр,
  «Миний тайлан» (`/board/report`), байгууллагын «Тойм» (`/board/org/overview`).
- **Үйлчилгээ** (`/board/services`): платформынх (жишээ: PDF гарын үсэг, `/board/services/sign`) ба
  аппуудын үйлчилгээ картаар.
- **Тохиргоо:** зүүн цэстэй board дэлгэцүүд — хувийн (`/board/settings/…`: Профайл, Аюулгүй байдал,
  Баталгаажуулалт, Холболт) ба байгууллагын (`/board/org/settings/…`: Профайл, Үндсэн тохиргоо, Нэгдэх
  хаалга, Хүмүүс ба эрх, Холболт, API; админы хэсгүүд гишүүнд нуугдана, нэг «Хадгалах»).
- **Backend:** `/profile/dashboard` ба `/tenant/profile/dashboard` нь `actions_by_month` (сүүлийн 6 сар,
  audit мөрийн тоо) буцаана.
- **Цөм:** `features/profile/profile-card.tsx` — аюулгүй байдлын хэсгүүдийн хүрээ board/Classic-аар;
  `shared/save-blob.ts`; `UserMenu`-ийн ажлын орчны карт. Classic дэлгэцүүд өөрчлөгдөөгүй.
- **Шалгасан:** `go test ./internal/workspace/profile` (шинэ DB), frontend 537 тест, `tsc`, prettier,
  eslint; локалд браузераар.

## [1.128.0] - 2026-11-08

### Added — Хөгжүүлэгч байгууллага суурьт (root tenant) (2026-11-08)

- **Юу:** deployment бүр migration-оос л онцгой эрхтэй нэг root tenant-тай болно —
  Гэрэгэ системс (регистр 6235972; мэдээллийг api.gerege.mn-ээс авсан). Консолд «эхний
  байгууллага үүсгэх» алхам байхгүй: оператор эхний админыг шууд энэ байгууллагын хуудаснаас нэмнэ.
- **Онцгой эрх:** `platform_admin` claim нь зөвхөн root-ийн админд очно (өмнө нь «хамгийн эртний
  байгууллага»); assistant connector-ийн client root-д харьяалагдана; root-ийг түдгэлзүүлэх, устгах,
  шилжүүлэхийг консол (409) ба DB trigger (`root_stays_root`) хоёулаа хориглоно.
- **Хаана:** migration `00195_the_developer_organisation.sql` (`registry.tenants.root`,
  `tenants_one_root`), `ssoprovider/claims.go`, `ssoprovider/connector.go`,
  `console/tenants/{bootstrap,lifecycle,deletion}.go`, `console/operator/tenantstate.go`; консолын
  «Эхлүүлэх» текст.
- **Ялгаа:** 00194-ийн «root» нь байгууллага бүрийн eID-ээр үүсгэсэн захирлын _үүрэг_; энэ нь
  deployment-ийн ганц _байгууллага_ (`registry.tenants.root`). Хоорондоо хамааралгүй.
- **Хуучин deployment:** шинэ мөр үүсгэхгүй — хамгийн эртний байгууллага root болно
  (nexus.gerege.net дээр `gerege`, 6235972).
- **Шалгасан:** шинэ DB дээр migrate + `go test -p 1 ./...` бүгд ногоон, `tsc --noEmit`.

### Added — Байгууллагын «root»: eID-ээр үүсгэсэн захирал, root-only эрх, админыг eID урилгаар томилох (2026-11-08)

- **Юу:**
  - Байгууллага бүр нэг `root`-тэй (system үүрэг) — eID-ээр байгууллагыг нээсэн захирал. `registry.found_organisation` үүсгэгчид зөвхөн `root` (+ гишүүний `user`) өгнө, **admin биш**. Байгаа байгууллагад үүсгэгч нь идэвхтэй гишүүн бол root болно (sandbox, үүсгэгчгүй байгууллага алгасна); одоо байгаа admin эрх хөндөгдөхгүй. Нэг байгууллагад root ганц гишүүнд (`one_root_per_organisation` trigger).
  - Байгууллага нээх нь зөвхөн улсын бүртгэлийн гүйцэтгэх захиралд: eID representation-ийн `role` = `ceo`, `source` = `REGISTRY`, `rightType` = `ADMIN`, хүчинтэй хугацаанд. Гараар оруулсан (MANUAL) «ceo» тооцогдохгүй. rp client `source`, `roleLabel`-ыг уншина; mock төлөөлөгч `ceo`/`REGISTRY` тул «Демо ХХК» локалд нээгдсээр.
  - `nexus.PermissionDefinition.RootOnly`, `nexus.RoleRoot`, `nexus.IsRootOnly`: RootOnly эрх зөвхөн `root` үүрэгт олгогдоно — admin-д ч, default role-д ч биш; Access control гараар олгох/хураахыг 403-аар татгалзана; `RequirePermission` admin-ыг шууд нэвтрүүлэхгүй. `RootOnly` + `AdminOnly`/`DefaultRoles` → `Validate` татгалзана. `registry.permissions.root_only` багана.
  - Root админуудыг томилно: `GET|POST /api/v1/organisation/admins`, `GET /api/v1/organisation/admins/invitations/{session}`, `DELETE /api/v1/organisation/admins/{user}`. Өөрийн регистр (латин/кирилл ижил үсгийг адил тооцно) → шууд admin; бусдад eID хүсэлт («<сайт>: <байгууллага> байгууллагын админ болох урилга»), баталсан хүн нь урьсан регистрээр таарвал eID нэвтрэлтийн адил бүртгэл олдож/нээгдэж (`accounts.ProvisionForOperator`) гишүүн + admin болно. `/me`-д `is_root`.
  - Root-ыг гараар өгөх/хасах (Access control, консол) хориотой; root бүртгэлээ устгаж чадахгүй (байгууллагыг root-гүй үлдээхгүй); root admin биш ч байгууллагаа устгаж чадна. Root шилжүүлэх нь хүрээнээс гадуур.
- **Яагаад:** байгууллагын тамга, захирлын гарын үсэг зэргийг захирал өөрөө хариуцна — түүний томилсон админ авч, бусдад өгч чаддаггүй байх ёстой.
- **Хаана:** migration `00194_an_organisation_has_one_root.sql`; `backend/pkg/nexus/module.go`, `permission.go`; `internal/workspace/appinstall/installer_permissions.go`; `internal/workspace/access/{handlers,roles_handlers,root_admins,routes}.go`; `internal/workspace/person/found.go`; `internal/platform/eid/rp/{eidrp,org,mock}.go`; `internal/console/tenants/{members,directory}.go`; `internal/server/seed.go` (демо хэрэглэгч root); `internal/server/app/wire.go`; `internal/workspace/auth/me.go`.
- **Шалгасан:** түр Postgres 16 дээр migrate up/down/up; pkg/nexus (API golden), db/migrations, access, appinstall, person, eidmongolia, eid/rp, console, server (route golden) тестүүд.

## [1.127.1] - 2026-11-08

### Changed — SMS, и-мэйлийн хавсралт Gerege API Gateway-ээр (2026-11-08)

- **SMS:** `internal/platform/sms` нь `api.gerege.mn/sms/smsb` (`GEREGE_API_URL`-ээр солино) руу `message_value`, `sms_type: 1`-тэй илгээнэ; түлхүүр нь бусад gateway-ийн дуудлагатай адил `gerege.api_key`. Тусдаа `sms.api_key` / `SMS_API_KEY` хасагдав. Хариуны `is_sent` 1 биш бол `sms_rejected`.
- **И-мэйл:** `geregecore.SendEmail` хавсралтыг gateway-ийн `files: [{name, data(base64)}]`-ээр илгээнэ — экспорттой тайлан өмнө нь татгалзагддаг байв.
- **Шалгасан:** `sms`, `credentials`, `geregecore`, `reporting` тест.

## [1.127.0] - 2026-11-08

### Added — «Миний тохиргоо»-нд «Утас баталгаажуулах», «Имэйл баталгаажуулах» (2026-11-08)

- **Юу:** хүн утасны дугаараа SMS-ээр ирсэн 6 оронтой кодоор (`/account/settings/phone`), и-мэйлээ шуудангаар ирсэн кодоор (`/account/settings/email`) баталгаажуулна. Утасны дугаар цөмийн `registry.users.phone`-д хадгалагдана, баталгаажсан цаг нь `phone_verified_at`.
- **Дүрэм:** баталгаажсан дугаар нэг л хүнийх — өөр хүн ижил дугаарыг баталгаажуулбал өмнөх эзний баталгаа арилна. `phone` ямар ч замаар (тохиргоо, eID, синк) өөрчлөгдвөл баталгаа арилна (trigger). Код 5 минут, 5 оролдлого, нэг удаа; хүн ба дугаар тус бүрээр цагт 5 код, 1 минутын зайтай. «Хувийн мэдээлэл» хэсгийн утас засах талбар хасагдав — дугаар зөвхөн баталгаажуулалтаар орно.
- **И-мэйл:** одоогийн хаягаа (баталгаажаагүй бол) солихгүйгээр баталгаажуулж болно; бусад session гарахгүй.
- **SMS:** шинэ `internal/platform/sms` (sms-api.gedata.mn, `SMS_API_URL`-ээр солино); түлхүүр нь консолын `sms.api_key` / `SMS_API_KEY`. Түлхүүргүй суулгацад код илгээхгүй (`sms_unavailable`).
- **API:** `GET/DELETE /api/v1/profile/phone`, `POST /api/v1/profile/phone/start`, `POST /api/v1/profile/phone/confirm`.
- **Migration:** `00193_a_person_proves_their_phone.sql` — `phone_verified_at`, `users_verified_phone_key`, `phone_change_unverifies`, `registry.phone_codes` (platform path-д л нээлттэй).
- **Цөм бие даасан:** цөмөөс гадны апп руу заасан бүх холбоос хасагдав (icon map-ийн зөвхөн тэр аппын дүрсүүд, DISTRIBUTION/OPERATIONS-ийн дурдлага, тестийн домэйн).
- **Шалгасан:** backend бүх тест Postgres 16 дээр (migration 00193 хүртэл), route golden; frontend tsc, eslint, prettier, vitest 537/537.

## [1.126.0] - 2026-11-07

### Added — Тохиргоонд «API ба Webhook», «Интеграц» → «Холболт» (2026-11-07)

- **Юу:** байгууллагын тохиргоо (`/settings/api`, зөвхөн админ) болон хувийн тохиргоо (`/account/settings/api`, home-ийн эзэн)-нд «API ба Webhook» хуудас: API түлхүүр үүсгэх/цуцлах (`client_credentials`-тэй confidential client, нууц нэг л удаа харагдана), webhook URL хадгалах (хоосолбол устна).
- **Яагаад:** contract-mn-ийн «API ба холболт» дэлгэц цөмийн ерөнхий чадвар дээр суурилдаг байсан тул бүх distribution-д цөмд нэг удаа өгөв. Шинэ backend API нэмэгдээгүй (`/sso-clients/apps`, `/integrations`).
- **Цэс:** `settings_api`, `platform_api` мөр нэмэгдэв; «Интеграц ба Webhook» / «Интеграц» → «Холболт» (`internal/workspace/menu/menu.go`, `appinstall/store_menus.go`).
- **Хаана:** `frontend/src/features/integrations/api-webhook.tsx`, `shared/i18n/addons/integrations.ts`.
- **Шалгасан:** menu, appinstall тест; frontend tsc, prettier, icon map, vitest 537/537.

## [1.125.0] - 2026-11-07

### Added — Device grant: session in the body (2026-11-07)

- **Юу:** `POST /api/v1/auth/device-grants/refresh` нь шинэ session-ийг cookie-оос гадна хариуны биед `session_token` болгож буцаана.
- **Яагаад:** өөр сайтад frame-лэгдсэн клиент (Word-ын вэб хувилбарын нэмэлт office.com дээр) SameSite=Lax cookie авч, илгээж чадахгүй; `Authorization: Bearer`-ээр явуулна (`TokenFromRequest` аль хэдийн уншдаг). Grant эзэмшигчид шинэ эрх нэмэгдэхгүй — grant нь урт настай нууц, session богино.
- **Хаана:** `backend/internal/workspace/auth/device_grant.go`; тест `device_grant_db_test.go`.

## [1.124.0] - 2026-11-07

### Removed — Nexus цэвэр цөм болов: «Демо хүсэлт» хасагдав (2026-11-07)

- **Юу:** цөмийн өөрийн локал апп «Демо хүсэлт» (`internal/workspace/demo`, `/account/demo`, `DEMO_REQUESTS`) устгагдав. Migration 00191 `workspace.demo_requests` хүснэгтийг drop хийнэ (туршилтын мөрүүд л байсан).
- **Дүрэм:** Nexus repo-д ямар ч бизнесийн модуль, апп хөгжүүлэхгүй — хатуу дүрэм ([APPS.md §0](docs/APPS.md), `CLAUDE.md`). Апп App Store-оор эсвэл distribution-ий локал апп болж ирнэ.
- **Хаана:** `backend/internal/server/server.go`, `platform/config/mock.go`, `frontend/src/shared/request-table.tsx`, `shared/i18n/web.ts`, `.env.example`, `scripts/dev-packages.sh`, [Хүсэлт](docs/REQUESTS.md)-ийн «Туршилт» хэсэг.
- **Анхаар:** `DEMO_REQUESTS` тохируулсан орчинд хувьсагч үйлчлэхээ болино; суусан «Демо хүсэлт»-ийн суулгац store-д харагдахгүй болно (`presentableInstallation`).

### Removed — «Баримт бичиг» цөмөөс гарав, гарын үсгийн рэйл цэвэр болов (2026-11-07)

- **Юу:** `io.gerege.nexus.documents` аппын цөмд үлдсэн дэлгэцүүд устгагдав: баримт, батлах, гэрээ, ирсэн гэрээ, загвар, урсгал, гарын үсгийн бодлого, хадгалалт (`/apps/documents/*`, `features/documents`, `documents` толь). Тэдний API (`/api/v1/documents/*`) цөмд аль хэдийн байгаагүй. Line дэлгэцүүд documents API-аас «хүлээгдэж буй баримт» асуухаа больсон.
- **Рэйл:** гарын үсгийн рэйл (`internal/workspace/signing`, `/api/v1/esign`) платформын өөрийн чадвар боллоо:
  - эрх `documents.read/sign/manage` → `signing.read/sign/manage` (migration 00192 мөрийг байранд нь шинэ нэрээр сольсон тул олгосон эрх хэвээр);
  - тайлан `signing.signatures_by_rail`, `signing.signer_activity` нь платформын built-in-д (`nexus.PlatformApp`) харьяалагдаж, суулгалтгүйгээр бүх байгууллагад гарна (хуваарь ба хуваалцалт migration-оор шилжсэн);
  - байгууллагын дэлгэцүүд `/apps/documents/{pdf,batch,logs,rails,placement,hsm}` → `/signing`, `/signing/{batch,logs,rails,placement,hsm}`; байгууллагын цэсэнд «Гарын үсэг» (`signing.read`-тэй хүнд); `/esign` → `/signing`; самбарын «Баримт» → «Гарын үсэг».
- **pkg/nexus:** `PlatformApp` нэмэгдэв (api_changes.txt).
- **Анхаар:** `documents.*` эрх шалгадаг distribution рэйлийн хувьд `signing.*` болгоно. `/documents`, `/apps/documents` redirect хасагдсан.
- **Шалгасан:** backend бүх тест (түр Postgres дээр migrate 00192 хүртэл; `console/tenants`-ийн нэг DB тест энэ өөрчлөлтгүйгээр ч унадаг), frontend tsc, prettier, vitest 537/537, i18n/api/shell-link шалгалтууд.

## [1.123.0] - 2026-11-07

### Changed — «Focus» самбар «Custom» болов (2026-11-06)

- **Юу:** `/board` дээрх самбарын нэр **Custom** — distribution бүр өөрийнхөөрөө сольж зурдаг самбар. Бүртгэлийн цэс «Самбар: Classic | Custom»; консолын `platform.dashboard` = `classic` | `custom`. 1.122-ийн `focus` ижил уншигдана (консол, env, хөтөчид хадгалсан сонголт), тиймээс `PLATFORM_DASHBOARD=focus` тохируулсан distribution эвдрэхгүй.
- **Яагаад:** нэр нь distribution өөрийнхөөрөө зурдаг самбар гэдгийг хэлдэггүй байв.
- **Хаана:** `frontend/src/shared/dashboard-choice.ts`, `shell/user-menu.tsx`, `shell/layout.tsx`, `backend/internal/platform/settings/keys.go`, `workspace/auth/me.go`; [Distribution](docs/DISTRIBUTION.md)-ий эхэнд Custom самбарыг өөрийнхөөрөө зурах санамж ба «Custom самбар» хэсэг; [Экосистем](docs/systems/ECOSYSTEM.md).
- **Шалгасан:** frontend 541/541, backend settings/auth/knowledge; локал хөтөч дээр цэс.

## [1.122.0] - 2026-11-06

### Added — Туслах ажлын орчноосоо суралцана (2026-11-06)

- **Ажлын орчны санах ой (`workspace_memory`):** туслах тухайн ажлын орчинд юу болсныг санана — үйл ажиллагаа (аудитаас, өдөр ба хүнээр), гарын үсэг зурсан баримт, Drive/Dropbox-д хадгалсан файл; сүүлийн 90 хоног (`workspace.ai_memory`, migration `00190`).
- **Хугацаат шинэчлэл:** 30 минут тутамд арын ажил бичлэгүүдээс дахин бүтээнэ — хэрэглэгчийн үйлдлийг удаашруулахгүй. ID, түлхүүр, нууц үг санах ойд орохгүй.
- **Нууцлал:** ажлын орчин зөвхөн өөрийн санах ойг уншина; загвар үүнийг зөвхөн тэр ажлын орчин өөрийн Token Hub-аар хариулж байхад уншина (redaction хэвээр). Платформын AI-д `blind`/`public` хэвээр ([AI](docs/systems/AI.md)).

### Added — Самбар: Classic ба Focus (2026-11-06)

- Хоёр самбар нэртэй боллоо: **Classic** — ажлын орчны цэс доторх самбар, **Focus** — `/board` дээрх цэсгүй самбар. Хүн бүр бүртгэлийн цэсний **«Самбар: Classic | Focus»**-оор сольж болно (хөтөч дээрээ хадгалагдана, загвартай адил); анхдагчийг консолын `platform.dashboard` (`classic` | `focus`; хуучин `core` | `board` мөн уншигдана) шийднэ. Focus-ийн толгойд бүртгэлийн цэс нэмэгдлээ ([Distribution](docs/DISTRIBUTION.md)).

### Fixed — Нүүр (2026-11-06)

- «Гарын үсэг зурах» товч «Үйл явдал» руу очдог байсныг засав: одоо гарын үсэг зурах үйлчилгээ (`/account/sign`) нээгдэнэ.

## [1.121.0] - 2026-11-06

### Added — Nexus Agent: туслах платформыг бүрэн мэднэ (2026-11-06)

- **`platform_docs`:** туслах платформын тухай асуулт бүрт эхлээд энэ мэдлэгээс хайна. Binary-д шигтгэсэн багц: бүх баримт (`README.md`, `docs/`, `docs/systems/`, `docs/native/`), API маршрутын хүснэгт, консолын тохиргоо ба credential-ийн тайлбар (утга биш). Үгийн үндсээр (BM25) хайна. Бүтээгдэхүүний өөрийн баримт тул `blind` горимд ч загвар уншина ([AI](docs/systems/AI.md)).
- **Экосистем:** Nexus-ийг хүрээлэх системүүдийн тойм — distribution (contract.mn, e-Notary, App Store), eID Mongolia, Token Hub, Gerege CLI ([Экосистем](docs/systems/ECOSYSTEM.md)); багцад орно.
- Баримт өөрчлөгдвөл `backend/`-д `go run ./cmd/knowledge-pack`; хуучирсан багцыг `TestThePackIsTheCheckoutsKnowledge` барина.

### Fixed — Туслахын хариулт ба алдааны мессеж (2026-11-06)

- **Хариулт:** операторын prompt-оос үл хамааран туслах зөвхөн платформын тухай, бүрэн, зохиолгүй хариулна; заавар, skill, хэрэгслийн түүхий үр дүнг давтахгүй; монгол дэлгэцэд зөв монгол кириллээр бичнэ. Token Hub-аар `qwen3.5-plus`-ийг асууна (өмнө `qwen-plus`).
- **Алдаа:** «the assistant is unavailable»-ийн оронд шалтгааныг нэрлэнэ: AI-ийн үлдэгдэл дууссан (Token Hub-аа цэнэглэх, app.tokenhub.mn/wallet), түлхүүр хүчингүй («Интеграц»-аас дахин холбох), ачаалалтай, түр боломжгүй (`ai_balance`, `ai_key`, `ai_busy`, `ai_unavailable`); provider-ийн бичвэр зөвхөн log-д.

## [1.120.0] - 2026-11-06

### Added — Token Hub интеграц (2026-11-06)

- **«Интеграц» → Token Hub** (tokenhub.mn): Qwen, Wan зэрэг AI загварыг нэг түлхүүрээр, токеноор ₮-өөр. Google Drive шиг дарж холбоно: `sso.tokenhub.mn` дээр бүртгэлтэй апп «Gerege Nexus» харагдаж, хүн хэн төлөхийг (хувь эсвэл Token Hub workspace) сонгоод зөвшөөрнө. Token Hub-ийн OpenID Connect provider (gerege-systems/tokenhub-mn, spec chapter 15) хариундаа API түлхүүр өгч, холболт түүнийг шифрлэн хадгална.
- **AI туслах Token Hub-аар:** ажлын орчин Token Hub холбосон бол туслах (Work, Copilot) тэр түлхүүрээр `qwen-plus`-ийг Token Hub-ийн OpenAI-тэй нийцтэй API-аар асууна — төлбөрийг тэр ажлын орчин төлнө. Холбоогүй бол платформын AI provider хэвээр. Өмнө нь платформын AI тохируулаагүй deployment дээр Token Hub холбосон ч «AI үйлчилгээ түр боломжгүй» гэдэг байв.
- **Карт дээр:** холбосон бүртгэл, үлдэгдэл, энэ сарын зарцуулалт ба хүсэлтийн тоо ₮-өөр (`GET /api/v1/integrations/{id}/usage`).
- **OAuth PKCE (S256):** шаарддаг provider-т код солилцох verifier илгээнэ (migration `00189`); `00188` provider-ийг зөвшөөрнө. Клиент: `TOKENHUB_OAUTH_CLIENT_ID` / `TOKENHUB_OAUTH_CLIENT_SECRET` (Token Hub-ийн ажилтан бүртгэнэ). Консолын харуулах тохиргоо `connector.ai_hub_shown` (gerege-systems/nexus#91).
- **Шалгасан:** PKCE ба API түлхүүрийн grant-ийн тест жинхэнэ DB дээр; frontend 539/539; production-д холбож, үлдэгдэл уншсан (2026-11-06).

## [1.119.0] - 2026-11-06

### Added — Deployment-ийн өөрийн самбар «2 самбар» (`/board`) (2026-11-06)

- **`/board`, `/board/org`:** «Би» ба «Байгууллага» өөрийн frame-тэй, shell ороохгүй. Нэг шилжүүлэгч, байгууллагууд таб, хэсгүүд доор нь. Distribution эдгээр файлыг сольж, өөрийн дэлгэцээ нэмнэ ([DISTRIBUTION.md](docs/DISTRIBUTION.md)).
- **Консолын `platform.dashboard`** (`core` | `board`, env `PLATFORM_DASHBOARD`): deployment бүр нэг самбар сонгоно. `board` үед `/me` үүнийг хэлж, цөмийн хоёр самбар board руу шилжиж, бусад цөмийн дэлгэц board-ын frame-д нээгдэнэ (gerege-systems/nexus#89).

### Removed — Хүн App Store-гүй (2026-11-06)

- App Store бол байгууллагынх (`/apps`). Хүний гэрээс «Апп Дэлгүүр» мөр, «+ Апп», «Апп нэмэх» хасагдав; `/account/apps` гэрийн «Нүүр» рүү очно. Эзэмшиж буй аппууд «Миний аппууд»-д үлдэнэ (gerege-systems/nexus#89).

## [1.118.1] - 2026-11-06

### Fixed — Гарын үсэг удаан зурагддаг байсан, гарын үсэгтэй PDF (2026-11-06)

- **Хурд:** 1 хуудас PDF-д гарын үсэг зурахад PIN2-оос хойш ~21 с болдог байв. Шалтгаан: гэрчилгээнд бичигдсэн `ocsp.esign.gov.mn` (хуучин үндэсний CA-ийн OCSP, байхгүй хост)-ийг 10 с × 2 хүлээгээд CRL руу шилждэг байв. Одоо тэр хост руу огт хандахгүй, timeout болсон хостыг 10 минут алгасна, нэг хүсэлт 4 с. e-ID бүртгэл арын горимд явж, баталгаажуулах холбоос баримтын ID-аас шууд гарна. PKI_READ-гүй 403-ийг 1 цаг санана. TSA/OCSP/CRL хүсэлт бүр хугацаатайгаа log-д бичигдэнэ.
- **Гарын үсэгтэй PDF:** гарын үсэг, тамганы зураг нэмэхэд бүх файлыг дахин бичиж өмнөх гарын үсгийг эвдэж байсан (дэлгэцэд «e-ID түр хариу өгөхгүй»). Одоо гарын үсэгтэй баримтад зөвхөн eID гарын үсэг нэмнэ; ойлгомжтой мессежтэй.
- **Дэлгэц:** явцын идэвхтэй алхамд spinner; дууссаны дараа «Шинэ баримтад зурах»; PDF viewer хуудсыг харагдах дөхөхөд л зурна. Утасны цэснээс «Апп Дэлгүүр» хасагдсан.
- **Шалгасан:** backend eid/sign (`-race`), signing, eidmongolia; frontend 539/539. contract-mn-д ижил засвар (gerege-systems/contract-mn#80).

## [1.118.0] - 2026-11-06

### Added — PDF-д гарын үсэг зурах, «Баримтын сан» (2026-11-06)

- **Гарын үсэг зурах:** «Үйлчилгээ» доторх платформын үйлчилгээ. Дурын PDF-д eID-ээр (PIN2) зурна. eID-ийн demo-гийн урсгалыг дагана:
  - Баримт PDF viewer-т (pdf.js) нээгдэнэ, «Эхний хуудас» / «Сүүлийн хуудас» картаар үсэрнэ.
  - eID-ийн QR гарын үсэг сүүлийн хуудасны доор зурж буй хүний ээлжээр байрлана: 1-р хүн зүүн, 2-р хүн баруун баганад. Чирж өөр газар тавьж болно. Баталгаажуулах QR хуудас баримтын төгсгөлд нэмэгдэнэ.
  - Утасны хөтчөөс eID апп шууд нээгдэж буцна (Web2App).
  - Явцын 3 алхам, дууссаны дараа e-ID-ийн баталгаажуулах хуудасны холбоос (`verify_url`, migration `00187`).
  - PIN2 баталгаажмагц «Гарын үсэг зурж байна…» гарна. Баримтыг угсрах ажил (цагийн тэмдэг, OCSP/CRL) арын горимд явна.
- **Гарын үсэг, тамга (DocuSign-аас санаа авсан):** «Талбар» самбараас «Гарын үсэг», «Тамга»-г баримт руу чирж эсвэл дарж тавина.
  - «Гарын үсгээ батлах»: гар бичмэл загвар, зурах, зураг оруулах. Нэр бүртгэлээс автоматаар.
  - «Тамга батлах»: нэрээс дугуй/дөрвөлжин улаан тамга үүсгэх, эсвэл зураг оруулах.
  - «Бүх хуудсанд»: гэрээний хуудас бүрд гарын үсэг, тамга.
  - Зургууд гарын үсэг зурахаас өмнө PDF-д байрлалдаа зурагдаж, eID-ийн PAdES гарын үсэг тэдгээрийг хамарна. Баталсан гарын үсэг, тамга энэ хөтөчид хадгалагдана.
- **Баримтын сан:** «Үйлчилгээ» доторх платформын үйлчилгээ. Гэрт — тухайн хүний бүх ажлын орчинд зурсан баримт; байгууллагад — тэнд зурагдсан бүх баримт. Хайх, тайлбар нэмэх (migration `00186`), татах.
- **Google Drive:** зурсан PDF-ээ Drive руу хадгалах; холбосон Drive-ийн файлуудын цонх (нээх, татах, хадгалах) — `My Drive/Gerege` хавтас, байхгүй бол үүсгэнэ. Drive холбогдоогүй үед товч идэвхгүй.

### Changed — Интеграц, нэвтрэлт, цэс (2026-11-06)

- **Интеграц:** зөвхөн Google Drive, Google Meet, Dropbox. Карт дээр дарж шууд холбоно, холбогдсон бол бүртгэл ба «Салгах». Хувь хүн өөрийн гэрт «Миний тохиргоо → Интеграц»-аас холбоно.
- **Нэвтрэлт:** вэбээс нэвтэрсний дараа «Үйл явдал» биш «Нүүр» нээгдэнэ (нууц үг, eID, SSO).
- **Үйлчилгээ:** «Байгууллагад нэгдэх» хасагдсан.
- **Утас:** цэс нь desktop-ийн цэсний бүтэцтэй ижил (backend-ийн цэсээс).
- **Work:** цайвар цэнхэр хүрээ, цагаан ажлын талбар, бүтэн өргөн.
- **Гэрчилгээ:** Nexus RP-д PKI_READ эрх байхгүй тул анх утсаар гэрчилгээ сонгоно; сонгосон гэрчилгээ, төхөөрөмжийг хугацаа дуустал (≤ 1 жил) санаж, дараагийн баримтад шууд PIN2 асууна. PKI_READ олгогдвол сонгох алхам бүрмөсөн арилна.

### Fixed — Гарын үсэг зурахад гарч байсан алдаа (2026-11-06)

- Гарын үсэг, тамгатай баримтад 500 алдаа: pdfcpu анх ашиглагдахдаа `$HOME/.config` үүсгэх гэж оролдоод production-ий read-only файлын системд унадаг байв. Одоо суулгасан тохиргоог ашиглана.
- 3 MB баримтын тамга хугацаандаа багтахгүй үед баталгаажсан гарын үсэгтэй ceremony «алдагдсан» гэж хаагддаг байв. Дууссан баримт өөрийн хугацаагаар хадгалагдаж, хугацаа хэтэрсэн оролдлого дахин оролдогдоно.

### Security — Production-д mock ажиллахгүй (2026-11-06)

- `ENVIRONMENT=production` үед `EID_MOCK_MODE`, `EID_SIGN_MOCK_MODE`, `ESIGN_MOCK_MODE`, `XYP_MOCK_MODE` зэрэг бүх mock тугийг үл тоож, log-д ERROR бичээд жинхэнэ gateway ашиглана. Өмнө нь зөвхөн анхааруулга бичдэг байв.
- **Шалгасан:** backend (signing, eid/sign, identity, config, server, migrations), frontend 539/539; production log-оор бодит урсгалыг шалгасан.

## [1.117.0] - 2026-11-05

### Fixed — Work-ийн самбар руу буцах товч, native CI (2026-11-05)

- **Work:** самбар руу буцах дугуй товч одоо баруун дээд буланд байрлана. Өмнө нь баруун доод буланд байсан.
- **Native CI:** macOS, Windows, Android build нь native эсвэл native-д ордог файл өөрчлөгдсөн үед л ажиллана. Бусад PR дээр секундэд «давсан» гэж мэдээлнэ. Job бүр 20 минутаас удвал зогсоно. Өмнө нь Windows build 40 минут гацаж байсан.

### Removed — «Нээгдэх апп» тохиргоо (2026-11-05)

- **Юу:** App Store-ийн «Нээгдэх апп болгох» товч, «Нээгдэх апп» тэмдэг, `PUT /tenant/landing`, `/me`-ийн `landing_app` талбар, апп суулгахад анхны апп-ыг автоматаар тэмдэглэдэг алхам.
- **Яагаад:** тохиргоо хадгалагддаг байсан ч хэзээ ч уншигддаггүй байв. Шилжихэд үргэлж «Нүүр» / «Самбар» нээгддэг тул энэ тохиргоо юу ч хийдэггүй байсан.
- **Үлдсэн:** `registry.tenants.landing_app` багана. Deploy-ийн үеэр хуучин хувилбар уншсаар байх тул дараагийн release-ийн migration-оор устгана.
- **Шалгасан:** backend workspace болон server тест, frontend 539/539.

## [1.116.0] - 2026-11-05

### Changed — Цэс, самбар, Нүүр шинэ бүтэцтэй боллоо (2026-11-05)

- **Цэс:**
  - Апп rail-ийг самбарын доод мөрнөөс асааж, унтраана. Rail унтарсан үед апп бүр самбарт мөр болж, дарахад тухайн апп-ын цэс дараагийн дэлгэц дээр нээгдэнэ.
  - Платформ нь rail-ийн эхний tile («Нүүр» / «Самбар»).
  - Бүлгүүд: «Хувь хүн» / «Байгууллага», «Миний тохиргоо» / «Байгууллагын тохиргоо».
  - «Үйл ажиллагаа» → «Үйл явдал». «AI-аас ирсэн» нь «Үйл явдал»-ын таб боллоо.
  - Байгууллагын тохиргоо гурван тусдаа дэлгэц: профайл, «Гишүүд ба эрх» (шинэ «Эрхийн матриц» табтай), интеграц.
  - Хувийн тохиргоо гурван дэлгэц: профайл ба eID, нэвтрэлт ба аюулгүй байдал, харагдах байдал ба хэл.
- **Байгууллага солих цэс:**
  - Хувийн / Байгууллагууд / Миний хүсэлтүүд хэсэгтэй.
  - ⌘1–⌘9 товчлол; ⌘⇧0 дарахад хаанаас ч нээгдэнэ.
  - Нэгдэх, бүртгүүлэх товчтой.
  - «Хамт харах» хасагдсан.
  - Rail асаалттай үед лого нь солих товч болно.
- **Нүүр:** шинэ самбар: хийх зүйл, апп, шинэ зүйл, байгууллага, хамгаалалт. Хэтэвч одоохондоо жишээ тоотой.
- **Устгасан:**
  - Самбарын хоёр дахь загвар (v2): shell, Нүүр, консол, stylesheet бүгд.
  - Нүүр болон Самбарын «Үйл явдал» таб.
- **Бусад:**
  - Мэндчилгээнд бүтэн нэр.
  - Breadcrumb цэсний бүлгээр.
  - Nexus Work товч дээд мөрөнд.
  - Edge харагдац зөвхөн хөгжүүлэлтийн горимд.
  - Цэс аккордеон горимд чичирдэг алдааг засав (`menu-fits`).
- **Шалгасан:** frontend тест 542/542, backend workspace тест, production build.

### Changed — Утсан дээр баруун дээд буланд профайлын товч цэс (2026-11-05)

- **Юу:** утасны толгойн баруун дээд буланд хонхны оронд хүний нэрийн үсэгтэй товч гарна. Уншаагүй
  мэдэгдлийн тоо түүн дээр. Дарахад богино цэс: нэр ба и-мэйл, «Миний профайл», «Мэдэгдэл» (уншаагүйн
  тоотой), «Тохиргоо», «Гарах» — өөр юу ч үгүй.
- **Хаана:** `frontend/src/shell/phone-account-menu.tsx`, `workspace-phone.tsx`, `layout.tsx`. Консолын
  утасны загвар хэвээр.
- **Шалгасан:** `frontend/tests/phone-account-menu.test.tsx` (2 тест), бүх vitest 543/543, build.

### Fixed — Цэсний бүлгүүд чичирч дахин дахин нээгдэж хаагддаг байсныг засав (2026-11-05)

- **Юу:** самбарын цэс бүх бүлэг нээлттэй үедээ яг багтах хэмжээндээ ойр байхад
  (аккордеон, хаалттай горим) бүлгүүд секундэд хэдэн арван удаа нээгдэж хаагддаг байв.
- **Яагаад:** `MenuFits` бүлэг нээгдэх/хаагдах хөдөлгөөний (`grid-template-rows`) дундуур
  хэмждэг байсан. Тэр агшинд жагсаалтуудын өндөр бодит нээлттэй өндрөөс их гардаг
  (924px цэсийг 1016–1040px гэж хэмжинэ) тул «багтана» гэсэн хариу байн байн солигдож байв.
  Одоо хөдөлгөөний үед хэмжихгүй, дуусахад (`transitionend`) нэг удаа хэмжинэ.
- Самбарын хөлд байрлах горим сонгогчийн идэвхтэй хэсэг цэнхэр дүүргэлтгүй, зөвхөн хүрээтэй болов.
- **Хаана:** `frontend/src/shell/menu-fits.tsx`, `frontend/src/shell/group-mode-switch.tsx`.
- **Шалгасан:** live дээр 928px хязгаарт 1.5 секундэд 40–70 удаа нээгдэж хаагдахыг давтаж
  гаргасан. Хөдөлгөөнгүйгээр хэмжихэд тогтвортой (0 удаа). Frontend тест 541/541.

### Changed — Android нэвтрэх дэлгэц iOS-тэй адил боллоо (2026-11-05)

- **Дээд мөр:** «GEREGE ECO SYSTEM» зүүн дээд, хэл сонгох нь баруун дээд буланд «МН | EN» switch
  (Android 13+, `LocaleManager`-аар аппын хэлийг солино; 13-аас доош аппын тусдаа хэл байхгүй тул
  switch гарахгүй). Өмнө нь доод мөрөнд системийн тохиргоо руу хөтөлдөг товч байсан.
- **Товч:** дээрх «Юу хэрэгтэйгээ хэлээрэй…» бичиг хасагдаж (`Login_Lead` мөр устсан), e-ID «Нэвтрэх»
  товч жижиг бичгээс дээш өргөгдсөн.
- **Хөл:** «Анх удаа бол бүртгэл автоматаар үүснэ… Нөхцөл · Нууцлал» дэлгэцийн хамгийн доор.
- **Хаана:** `native-apps/mobile/android/app/src/main/kotlin/mn/gerege/nexus/ui/LoginScreen.kt`.
- **Шалгасан:** энэ орчинд Android SDK байхгүй тул build-ийг CI-ийн `Native clients / android` шалгана.

## [1.115.1] - 2026-11-05

### Changed — iOS нэвтрэх дэлгэц: жижиг бичиг товчноос салсан (2026-11-05)

- **Юу:** «Анх удаа бол бүртгэл автоматаар үүснэ… Нөхцөл · Нууцлал» бичиг e-ID «Нэвтрэх» товчинд
  наалдаж байсан; одоо товчноос зайтай, дэлгэцийн хамгийн доор (хөл болж) байрлана. Түгжээний (буцаж
  орж буй хүний) дэлгэц хэвээр.
- **Дээд мөр:** «GEREGE ECO SYSTEM» зүүн дээд, хэл сонгох нь баруун дээд буланд «МН | EN» гэсэн
  хоёр хэсэгтэй switch болсон (өмнө нь доод мөрөнд цэс байсан). Дэлгэцийн хөл нь жижиг бичиг.
- **Товч:** дээрх «Юу хэрэгтэйгээ хэлээрэй — Nexus төлөвлөж…» бичиг хасагдаж, e-ID «Нэвтрэх» товч
  хөлөөс 120pt дээш өргөгдсөн.
- **Хаана:** `native-apps/mobile/ios/Features/Login/MobileLoginView.swift`.
- **Шалгасан:** энэ орчинд Xcode байхгүй тул iOS build-ийг CI-ийн `Native clients` шалгана.

## [1.115.0] - 2026-11-05

### Added — Цэсний бүлгийг нээх горим: нээлттэй, хаалттай, нэг нэгээр (2026-11-05)

- **Юу:** апп-ын панелийн хөлд (өмнө нь хувилбар харуулдаг байсан мөрөнд) байнга харагдах
  «Цэсний бүлэг» сонголт нэмэгдсэн:
  - **Нээлттэй** — өмнөх зан төлөв: бүх бүлэг нээлттэй, гараар хаасан бүлэг хаалттай үлдэнэ.
  - **Хаалттай** — бүх бүлэг хаалттай, зөвхөн одоогийн хуудасны бүлэг нээлттэй. Хаалттай бүлэг
    доторх хуудас руу очиход тэр бүлэг нээгдэнэ.
  - **Нэг нэгээр** — нэг удаад панелийн нэг л бүлэг нээгдэнэ, нөгөөг нээхэд өмнөх нь хаагдана.
  - Сонгосон горимыг дахин дарахад бүлгүүд тэр горимоор дахин байрлана (бүгдийг нээх / хаах).
  - Товчнууд нь зөвхөн дүрстэй; нэр нь хулганаар очиход tooltip-оор гарна (дэлгэц уншигчид радио
    товчны нэрээр уншина).
  - Бүх бүлгийг нээхэд цэс панелд багтаж байвал горимоос үл хамааран бүх бүлэг нээлттэй, товчнууд
    идэвхгүй («Цэс багтаж байгаа тул бүгд нээлттэй»). Багтахгүй болмогц (цонх багасах, апп нэмэгдэх)
    сонгосон горим дахин үйлчилнэ — `frontend/src/shell/menu-fits.tsx`.
- **Хувилбар:** апп / платформын нэр ба хувилбар (`/health`-ийн төлөвийн цэгтэй) одоо ажлын
  мужийн баруун доод буланд бүдэг дэвсгэр бичиг болж харагдана (`lg`-ээс дээш; утсан дээр
  доод tab bar тэр байрыг эзэлдэг). v2 загварын sidebar хувилбараа хуучнаараа харуулна.
- **Яагаад:** олон апп суулгасан үед Платформын панел бүх аппын бүлгийг агуулж, цэс урт болж
  их гүйлгэх шаардлагатай болдог байв.
- **Хаана:** `frontend/src/shell/group-mode.ts` (дүрэм ба хадгалалт), `group-mode-switch.tsx`
  (сонголт), `work-area-mark.tsx` (хувилбарын бичиг), `layout.tsx`. Сонголт хөтөч бүрт `localStorage`-д хадгалагдана
  (`gerege_sidebar_groups_mode`, `gerege_sidebar_groups_open`); өмнө хадгалсан хаалттай бүлгийн
  жагсаалт (`gerege_sidebar_groups`) утгаа хэвээр хадгална.
- **Шалгасан:** `frontend/tests/sidebar-group-mode.test.tsx` (11 тест), бүх vitest 541/541.
- **Үлдсэн:** консол (`/cp`) панелд энэ сонголт хараахан алга.

## [1.114.1] - 2026-11-04

### Fixed — Work нүүрний тэмдэг брэндийнх (2026-11-04)

- **Work нүүр (`/work`) брэндийн логог харуулна:** мэндчилгээний дээрх тэмдэг нь хатуу
  бичигдсэн «N» байсан; одоо бусад дэлгэцтэй адил `brand.logoUrl`. White-label суулгац
  (e-Property гэх мэт) өөрийн логогоо харуулна.

## [1.114.0] - 2026-11-04

### Changed — Gerege API Gateway: байгууллага зөвхөн регистрээр, SMTP хасагдсан (2026-11-04)

- **Байгууллага зөвхөн регистрийн дугаараар нээгдэнэ:** консолын «Шинэ байгууллага»
  (`POST /api/platform/v1/tenants`, `/tenants/bulk`) зөвхөн `registration_number` авна; нэр,
  хуулийн нэр, slug (= регистр) `api.gerege.mn/core/partner/organization/find`-аас ирнэ. Нэр,
  хуулийн нэр, slug-ийг гараар бөглөх талбар ба «бүртгэл холбогдоогүй бол гараар» зам устсан.
  Бүртгэлд байхгүй бол `400`, gateway холбогдоогүй бол `503`. Нэр гараар авдаг, хэн ч
  дууддаггүй `tenants.Bootstrap` устсан. Хүн өөрөө бүртгэх (eID төлөөлөл) урсгалд slug хоосон
  ирвэл регистр болно.
- **SMTP хасагдсан:** товлосон тайлан, мэдэгдлийн мэйл, и-мэйл солих код
  `api.gerege.mn/email/send`-ээр (`sender_id`, `to`, `subject`, `body`). `REPORT_SMTP_URL`,
  `REPORT_MAIL_FROM`, `REPORT_SMTP_STARTTLS`, консолын `reports.smtp_url` устсан.
- **Нэг түлхүүр:** консолын `gerege.api_key` (`GEREGE_API_KEY`, `X-API-Key`) ба
  `gerege.email_sender_id` (`GEREGE_EMAIL_SENDER_ID`). Хуучин `core.api_token`
  (`GEREGE_CORE_TOKEN`, `GEREGE_CORE_URL`) устсан — **deploy-ын дараа консолд шинэ түлхүүрийг
  оруулна.** Хаяг `GEREGE_API_URL` (анхдагч `https://api.gerege.mn`).
- **Үлдсэн:** хавсралттай тайлан gateway-ийн хавсралтын бүтэц тодорхой болтол илгээгдэхгүй;
  `api.gerege.mn`-ийн nginx `Connection: upgrade` дамжуулдаг тул нийтийн хаяг одоогоор бүх
  хүсэлтэд `400` өгдөг (дотоод хаягаар шалгасан).

### Added — eID-ээс байгууллага бүртгэх: нэвтрэх widget-ийн switch ба байгууллага солих жагсаалт (2026-11-04)

- **Нэвтрэхдээ байгууллагаа бүртгэх:** widget-ийн толгойд «Хувь хүн | Байгууллага» switch.
  «Байгууллага» сонгосон бол нэвтрэлт дуусахад eID-ийн төлөөллийн жагсаалт
  (`/me/representations`) гарна. Сонгосон байгууллагаар tenant үүсч (`/me/organisations`,
  slug = регистр), иргэн анхны админ болж тийш нь шилжинэ (`/auth/switch-tenant`). Бүртгэлтэй,
  гишүүн байгууллага «Байгууллага бүртгэгдсэн — та гишүүн», «Нээх» товчтой.
  «Хувиараа үргэлжлүүлэх» нь байгууллагагүй үргэлжилнэ. Нүүр хуудасны inline widget-д switch
  картын толгойд, «Нэвтрэх»-ийн хажууд. Толгойн «Хүлээж байна» төлөв хасагдсан.
- **QR уншуулдаг газар бүрд, утсанд биш:** вэб (компьютер, таблет), macOS, iPad, Android
  таблет, Windows. Native-аар «Байгууллага»-аар нэвтэрвэл ажлын муж `/work?found=1`-ээр нээгдэж
  бүртгэх dialog гарна.
- **Байгууллага солих жагсаалт:** гишүүн байгууллагуудын доор eID-ийн бүртгэгдээгүй
  байгууллагууд «eID-ээс бүртгэх» тэмдэгтэй. Дарахад бүртгэгдэж тийш нь орно — олон
  байгууллагатай хүн бүгдийг бүртгэж чадна (`src/shell/tenant-choices.tsx`). Work цэснээс солиход
  Work дотроо үлдэнэ.
- Mock eID гурван байгууллагатай (Демо, Туршилт, Сорил ХХК).
- Зөвхөн платформын өөрийн нэвтрэлтэд; гадны API, консол, данс холбох урсгалд switch гарахгүй.
- **Шалгасан:** vitest 530/530 (`tests/tenant-choices.test.tsx`-д eID мөр нэмсэн); локалд
  widget → Байгууллага → Dev нэвтрэх → жагсаалт; Work цэс → «Сорил ХХК» → бүртгэгдэж шилжсэн.

## [1.113.0] - 2026-11-04

### Changed — Native аппууд: шинэ нэвтрэх загвар, Work + Тохиргоо (2026-11-04)

- **macOS, Windows нэвтрэх:** «21 · Desktop апп — нэвтрэх» загвар — цагаан тал (мэндчилгээ, гурван алхам,
  утасныхтай ижил «e-ID | Нэвтрэх» товч, нөхцөл), бараан брэнд самбар (од, тэнгэрийн хаяа, тойрог
  зам). Товч вэбийн e-ID widget-ийг хэвээр нээнэ.
- **Утас (iOS, Android) нэвтрэх:** «22 · Утас — нэвтрэх» загвар — шөнийн тэнгэр, лого; анх бол
  «e-ID | Нэвтрэх», нэвтэрсэн бол нэр + «Face ID-аар / Биометрээр нэвтрэх» + e-ID + «Өөр
  бүртгэлээр нэвтрэх». Тусдаа харанхуй түгжээний дэлгэц устсан — түгжээ ч мөн энэ дэлгэц.
- **Утсанд хоёр таб:** «Work» (ажлын муж, таб солиход webview амьд) ба «Тохиргоо» — нэвтэрсэн
  хүн, «Нээхэд Face ID / биометр асуух» (Android-д шинэ), хэл, хувилбар, сервер, тусламж,
  нөхцөл, нууцлал, гарах. [SHELL_CONTRACT](docs/SHELL_CONTRACT.md) шинэчлэгдсэн.
- **Desktop Тохиргоо:** macOS — хулгана цонхны дээд ирмэгт хүрэхэд тунгалаг таб мөр («Work»,
  «Тохиргоо») буух ба Тохиргоо нь зүүн цэстэй том native дэлгэц (бүртгэл + гарах, «Нээхэд Touch ID
  асуух», эхлүүлэлт, хэл, тухай; ⌘, ба menu bar-аас ч нээгдэнэ); Windows — гарчгийн мөрийн араанаас dialog
  (нэвтэрсэн хүн + гарах, хэл → Windows-ийн тохиргоо, хувилбар, тусламж).
- **Серверийн хаягийн тохиргоо устсан:** нэвтрэх дэлгэцийн «Сүлжээний тохиргоо» холбоос ба апп
  доторх серверийн хаяг (`API_BASE_URL_OVERRIDE`) — локал сервер рүү зөвхөн `API_BASE_URL`.
- **Цэвэрлэгээ:** хуучин нэвтрэх дэлгэцийн мөр, төлөв, дүрсүүд дөрвөн аппаас (Windows
  `LoginViewModel`, resw, Android `app_strings`, `Styles.swift` гэх мэт); l10n үүсгэгч Android-ийн
  өөрийн түлхүүрийг каталог руу татахаа больсон.
- **Локал туршилт:** Apple клиентүүд `http://nexus.localhost:3000` руу (`localhost` дээр ажлын
  муж 401); iOS-д loopback-ийн ATS онцгойлол; `scripts/dev-packages.sh` нь `EID_APP_CALLBACKS`
  дамжуулж, локал `EID_ACCOUNT_KEY` өгнө.
- **Шалгасан:** macOS, iOS simulator ба iPhone дээр; Android build + unit тест, эмулятор дээр
  нэвтрэх дэлгэц; macOS Тохиргооны цонх. Windows (нэвтрэх, Тохиргоо)-ийг CI л шалгана. Үлдсэн: Android-ийн нэвтэрсэн үеийн дэлгэц ба
  Тохиргоо табыг төхөөрөмж дээр харах; жинхэнэ e-ID-аар утсан дээрх бүтэн урсгал.

## [1.112.0] - 2026-11-04

### Added — AI-д өгөх өгөгдлийн горим (`ai.data_policy`) (2026-11-04)

- **Дөрвөн горим, консолоос:** `off` — юу ч гарахгүй; `blind` (анхдагч) — зөвхөн асуулт, заавар,
  хэрэгслийн тайлбар; `public` — дээр нь консолын нийтийн мэдлэг; `local` — бүгд, гэхдээ зөвхөн
  өөрийн сервер дээрх загвар руу (`AI_LOCAL_BASE`). Үйлчилгээ үзүүлэгч (`ai.provider`) тусдаа
  сонголт хэвээр.
- **Нэг хаалга:** copilot, дуу, DWH-ийн асуулт бүгд `llm.Guard`-аар дамжина; горимыг хүсэлт бүрд уншина.
- **`blind`/`public`:** хэрэгслийн олсон зүйл загварт биш хүнд шууд харагдана; ярианы түүхээс зөвхөн
  хүний асуултууд явна; РД, имэйл, 8+ оронтой тоо орлуулагчаар гарч хариунд буцаж тавигдана;
  орчуулга, дуу унтарна.
- **Консол:** горимыг сулруулахад шалтгаан заавал; өөрчлөлт бүр audit-д.
- **Шалгасан:** горим бүрийн хүснэгт тест, canary тест (байгууллагын бичлэг, өмнөх хариу, РД загварт
  хүрэхгүй), backend unit тест бүгд, консолын frontend 148 тест.

## [1.111.0] - 2026-11-04

### Changed — Native аппууд: вэбийн e-ID нэвтрэх widget дөрвөн апп дээр (2026-11-04)

- **Нэг харагдац:** macOS, iOS, Android, Windows дөрвүүлээ вэбийн `eid-login.js`-ийн
  widget-ийг native-аар зурна — «e-ID | Нэвтрэх →» товч, dialog дотор QR + баталгаажуулах
  код (цифр бүр хайрцагт) + хугацааны мөр + алхмууд, хугацаа дуусвал «Шинэ QR», регистрийн
  дугаараар нэвтрэх, амжилт. Тоолуур серверийн `expires_at`-аар явна.
- **Утас ба таблет:** утас session-ийг e-ID Mongolia апп руу шууд шилжүүлнэ, апп байхгүй бол
  регистрийн дугаар; iPad ба Android таблет (≥ 600dp) ширээ шиг QR авна (Android: zxing core).
  Апп урд гарч ирэхэд poll-оо сэргээнэ — iOS callback холбоосын төлөв устсан.
- **«Dev нэвтрэх»:** Debug build-ийн тусдаа товч биш — start-ийн хариу `mock: true` бол
  widget-ийн доод хэсэгт гарна (прод хэзээ ч биш).
- **Windows:** нэвтрэх дэлгэц macOS шиг (мэндчилгээ + брэнд самбар); USB токен widget-ийн
  гурав дахь зам болж үлдсэн. Мөрүүд `{services:Loc Key=…}`-ээр — resw түлхүүр `.Text`
  дагаваргүй тул `x:Uid` хэзээ ч орчуулдаггүй байв. QR руу шилжихэд хоёр session эхэлдэг
  race засагдсан.
- **Хаана:** `native-apps/desktop/macos/Features/Login/EIDLoginWidget.swift` (macOS + iOS),
  `native-apps/mobile/android/…/ui/EidLoginWidget.kt`, Windows `LoginPage.xaml`,
  `LoginViewModel.cs`; [IOS](docs/native/IOS.md), [ANDROID](docs/native/ANDROID.md),
  [WINDOWS](docs/native/WINDOWS.md).
- **Шалгасан:** macOS (prod-оос жинхэнэ QR), iOS simulator, Android утас ба таблетын emulator;
  macOS/iOS build, Android `compileDebugKotlin testDebugUnitTest`. Windows — CI.
- **Үлдсэн:** жинхэнэ утсан дээр app-to-app бүтэн урсгал (e-ID апп руу шилжиж буцах) туршаагүй.

## [1.110.0] - 2026-11-04

### Fixed — Native аппууд: Face ID, дахин түгжих, гарах хамгаалалт (2026-11-04)

- **Face ID нэг дарахад нээгдэнэ (iOS, macOS):** нүүр танигдахгүй бол төхөөрөмжийн нууц кодоор
  орно; давхар асуулт бие биенээ цуцлахаа больсон; апп урд гарч ирэх мөчид систем цуцалбал дахин
  асууна; арын фоноос буцахад дахин асууна.
- **Түгжээ тойрох цоорхой хаагдсан:** Face ID/Touch ID lockout болоход түгжээ баталгаажуулалтгүй
  нээгддэг байсан (iOS, macOS, Android). Одоо зөвхөн огт түгжээгүй төхөөрөмж л асуултгүй нээгдэнэ.
  Touch ID-гүй Mac апп нээх бүрд Mac-ийн нууц үг асууна (тохиргооноос унтраана).
- **Android:** арын фоноос буцахад дахин түгжинэ (баримт скан, файл хадгалалтын дараа биш);
  `FLAG_SECURE`; backup-аас нэвтрэлтийн cookie гарахаа больсон; WebView файл/контент хандалт хаалттай.
- **Гарах:** дөрвөн апп сервер дээрх session-ийг `POST /api/v1/auth/logout`-оор (Bearer) дуусгана.
- **Гарах үеийн URL хяналт:** зөвхөн өөрийн серверийн `/login`-д хариу үйлдэл хийнэ — 404-ийн
  «Нүүр» холбоос хэрэглэгчийг гаргахаа больсон.
- **iOS:** түгжээний ард VoiceOver уншихгүй; апп солих зурган дээр Work харагдахгүй; түгжээтэй үед
  скан/файл хадгалах цонх нээгдэхгүй; өөр session-ий callback үл тоогдоно.
- **macOS:** QR таб руу шилжихэд нуугдмал нэвтрэлт үргэлжлэхээ больсон; Release зөвхөн https;
  ажиллагаагүй Sparkle шинэчлэгч устсан.
- **Windows:** Release-д DevTools унтарсан; log-д регистрийн дугаар бичихээ больсон.
- **Шалгасан:** macOS Debug/Release, iOS build; GeregeShellKit (24); Android `test assembleDebug
compileReleaseKotlin` (21); Bearer logout production дээр 200. Windows — CI.

## [1.109.0] - 2026-11-03

### Changed — Native аппууд: нэг нэвтрэх дэлгэц, зөвхөн Work, хэрэггүй код устсан (2026-11-03)

- **iOS нэвтрэлт:** десктопынхтой ижил — бараан брэнд самбар, «Nexus-д тавтай морил». eID
  зөвшөөрлийг тусдаа «Баталгаажуулах» дэлгэцгүйгээр нэвтрэх дэлгэц дээрээ хүлээнэ. Face ID
  түгжээ мөн navy самбартай.
- **Android апп «Nexus»:** iOS-тэй ижил — `/work` бүтэн дэлгэцээр, доод табгүй, `GeregeShell/mobile`
  илгээхээ больсон; `/` эсвэл `/login` руу орвол native нэвтрэлт рүү буцна; Debug-д «Dev нэвтрэх»;
  3D Nexus дүрс; зөвхөн монгол, англи.
- **Хэрэггүй дэлгэц устсан:** iOS/Android-ийн тохиргоо, хадгалсан, QR скан; macOS-ийн тохиргооны
  sheet ба «Шинэчлэлтийн түүх»; Windows-ийн хуучин 10 хуудас. `shell.openPane`, `saved.*`-ийг ямар
  ч клиент зарлахгүй; серверийн route дүрэм (хэзээ ч өгөгдөөгүй) хасагдсан.
- **Ашиглагдахгүй код** дөрвөн аппаас устсан (~8 600 мөр), `gerege-token-kit` хамт. macOS
  `gerege-nexus://` бүртгэхээ больсон, токены entitlement хасагдсан. Windows-ийн хэл/өнгөний
  тохиргоо хуудасгүй болсон (хадгалсан хэл хэвээр, өнгө системийг дагана).
- **TLS pinning** macOS, iOS, Android дээр анхдагчаар асаалттай боллоо (Windows-тэй ижил): натив
  HTTP хүсэлт ISRG-ийн үндсээр pin хийгдэнэ, `security.tlsPinning = false` унтраана. nexus.gerege.net-ийн
  гинжтэй тулгаж, production руу бодит delegate-ээр шалгасан.
- **Нэр:** `NexusGeregeDesktop` → `NexusDesktop`, `NexusGeregeMobile` → `NexusMobile` (bundle ID,
  Windows-ийн өгөгдлийн хавтас хэвээр).
- **Шалгасан:** macOS, iOS build; GeregeShellKit (24); Android `test assembleDebug` (20);
  `check-shell-contract`, `check-native-tests`. Windows-ийг CI л шалгана.

## [1.108.0] - 2026-11-03

### Changed — Mobile шугам хасагдсан: утасны апп нь Work; iOS апп «Nexus» (2026-11-03)

- **Mobile шугам:** `GeregeShell/mobile`, `mobile.` host, `/edge/mobile` ба түүний дэлгэц хасагдсан —
  desktop шугам шиг. Үлдсэн шугам нь зөвхөн `kiosk`. Аппын дотор (гүүр байгаа, `formFactor` нь
  `kiosk` биш) хуудас бүр Work-ийн хүрээнд зурагдана, самбар руу буцах товч гарахгүй.
- **iOS апп «Nexus»:** `/work` бүтэн дэлгэцээр, доод таб хасагдсан; хадгалсан, тохиргоо, QR
  сканнер нь гүүрээр (`shell.openPane` — `scan` нэмэгдсэн). Ажлын муж `/` эсвэл `/login` руу орвол
  аппын нэвтрэлт рүү буцна. Debug-д «Dev нэвтрэх». 3D Nexus дүрс.
- **Анхаар:** Android апп хараахан шинэчлэгдээгүй — `GeregeShell/mobile` тэмдэгт илгээсээр, вэб
  түүнийг танихаа больсон тул Work-ийн хүрээгээр харагдана, native таб нь хуучин дэлгэцгүй үлдэнэ.
- **Шалгасан:** vitest (529), `check-shell-contract`, GeregeShellKit, iOS `./build.sh`.

## [1.107.0] - 2026-11-03

### Added — «Work»-ийн бүх дэлгэц: ур чадвар, хуваарь, хуудас, суваг, API түлхүүр (2026-11-03)

- **Юу:** Dashboard v3 загварын үлдсэн дэлгэцүүд `/work` дор: Ур чадвар
  (`/work/skills` — Nexus-ийн 5 бэлэн + өөрийн, асаах/унтраах), Хуваарьт ажил
  (`/work/scheduled` — нэг удаа/өдөр бүр/ажлын өдөр/7 хоног/сар, «Одоо ажиллуулах»),
  Миний хуудсууд (`/work/pages`, `/work/pages/<id>`, холбоосоор хуваалцах `/p/<token>`),
  Мессеж суваг (`/work/channels` — Telegram холбох код), API түлхүүр (`/work/api-keys` —
  нэг л удаа харагдана, hash-аар хадгална), Хэрэглээ (`/work/usage`). Хажуу цэс эдгээрийг
  агуулна; «Тохиргоо» цонх (хэл, өнгөний горим); «Тусламж» docs.nexus.gerege.net руу.
  Даалгаврын талбарт «/» бичихэд ур чадвар сонгогдоно; хариу бүрийг «Хуудас болгох».
  Хуваарьт ажил ирэхэд эхний хариуг өөрөө авна.
- **Backend:** migration 00182 (`person_skills`, `person_schedules`, `person_pages`,
  `person_channels`, `person_api_keys` — бүгд `user_id`-аар RLS), 00181-д
  `person_tasks.origin`. `/api/v1/me/{skills,schedules,pages,channels,api-keys}`,
  нийтийн `GET /api/v1/pages/{token}`, `POST /api/v1/channels/telegram/webhook`
  (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `PUBLIC_ORIGIN`). Хуваарь минут
  тутам шалгагдана (`StartSchedules`, `FOR UPDATE SKIP LOCKED`).
- **Хийгдээгүй:** Pro багц/төлбөр, API түлхүүрээр нэвтрэх (одоогоор зөвхөн үүсгэж,
  цуцална), Telegram руу хариу/мэдэгдэл буцаах.
- **Шалгасан:** `tests/work-tools.test.tsx`, `tests/work-home.test.tsx`, бүтэн vitest
  (орчноос хамаарах 3-аас бусад нь), `tsc`, eslint, prettier; Go-г gofmt-оор.
  `go test ./...`-ийг Go 1.26-тай орчинд ажиллуулах.

### Added — «Work»-ийн ажлууд хадгалагдана (2026-11-03)

- **Юу:** `/work` дээр өгсөн даалгавар бүр ажил болж хадгалагдана: эхний алхам
  ажлыг үүсгэж, хаяг нь `/work/t/<id>` болно; туслахын хариу, ашигласан хэрэгслүүд,
  дараагийн заавар бүгд дагаж хадгалагдана. Хуудсыг шинэчилсэн ч, өөр төхөөрөмжөөс
  ч ажил нээгдэнэ. Хариулагдаагүй ажлыг (хариу дунд нь шинэчилсэн) «Дахин асуух»-аар
  асууна. Work-ийн хажуу цэс «Бэхэлсэн» ба «Ажлууд» жагсаалттай — төлөвийн цэгтэй,
  бэхлэх/авах, устгах товчтой.
- **Backend:** `registry.person_tasks`, `registry.person_task_turns` (migration 00181) —
  хүнийх, `user_id`-аар RLS-тэй, person_received шиг. `GET/POST /api/v1/me/tasks`,
  `GET/PATCH/DELETE /api/v1/me/tasks/{id}`, `POST /api/v1/me/tasks/{id}/turns`
  (`internal/workspace/person/work.go`). Загварын (model) хариу ажлыг `done`, алдаатай
  хариу `failed` болгоно.
- **Frontend:** `src/features/work/api.ts`, `work-page.tsx`, `app/(work)/work/t/[id]`,
  `src/shell/work-tasks.tsx`.
- **Шалгасан:** `tests/work-home.test.tsx`, `tests/work-shell.test.tsx`, бүтэн vitest,
  `tsc`, eslint, prettier; Go-г gofmt-оор. `go test ./...` (ялангуяа
  `internal/workspace/person`, `db/migrations`)-ийг Go 1.26-тай орчинд ажиллуулах.

### Changed — «Ур чадвар» нь AI туслахын Skills сан боллоо (2026-11-03)

- **Юу:** `/work/skills` нь Зах (Market), Суурилсан (Built-in), Суулгасан (Installed) гэсэн гурван хэсэгтэй.
  Зах нь ангиллаар (контент, дизайн, өгөгдөл, судалгаа, бүтээмж, маркетинг) 14 ур чадвар санал болгоно
  (ux-designer, content-research-writer, mongolian-editor, translation, copywriting, seo, sql-analyst,
  data-analyst, academic-researcher, grill-me, contract-reviewer, meeting-notes, email-writer,
  presentation-builder). «+» дарахад суулгана, карт бүр хэдэн хүн суулгасныг харуулна. Суурилсан нь Nexus-ийн
  таван ажил (хүсэлт ангилах, сарын тайлан, гишүүн урих, аюулгүй байдлын шалгалт, өглөөний тойм). Хүн өөрийн ур
  чадварыг нэр, «хэзээ хэрэглэх», заавартайгаар үүсгэнэ.
- **Туслах хэрхэн ашиглах:** асаалттай ур чадваруудын нэр, тайлбар системийн зааварт орно; даалгаварт тохирохыг
  туслах `use_skill` хэрэгслээр дуудаж зааврыг нь уншина (`internal/workspace/ai/skills.go`). «/»-ээр нэрлэж ч болно.
- **Хаана:** `internal/workspace/person/{skills.go,skill_catalog.go}`, migration 00183 (`person_skills.description`),
  `POST /api/v1/me/skills/{id}` (суулгах), `frontend/src/features/work/skills.tsx`.
- **Шалгасан:** `person/skills_db_test.go`, `ai/skills_test.go`, `tests/work-tools.test.tsx`, локал дээр суулгалт.

### Changed — Work-ийн дэлгэцүүд, ширээний апп = Work, хоёр хэл (2026-11-03)

- **Work-ийн хажуу цэс ба дэлгэцүүд:** «+ Шинэ ажил», Өргөтгөл (Ур чадвар, Холболт),
  Хуваарьт ажил, Ирсэн хүсэлт (жагсаалт ба дэлгэрэнгүй, «Агентад даатгах»), Миний хуудсууд
  (картууд, «Засуулах»), Мессеж суваг, Үр дүн (файлууд — хүснэгт CSV-ээр, бусад Markdown-аар
  татагдана). Доор нь «Ажлууд / Сувгууд» таб: Төслүүд (migration 00185, `person_projects`,
  ажил төсөлд хадгалагдана), «Ажил ба чат» хураагддаг, шүүлтүүр нь бүлэглэх · эрэмбэлэх ·
  төлөв · сүүлийн үйлдэл. Хэрэглэгчийн цэс хажуу цэсний доор (байгууллага солих, eID,
  тохируулга, тохиргоо ⌘,, хэрэглээ, гарын авлага, API түлхүүр, гарах). Хажуу цэсний ирмэгийг
  чирж өргөнийг тохируулна. Самбар руу буцах товч баруун доод буланд.
- **Ажлын хуудас хуваагдана:** туслахын хариуг «Самбарт нээх» — баруун талын самбарт гарчиг,
  «Хуваалцах» (хуудас болгож холбоос хуулна), томруулах, хаах; хоорондох ирмэг чирэгдэнэ.
- **Desktop шугам хасагдсан:** `GeregeShell/desktop`, `desktop.` host, `/edge/desktop` алга.
  Ширээний апп (macOS, Windows) нь «Nexus Work»: вэб гүүрийн `formFactor`-оор таньж бүх
  хуудсыг Work-ийн хүрээнд зурна, самбар руу буцахгүй, гарахад аппын нэвтрэлт рүү буцна
  (`auth.reLogin`). macOS: гарчгийн мөргүй цонх, 3D Nexus дүрс, `Nexus Work.app`, Debug-д
  «Dev нэвтрэх». `*.localhost` нь локал гэж тооцогдоно (GeregeShellKit, Windows).
- **Хоёр хэл:** интерфейс, API, native клиент, баримт бүгд зөвхөн монгол, англи. Араб, хятад,
  франц, орос, испани хэлний overlay, сонголт, баруунаас зүүн бичих горим хасагдсан.
- **Шалгасан:** vitest (531), backend `go test ./...`, GeregeShellKit (29), macOS/iOS/Android
  build, `check-shell-contract`. Windows энд compile хийгдээгүй.

### Added — «Холболт»: гадны үйлчилгээний MCP серверүүд AI туслахад (2026-11-03)

- **Юу:** `/work/connectors` нь Зах ба Суулгасан хэсэгтэй, ангиллаар (систем, харилцаа, дизайн, төсөл, мэдлэг,
  хөгжүүлэлт, төлбөр). Сан: Canva, Figma, Linear, Atlassian, Notion, Sentry, Vercel, Stripe, Intercom (OAuth),
  DeepWiki, Cloudflare Docs (нэвтрэлтгүй); Browser, Computer Use, macOS Apps нь ширээний аппаар (одоогоор зөвхөн
  жагсаалтад). Хүн өөрийн MCP хаягийг (заавал биш токентой) нэмж болно. Туслах асаалттай, холбогдсон холболтуудын
  хэрэгслийг харж, дуудна.
- **Нэвтрэлт:** MCP-ийн authorization-ийн дагуу — protected-resource ба authorization-server metadata, client-ийн
  динамик бүртгэл (RFC 7591), PKCE; буцах хуудас `/work/connectors/callback`. Токенууд
  `INTEGRATION_ENCRYPTION_KEY`-ээр шифрлэгдэж, хугацаа дуусахад сэргэнэ. **Энэ түлхүүргүй суулгацад OAuth холболт
  ажиллахгүй** — тохиргоонд нэмэх шаардлагатай.
- **Аюулгүй байдал:** хүний оруулсан хаяг руу зөвхөн интернэтээр холбогдоно — дотоод сүлжээг dial үед хориглодог
  хамгаалалт `internal/platform/netguard` руу шилжиж, webhook ба холболт хоёулаа түүгээр явна.
- **Хаана:** migration 00184 (`registry.person_connectors`), `internal/platform/mcpclient`,
  `internal/workspace/person/{connectors,connector_oauth,connector_catalog}.go`, `internal/workspace/ai/connectors.go`,
  `frontend/src/features/work/connectors.tsx`.
- **Шалгасан:** `person/connectors_db_test.go` (өөрийн хаяг; хуурамч сервертэй бүтэн OAuth урсгал),
  `mcpclient_test.go` (JSON ба event-stream), `ai/connectors_test.go`, `tests/work-connectors.test.tsx`, локал дээр
  DeepWiki холбогдсон.

### Changed — «Work» нь туслахтай ярих цорын ганц газар; хүн гэртээ туслахтай ярина (2026-11-03)

- **AI туслах цонх хасагдсан:** дээд мөрний товч ба хажуугаас нээгддэг цонх (`features/ai/ai-copilot.tsx`)
  устсан. Туслахтай `/work` («Nexus Work») дээр ярина. Ашиглагдахаа больсон `/ai/copilot`, `/ai/tts`,
  `/ai/translate` дуудлагууд frontend-ээс хасагдсан (backend-ийн зам хэвээр).
- **`ai.read` эрх:** `/ai/*` замууд энэ эрхийг шаарддаг ч эрх нь бүртгэгдээгүй байсан тул зөвхөн админ
  туслахтай ярьж чаддаг байв. Migration 00180 эрхийг бүртгэж, хувийн гэр бүрийн `user` үүрэгт олгоно.
  Шинэ гэр, шинэ байгууллага `*.read`-ийг үүсэхдээ авдаг тул энэ эрхийг өөрөө авна; одоо байгаа
  байгууллагын гишүүдэд олгоогүй.
- **Work:** туслах алдаа буцаавал тэмдэг нь «Хариулсан» биш «Амжилтгүй» гэж улаанаар гарна. Хэрэглэгчийн
  цэс хажуу цэсний доор, дээшээ нээгдэнэ (`UserMenu` `variant="foot"`).
- **Консол:** «eID холбох» цонх холбогдмогц хаагдана (өмнө нь «Амжилттай…» дээр зогсдог байсан).
- **Шалгасан:** `db/migrations/ai_at_home_test.go` (migration-гүй үед унана), `tests/work-home.test.tsx`,
  `tests/cp/profile-account.test.tsx`, бүтэн vitest, `tsc`, backend-ийн тест.

### Added — «Work»: туслахад ажил өгөх тусдаа самбар, macOS аппын шинэ бүрхүүл (2026-11-03)

- **Юу:** `/work` — хүний самбарын загвар биш, ӨӨРИЙН замтай, өөрийн бүрхүүлтэй тусдаа
  самбар. Мэндчилгээ, даалгаврын талбар (бичих эсвэл дуугаар), уншаагүй мэдэгдэл
  «Таныг хүлээж байна» мөрөөр, санал болгох ажлууд. Даалгавар өгмөгц хуудас тэр ажил
  болно: асуусан зүйл, туслахын хийсэн алхмууд, хариу, дараагийн заавар. Туслах нь
  `POST /ai/chat` — шинэ backend endpoint байхгүй.
- **Яагаад тусдаа:** «Work» нь өөр ажил хийдэг дэлгэц. Загварын сонголт (`dashboard`)
  болгох нь бүрхүүл, хуудас бүрт `design === …` салаа тарааж байсан; одоо тэд хөндөгдөхгүй
  — `DashboardDesign` нь `"classic" | "v2"` хэвээр.
- **Хаана:** `frontend/src/app/(work)/work/page.tsx`, `src/features/work/`, бүрхүүл
  `src/shell/work-shell.tsx` (`shell/layout.tsx` нь `/work` дээр түүнийг зурна).
  Хэрэглэгчийн цэсэнд «Nexus Work» мөр, Work-ийн хажуу цэсэнд «Хяналтын самбар».
- **macOS апп:** QwenWork / Claude-ийн ажлын апп шиг бүрхүүл — нэвтрэх цонх хоёр
  хэсэгтэй (зүүн: мэндчилгээ, нэвтрэлт, хэл, сүлжээ; баруун: брэнд), цайвар хажуу цэс
  (Шинэ ажил ⌘N, Хяналтын самбар, Аппууд, Ирсэн хүсэлт, eID, Бүртгэл, Гарын авлага, доор
  нь хүн ба түүний цэс), ⌘\ хураана, ⌘R, ⌘[. Ажлын муж `/work`-оос эхэлнэ. Native
  самбар (`Features/Main/DashboardPage.swift`) хасагдсан. Шинэ өнгөний токенууд
  `Design/Colors.swift`-д; Android `EidColors.kt` дахин үүсгэгдсэн.
- **Шалгасан:** `tests/work-home.test.tsx`, бүтэн vitest, `tsc --noEmit`, eslint,
  prettier. macOS-ийг `native-apps/desktop/macos/build.sh`-ээр шалгах.
- **Үлдсэн:** Windows апп; ажил хадгалах (`/work/t/[id]`), ур чадвар, хуваарьт ажил,
  сувгийн дэлгэцүүд — backend шаардана.

## [1.106.6] - 2026-11-03

### Changed — «AI-аас ирсэн» хуудас шинэ дүр төрхтэй (2026-11-03)

- Жагсаалтын мөр бүр хаанаас ирснийг (Claude, ChatGPT, Gemini) өнгөтэй тэмдгээр харуулна.
  Хоосон үед дүрстэй карт гарна.
- «AI туслахаа холбох» карт: хаягийг хуулах мөр, туслах тус бүрийн алхам гурван баганаар,
  `/assistants` дэлгэрэнгүй заавар руу холбоос.
- Хаана: `frontend/src/features/received/received.tsx`, `frontend/src/shared/i18n/addons/home.ts`.
- Шалгасан: `npm test` (510 тест), `tsc`, `eslint`, `prettier`.

## [1.106.5] - 2026-11-02

### Changed — Нүүрний «Нэг платформ, N хаяг»-д хөгжүүлэгч ба MCP, карт тэгш (2026-11-02)

- Шинэ `SERVICE_URL_DEVELOPER`, `SERVICE_URL_MCP` (`.env.example`): тохируулсан бол нүүрний үйлчилгээний
  хэсэг ба footer-т «Хөгжүүлэгчийн портал», «AI туслах (MCP)» карт гарна
  (`frontend/src/features/site/services-data.ts`).
- Картууд мөр бүрт ижил өндөртэй; найм (дөрөвт хуваагддаг) бол дөрвөн баганаар — сүүлийн мөр хоосон
  зайгүй. Хостын шошго нарийн картанд цэгийн дараа л таслагдана, дүрс шахагдахгүй.
- Шалгалт: 1300, 800, 390px-д зургаар; frontend тест бүгд.

## [1.106.4] - 2026-11-02

### Fixed — Gemini бүртгүүлэхдээ sandbox-ийн хаягийг хамт илгээдэг (2026-11-02)

- Gemini `/oauth2/register`-д өөрийн callback-ийн хажууд `oauth-redirect-sandbox.googleusercontent.com`-ийг
  илгээдэг тул 1.106.3-ийн дараа ч бүртгэл бүхэлдээ татгалзагдаж байв. Одоо зөвшөөрөгдсөн хаягууд нь
  бүртгэгдэж, бусад нь хасагдана (RFC 7591-ийн дагуу хариунд үлдсэнийг нь буцаана); нэг ч зөвшөөрөгдөөгүй
  бол татгалзана. Sandbox хостыг ч жагсаалтад нэмсэн. Хасагдсан хаяг логт бичигдэнэ.
- Шалгалт: хослосон хаягтай бүртгэлийн DB тест; production дээр Gemini-ийн жинхэнэ хаягаар бүртгэл 201.

## [1.106.3] - 2026-11-02

### Fixed — Gemini вэб апп Nexus-тэй холбогдоно (2026-11-02)

- Gemini (gemini.google.com → Connected Apps → Custom apps) OAuth-ийн буцах хаягаа
  `oauth-redirect.googleusercontent.com/r/…` дээр авдаг тул `/oauth2/register` түүнийг татгалздаг байв.
  Тэр хостыг туслахуудын callback-ийн жагсаалтад нэмсэн
  (`backend/internal/workspace/ssoprovider/connector.go`).
- Шалгалт: бүртгэлийн дүрмийн тест.

## [1.106.2] - 2026-11-02

### Added — MCP дэд системүүд ба баримтад (2026-11-02)

- Нийтийн сайтын «Дэд системүүд»: хаягийн жагсаалтад `mcp.nexus.gerege.net`, «AI туслах (MCP)» карт
  (мөрийг бүтэн эзэлнэ), гарчиг «зургаан хаяг» → «долоон хаяг»; англи орчуулгатай
  (`frontend/src/features/site/subsystems/part-21.tsx`, `part-13.tsx`, `part-1.tsx`).
- Баримт: «AI туслахаас илгээх (MCP)» docs-ийн «Дэд системүүд» бүлэгт (`docs/mkdocs/pages.mjs`);
  [AI_CONNECTORS.md](docs/systems/AI_CONNECTORS.md)-д Claude, ChatGPT, Gemini CLI, Claude Code-ийг
  алхам алхмаар холбох ба ашиглах заавар.
- Шалгалт: дэд системийн хуудас ба docs хуудсыг зургаар; frontend тест бүгд; баримтын холбоос.

## [1.106.1] - 2026-11-02

### Fixed — «AI-аас ирсэн»-ийн давхар гарчиг, MCP хуудасны ChatGPT заавар (2026-11-02)

- Claude, ChatGPT агуулгаа гарчгаараа эхлүүлдэг тул хуудсан дээр гарчиг хоёр удаа гардаг байв. Эхний
  гарчиг нь хуудасны гарчиг (эсвэл түүний эхлэл) бол харуулахгүй (`withoutTitle`,
  `frontend/src/features/received/markdown.ts`).
- mcp.nexus.gerege.net: ChatGPT-ийн цэс хувилбараас хамаарч «Apps», «Connectors», «Integrations →
  Plugins» гэж өөр байдаг тул заавар Settings-ийн хайлтаар Developer mode-ийг олохыг зааж байна;
  утсан дээр header-ийн «AI-аас ирсэн» товч тасардаг байсныг нуусан.
- Шалгалт: `withoutTitle`-ийн тест; header 390 ба 1280px-д зургаар; frontend тест бүгд.

## [1.106.0] - 2026-11-02

### Added — Claude, ChatGPT, Gemini-ээс «Nexus руу явуул» (2026-11-02)

- **Юу:** Nexus MCP сервертэй боллоо (`/api/v1/mcp`). Хүн туслахдаа энэ хаягийг connector болгон
  нэмж, Nexus-ээр нэг удаа нэвтэрнэ. Дараа нь чатад «Nexus руу явуул» гэхэд `send_to_nexus`
  хэрэгсэл гарчиг, агуулгыг хүний «AI-аас ирсэн» (`/account/received`) хэсэгт хадгалж, хонхонд
  мэдэгдэнэ. Хуудас дээр холбох хаяг ба Claude, ChatGPT, Gemini CLI-д нэмэх заавар байна.
- **OAuth:** `/oauth2/register` (RFC 7591) — зөвхөн туслахуудын callback эсвэл loopback, эрх нь
  тогтмол (`openid profile offline_access nexus.send`); шинэ scope `nexus.send`; discovery-д
  `registration_endpoint`; `/.well-known/oauth-authorization-server` Next-ээр.
- **Хаана:** `backend/internal/workspace/ssoprovider/connector.go`,
  `backend/internal/workspace/person/received.go`, migration `00179_what_a_person_sends_themselves`,
  `frontend/src/features/received/`, цэсэнд «AI-аас ирсэн»; баримт
  [docs/systems/AI_CONNECTORS.md](docs/systems/AI_CONNECTORS.md).
- **Шалгасан:** MCP-ийн DB тест (401 ба metadata, initialize, tools/list, tools/call → мөр ба
  мэдэгдэл), хүн өөрийнхөө session-оор (workspace role) уншдаг ба өөр хүнийхийг уншихгүйг шалгах
  тест, бүртгэлийн дүрмийн тест, markdown-ийн XSS тест. Локал дээр бүтэн урсгал: бүртгэл →
  нэвтрэх → зөвшөөрлийн дэлгэц → token (+ refresh) → `send_to_nexus` → «AI-аас ирсэн» хуудас.
  Жинхэнэ Claude/ChatGPT-ээр холбож үзэх нь deploy-ийн дараа.
- **Өөрийн хост:** `MCP_HOST` (nexus.gerege.net дээр `mcp.nexus.gerege.net`) тохируулбал хаяг нь
  `https://<MCP_HOST>/mcp`; edge нь `/mcp`, metadata, `/api/`-г API руу, `/`-г frontend руу явуулна.
- **mcp.nexus.gerege.net-ийн нүүр:** `/` дээр танилцуулга — туслах юу хийж чадах, хуулах хаяг,
  Claude, ChatGPT, Gemini CLI, Claude Code тус бүрийн алхам алхмаар холбох заавар, юу гэж хэлэх,
  хаанаас харах, хязгаар ба салгах, протокол (`frontend/src/features/received/mcp-landing.tsx`).
- Агуулга markdown-аар зурагдана; түүхий HTML текст болж, холбоос нь зөвхөн http(s)/mailto.

## [1.105.2] - 2026-11-02

### Fixed — e-ID-ээс буцах хуудас цайвар загвартай, App Store картын дугаар (2026-11-02)

- Нэвтрэлтийн дараа, хянах самбараас өмнө гардаг e-ID-ээс буцах хуудас (`/auth/eid/callback`) бүтэн
  хар хөх дэвсгэртэй байсан. Одоо нэвтрэх хуудасны цайвар дэвсгэр дээр нэг карт: e-ID лого, хүлээх үед
  жижиг эргэлдэх тэмдэг, хариу эсвэл «Дахин нэвтрэх». Код: `frontend/src/features/auth/eid-wait.tsx`.
- Нүүрний App Store картын том «03» бусдаас ялгаатай хар өнгөтэй байв: `var(--site-accent)14` шиг
  хувьсагчид hex alpha залгасан өнгө хүчингүй тул хөтөч хаядаг. Сайтын 7 файлд `color-mix(…)` болгосон.
- Шалгалт: карт ба буцах хуудсыг 1280px, 390px-д зургаар; frontend тест 505/505.

## [1.105.1] - 2026-11-02

### Fixed — Нүүрний 3D зураг утсан дээр гацдаг (2026-11-02)

- Эргэдэг логоны ирмэг 60 тусдаа 3D бүлгээс бүрддэг байсан тул iPhone кадр бүрт 100 гаруй давхарга
  нийлүүлж гацдаг байв. petronet.mn-ийн адил 11 хавтгай диск ба хоёр нүүр болгосон
  (`frontend/src/features/site/subsystems/part-9.tsx`; `part-8.tsx` устсан).
- 768px-ээс нарийнд header наалддаггүй, хуудастайгаа гүйлгэгдэнэ — 3D зургийн дээрх тунгалаг header
  гүйлгэх бүрт дахин зурагддаг байв.
- Шалгалт: эргэлтийн гурван агшинд логоны дүрсийг харьцуулсан; frontend тест 505/505.

## [1.105.0] - 2026-11-02

### Changed — e-ID товчны шинэ загвар, нийтийн сайт утсан дээр (2026-11-02)

- **e-ID товч.** 2026-11-ийн загвар, гурван хувилбар: цэнхэр — цагаан e-ID лого, зураас, «Нэвтрэх» →;
  цагаан — цэнхэр лого, «Mongolia»; хар цэнхэр — цагаан лого, «Нэвтрэх». Нэвтрэх виджетийн товчийг шинэ
  `EID_BUTTON` (`primary` | `secondary` | `small`, хоосон бол `secondary`) сонгоно; нүүрний header-т үргэлж цэнхэр. Виджет ба e-ID-ийн нэвтрэх цонх
  зөвхөн e-ID-ийн логотой (`public/eid-wordmark.svg`) — `logo` сонголт хасагдсан, суулгацын брэнд
  гарахгүй. Апп доторх маягтад товч хажуугийнхтайгаа ижил 44px (`--eid-btn-h`). Код:
  `frontend/public/eid-login.js`, `frontend/src/shared/eid-button.tsx`; баримт:
  [docs/systems/EID.md](docs/systems/EID.md).
- **Нийтийн сайт утсан дээр.** 1320px-ээс нарийнд header хоёр мөр, цэс хэвтээ гүйлгэгдэнэ; утсан дээр
  e-ID товч зөвхөн лого. Хуудас бүрийн загварын тогтмол баганыг утсанд тааруулсан: босоо тасарч байсан
  текст, дэлгэцээс гарч байсан гарчиг (`/identity`), консол ба App Store-ийн загвар, аюулгүй байдлын
  давхарга, CTA-ийн тоонууд; хүснэгтүүд хажуу тийш гүйлгэгдэнэ. 3D зураг утсан дээр зөвхөн эргэдэг
  логотойгоо — бусад хөдөлгөөн бүх SVG-г кадр бүрт дахин зурж гацаадаг байв. Гарчгийн дангаар үлддэг
  «—»-г авсан; SQL жишээний алга болсон мөр таслалтыг буцаасан.
- Шалгалт: 9 хуудсыг 360–1180px-ийн 8 өргөнд скриптээр, 390px-д нүдээр шалгасан.

## [1.104.0] - 2026-11-01

### Changed — Нүүрэнд 3D зураг, дэд системүүдэд хүсэлтийн зам (2026-11-01)

- Нүүр хуудасны `flow` хэсэг «Хүсэлт бүр нэг замаар» диаграмын оронд эргэдэг логотой изометр 3D
  зураг, доорх хаягийн мөрийн хамт харуулна; `/subsystems` хуудас эсрэгээрээ тэр диаграмыг авсан.
- Код: `frontend/src/features/site/subsystems/scene.tsx`, `frontend/src/features/site/home/flow.tsx`.
  Локал дээр хоёр хуудсыг дэлгэцийн зургаар шалгасан.

## [1.103.0] - 2026-11-01

### Added — Нүүр хуудас дахин суулгац бүрийн брэндийг дагана (2026-11-01)

- 1.101-ийн шинэ загвар нэр, лого, өнгө, текстийг кодонд бичсэн байсан тул distribution-ууд нүүр
  хуудсаа өөрчлөх чадвараа алдсан байв. Одоо шинэ загвар дээр буцаж ирлээ:
  - Нэр, лого, өнгө — `BRAND_NAME`, `BRAND_LOGO_URL`, `BRAND_THEME_COLOR` (header, footer, нүүр,
    `/login`, дэлгэрэнгүй хуудасны гарчиг).
  - Текст — `brand/copy.json`-ийн `website.*` түлхүүрүүд (5 хэлний орчуулгатай буцаж ирсэн),
    `/login`-д `auth.frame.*`. Хуучин `website.view.hero_*` нэрс ч уншигдана; хоосон утга нь тэр мөрийг нуух.
  - Хэсгүүд — `LANDING_SECTIONS`: hero, flow, services, audiences, explore, capabilities, showcase,
    technology, architecture, platform, trust, proof, faq, cta. Хоосон бол загварын өөрийн нүүр.
  - `LANDING_STOREFRONT` (App Store-ийн каталог), `LANDING_MEDIA_FILE` (зураг), `SERVICE_URL_*`
    (үйлчилгээний картууд, footer-ийн хаягууд).
  - Платформын 8 дэлгэрэнгүй хуудас зөвхөн `LANDING_SECTIONS` тохируулаагүй суулгацын цэсэнд гарна;
    бусад суулгацын цэс өөрийн хэсгүүд рүү үсэрнэ.
- Distribution-уудын одоогийн тохиргоо засваргүй ажиллана: contract-mn ба power-grid-mn-ийн бодит
  `copy.json`-оор шалгасан. Түлхүүрийн хүснэгт: [brand/README.md](brand/README.md).
- `SERVICE_URL_*`-ийн баримтыг буцааж оруулсан. Код: `frontend/src/features/site/` (`landing.ts`,
  `site-shell.tsx`, `copy.ts`, `kit.tsx`, `sections/`). Шалгалт: `tests/site-landing.test.ts`,
  `tests/landing-media.test.ts`.

## [1.102.0] - 2026-11-01

### Changed — eID нэвтрэлтийн шинэ загвар, dev орчинд «Dev нэвтрэх» (2026-11-01)

- **eID widget** (`frontend/public/eid-login.js`) шинэ загвартай: зүүн 40% нь QR (булангийн хүрээ,
  скан шугам) ба «Хүчинтэй 2:58» хугацаа, баруун 60% нь баталгаажуулах код ба гурван алхам; толгойд
  «Хүлээж байна / Хугацаа дууссан / Баталгаажсан» статус; хугацаа дуусахад QR дээр «Шинэ QR»; регистр,
  push, амжилттай төлөв тус бүр өөрийн дэлгэцтэй; хөлд «Регистрийн дугаараар» ба «PIN зөвхөн апп
  дотор · Апп татах». Байршил нь өөрийн өргөнөөс (container query) хамаарна: нарийн газарт нягт хоёр
  багана, утсанд нэг багана. Нүүр хуудас, `/login`, Google холбох, embed, консол бүгд энэ widget.
- **Хэрэглэгчийн нэвтрэх цонх** (нүүр, хөгжүүлэгчийн сайт) зөвхөн eID — нууц үгийн tab-гүй; нууц үг
  `/login`-д хэвээр.
- **Консолын нэвтрэх card** аль ч tab-д ижил өргөн (40rem); нууц үгийн tab нь зүүн талд тайлбар, баруун
  талд и-мэйл, нууц үг, TOTP код (40/60).
- **«Гарах»** бүх dashboard дээр профайлын карт шиг: том дүрс, «Гарах», доор нь бүртгэлийн и-мэйл
  (`frontend/src/shell/logout-card.tsx`) — бүртгэлийн цэс, утасны цэс, утасны тохиргоо, Teams.
- **Mock eID** өөрөө батлагдахаа больсон: QR-тай дэлгэц бүр (widget, `EIDLogin`, kiosk) хөлдөө «Dev
  нэвтрэх» товчтой, `POST /auth/eid/mock-approve` (консол `/session/eid/mock-approve`) session-ийг
  батална. Товч зөвхөн start-ийн хариу `mock: true` үед гарна; mock rail-аас гадна болон production-д
  хоёр зам 404. Mock poll бодит eID шиг зөвшөөрөл хүлээж нээлттэй байна (консолын poll хязгаарт
  тулахгүй). `EID_MOCK_APPROVE_AFTER` өгвөл хуучин шиг өөрөө батлагдана ([EID.md](docs/systems/EID.md)).
- **Нэр:** «eID Mongolia» → «e-ID Mongolia» хүн уншдаг бүх газар (web, native апп, backend-ийн нэр,
  баримт). Сертификатын өөрийн нэр (X.509 CN, «eID Mongolia Issuing CA») CA-ийн бичсэнээр үлдэнэ.
- Шалгалт: `identity/eid` тест (approve, мэдээгүй session, автомат горим); DB тестүүд
  `EID_MOCK_APPROVE_AFTER=1.5s`-тэй; route-ийн бүртгэл (`routes.txt`, `route_chains.txt`);
  `tests/mock-login.test.tsx`.

## [1.101.0] - 2026-11-01

### Changed — Нүүр хуудас шинэ дизайнаар: есөн хуудастай нийтийн сайт (2026-11-01)

- Хуучин нэг урт landing-ийг (`frontend/src/features/landing`) устгаж, 2026-11 дизайны есөн
  хуудсаар сольсон: `/` (Нүүр), `/subsystems`, `/identity`, `/security`, `/applications`,
  `/console`, `/architecture` (интерактив 3D давхарга), `/developers`. Код:
  `frontend/src/features/site/`. «Аппууд» `/applications` дээр — `/apps` нь нэвтэрсэн
  хэрэглэгчийн апп хуудас. Хуучин `/platform` → `/subsystems`, `/trust` → `/security` redirect.
- Монгол, англи хоёр хэлтэй: текст нь монголоор бичигдэж, бусад хэл `features/site/en.json`-оос
  англиар уншина. Header-т хэл солих товч, footer-ийн MN/EN товч ажилладаг болсон.
- Header-ийн «eID Mongolia» товч нэвтрэх widget-ийг хуудсан дээр нь нээнэ (eID QR шууд);
  федерацитай суулгацад `/login` руу. Widget нь хөгжүүлэгчийн сайттай нэг
  (`features/auth/user-sign-in.tsx`). Лого нь 3D тэмдэг (`/brand.webp`).
- `/login` дизайны хүрээтэй болсон: зүүн талд платформын зураг, баруун талд бодит маягт — eID,
  Google, passkey, SSO, 2FA урсгал өөрчлөгдөөгүй.
- Хасагдсан: `LANDING_SECTIONS`, `LANDING_STOREFRONT`, `LANDING_MEDIA_FILE`, `SERVICE_URL_*` тохиргоо,
  `frontend/public/landing/` зургууд, `website.*` орчуулгын түлхүүрүүд. Нүүр хуудас суулгац бүрээр
  өөрчлөгдөхөө больсон (брэндийн өнгө ба dark mode нүүрэнд хамаарахгүй).
- Шалгалт: `tests/e2e/landing.spec.ts` — хуудас бүр нэг `h1`-тэй, 375px утсан дээр хажуу тийш
  гүйлгэхгүй; `tests/public-routes.test.ts`.

## [1.100.5] - 2026-11-01

### Fixed — Хөгжүүлэгчийн сайтын «Миний бүртгэл» 404 байв (2026-11-01)

- developer.*-ийн бүртгэлийн цэсний «Миний бүртгэл» консолын `/cp/profile` руу заадаг байв (тэр хост
  дээр 404). Одоо `/dev/account` — нэвтэрсэн хүний нэр, и-мэйл, ажлын талбар (`GET /auth/me`),
  ажлын талбар солих холбоостой (`features/dev/developer-account.tsx`).

## [1.100.4] - 2026-11-01

### Added — Хөгжүүлэгчийн сайтад «Мэдэгдэл» (inbox) (2026-11-01)

- developer.*-д `/dev/inbox`: хэрэглэгчийн мэдэгдэл (`GET /me/notifications`), нүүр хуудасны
  «Мэдэгдэл» карттай ижил. Цэсний «Бүртгэл» бүлгийн эхэнд, утсан дээр доод мөрөнд.
- Хонх: `ConsoleSession.inbox` — консолын хонх (компьютер, утас) сессийн өөрийн inbox руу. Өмнө нь
  developer.* дээр `/cp/inbox` руу заадаг байсан (тэр хост дээр 404).
- Шалгалт: `tests/console-phone-single-app.test.tsx`.

## [1.100.3] - 2026-11-01

### Fixed — Хөгжүүлэгчийн сайт утсан дээр доод табгүй, нүүр нь «буцах» товчтой байв (2026-11-01)

- Утасны консолын (`features/console/console-phone.tsx`) доод мөр нь зөвхөн консолын дэлгэцүүд
  (/cp/operators, …) байсан тул developer.*-д хоосон болж таб огт гардаггүй байв. Тэдгээрийн аль нь ч
  байхгүй консолд бүлэг бүрийн эхний дэлгэц доод мөрөнд орно.
- Хостын нүүр `/` (proxy.ts-ийн rewrite) цэсэнд `/dev` гэж бичигдсэн тул `shell/phone-frame.tsx` түүнийг
  гүн дэлгэц гэж үзэн буцах товч, гарчиг зурдаг байв. `/` хэзээ ч гүн биш.
- Шалгалт: `tests/console-phone-single-app.test.tsx` (засваргүй кодон дээр унана).

## [1.100.2] - 2026-11-01

### Fixed — Зөвшөөрөгдөөгүй сүлжээнээс консолын нэвтрэх карт ажиллахгүй маягт харуулдаг байв (2026-11-01)

- Консол `CONTROL_PLANE_ALLOWED_CIDRS`-ээс гадуурх хаяг бүрд 404 өгдөг. Карт eID табаа нууж, татгалзагдах
  л нууц үгийн маягт зурдаг байв (утсан дээр monitoring.*-ийн popup). Одоо `/session/eid` 404 бол
  «Энэ сүлжээнээс консол руу нэвтрэх боломжгүй» гэж хэлнэ (`frontend/src/features/console/console-sign-in.tsx`).
- Шалгалт: `tests/console-closed-network.test.tsx`.

## [1.100.1] - 2026-11-01

### Fixed — Хөгжүүлэгчийн сайтад утсаар eID-ээр нэвтрэхэд «invalid eID callback URL» (2026-11-01)

- 1.100.0-оос өөрөө нэвтрүүлдэг суулгацын developer.* хэрэглэгчийн нэвтрэх картыг өөр дээрээ нээдэг
  болсон ч утсан дээр eID эхлэхэд буцах хаяг нь developer.*-ийнх байсан тул API татгалзаж байв (CA ч
  тэр хостыг жагсаагаагүй). Одоо консолынх шиг бүртгэлтэй `PUBLIC_ORIGIN/auth/eid/callback`-ээр
  `to=dev` тэмдэгтэй буцаж, тэндээс `DEVELOPER_HOST`-ийн `/auth/eid/callback` руу дамжина. Зөвхөн
  `ALLOWED_ORIGINS`-д буй origin (`backend/internal/workspace/identity/handlers.go`,
  `frontend/src/app/(auth)/auth/eid/callback/`, `frontend/src/shell/control-plane-host.mjs`).
- Шалгалт: `TestValidEIDCallback`, `tests/eid-callback.test.tsx`, `tests/control-plane-host.test.mjs`.

## [1.100.0] - 2026-11-01

### Fixed — docs.*-ийн нүүр хуудас хоёр толгойтой харагддаг байсан (2026-11-01)

- 1.99.0-оос docs хостын `/` нь `/docs`-ийг хаягаа өөрчлөхгүйгээр үзүүлдэг болсон ч `DocsShell` зөвхөн
  `/docs`, `/docs/en`-ийг нүүр гэж таньдаг байв: нүүр хуудас shell дотор зурагдаж, хоёр толгой, хоёр
  хайлт гарч байлаа. `/` ч нүүр болов (`frontend/src/features/docs/docs-shell.tsx`).
- Шалгалт: `tests/docs-shell-door.test.tsx` (засваргүй кодон дээр унана); локал docs хост дээр.

### Changed — Нүүр хуудас, хөгжүүлэгчийн сайт консолын нэвтрэх картыг хэрэглэнэ (2026-11-01)

- Операторын нэвтрэх карт `frontend/src/shared/sign-in-card.tsx` болж хуваалцагдана; консол өөрийн
  үгээр, нүүр хуудас ба хөгжүүлэгчийн сайт хэрэглэгчийн үгээр дүүргэнэ. Нүүр хуудасны «eID Mongolia»
  товч картыг нээнэ: эхний таб eID Mongolia-ийн QR, нөгөө нь нууц үг (`auth.username_login` асаалттай үед).
- Хөгжүүлэгчийн сайт (`/dev`) хэрэглэгчийн нэвтрэлтээр: өөрөө нэвтрүүлдэг суулгацад ижил карт,
  federated (developer.*) бол эх сайтын нэвтрэлт рүү. Толгойн товч нүүр хуудасных шиг eID тэмдэгтэй.
- Ганц апптай консолын (хөгжүүлэгчийн сайт) хажуу цэсэнд сангийн «Хураах» товч гарахаа больж,
  хувилбарын мөр бусад консолынх шиг цэсний өнгөн дээр болов. Next-ийн dev тэмдэг баруун доод буланд.
- Шалгалт: локал дээр нүүр хуудас, `/dev`-ийн карт, mock eID-ээр бүтэн нэвтрэлт. vitest 520/520.

### Changed — Хөгжүүлэгчийн сайтын API платформын өөрийнх болов; App Store-оос хамаарахгүй (2026-11-01)

- `/api/v1/sso-clients/*` (OAuth2 клиент бүртгэх, түлхүүр, scope, гарын үсгийн түлхүүр, аудит)
  2026-08-25-наас хойш App Store-ийн апп (`io.gerege.nexus.sso_clients`, appstore-gerege-nexus)
  байсан тул түүнийг суулгаагүй суулгацад `/dev`-ийн бүх дэлгэц «Хайсан зүйл олдсонгүй» гэж байв.
  Одоо цөмд: `backend/internal/workspace/ssoclients` (дүрэм, тестүүд нь хамт), нэвтэрсэн бүлэгт
  холбогдоно, суулгах зүйлгүй. Хөгжүүлэгчийн консол дэлгүүрээс юу ч суулгахаа больсон.
- Эрх: унших `sso_clients.read`, өөрчлөх `sso_clients.manage` (админ үргэлж). Хүний өөрийн гэр
  (`kind = 'personal'`) дүргүй тул тэнд эзэн нь шууд орно — `auth.RequirePermissionOrOwnHome`.
  `route_chains.txt`-д 12 мөр нэмэгдсэн.
- Анхаар: `appstore-gerege-nexus`-ийн `ssoclients` модулийг compile хийдэг distribution энэ цөм рүү
  шилжихдээ модулиа хасна — үгүй бол `/api/v1/sso-clients` хоёр удаа бүртгэгдэнэ. Хуучин
  `/api/v1/developer/*` зам цөмд ороогүй.
- Шалгалт: локал дээр `/dev` нүүр, scope дэлгэц; апп бүртгэх 201 → жагсаалт → устгах 204.
  `own_home_db_test.go` (гэр — нэвтэрнэ, байгууллага эрхгүй — 403).

## [1.99.0] - 2026-10-31

### Changed — Операторын нэвтрэх картын шинэ загвар (2026-10-31)

- Карт гурван хэсэгтэй: толгой (брэндийн лого цагаан дөрвөлжинд, «ОПЕРАТОРЫН КОНСОЛ» дээд гарчиг,
  «Операторын нэвтрэлт», консолын host chip, брэнд өнгийн зөөлөн градиент), их бие (дүрстэй таб —
  бамбай «Нууц үг + TOTP», цэг «eID Mongolia» — ба маягт), хөл (ногоон бамбай, «Хэрэглэгчийн
  нэвтрэлтээс тусдаа хаалга · оролдлого бүр аудитын мөрд»). Popup-д толгой хаах товчинд зай үлдээнэ.
- Маягтын талбар focus авахад давхар хүрээ гардаг байсан: нүүр хуудасны `.lx :focus-visible`
  input, textarea-г алгасна; картын дотор сангийн ring-ийг арилгаж, зөвхөн accent хүрээ үлдэнэ
  (`features/console/operator-card.css`).
- Шалгалт: локал дээр консолын нүүр, `?next` хуудас, мониторингийн popup дээр зурж харсан. vitest 520/520.

### Fixed — Docs-ийн код блок нэг мөр, хоосон дэлгэц болж харагддаг байсан (2026-10-31)

- Төхөөрөмжийн шугамын дэлгэцийн `.ln` класс (`frontend/src/features/line/line.css`: `min-height: 100dvh`,
  sans фонт, дэвсгэр) docs аппын кодын мөрийн `.ln`-тэй давхцаж, line CSS ачаалагдсан үед мөр бүр нэг
  дэлгэц өндөртэй болж байв: эхний мөр гараад үлдсэн нь хоосон мэт.
- `frontend/src/app/(public)/docs/docs.css`: `.doc .doc-cb .ln` тэдгээрийг буцаана (`min-height: 0`,
  `font`, `color`, `background`).
- Шалгалт: petronet.mn distribution-ийн docs (21 хуудас) локал дээр — кодын мөр 24px, моно фонт.

### Changed — Консол, дэд системийн хаяг цэвэр: `/` (2026-10-31)

- `admin.*`, `monitoring.*`, `reports.*`, `backups.*`, `docs.*`, `developer.*` хост дээр `/` нь
  аппынхаа нүүрийг хаяг өөрчлөхгүйгээр үзүүлнэ (`proxy.ts` rewrite) — өмнө нь `/cp`, `/dwh`,
  `/monitoring` … руу 308 хийж хаягт угтвар гардаг байв. Яг угтвар руу орвол `/` руу буцна, query
  хэвээр (`/cp?next=…` → `/?next=…`). Доторх хуудсууд (`/dwh/ask` г.м.) хэвээр.
- Консолын цэс `/` дээр нүүр хуудсаа идэвхтэй гэж тэмдэглэнэ (`console.tsx` `atHome`).
- Шалгалт: локал дээр admin, monitoring, reports, backups хостын `/` цэвэр, угтвар → `/`,
  `?next` дамжсан; нэвтрэлт, самбар, цэсний тэмдэглэгээ ажилласан. `developer.*` локал дээр
  тохируулаагүй — unit тестээр л. vitest 520/520, `scripts/check-control-plane-host.mjs`.

## [1.98.0] - 2026-10-31

### Changed — Бүх дэлгэц нүүр хуудасны брэнд өнгийг дагана (2026-10-31)

- Нүүр хуудас `BRAND_THEME_COLOR`-ийг (Nexus: #1869eb), бусад дэлгэц theme-ийн accent-ийг (#2f4fe0)
  хэрэглэдэг байсан — нэг брэнд хоёр өнгөтэй харагдав. Одоо root layout `<body>`-д брэнд өнгийг
  тавина (`brand-accent`), консол, мониторинг, тайлан, нөөц, popup, хүн/байгууллагын дэлгэц бүгд
  нүүр хуудастай ижил өнгөтэй.
- Хэрэглэгч Тохиргоо → Харагдац дээр өөр accent сонгосон бол тэр нь давуу хэвээр. `theme.css` өгч
  `BRAND_THEME_COLOR` өгөөгүй суулгацад theme-ийн accent хэвээр (`Brand.accentColor`).
- Өнгөний тооцоо (`normaliseHex`, `readableOn`) server дээр ч ажиллах `shared/brand-colour.ts`-д
  шилжив.
- Шалгалт: локал дээр нүүр хуудас, консолын landing ба самбар, мониторинг `<body>`-ийн accent
  #1869eb; консолоор нэвтрэх, `?next` буцаалт хэвээр ажилласан. vitest 520/520.

## [1.97.0] - 2026-10-31

### Changed — Операторын нэвтрэх widget popup; дэд системүүд консолоор нэвтэрнэ (2026-10-31)

- Консолын «Операторын нэвтрэлт» карт (нууц үг + TOTP, eID) нэг widget боллоо — `OperatorCard`
  (`features/console/operator-card.tsx`). Консолын нүүр хуудас түүнийг хэрэглэнэ.
- Мониторинг, тайлан (DWH), нөөцийн нүүр хуудас хэвээр. Толгой, hero, доод хэсгийн нэвтрэх товч
  бүгд «Консолоор нэвтрэх» болж, дармагц хуудас шилжихгүйгээр тэр widget popup болж гарна
  (`SignInPopup`) — консолын нэг session-д нэвтэрч, хяналтын самбар шууд нээгдэнэ. 1.96.0-ийн
  консол руу шилжүүлдэг товч хасагдсан. Дэд системд eID таб нэмэгдсэн.
- `/cp?next=<хаяг>`-аар ирсэн хүнд консол зөвхөн widget-ийг харуулна (`CardDoor`), нэвтэрмэгц
  буцаана. Дэд систем дээрх eID нэг төхөөрөмж дээр ингэж буцна.
- Хөгжүүлэлт: mock eID дээр (production биш) карт «Dev: eID mock» товчтой — консолын
  `/session/eid` `mock`-ийг хэлнэ (`operator.HandleEIDAvailable`), товч эхлэлийн `flow_token`-ийг
  буцааж илгээнэ.
- Хөгжүүлэлт: локал хостууд `*.nexus.localhost` боллоо (`admin.nexus.localhost` г.м.). `*.localhost`
  нь хөтчид тус тусдаа site тул дэд систем консолын cookie-г хүлээн авдаггүй, нэвтэрсний дараа
  нүүр хуудас руу буцдаг байв.
- Тайлангийн «Хамгийн идэвхтэй» жагсаалт ижил нэртэй хоёр байгууллагад давхардсан key алдаа
  өгдөг байсан — байрлалаар нь ялгана.
- Шалгалт: локал дээр monitoring-ийн popup-аас Dev товчоор нэвтэрч самбар нээгдсэн; тайлан, нөөц,
  консол тэр session-оор нээгдсэн; `?next` буцаалт, гадны хаяг үл тоосон. vitest 520/520,
  `go test ./internal/console/... ./internal/server/...`.

## [1.96.0] - 2026-10-31

### Changed — Консол, мониторинг, тайлангийн нүүр брэндээ дагана; өөр загвараар сольж болно (2026-10-31)

- Консол (admin), мониторинг, тайлан (DWH), нөөцийн нүүр хуудас ба үндсэн landing `BRAND_THEME_COLOR`
  өгөөгүй ч `BRAND_THEME_CSS*` өгсөн суулгац дээр theme-ийн accent-аар зурагдана (өмнө нь Nexus-ийн
  цэнхэр рүү буцдаг байв). `Brand.accentColor` (`shell/brand-env.ts`, `shared/brand-accent.tsx`).
- Консолын хоёр газрын хатуу цэнхэр, DWH landing-ийн цэнхэр бичвэр токен болсон.
- Эдгээр таван хуудсыг distribution өөрийн React хуудсаар сольж болох нь албан ёсны гэрээ боллоо:
  [DISTRIBUTION.md — Өөр загвартай хуудас](docs/DISTRIBUTION.md#өөр-загвартай-хуудас). Гэрээг
  `frontend/tests/replaceable-pages.test.mjs` барина.
- Шалгалт: улаан accent, contract-mn логотой локал серверээр admin, monitoring, reports-ийг зурж
  харсан; брэндгүй үед өмнөхтэйгээ ижил. vitest 518/518.

### Changed — Дэд системүүд консолын нэвтрэлтээр нэвтэрнэ (2026-10-31)

- Мониторинг, тайлан (DWH), нөөц өөрийн нэвтрэх маягтгүй боллоо: нүүрэнд нь «Консолоор нэвтрэх»
  товч (`features/console/operator-sign-in.tsx`) гарч, admin консолын нэвтрэлт рүү `?next=`-тэй очно.
  Нэвтэрмэгц (нууц үг + TOTP эсвэл eID) консол хүнийг ирсэн хаяг руу нь буцаана
  (`app/cp/return-to-app.tsx`). Аль хэдийн нэвтэрсэн бол шууд буцна.
- Буцах хаяг зөвхөн `MONITOR_HOST`, `REPORTS_HOST`, `BACKUPS_HOST` дээр: бусад `next` үл тоогдоно
  (open redirect биш). Шалгалт: `tests/return-to-app.test.ts`.
- Консолын eID нэвтрэлт нэг төхөөрөмж дээр буцаж ирэхдээ `?next`-ийг хадгална.
- Шалгалт: локал дээр monitoring-ийн товч `admin…/cp?next=http://monitoring…/monitoring/api` руу
  очиж консолын маягт гарсан. Жинхэнэ операторын нэвтрэлтийн дараах буцалт локал backend-гүй тул
  зөвхөн unit тестээр шалгагдсан.

## [1.95.0] - 2026-10-31

### Changed — Нэвтрэх дэлгэц брэндээ дагана (2026-10-31)

- Нэвтрэх дэлгэцийн 3D зургийн цэнхэр өнгө, арын градиент одоо deployment-ийн accent-аас
  (`BRAND_THEME_CSS_FILE`) гарна. Зургийн голд брэндийн лого (`BRAND_LOGO_URL`) зурагдана.
  Брэндгүй суулгац Nexus-ийн хуучин дүрээрээ харагдана (`features/auth/sign-in-scene.tsx`).

### Fixed — Deployment-ийн өнгө өдрийн горимд хэрэгждэггүй байсан (2026-10-31)

- `globals.css`-ийн `:root:not(.dark)` дүрэм (2026-10-ийн цэнхэр) deployment-ийн `:root`-оос хүчтэй
  байсан тул өдрийн горимд брэнд өнгө огт хэрэгждэггүй байв. Одоо энгийн `:root`-д орсон тул
  deployment-ийн theme дарааллаараа ялна.
- Шалгалт: локал дээр улаан accent, contract-mn логотойгоор нэвтрэх дэлгэцийг зурж харсан; брэндгүй
  үед өмнөхтэйгээ ижил.

## [1.94.0] - 2026-10-31

### Added — Холбоос өөрийн байгууллагыг нэрлэж болно (`?ws=`) (2026-10-31)

- Аппын хүсэлт хүний «Ирсэн»-д гэрт нь харагддаг. Харин холбоос нь байгууллагын дэлгэц (`/apps/…`)
  байвал өмнө нь «апп энэ tenant-д суугаагүй» гэсэн алдаа гардаг байсан.
- Одоо холбоос `?ws=<байгууллагын id>`-тэй байж болно. Shell эхлээд тэр байгууллага руу шилжинэ
  (гишүүн биш бол сервер татгалзана), дараа нь `?ws`-гүй хаягийг нээнэ
  (`shell/workspace-from-link.tsx`, [MODULES.md](docs/MODULES.md)).
- Шалгалт: `tests/workspace-from-link.test.tsx` (шилжих, аль хэдийн тэнд байх, татгалзсан).
  Локал дээр contract.mn: байгууллагын даргад очсон батлах хүсэлтийг гэрийн «Ирсэн»-ээс нээхэд
  тэр байгууллага руу шилжиж, гэрээ батлах товчтойгоо нээгдсэн.

## [1.93.0] - 2026-10-31

### Added — Хүсэлт бүр өөрийн шийдвэрийн дэлгэц, энгийн шийдвэрийн API-тай (2026-10-31)

- `nexus.PersonItem` дээр `Screen`, `Decide` нэмэгдсэн (migration 00178,
  `registry.publish_person_item`-ийн шинэ хувилбар; хуучин 7 аргументтай хувилбар хэвээр).
  - `Screen` нь аппын тухайн хүсэлтийн дэлгэц. «Хүсэлт» жагсаалтын мөрийг дарахад тэр нээгдэнэ.
  - `Decide` байвал байгууллага «Ирсэн» жагсаалтаас шууд «Зөвшөөрөх / Татгалзах»-аар дуусгана.
- Өмнө нь хүсэлт дээр дарахад ерөнхий демо хуудас руу очдог байсан ба тэнд юу ч шийдэгддэггүй байв.
  Одоо «Демо хүсэлт» `?id=` үед зөвхөн тэр нэг хүсэлтийн шийдвэрийн дэлгэцийг харуулна. Тодорхойлолт
  нь `Decide`-тэй тул жагсаалтаас шийдэгдэнэ. Цаг захиалга, санал гомдол дэлгэц дээрээ шийдэгдэнэ.
- Демо: байгууллагын жагсаалтад зөвхөн тухайн байгууллагын мөр гарна. Иргэнээс зөвшөөрөл хүсэхдээ имэйл
  бичихгүй, бүртгэлтэй хүмүүсээс (гишүүд болон хүсэлт илгээсэн иргэд) сонгоно.
- Локал дээр туршсан: тодорхойлолтыг жагсаалтаас батлах; цаг захиалгын мөрийг нээж тухайн дэлгэц дээр
  «Шийдэж эхлэх».

### Changed — «Үйл ажиллагаа» эхний дэлгэц, апп бүр түүгээр эхэлнэ (2026-10-31)

- «Хүсэлт» цэс **«Үйл ажиллагаа»** болж нэрлэгдсэн. Дотор нь «Ирсэн хүсэлт», «Илгээсэн хүсэлт» ба
  **«Мэдэгдэл»** гэсэн гурван таб байна. Мэдэгдлийн жагсаалт өмнө Хянах самбарын «Үйл явдал»-д байсан
  (`/account/requests/notifications`, `features/home/notifications.tsx`).
- Платформын цэсний дараалал: Үйл ажиллагаа, Үйлчилгээ, Хянах самбар (`workspace/menu`).
- Үйл ажиллагаа эхний дэлгэц болсон. Түүний дээр мэндчилгээ ба workspace-ийн нэр бүхий энгийн толгой бий:
  байгууллагад нэр нь, гэрт иргэний нэр.
  - Нэвтэрсний дараа (нууц үг, eID, Google, SSO — `defaultLandingPath`, `safeReturnPath`) энд ирнэ.
  - Workspace солиход ч энд ирнэ. Аппын «landing app» тохиргоо үүнийг өөрчлөхгүй: эхлээд платформ руу буух ёстой.
- Апп бүрийн самбар Үйл ажиллагаа (1), Үйлчилгээ (2)-гаар эхэлж, аппын өөрийн цэс 3-аас эхэлнэ. Rail
  дээр апп дарахад тухайн аппын самбартайгаар Үйл ажиллагаа нээгдэнэ. Лого, гэрийн tile нь
  платформын самбар руу буцаана.
- Локал дээр туршсан: Баримт бичиг, Демо хүсэлт аппын самбар; Demo Trade LLC руу шилжихэд платформын
  Үйл ажиллагаа нээгдэх.
- **Засвар:** байгууллагын «Мэдэгдэл» табад өөр байгууллагын мэдэгдэл холилдож гардаг байсан. Одоо
  зөвхөн тухайн байгууллагын илгээсэн мэдэгдэл гарна (`GET /me/notifications?from=workspace`,
  `sender_tenant_id`-ээр шүүнэ). Гэрт иргэний бүх мэдэгдэл хэвээр гарна.
- «Демо хүсэлт» апп өөрийн хүсэлтийн жагсаалтгүй болсон. Хүсэлтүүд зөвхөн «Үйл ажиллагаа»-ны «Ирсэн хүсэлт»,
  «Илгээсэн хүсэлт»-д гарна. Тэндээс мөр дарахад аппын тухайн хүсэлтийн шийдвэрийн дэлгэц нээгдэнэ. Аппад
  зөвхөн хүсэлт илгээх маягтууд үлдсэн.
- Үйлчилгээ хаанаас эхэлдэг тэнд л харагдана: иргэнээс эхлэх нь хүний гэрт, байгууллагаас эхлэх нь
  байгууллагад. Compiled module ч `MenuDefinition.Surface`-ээр цэсийнхээ мөр бүрийн surface-ийг нэрлэж
  болдог болсон. «Демо хүсэлт»: тодорхойлолт, цаг захиалга, санал гомдол гэрт; иргэнээс зөвшөөрөл хүсэх
  байгууллагад. Аппын дэлгэц ч мөн адил ганц маягттай.
- Утсан дээрх «Самбар» таб Хянах самбар руу очно (өмнө нь платформын эхний хуудас болох Үйл ажиллагаа
  руу очиж байсан).
- Утасны цэс: аппын мөр аппын өөрийн эхний дэлгэцийг нээнэ (бүгд `/account/requests` руу очиж, React-ийн
  давхардсан key алдаа гарч байсан). «Үйл ажиллагаа»-ны доор «Мэдэгдэл» нэмэгдсэн.
- Утасны цэс ба доод таб desktop-ын дараалалтай болсон: Үйл ажиллагаа, Үйлчилгээ, Самбар (дараа нь Гишүүд,
  Тохиргоо).

### Added — Core апп: бүх tenant-д суусан, admin хасаж чадахгүй (2026-10-31)

- Локал апп **core** байж болно ([APPS.md](docs/APPS.md)).
  - Core апп байгууллага бүр, хүн бүрийн гэрт суусан гэж тооцогдоно. Sweep
    (`EnsureDefaultApps`, `ensurePersonDefaults`) суулгаж, унтраасан байвал буцааж асаана. Console-ийн
    зөвшөөрлийн жагсаалт түүнийг хаахгүй.
  - Tenant-ийн admin унтрааж, хасаж чадахгүй: API `409` (`ErrCoreApp`), дэлгүүрт «Үндсэн апп» гэж
    гарч товчгүй.
  - Аль нь core болохыг платформ шийднэ: `platform.Options.CoreApps`, эсвэл кодоор `AddCoreApp`.
    App Store-ын апп өөрийгөө core болгож чадахгүй.
- «Демо хүсэлт» core апп (`DEMO_REQUESTS=true` үед).
- Шалгалт: `coreapp_db_test.go` (sweep суулгана, унтраах татгалзана, унтраасан мөрийг sweep буцааж
  асаана). Локал дээр: дөрвөн байгууллагад асаалттай суусан; иргэний дэлгүүрт «Үндсэн апп»; унтраах,
  хасах API `409`.

## [1.92.0] - 2026-10-31

### Added — Локал апп ба «Демо хүсэлт» (2026-10-31)

- **Шинэ дүрэм ([docs/APPS.md](docs/APPS.md)):** платформ өөрийн локал апп-тай байж болно. Тэр нь
  зөвхөн тухайн платформд үйлчилнэ. Хүсвэл түүнийгээ App Store руу илгээж нийтэлнэ. Гол аппууд
  App Store-той нийцтэй хөгжүүлэгдэнэ. Баримтад шинэ апп хөгжүүлэх дүрэм, шалгах жагсаалт бий.
  Холбоос `CLAUDE.md`, docs-ийн жагсаалтад нэмэгдсэн.
- **Каталог:** платформын өөрийн (локал) каталог App Store-ын registry-тэй нийлдэг болсон. Өмнө нь
  registry бүхэлд нь сольдог байсан. Локал апп алга болохгүй. Ижил `id`-тай бол registry-ийнх давуу.
  Кодоос бүртгэхэд `catalog.RegisterLocal` ашиглана.
- «Демо хүсэлт» нь платформын өөрийн **локал апп** (`nexus.Module`), `DEMO_REQUESTS=true` үед
  бүртгэгдэнэ. Түүнийг App Store-ын «Локал» табаас суулгана: иргэн гэртээ, байгууллага өөртөө.
  App bar дээр «Демо» гэсэн богино нэртэй гарна. Дөрвөн үйлчилгээ
  байна: «Тодорхойлолт авах», «Цаг захиалах», «Санал, гомдол» (иргэн → байгууллага) ба
  «Иргэнээс зөвшөөрөл хүсэх» (байгууллага → гишүүн).
  - Хэрэгжилт: `/account/demo`, `internal/workspace/demo` (иргэний маршрут нь person gate-ийн, байгууллагынх
    нь аппын gate-ийн ард), `workspace.demo_requests` (migration 00177, хоёр талын RLS-тэй).
  - Суулгаагүй байгууллагад 403 буцаана.
- Бүх алхам жинхэнэ механизмаар явна: иргэний хуулбар (`PersonItem`), байгууллагын «Ирсэн»/«Илгээсэн»,
  шийдвэр бүрийн мэдэгдэл, `ask.consent`. Байгууллагын «Ирсэн»-ийн демо мөрийг дарахад шийдэх дэлгэц
  нь нээгдэнэ. «Апп» баганад «Демо хүсэлт» гэж гарна.
- Локал хөгжүүлэлтэд (`make dev-packages`) анхдагчаар асаалттай, бусад орчинд унтраалттай.
- Локал дээр туршсан урсгалууд:
  - тодорхойлолт хүсэх → зөвшөөрөх (хариутай);
  - цаг захиалах → шийдэгдэж буй → гүйцэтгэсэн;
  - байгууллага гишүүнээсээ зөвшөөрөл хүсэх → иргэн «Ирсэн»-ээс нээж зөвшөөрөх;
  - App Store-оос суулгасны дараа санал, гомдол илгээх → гүйцэтгэсэн (хариутай).

## [1.91.0] - 2026-10-31

### Changed — «Хүсэлт»: нэг хүснэгт, мөр бүр гарал үүслээ агуулна (2026-10-31)

- «Ирсэн», «Илгээсэн» хоёр апп бүрийн tab-гүй, нэг хүснэгт болсон. Энэ нь «Ирсэн баримт»-ын
  загвартай ижил: төлөвөөр шүүх товчнууд, тоо, хайлт, баганууд (Хүсэлт, Илгээгч/Хүлээн авагч,
  Апп, Төлөв, Огноо). Утсан дээр баганууд давхарлана. Хүсэлт бүр хаанаас ирсэн, хаашаа явсан,
  ямар апп-аар дамжсанаа өөрөө харуулна.
  - Мэдэгдэлд илгээсэн байгууллагын нэр (`sender`) нэмэгдсэн.
  - Аппын өөрийн ирсэн, илгээсэн дэлгэцүүд тухайн аппын panel-д мөр болж үлдсэн.
  - Байгууллагын workspace дотор байхад ч «Илгээсэн» иргэний өөрийн хүсэлтүүдийг харуулдаг болсон.
- Байгууллагад нэгдэх жагсаалтад гишүүн болсон эсвэл аль хэдийн хүсэлт илгээсэн байгууллага гарахгүй.
  Нэгдэх хүсэлтээс татгалзсан шалтгааныг ерөнхий «өөрчлөлт орсон» бичгийн оронд тодорхой бичгээр
  харуулна: олдсонгүй, хаалттай, аль хэдийн гишүүн, аль хэдийн хүсэлт илгээсэн.
- Шалгалт:
  - Нэгдэх хүсэлтийн шийдвэр иргэнд мэдэгдэл очуулдгийг шалгах тест нэмэгдсэн.
  - Локал дээр бүтэн урсгалыг туршсан: иргэн хүсэлт илгээх, админ зөвшөөрөх, «Илгээсэн»-д
    «Зөвшөөрсөн» болох, хонхонд мэдэгдэл гарах, гишүүнчлэл үүсэх, хаалттай байгууллагаас татгалзах.
- «Хүсэлт» нь тухайн workspace-ийнх болсон.
  - Байгууллагад байхад «Ирсэн» нь иргэдээс байгууллагад аль ч апп-аар ирсэн бүх хүсэлтийг харуулна.
    Нэгдэх хүсэлтийг тэндээс шууд зөвшөөрнө эсвэл татгалзана.
  - Байгууллагын «Илгээсэн» нь иргэдэд илгээсэн `ask.` хүсэлтүүдийг, иргэн харсан эсэхтэй нь харуулна.
  - Хэрэгжилт: `registry.organisation_inbox`, `organisation_outbox` (migration 00176),
    `GET /admin/access/requests/inbox|outbox`.
  - Хоёр чиглэлийг локал дээр туршсан: иргэний хүсэлт байгууллагын «Ирсэн»-д, байгууллагын хүсэлт
    иргэний «Ирсэн»-д орж, иргэн нээхэд байгууллагын талд «Харсан» болдог.

## [1.90.0] - 2026-10-31

### Added — Хүсэлтийн нэгдсэн загвар (2026-10-31)

- [docs/REQUESTS.md](docs/REQUESTS.md) иргэн ба байгууллагын хоорондох бүх хүсэлтийг нэг
  урсгалаар тодорхойлно: Үйлчилгээ → Хүсэлт → үйлчлэгчийн «Ирсэн», хүсэгчийн «Илгээсэн» →
  Төлөв → мэдэгдэл.
- Хоёр тал ижил төлөвийн үг хэрэглэнэ: `nexus.RequestPending`, `RequestInProgress`,
  `RequestAccepted`, `RequestDeclined`, `RequestDone`, `RequestCancelled`. «Илгээсэн» зургаан
  төлөвийг бүгдийг нэр, өнгөтэйгөөр харуулж, байгууллагын хариуг (`Answer`) төлөвийн доор
  гаргана.
- `nexus.KindAsk`: иргэнээс юм хүсэх мэдэгдлийн `Kind` нь `ask` эсвэл `ask.`-аар эхэлнэ. Ийм
  мэдэгдэл «Ирсэн»-д гарна. Үгээр таамагладаг хуучин дүрэм хуучин аппуудад хэвээр үйлчилнэ.
- Байгууллага нэгдэх хүсэлтийг шийдэхэд иргэн мэдэгдэл хүлээж авна. Мэдэгдлийн холбоос нь
  «Илгээсэн» рүү хөтөлнө (`internal/workspace/access/joinrequests.go`). Өмнө нь иргэнд мэдэгддэггүй
  байсан.
- «Байгууллагад нэгдэх» цонхонд гурван арга нэмэгдсэн: байгууллагын QR-ыг уншуулах, урилгын код
  эсвэл холбоос оруулах, бүртгэлтэй байгууллагын жагсаалтаас нэрээр хайж сонгох
  (`GET /me/directory/organisations`). Жагсаалтад sandbox болон хаалттай байгууллага гарахгүй.
- Байгууллага иргэдэд нээлттэй эсвэл хаалттай байх тохиргоотой болсон. Үүнийг админ
  «Тохиргоо → Хандалт»-д шийднэ (`join_policy: "closed"`, migration 00175). Хаалттай байгууллага
  жагсаалтад гарахгүй, түүний QR хуудас хаалттай гэж харуулна, нэгдэх хүсэлтийг DB-ийн trigger
  татгалзана.

## [1.89.0] - 2026-10-31

### Added — «Хүсэлт», «Үйлчилгээ» цэс, аппын эрх, rail дээрх богино нэр (2026-10-31)

- **«Хүсэлт» цэс:** «Ирсэн», «Илгээсэн» хоёр тусдаа цэс байсныг байгууллага, хувь хүн
  хоёуланд нь inbox icon-той нэг «Хүсэлт» цэс болгож, тэр хоёрыг дотор нь tab болгосон
  (`/account/requests`, `/account/requests/outbox`). Хуучин `/account/inbox`, `/account/outbox`
  хаягууд шинэ рүүгээ шилжинэ (`frontend/next.config.ts`). Ирсэн-ээс «Мэдэгдэл» tab хасагдсан,
  учир нь мэдэгдэл хонхонд гардаг.
- **Аппын эрх:** console-ийн App Store-д (Локал) апп бүр «Эрх» товчтой болсон. Тэнд «Бүгд»
  эсвэл «Зөвхөн сонгосон» байгууллага, хувь хүн гэж сонгоно (`registry.app_audience`,
  migration 00174, `GET/PUT /api/platform/v1/catalog/audience/{id}`). Сонгогдоогүй нэгэнд апп
  Store-д харагдахгүй. Суулгах, асаах оролдлогыг татгалзана, gate хаалттай болж цэсэнд гарахгүй.
  Өгөгдөл нь хэвээр үлдэнэ ([docs/MODULES.md](docs/MODULES.md)).
- **Үйлчилгээ:** шинэ `place: "services"` (`nexus.PlaceServices`) болон `MenuDefinition.Description`/
  `Descriptions` нэмэгдсэн. Апп иргэнд үзүүлэх бүх үйлчилгээгээ ингэж зарлана. «Үйлчилгээ» дэлгэц
  (`/account/services`) тэдгээрийг аппаар бүлэглэж card болгон харуулна, утсанд icon grid болно.
  Энэ дэлгэц цэсэнд байнга харагдана, утсанд доод tab болсон.
  Тусдаа «Хүсэлт гаргах» үйлдэл хасагдсан. Аппуудын хүсэлтийн төрөл бүр, мөн гэрт
  «Байгууллагад нэгдэх» нь «Үйлчилгээ» дээр card болж гарна, хүсэлт тэндээс эхэлнэ.
- **Богино нэр:** manifest-д `short_name`/`short_names` (12 үсгээс ихгүй) нэмэгдсэн. Rail-ийн
  tile доор богино нэр, tooltip-д бүтэн нэр гарна. Богино нэр зарлаагүй апп нэрийнхээ эхний
  үгээр гарна («Баримт бичиг» → «Баримт»). `pkg/nexus`-д `MenuDefinition.AppShortName`
  нэмэгдсэн, энэ нь нэмэлт талбар тул хийх зүйлгүй.
- **Утас:** header брэндийн цэнхэр, tab bar цайвар шар болсон. Tab bar одоо «Самбар, Үйлчилгээ,
  Хүсэлт, (Гишүүд), Тохиргоо» гэсэн дараалалтай. Цэсэнд «Бусад»-ын оронд «Тохиргоо» бүлэг
  гарна, дотор нь «Ерөнхий», «Апп Дэлгүүр» гэсэн хоёр мөр байна.
- **Шалгалт:** байгууллага, хүний эрхийг шалгах DB тест нэмэгдсэн
  (`appinstall/audience_db_test.go`). Мөн console дээр хадгалах, дахин ачаалах, буцааж
  «Бүгд» болгох урсгалыг локал дээр шалгасан.

## [1.88.2] - 2026-10-31

### Fixed — Нэг сервер дээрх хоёр deployment багцын контейнерээ булаацалддаг байв (2026-10-31)

- Багцын контейнерийн нэр (`nexus-pkg-<slug>-<хувилбар>`) Docker host даяар нэг тул nexus.gerege.net ба
  enotary.mn хоёулаа «Баримт бичиг» 1.10.1-ийг суулгахад нэг нь нөгөөгийнхөө контейнерийг «үлдэгдэл» гэж
  устгаад нэрийг нь эзэлдэг байв; ялагдсан тал аппаа «Аппыг ачаалж чадсангүй» гэж нээж чадахгүй болов. Нэр
  одоо runner-ийн сүлжээгээр эхэлнэ (`<network>-pkg-<slug>-<хувилбар>`,
  `backend/internal/server/packagerunner/docker.go`).

## [1.88.1] - 2026-10-30

### Fixed — Утасны цэсэнд аппын бүх дэлгэц (2026-10-30)

- Утасны цэс суусан апп бүрийг ганц мөр болгодог байсан тул аппын эхний дэлгэцээс бусад нь (жишээ нь
  App Store-ын «Хянах дараалал») утаснаас хүрэх газаргүй байв. Нэгээс олон дэлгэцтэй аппын дэлгэцүүд одоо
  sidebar-ынх шиг аппын мөрийн доор гарна (`frontend/src/shell/workspace-phone.tsx`).

## [1.88.0] - 2026-10-30

### Added — Аппын Ирсэн, Илгээсэн, Тохиргоо нь платформынх (`MenuDefinition.Place`) (2026-10-30)

- **Дүрэм:** апп өөрийн Inbox, Outbox, Тохиргоо цэс зурахгүй. Цэсний мөрд `place` (`inbox`, `outbox`,
  `settings`) тавибал «Ирсэн» / «Илгээсэн»-д аппын нэрээр tab болж (багцын дэлгэц tab дотроо нээгдэнэ),
  эсвэл платформын «Тохиргоо» бүлэгт App Store-ын өмнө мөр болж гарна ([docs/MODULES.md](docs/MODULES.md)).
- **pkg/nexus:** `MenuDefinition.Place`, `PlaceInbox`, `PlaceOutbox`, `PlaceSettings` (нэмэлт; хийх зүйлгүй).
- Багцын дэлгэцийг холбох код `frontend/src/shared/package-screen.tsx`-д тусгаарлагдав.
- **Шалгасан:** backend `go test ./...`, frontend `vitest` (509) давсан.

## [1.87.0] - 2026-10-30

### Added — Ирсэн / Илгээсэн, аппын хүсэлтийн төрөл, «Тохиргоо» цэсний бүлэг (2026-10-30)

- **Ирсэн (Inbox):** байгууллага, хувийн гэр, консолд бүх аппын мэдэгдэл нэг дор (`/account/inbox`, `/cp/inbox`),
  «Хүсэлт» ба «Мэдэгдэл» гэсэн хоёр tab. Байгууллагад нэгдэх хүсэлтийг эрхтэй хүн эндээс шийднэ; консолд RP
  хүсэлтүүд, тиймээс консолын «RP өргөдөл» цэс хасагдав (хуудас нь Ирсэн-ээс нээгдэнэ). Хонхны «Бүгдийг харах» энд хөтөлнө.
- **Илгээсэн (Outbox):** тусдаа цэс (`/account/outbox`): бусдаас хүссэн зүйл ба төлөв, «Хүсэлт гаргах».
- **Аппын хүсэлтийн төрөл:** апп цэсийн мөрөө `request: true`-ээр хүсэлтийн төрөл болгон зарлана
  (`GET /menus/requests`); «Хүсэлт гаргах» тэдгээрийг аппаар нь бүлэглэж харуулна, гэрт «Байгууллагад нэгдэх» нэмэгдэнэ
  ([docs/MODULES.md](docs/MODULES.md)).
- **«Тохиргоо» цэсний бүлэг:** байгууллага, хувийн гэр, консолд «Ерөнхий» (tab-уудтай), байгууллагад «Холболтууд»,
  App Store хамгийн сүүлд. App Store-ын тусдаа хавтан хасагдав.
- **Аппын цэс:** платформын самбарт суусан аппуудын цэсний бүлэг «Байгууллага» / «Миний гэр» ба «Тохиргоо»-ны
  дунд орно; app bar-ын аппын icon дээр дарахад зөвхөн тэр аппын цэс харагдана.
- **App Store-ын Локал / Глобал:** байгууллага ба хувийн гэрийн App Store-д хоёр tab: Локал нь энэ суулгацын
  дэлгүүр, Глобал нь бүх каталог (`?scope=global`); локалд нэмэгдээгүй аппыг суулгахгүй, тэмдэглэж харуулна.
- **package-runner:** digest-ээр бэхэлсэн image daemon-д аль хэдийн байвал дахин татахгүй (registry-ийн эрх хэрэггүй).
- **`make dev-packages`:** локалд багц апп ажиллуулах — API ба package-runner Docker-т нэг network дээр ([docs/PACKAGES.md](docs/PACKAGES.md)).
- **Хэрэглэгчийн цэс:** нэрийн доор имэйл гарахгүй; эрх нь байгууллагын картанд.

### Changed — «Эрүүл мэнд» богино нэр; платформын төлөв консолд, workspace-ийн хөлд нээлттэй апп (2026-10-30)

- **Эрүүл мэнд:** консолын Хянах самбарын гурав дахь tab ба цэсний мөр «Эрүүл мэнд» гэнэ; хуудасны гарчиг
  «Платформын эрүүл мэнд» хэвээр (`frontend/src/features/console/dashboard-tabs.tsx`, `console-phone.tsx`).
- **Sidebar-ын хөл:** дарахад Төлөв / Хувилбар / Сервер гардаг хэсэг операторын консолд шилжив
  (`frontend/src/shell/system-status.tsx`). Байгууллага, хувийн гэрийн хөл зөвхөн мөр: Platform нээлттэй үед
  «Gerege Nexus v…», өөр апп нээлттэй үед тухайн аппын нэр ба суусан хувилбар.
- **Шалгасан:** backend `go test ./...`, frontend `vitest` (506) бүгд давсан; локал browser-оор шалгасан.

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
  . Өгөгдлийн сан өөрчлөгдөхгүй.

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
- **Дараа нь:** 3b нэг API давхарга, 3c theme, 3d нимгэн хуудас.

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
- **Яагаад:** нэг ойлголт нэг газар, нэг угсралтын цэг.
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
