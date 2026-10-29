# `gerege-systems/nexus` — шинэ репо, цэвэр бүтэц

Огноо: 2026-10-29. Төлөв: санал, батлагдаагүй.

## Яагаад

`nexus-gerege-private` 12 долоо хоногт 129 хувилбар гаргаж, ~130k мөр Go, ~99k мөр TS,
4 native клиенттэй болсон. Хурдан өсөлтийн ул мөр бүтцэд үлдсэн: давхардсан ойлголтууд,
тодорхой хил хязгааргүй давхаргууд, хоёр зэрэгцээ дизайн, хуучирсан баримт. Эзэмшигч
**түүхгүй, цэвэр шинэ репо** эхлүүлж, бэлэн болмогц nexus.gerege.net-ийг түүнээс
байршуулж, хуучныг archive хийхийг хүссэн.

Амжилт гэдэг: шинэ репо дээр хөгжүүлэгч (хүн эсвэл агент) юу хаана байх, шинэ зүйлийг хаана
нэмэхийг асуулгүй мэддэг; хэрэглэгч солигдсоныг анзаарахгүй.

## Эзэмшигчийн шийдвэрүүд

1. Нэр: `gerege-systems/nexus`. Хуучин git түүх авчрахгүй — эхний commit нь цэвэр мод.
2. Бэлэн болмогц nexus.gerege.net-ийг шинэ репогоос байршуулна; хуучин репо archive.
3. **Хоёр дизайн хоёулаа үлдэнэ** (classic, v2) — гэхдээ нэг компонентын багц дээр
   хоёр theme болж, хоёр зэрэгцээ хуулбар биш.
4. Код, код дахь тайлбар — **англи**. Баримт (`docs/`) — **монгол**.
5. Native клиентүүд (macOS, Windows, iOS, Android) **нэг репод**.
6. **Хэрэглэгчийн интерфейс хоёр хэлтэй: монгол, англи.** Одоогийн 7 хэлнээс ar, es, fr, ru, zh
   (`frontend/lib/i18n/locales/*`, `bundles/`, `native-apps/generated-i18n`, README-ийн 6 орчуулга)
   авчрахгүй. Хэл сонгогч mn/en хоёр л. **Backend, SDK-д ч мөн адил**: `pkg/nexus.SupportedLocales`
   = {mn, en}; цэс, каталог, тайлангийн орчуулга mn/en; ru/zh … хадгалсан хэрэглэгч англиар харна.
   Энэ нь `pkg/nexus` гэрээний мэдэгдэх өөрчлөлт — дистрибуцийн модулиуд шилжихдээ бусад 5 хэлийг хасна.
7. **Дистрибуцийн бүх репо эзэмшигчийнх**; шинэ import зам, CI холбоос руу шилжүүлэх ажил энэ
   төслийн нэг хэсэг, хуучин репог archive хийхээс өмнө дуусна.

## Зорилго

- Үйл ажиллагааны ижил байдал: шинэ репо хуучны бүх боломжийг ижил API, ижил URL, ижил
  өгөгдлийн сангаар өгнө. Бүтэц өөрчлөгдөнө, зан төлөв өөрчлөгдөхгүй.
- Давхарга бүр нэг чиглэлд хамаарна; ойлголт бүр нэг газар амьдарна.
- Шинэ функц нэмэх газар файлын бүтцээс шууд харагдана.

## Хийхгүй зүйл (non-goals)

- Шинэ функц, UX өөрчлөлт, дизайн шинэчлэл.
- Өгөгдлийн сангийн schema-г өөрчлөх, migration-уудыг дахин бичих.
- Дистрибуцийн репо (appstore, client, Өртөө …), App Store-ийн бүртгэлийг энэ ажлын хүрээнд
  дахин бүтээх — зөвхөн шинэ import зам руу шилжүүлнэ.

## Бүтэлгүйтэл гэж тооцох зүйл (anti-goals)

- Хэрэглэгчийн нэвтрэлт, session, хаяг, bookmark эвдрэх.
- Production DB-д migration дахин ажиллах эсвэл таарахгүй болох.
- Хоёр репо зэрэг амьд байх хугацаа уртсах (хоёр газар засвар хийх).
- «Цэвэр» нэрээр ажиллаж байгаа боломжийг тасархай хаях.

## Хязгаарлалт

- Нэг production өгөгдлийн сан, goose `public.goose_db_version` дээр 00169 хүртэл ажилласан.
- Дистрибуцийн репо `github.com/gerege-systems/nexus-gerege-private/backend/pkg/...`-ийг
  import хийдэг. Шинэ зам руу шилжих нь тэдэнд мэдэгдэх өөрчлөлт.
- App Store цөмийн хувилбарыг бүртгэдэг (`release.yml`); модулиуд цөмийн хувилбараас хамаарч
  болно.
- Deploy: `deploy-dev.yml` → ssh `/opt/nexus`, `docker compose pull`; compose нь
  `proxmox-gerege-net` (`stack/nexus`)-д, image-ууд ghcr-д.

## Зорилтот бүтэц

```text
nexus/
├── backend/                 Go — нэг module: github.com/gerege-systems/nexus/backend
│   ├── cmd/                 api, migrate, package-runner, operator-bootstrap, oidc-signing-key, publish-catalog
│   ├── internal/
│   │   ├── server/          composition root: wiring, routes, jobs (одоогийн workspace/app + pkg/host-ийн дотор тал)
│   │   ├── platform/        одоогийн kernel: config, httpx, db, security, telemetry, cache, llm, eid/{rp,sign,flow}
│   │   ├── workspace/       байгууллага, хүний бүтээгдэхүүн (person-ийг шингээнэ)
│   │   ├── console/         одоогийн operator (UI-тай нэр нэг)
│   │   └── testutil/        нэг test DB helper, fakes
│   ├── pkg/                 ЗӨВХӨН нийтийн SDK: nexus, catalog, appsdk, migrate, nexustest, host (нимгэн)
│   └── db/migrations/       00001–00169 яг байгаагаар (DB-тэй тасралтгүй)
├── frontend/                Next.js
│   └── src/
│       ├── app/             route-ууд — нимгэн: page = feature-ийн дэлгэцийг дуудна
│       ├── features/<name>/ дэлгэц, компонент, api, i18n, тест — feature бүр өөрийн хавтаст
│       ├── shell/           Layout, нэвтрэлт, цэс, theme (classic | v2)
│       └── shared/          api client (нэг request()), ui туслахууд, i18n цөм, hooks
├── native/
│   ├── apple/               macOS + iOS: нэг Swift package (Core, Design) + хоёр app target
│   ├── windows/             .NET
│   ├── android/             Kotlin
│   └── contract/            device_lines.json, tls_pins.json, shell bridge, i18n export
├── docs/                    монгол; сэдэв бүр нэг файл
├── deploy/                  Dockerfile-ууд, compose жишээ
├── scripts/                 CI-д ашиглагддаг script-ууд л
└── .github/workflows/
```

### Backend — юу өөрчлөгдөх вэ

- **Composition root нэг газар**: `internal/workspace/app` ба `pkg/host`-ийн дотор тал
  `internal/server` руу. `pkg/host` нь `server`-ийг дуудах нимгэн нийтийн хаалга л үлдэнэ
  (дистрибуциуд `host.Run`, `host.Options`-ийг ашигладаг тул гэрээ хэвээр).
- **Платформ SDK-гаас хамаарахгүй**: `kernel/*/nexus_adapter.go` маягийн adapter-ууд `server`
  руу; `platform` нь `pkg/nexus`, `pkg/catalog`-ийг import хийхгүй.
- **`pkg/nexus` гэрээ хэвээр** (`testdata/api.txt` golden таарна) — import зам солигдож,
  `SupportedLocales` mn/en болохоос бусдаар.
  Домэйнээр хуваах нь дистрибуцийг хоёр дахин эвдэх тул энэ ажлын хүрээнээс гадуур.
- **Нэг ойлголт — нэг газар**: eID → `platform/eid/{rp,sign,flow}` + `workspace/identity/eid`;
  catalog → `pkg/catalog` (загвар) + `platform/catalog` (татах, баталгаажуулах) + `console/catalog`
  (UI); `gemini` + `llm` → `platform/llm`; `cache` + `memo` → `platform/cache`.
- **Хасах**: `internal/apps` stub; `Deprecated:` wrapper-ууд (дистрибуцид хэрэглэгддэггүй нь
  батлагдсан бол); production-д хийгдэж дууссан legacy sweep-ууд (`eid_password`,
  `SealLegacySigningKeys`) — prod DB-д үлдэгдэл 0 гэдгийг шалгасны дараа; production код дахь
  `mock.go`-г `testutil` руу.
- **Тест**: нэг `TEST_DATABASE_URL`, нэг `testutil.DB(t)`; 11 өөр env нэр, 63 гар pool алга.
- **Хэрэглэгчид харагдах монгол текст** кодноос `platform/i18n` маягийн нэг газар.

### Frontend — юу өөрчлөгдөх вэ

- **Хоёр дизайн = хоёр theme**: `shell/` нэг Layout, `variant: "classic" | "v2"`; хуучин
  хуулбар дэлгэцүүд (`PersonHome` / `PersonHomeV2` …) нэг компонент + theme токен болно.
  `v2.css`, `landing.css`, `.gp-*`, `--gerege-*` → `@gerege-systems/ui` токен дээр нэг theme файл тус бүр.
- **Нэг API давхарга**: `shared/api/request.ts` нэг `request()`; feature бүр `features/x/api.ts`.
  `lib/cp.ts`, `contracts.ts`, `esign.ts`-ийн хуулбар request, хуудсан дахь raw `fetch` алга.
  Ачаалах төлөвийг нэг `useResource` барина.
- **Feature-ийн хавтас**: documents, bank, miniapp, sso-clients, urtuu … бүгд `features/<name>/`;
  `app/` дахь `page.tsx` 30 мөрөөс хэтрэхгүй.
- **Хуулбар туслахууд** (`CopyButton`, `StatusBadge`, `stripPort`, `Field` …) `shared/`-д нэг удаа.
- **Format**: Prettier + ESLint CI-д; файлын нэр kebab-case; 500 мөрөөс том файлыг хуваах дүрэм.
- **URL** одоогийнхоороо (`/account`, `/apps`, …) + `next.config` redirects хэвээр.

### Native

- macOS, iOS нэг Swift package (`NexusCore`, `NexusDesign`) хуваалцана — харьцангуй замаар
  эх код compile хийхгүй.
- Android-ийн Swift→Kotlin Python генератор хэвээр (ажиллаж байгаа), зөвхөн `native/contract`-аас уншина.
- Native баримт нэг газар: `docs/native.md`.

### Баримт, хувилбар, CI

- `docs/` монгол, сэдэв бүр нэг файл: архитектур, хөгжүүлэлт, ажиллагаа (runbook),
  модуль/SDK, аюулгүй байдал, native, mini app. Орчуулгын хуулбаргүй. `superpowers/` хуучин
  төлөвлөгөө авчрахгүй.
- `CHANGELOG.md` шинээр, хувилбар тус бүр богино жагсаалт. Хуучин 752 KB нь archive репод үлдэнэ.
- Хувилбар **үргэлжилнэ** (эхний гаргалт 1.83.0) — App Store-ийн цөмийн хувилбарт тасралт
  гаргахгүй. Tag `backend/vX.Y.Z` хэвээр (Go submodule хэлбэр).
- Workflow: ci, deploy, release, security, native, eid-smoke, ghcr-retention, distribution-ci.
  `publish-catalog.yml`, `record-core-release.yml` авчрахгүй. mkdocs нийтлэгч, `ppt/`, хоосон
  `brand/`, `catalog/apps.json` авчрахгүй (docs нь frontend-ийн docs апп дээр).
- `.env.example` үйлчилгээ тус бүрээр хуваагдаж, анхдагчтай нь баримтжина.

## Шилжүүлэх дараалал

1. **Хөлдөөх**: хуучин репод нээлттэй PR-уудыг (#378, 5-р алхам) дуусгаж, шинэ функц зогсоох.
   Хуучин репо дахь `main`-ийн commit — эх сурвалжийн цэг.
2. **Каркас**: шинэ репо, tooling (go, node, prettier, eslint), CI ногоон хоосон мод дээр.
3. **Backend**: эхлээд механик зөөлт + import зам солих (ажиллагаа ижил), дараа нь дотоод
   бүтцийг дээрх жагсаалтаар. Хамгаалалт: `api.txt`, `routes.txt`, `route_chains.txt` golden,
   бүх Go тест, migration тест.
4. **Frontend**: route жагсаалт өмнөхтэй тэнцүү, Playwright 32/32, vitest бүгд.
5. **Native, docs, scripts.**
6. **Ижил байдлын шалгалт**: хоёр репогоос build хийсэн image-уудыг staging DB (prod-ийн хуулбар)
   дээр зэрэгцүүлж, API golden, route, e2e, migration статус таарч буйг шалгах.
7. **Солих**: image нэрс (`ghcr.io/gerege-systems/nexus-*`), `proxmox-gerege-net` compose,
   GitHub secrets (APP_HOST, ssh түлхүүр), App Store release token шинэ репод; deploy;
   `/health` 1.83.0. Дистрибуцийн бүх репо шинэ import зам, CI холбоос, mn/en label руу — нэг бүрчлэн PR.
8. **Archive**: хуучин репо read-only.

## Миний гаргасан шийдвэрүүд (эзэмшигч шалгана)

- **Хөлдөөлт**: хуучин репо 1.81.0 (`/apps`), 1.82.0 (аппын нүүр) хүртэл гаргаж, тэр SHA-аас
  нэг удаа хуулна. Шинэ репогийн эхний гаргалт 1.83.0. Барих хугацаанд хуучин репод зөвхөн яаралтай
  засвар, түүнийг шинэ репод гараар давтана.
- **Хуучин Go module-ийн сүүлчийн гаргалт**: `go.mod`-д `// Deprecated: use github.com/gerege-systems/nexus/backend`
  тэмдэглэлтэй нэг гаргалт, дистрибуцид шинэ зам харагдана. 1.83.0-ийг App Store-д `breaking` гэж бүртгэнэ.
  Core-sync (`operator/releases/updates.go`) замын солилтыг автоматаар хийхгүй — нэг удаагийн гар PR.
- **Дистрибуцийн CI**: `distribution-ci.yml`, `distribution-security.yml` (reusable), `downstream.yml`
  (canary — `pkg/nexus` гэрээг хамгаална), `native-release.yml` бүгд шинэ репод. Дистрибуцийн
  `uses: gerege-systems/nexus-gerege-private/...` холбоосыг import замтай хамт солино; хуучин репо
  тэр хүртэл archive хийгдэхгүй.
- **Каталог**: `publish-catalog.yml` нэг ч удаа ажиллаагүй (`v*` tag байхгүй) тул авчрахгүй;
  `catalog/manifests`, `catalog/chronicle` (ai, contacts, esign) хэвээр авчирна — нийтлэх замыг
  хэрэгтэй үед тусад нь шийднэ.
- **Native-ийн бусад хэсэг**: `gerege-token-kit` → `native/apple/token-kit` (eID гарын үсэг, тесттэй),
  `GeregeShellKit` → `native/apple/shell-kit`, `teams` → `native/teams`, `app_config.json` → `native/contract`.
- **Prod-оос хамаарах хасалт**: legacy sweep, `Deprecated:` wrapper-уудыг prod DB болон дистрибуцийн
  репог шалгаж баталгаажсан үед л хасна; шалгаж чадахгүй бол хэвээр авчирна.
- **Англи баримт**: эзэмшигчийн шийдвэрээр баримт монгол л — `*_EN.md`, docs аппын англи fallback авчрахгүй.

## Хөгжүүлэгчид үлдээсэн шийдвэр

- Багцын нарийн хуваалт (`workspace` доторх 6–8k мөрийн багцуудыг хэрхэн задлах).
- Feature хавтасны дотоод бүтэц, хуваах хил.
- Theme токены нэршил.
- CI job-уудын нарийн зохион байгуулалт.
