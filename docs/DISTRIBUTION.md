# Distribution

Цөм (энэ репо) бизнес апп агуулдаггүй. Бүтээгдэхүүн бол **distribution**:
өөрийн репо, өөрийн `main.go`, өөрийн app-ууд, брэнд, домэйн — доороо энэ
цөмтэй. Энэ баримт тэр хоёрын хоорондох гэрээг тайлбарлана. 2026-09-13-нд
энэ репогийн `.github/workflows/`, `backend/pkg/nexus`, `backend/testdata/canary`,
`frontends/classic/src/shared/brand*.ts` ба snapshot distribution-уудын `core-sync.yml`, `deploy/sync-core.sh`,
`core/SNAPSHOT`, `deploy/Dockerfile`-аас уншиж бичсэн; distribution-уудын жагсаалтыг 2026-11-19-нд
`gerege-systems` байгууллагын репо бүрийн `go.mod` ба `core/SNAPSHOT`-оос шалгаж шинэчилсэн.

[Баримтын төв](README.md) · [App бичих](MODULES.md) · [Архитектур](ARCHITECTURE.md)

> **ДҮРЭМ — Frontend нь distribution-ийх.** Цөм [`frontends/`](../frontends/README.md)-д frontend-ийн хэд хэдэн
> хувилбар (одоо `classic`) барина. Distribution нэгийг нь сонгож өөрийн `frontend/` руу **нэг удаа хуулна** —
> түүнээс хойш тэр код бүхэлдээ distribution-ийх: дураараа засна, нэмнэ, устгана. Цөмийн frontend-ийг build-ийн
> үед татаж, дээр нь давхарлах (`prepare-core.sh`, `overlay-core.sh`, `REPLACES`) **больсон**: цөмд засаад
> distribution-д дахин засах ажил байхгүй. Цөмөөс frontend хамаарах ганц зүйл бол API. Дэлгэрэнгүй: [Frontend](#frontend).

> **ДҮРЭМ — хүний портал.** Frontend гурван порталтай: хүний (`/me`, самбарын хүрээ), байгууллагын (`/org`, shell),
> админ консол (`admin.*`). **Хүний порталыг distribution бүр дураараа өөрчилж, өөрийнхөөрөө customize хийж болно** —
> толгой, цэс, дэлгэц, өнгө, бүтэц бүгд distribution-ийх; цөмийн өгдөг нь платформын суурь жишээ. Цөмд зөвхөн ажлын
> орчин өөрөө солигдохгүй байх ба эрхийг сервер шийдэх нөхцөл үлдэнэ. Дэлгэрэнгүй: [Хүний портал](#хүний-портал-account).

---

## Distribution гэж юу вэ

Нэг бинарь = цөм + distribution-ий app-ууд. Distribution-ий `main.go`
app-уудаа бүтээж (`nexus.Register`), `host.Run`-ийг дуудна; route, эрх, цэс,
schema, тайлан, AI tool бүгд [`pkg/nexus`](../backend/pkg/nexus)-ийн гэрээгээр
орно ([App бичих](MODULES.md)). Миграц
(`backend/db/migrations`), каталог (`catalog/`) нь цөмийнх; distribution өөрийн манифест, chronicle,
брэндээ нэмнэ. Frontend нь цөмийн хувилбараас хуулж авсан distribution-ий өөрийн код ([Frontend](#frontend)).

Цөмийг авах хоёр хэлбэр бий, мөн тэд өөр өөр дүрэмтэй:

| Хэлбэр | Цөм хаанаас | Хувилбарыг юу тогтоох | Одоо хэн |
| --- | --- | --- | --- |
| **Go dependency** | `go.mod`-ийн `require github.com/gerege-systems/nexus/backend vX.Y.Z` | `backend/vX.Y.Z` tag | `appstore-gerege-mn`, `api-gerege-net`, `developer-gerege-mn`, `docarys-mn`, `e-notary-mn`, `e-property-mn`, `eduge-mn`, `gerege-mn-platform`, `kiosk-gerege-nexus`, `medis-mn-nexus`, `petronet-gerege-nexus`, `pos-gerege-nexus`, `power-grid-mn`, `sso-gerege-mn`, `unicef-em-nexus`, `vending-mn`, `work-gerege-net`, `work-gerege-nexus` |
| **Snapshot** | репо доторх `core/` (`go.mod`-ийн `replace => ./core/backend`) | `core/SNAPSHOT`-ийн commit | `gerege-contract-gerege-nexus`, `platform-gerege-nexus` |

Distribution бүр цөмийн өөр өөр tag дээр байна (2026-11-19-нд v1.105–v1.168) — жагсаалтыг тоо биш,
репо бүрийн `go.mod`-оос уншина. Хоёр snapshot ба `digital-nomads` (`nexus-app/go.mod`) цөмийн хуучин
модулийн зам `github.com/gerege-systems/nexus-gerege-private/backend` (одоо `Deprecated`) дээр үлдсэн:
энэ репогийн шинэ tag тэдэнд хүрэхгүй. `petronet-gerege-nexus` snapshot-оос Go dependency болсон.

**Downstream биш болсон:** `eid-mongolia-mn` — 2026-09-27-нд fork болж цөмийг дагахаа
больсон (core-sync-гүй); `eid-gerege-nexus` — GitHub дээр байхгүй. Release-ийн мэдэгдэл,
CI, залгаасны дүрмүүд тэднийг тооцохгүй.

Snapshot хэлбэр нь distribution цөмийн файлд залгаас (жишээ нь өөрийн консол,
миграц, `routes.txt`-ийн мөрүүд) хийх шаардлагатай үед л
зөвтгөгдөнө; бусад тохиолдолд Go dependency хэлбэр.

## Frontend

Цөмийн [`frontends/<нэр>/`](../frontends/README.md) бүр бол бүрэн, бие даасан frontend-ийн **жишээ**
(одоо ганц `classic` — цөмийн өөрийн nexus.gerege.net-ийнх). Distribution:

1. **Сонгоод нэг удаа хуулна.** Цөмийн tag дээрээс:

   ```sh
   mkdir -p frontend && git -C ../nexus archive backend/vX.Y.Z frontends/classic | tar -x --strip-components=2 -C frontend
   ```

   Тэгээд `frontend/`-оо өөрийн repo-д commit хийнэ. Ямар хувилбар, ямар commit-оос авснаа README-дээ нэг мөрөөр
   бичнэ — дараа нь цөмийн засвар хэрэгтэй болбол хаанаас харьцуулахаа мэдэхийн тулд.
2. **Дураараа засна.** Хуудас, цэс, бүрхүүл, `next.config.ts`, тест бүгд distribution-ийх. Цөмийн шинэ хувилбар
   frontend-ийг дагуулж өөрчлөхгүй; цөмд гарсан засвар хэрэгтэй бол distribution өөрөө (жишээ нь
   `git diff backend/vA..backend/vB -- frontends/classic`-ээс) сонгож авна. Албадлага байхгүй.
3. **Build нь өөрийн `frontend/`-оос.** `deploy/prepare-core.sh`-ийн frontend хэсэг, `overlay-core.sh`,
   `frontend/REPLACES`, `.build/core/frontend` хэрэггүй: `docker build frontend/` (хувилбарын `Dockerfile`).
   Цөмийн backend нь Go dependency хэвээр (`go.mod`).

Хуулбар цөмийн repo-гүй ажиллана: цөмийн Go эх, fixture-ийг уншдаг тестүүд (`vitest.config.mts`-ийн
`coreContract`) өөрөө алгасагдана; `/docs` апп цөмийн `docs/` байхгүй үед хоосон эхэлнэ
(`scripts/generate-docs.mjs --if-source`). `icons.generated.ts`-ийг өөрийн модулиудын icon-оор
шинэчлэх бол `scripts/generate-icon-map.mjs`-ийн `ROOT`-ийг өөрийн repo руу заана.

**Цөмөөс хамаарах ганц зүйл — API.** Хуулбар frontend цөмийн HTTP API-г (`/api/…`, cookie, `/auth/me`) дуудна.
Цөм API-г эвдэх өөрчлөлтийг CHANGELOG-д «Distribution-д» гэж тэмдэглэнэ; distribution цөмийн tag-аа ахиулахдаа
түүнийг уншина.

**Шилжих (одоо overlay ашиглаж буй distribution):** build-ийн дараах `.build/core/frontend`-ийг (overlay,
залгаасууд хийгдсэн байдлаар нь) өөрийн `frontend/` болгон commit хийж, `prepare-core.sh`/`overlay-core.sh`-ийн
frontend хэсэг, `REPLACES`-ийг устгана.

## Snapshot-ийн бүтэц

```text
<distribution>/
  main.go            host.Run — app-ууд зөвхөн энд
  modules/           өөрийн апп-ууд
  catalog/           өөрийн manifest, chronicle — образ барихад цөмийнхтэй нийлнэ
  brand/             copy.json, theme.css — frontend контейнерт /brand болж холбогдоно
  core/
    SNAPSHOT         ref: <nexus-ийн бүтэн commit sha>
    backend/ frontend/ catalog/ brand/    цөмийн хуулбар (+ залгаас)
  deploy/sync-core.sh
  .github/workflows/core-sync.yml
```

`core/SNAPSHOT` бол энэ distribution цөмийн **аль commit** дээр байгааг хэлэх ганц
үнэн.

## Sync хэрхэн өдөөгдөж байсан (2026-09-30-нд хасагдсан)

Цөм `notify-downstream.yml`-ээр snapshot distribution-уудад «core-updated» дохио
илгээдэг байв. Ганц хэрэглэгч нь eid-mongolia-mn байсан бөгөөд тэр 2026-09-27-нд
fork болж sync-ийн машинаа бүхэлд нь устгасан (GitLab trigger 400 буцааж эхэлсэн),
тиймээс workflow хасагдсан. Tag-аар түгжих distribution (e-property-mn г.м.)
дохио хэрэггүй: `core.lock` + `go.mod`-ийг шинэ tag руу шилжүүлнэ.

## Хувилбарыг түгжих — одоогийн байдал ба дүрэм

Одоо хоёр механизм хоёр өөр зүйлийг гэрээлж байна, үүнийг шууд хэлье:

- `release.yml` ба [`distribution-ci.yml`](../.github/workflows/distribution-ci.yml)
  нь **tag**-аар ажилладаг. `distribution-ci.yml`-ийн «The core is taken by tag»
  алхам `go.mod` цөмийг `replace` хийсэн бол, эсвэл цөм pseudo-version (`vX.Y.Z-…`) дээр
  байвал CI-г унагана. Бусад `replace`-ийг зөвшөөрнө: цөмийн e-ID PDF гарын үсэг
  (`eid-mongolia-sdk-go/pades`) distribution бүрийн `go.mod`-д
  `replace github.com/digitorus/pdf => github.com/craftzbay/pdf v0.1.3-eid.2`-ийг
  шаардана (хамаарлын `replace` дамждаггүй; байхгүй бол `rdr.Resolve undefined`). Tag нь `backend/vX.Y.Z` хэлбэртэй (Go submodule tag);
  хамгийн сүүлийнхийг `git tag -l 'backend/v*' --sort=-v:refname | head -1`-ээр харна.

**Дүрэм:** distribution нь tag-ийг дагана. Go dependency хэлбэр үүнийг
`distribution-ci.yml`-ээр аль хэдийн хангана. Snapshot хэлбэр main-ий SHA-г дагах нь
өнөөдрийн бодит зан — өөрчлөх хүртэл: (1) prod руу гарах sync-ийг tag-ийн commit
руу `workflow_dispatch ref=backend/vX.Y.Z`-ээр хийх, (2) `PLATFORM_VERSION`-ийг тэр
tag-тай тэнцүү барих, (3) main-ий автомат sync-ийг staging эсвэл review-д
ашиглах. Tag тавихад CHANGELOG-д `## [X.Y.Z]` гарчиг байх ёстой — `release.yml`
тэмдэглэлээ түүнээс авдаг. Түүнээс өмнө `node scripts/changelog.mjs collect`-ээр
`changelog.d/`-ийн фрагментуудыг feature PR-ийн сүүлийн commit болгон нэгтгэнэ — тусдаа
release PR нээхгүй ([журам](../changelog.d/README.md), [Release ба deploy](../DEVELOPMENT.md#release-ба-deploy)).

`PlatformVersion` ба module tag хоёр өөр тоо байж болно: tag нь SDK-ийн амлалт, `PlatformVersion` нь
манифестын `"platform": ">=1.1.0"`-ийг шалгах утга. Release бүр хоёуланг нь тэнцүү барьдаг —
`PlatformVersion`-ийг [`version.go`](../backend/internal/platform/config/version.go)-д release commit
өсгөнө; `release.yml` tag-тай зөрвөл анхааруулга (`::warning`) өгдөг ч унагадаггүй. Release build
`-ldflags -X …/config.PlatformVersion=…`-ээр дарж болно (цөмийн `deploy/Dockerfile`-ийн `ARG VERSION`,
distribution-ий `deploy/Dockerfile`). `-X` буруу замыг нэрлэвэл линкер чимээгүй орхиж, образ
манифестуудаа татгалзана.

## Distribution-ий release ба deploy

Цөмийн [Release ба deploy](../DEVELOPMENT.md#release-ба-deploy) дүрэм distribution бүрт
адилхан хүчинтэй (2026-10-22-нд 40–50 минутын deploy-оос сургамж авсан):

1. **Release нь feature PR дотор.** Тусдаа release PR нээхгүй: хувилбар, changelog,
   цөмийн шинэчлэл нь тухайн өөрчлөлтийн PR-ийн сүүлийн commit. Merge хийхийн өмнө `main` дээр
   rebase хийнэ. Жижиг засваруудыг нэг release-д цуглуулна.
2. **Цөм шинэчлэх нь нэг commit:** `go.mod`/`go.sum`-ийн `…/backend vX.Y.Z`, `core.lock`
   (`ref=backend/vX.Y.Z`, `sha=` нь tag-ийн commit), `deploy/Dockerfile`-ийн `ARG VERSION`, README-ийн
   хувилбар — бүгд хамт, тэр хувилбарыг шаарддаг кодын өөрчлөлттэйгөө нэг PR-д. e-ID PDF-ийн
   `replace github.com/digitorus/pdf => github.com/craftzbay/pdf v0.1.3-eid.2`-ийг мартахгүй.
   Олон хувилбараар үсрэхээс (жишээ нь 1.35 → 1.45) өмнө `go build ./... && go test ./...`-ийг
   шинэ цөм дээр ажиллуулна; цөмийн migration бүр prod өгөгдлийн сан дээр ажиллана гэдгийг санана.
3. **Өөр session ажиллаж буй ажлын хуулбарт хүрэхгүй.** Commit хийгээгүй өөрчлөлттэй checkout-д
   файл зөөх, rebase хийхгүй — тусдаа worktree дээр ажиллана, эсвэл тэр session-д даалгана.
4. **Deploy-ийн дараа шалга:** prod контейнерийн image merge commit-ийн SHA эсэх, гол хуудсууд
   хариулж байгаа эсэх. Deploy унавал log-ийг уншиж шалтгааныг засна; гараар давтан ажиллуулахгүй.
5. **Хэрэглэгчид бодит хугацаа хэл:** PR-ийн CI ~10–12 мин, merge-ээс prod хэдэн минут.

Цөмийн өөрчлөлтүүдээс distribution-д хамаатай нь: хүний хуудсууд `/me/...` (`app/(account)/me`; хуучин `/account/...`,
`/my/...` нь цөмийн `next.config`-оор `/me/...` руу 307), байгууллагынх `/org/...`; нэршил — зурган гарын үсэг «Цахим гарын
үсэг», e-ID-ийнх «Тоон гарын үсэг».

## Өмнөх цөм рүү буцаах

- **Go dependency:** `go get github.com/gerege-systems/nexus/backend@vX.Y.Z`
  (өмнөх tag) → `go mod tidy` → push. Энгийн.
- **Snapshot:** `sync-core.sh` буцах чиглэлд sync хийхгүй. Distribution репод
  sync commit-ыг `git revert` хийнэ — тэр нь `core/` ба `SNAPSHOT`-ийг хамт буцаана.
  **Анхаар:** `core-sync.yml`-ийн 6 цагийн cron дараагийн тикэд main-ийг дахин
  авчирна. Буцаасан бол тэр workflow-г (`gh workflow disable core-sync.yml`)
  засвар цөмд орох хүртэл унтраа.
- Аль ч хэлбэрт schema буцахгүй (доор).

## Миграцын дүрэм

- **Цөмийн миграц** `backend/db/migrations`, нэг `public.goose_db_version` хүснэгт.
  Файл бүр `-- +goose Down`-тэй боловч deploy нь migration-ийг **буцаах гэж
  оролддоггүй** ([Ажиллагаа](OPERATIONS.md)); prod-д миграц зөвхөн урагшаа.
  Тиймээс кодыг буцаахад schema шинэ хэвээр үлдэнэ.
- Үүнээс гарах дүрэм: цөмийн schema өөрчлөлт **expand/contract**, нэг release
  зайтай. Эхний release нэмнэ (шинэ багана/хүснэгт, хуучин нь хэвээр, код
  хоёуланг даана); хуучныг устгах нь дараагийн release-д. Ингэснээр нэг хувилбар
  буцаасан distribution ажилласаар байна.
- Дугаар давхцахыг `numbering_test.go` барина. Distribution-ий залгаасанд зориулж
  зориуд алгассан дугаар `retiredMigrationNumbers`-д шалтгаантай бичигдэнэ
  (`00113` — салсан eid-mongolia-mn-ий CA консолын залгаас байсан; дугаар дахин
  ашиглагдахгүй).
- **Distribution-ий app-ийн миграц** цөмийн хавтсанд орохгүй: app
  `nexus.Migrations(id, fs)`-ээр өгч, суулгах үед
  `public.goose_db_version_<slug>` гэсэн өөрийн хүснэгтэд ажиллана
  (`internal/workspace/appinstall/migrate.go`). App-ийн `00001` цөмийн `00001`-тэй
  мөргөлдөхгүй.

## SDK гэрээ ба юу эвдэх өөрчлөлт вэ

- Экспортын гадаргуу [`backend/pkg/nexus/testdata/api.txt`](../backend/pkg/nexus/testdata/api.txt)
  golden файлд. Өөрчлөх бол `go test ./pkg/nexus -update`, diff нь PR-д орно
  ([App бичих](MODULES.md#хувилбарын-амлалт)).
- Эвдэх өөрчлөлт: экспортолсон зүйлийг хасах/нэрлэх, signature солих,
  **экспортолсон interface-д метод нэмэх** (distribution-ий төрөл түүнийг
  хэрэгжүүлдэг). Нэмэх (шинэ функц, шинэ struct талбар) эвддэггүй.
- Гадаад хамаарал гэрээнд ил: `api.txt` `chi.Router`
  (`Module.RegisterRoutes`, `ConsoleApp.RegisterConsoleRoutes`) ба `pgx.Tx`,
  `pgx.Rows`, `pgx.Row`, `pgx.TxOptions`-ийг (`nexus.DB`) нэрлэдэг. Тиймээс
  `github.com/go-chi/chi/v5` эсвэл `github.com/jackc/pgx/v5`-ийн major солих нь
  SDK-ийн эвдэх өөрчлөлт.
- Signature өөрчлөгдөөгүй ч зан өөрчлөгдөж болно — тэрийг
  [`backend/testdata/canary`](../backend/testdata/canary) барина: `Register`,
  `AccessPolicy`, `Provide`/`Capability`, `Migrations`, `RegisterReport`,
  `AssistantTool`-ийг бодитоор ашигладаг жижиг distribution; `downstream.yml` PR
  бүрд build+test хийнэ. Санаатай өөрчлөлт бол canary-г тэр PR-д засаж, caller юу
  хийхийг тайлбарт бичнэ.
- App-ийн DB тест: [`backend/pkg/nexustest`](../backend/pkg/nexustest) — dbguard-тай ижил
  холболт (`AsTenant`/`AsPerson`/`AsPlatform`), тестийн хэрэглэгч/байгууллага, app-ийн router-ийг
  gate-тэй нь mount хийх ([App бичих](MODULES.md#app-ийг-тестлэх-pkgnexustest)).
- `PlatformVersion`-ийг өсгөх нь манифестын `platform` хязгаарт нөлөөлнө; tag-тай
  тэнцүүлэх албагүй.
- 1.15.0-д `tenant*` → `workspace*` нэршлийг v1 дотор гаргасан (Go v2 app-ийн зам
  бүх import-ыг солих байсан тул) — major-ын оронд CHANGELOG-ийн ⚠️ тэмдэглэл.

## Брэнд ба харагдац

Бүгд орчны хувьсагч ба `/brand` хавтас; цөмийн код засахгүй.

| Хувьсагч | Юу |
| --- | --- |
| `BRAND_NAME`, `BRAND_SHORT_NAME`, `BRAND_DESCRIPTION` | Нэр (толь бичгийн `{brand}`), товч нэр, тайлбар |
| `BRAND_TAGLINE` | Зүүн цэсний доод хэсэгт лого, нэрийн доорх богино уриа (анхдагч «Платформ · Апп · Үйлчилгээ»; хэл тус бүрээр `brand.tagline`-аар `BRAND_COPY_FILE`-д) |
| `BRAND_LOGO_URL`, `BRAND_ICON_URL`, `BRAND_MASKABLE_ICON_URL` | Лого, PWA icon — `/зам` эсвэл `http(s)://` л |
| `BRAND_THEME_COLOR` | PWA manifest ба `<meta name="theme-color">`-ийн hex өнгө; бүх дэлгэцийн accent — нүүр хуудас, консол, дэд систем, апп (`app/layout.tsx` `<body class="brand-accent">`). Хэрэглэгч Тохиргоо → Харагдац дээр сонгосон accent давуу. Өгөөгүй ч `BRAND_THEME_CSS*` өгсөн бол тэр theme-ийн accent хэрэглэгдэнэ |
| `BRAND_DOCS_URL` | Нүүр хуудасны цэс ба footer-ийн «Баримт бичиг» холбоос. Хоосон бол холбоос огт гарахгүй (платформын гарын авлага хаалттай репо) |
| `BRAND_YOUTUBE_URL` | Footer-ийн «НӨӨЦ» хэсэгт YouTube сувгийн холбоос. Хоосон бол холбоос гарахгүй |
| `BRAND_PHONE_TAB_PATH`, `BRAND_PHONE_TAB_LABEL`, `BRAND_PHONE_TAB_ICON` | Утасны доод мөрөнд «Харилцагчид»-ын ард distribution-ий өөрийн нэг таб: энэ host дээрх зам, нэр (хэл тус бүрээр `brand.phone_tab`-аар `BRAND_COPY_FILE`-д), цэсний дүрсний нэр (`shell/icons`). Жишээ нь contract.mn-ийн «Гэрээ» → «Миний гэрээ». Зам хоосон бол таб гарахгүй |
| `BRAND_COPY_FILE` | `/brand/copy.json` — i18n түлхүүрийг хэл тус бүрээр дарна ([`brand/README.md`](../brand/README.md)) |
| `LANDING_SECTIONS` | Нүүр хуудасны хэсгүүд, дарааллаар (`frontends/classic/src/features/site/landing.ts`) |
| `LANDING_MEDIA_FILE` | `/brand/landing/media.json` — нүүр хуудасны зургууд (hero утас, showcase дэлгэц, картын зураг, хаалтын туузны дэвсгэр). `brand/` доторх зураг, фонт `/brand/…` хаягаар үйлчлэгдэнэ ([`brand/README.md`](../brand/README.md)) |
| `BRAND_THEME_STYLE` | `data-style`: `nova vega maia lyra mira luma sera rhea nexus` (анхдагч `nexus`) |
| `BRAND_THEME_DEPTH` | `data-depth`: `flat soft raised deep` (анхдагч `soft`) |
| `BRAND_THEME_RADIUS` | `full` бол `data-radius="full"` (pill), бусад үед тавигдахгүй |
| `BRAND_THEME_ACCENT` | `data-accent`: `blue violet emerald rose cobalt teal neutral`; хоосон бол CSS-ийн accent |
| `BRAND_THEME_CSS_FILE` / `BRAND_THEME_CSS` | «Get code»-ийн `:root`/`.dark` блок — файл (`/brand/theme.css`) эсвэл шууд мөр |

Алхам: ui.gecore.mn/#theme дээр харагдацаа тохируулж **Get code** дар → нэрлэсэн
`<html>` атрибутуудыг `BRAND_THEME_*`-д, CSS блокийг `brand/theme.css`-д хийж
`BRAND_THEME_CSS_FILE=/brand/theme.css`. Блок `<body>`-ийн төгсгөлд layer-гүй
`<style>` болж орох тул сангийн болон цөмийн токеныг дарна
(`frontends/classic/src/shell/brand-theme.ts`). Зөвшөөрөгдөөгүй утга чимээгүй хаягдана.
Хэрэглэгч Тохиргоо → Харагдац дээр accent сонгосон үед л тэр хөтөч дээр
deployment-ийн accent дарагдана. Бүгд асах үед нэг удаа уншигдана — өөрчлөлт
контейнер дахин асахад.

### Өөр загвартай хуудас

Брэнд, бичвэр хангалтгүй бол доорх хуудсуудыг distribution өөрийн `frontend/` дотор шууд засна, огт өөр
загвартай болгоно (frontend нь distribution-ийх — [Frontend](#frontend)). Хүснэгт нь хаана юу байгааг л заана;
цөм эдгээрийн экспортыг гэрээ болгон барихаа больсон.

| Хуудас | Файл | Гэрээ |
| --- | --- | --- |
| Нүүр хуудас | `src/app/page.tsx` | `export const dynamic = "force-dynamic"`, `export default async function LandingPage()` |
| Консол (admin) | `src/portals/admin/console/console-landing.tsx` | `export default function …({ eid, form })` |
| Мониторинг | `src/features/monitor/monitor-landing.tsx` | ижил; сонголтоор `eidOn` |
| Тайлан (DWH) | `src/features/dwh/dwh-landing.tsx` | ижил; сонголтоор `eidOn` |
| Нөөц | `src/features/backups/backups-landing.tsx` | ижил; сонголтоор `eidOn` |

Консол аппын хуудас нь нэвтрээгүй хүнд харагдах нүүр. Цөм `form`, `eid`-ийг өгнө,
хуудас байрлуулна. Мониторинг, тайлан, нөөцөд цөм `eidOn`-ийг (консол операторыг e-ID-ээр
нэвтрүүлдэг эсэх) нэмж өгнө — хуудас e-ID-ийн товч зурах эсэхээ үүгээр шийднэ; авахгүй хуудас ч хэвээр ажиллана. Консол (admin) дээр `form` нь нууц үг + TOTP маягт, `eid` нь e-ID — хоёул
операторын нэвтрэх widget-д (`OperatorCard`, `portals/admin/console/operator-card.tsx`). Мониторинг,
тайлан, нөөцөд тусдаа нэвтрэлт байхгүй: `form` нь «Консолоор нэвтрэх» товч, хуудасны бусад
нэвтрэх товч ч мөн адил `openOperatorSignIn()`-ийг дуудна — хуудас шилжихгүй, тэр widget popup
болж гарч (`SignInPopup`) консолын нэг session-д нэвтрэнэ. `/cp?next=<хаяг>`-аар ирсэн хүнд
консол зөвхөн widget-ийг харуулж (`CardDoor`), нэвтэрмэгц буцаана — зөвхөн `MONITOR_HOST`,
`REPORTS_HOST`, `BACKUPS_HOST` руу (`app/cp/return-to-app.tsx`); дэд систем дээрх e-ID нэг
төхөөрөмж дээр ингэж буцна. Нэвтэрсний дараах дэлгэцүүд цөмийнх хэвээр,
брэндийн өнгө (`BRAND_THEME_CSS*`), лого, бичвэрийг дагана. Шинэ хуудас ч цөмийн
токен (`var(--accent)` гэх мэт) хэрэглэвэл брэнд солигдоход дагаж өөрчлөгдөнө.

### «Харилцагчид»-ыг өргөтгөх

Мессеж, харилцагч, мэдээлэл хуваалцах, хүсэлт зэрэг ерөнхий зүйл цөмд үлдэнэ. Гэрээ байгуулах гэх мэт
бизнесийн үйлдэл зөвхөн доорх React context-уудаар орно. Distribution эдгээрийг өөрийн хүрээнээс
(contract.mn: `focus.tsx`) `Provider`-оор өгнө (`src/shared/messages-shell.tsx`):

| Context | Юу |
| --- | --- |
| `PartnerAction` | харилцагчтай чатын мессежийн дээд баруун буланд «Мэдээлэл»-ийн хажууд хөвөгч товч (`where: "float"`), харилцагчийн карт дээр (`"card"`) |
| `ShareFoot` | мэдээлэл хүсэлтийг бүгдийг хуваалцахад хүсэгчийн картын хөл (`note`, `action`) ба чатын «… мэдээллээ хуваалцлаа» мөрийн үргэлжлэл (`chip`) |
| `PartnerInfo` | харилцагчтай чатын ⓘ самбарт өөрийн карт |
| `MessengerFilters` | `hide`: цөмийн шүүлтүүрээс (`unread`, `partners`, `requests`) нуух; `filters`: өөрийн шүүлтүүр — чип нь цөмийнхийн дараа (`?f=<key>`), `List` жагсаалт, `Detail` сонгосон зүйл (`?r=`), `useCount` чип дээрх тоо |

Өгөөгүй бол дэлгэц цөмийнхөөрөө үлдэнэ.

### Хүний портал (`/account`)

Frontend гурван порталтай ([Архитектур — Нэг бинарь, гурван урсгал](ARCHITECTURE.md#нэг-бинарь-гурван-урсгал)):

| Портал | Хаяг | Хүрээ | Код |
| --- | --- | --- | --- |
| Хүний | `/account/*` (хуучин `/me/*`, `/board/*` чиглэнэ) | Самбарын хүрээ: нэг дээд мөр, хонх, бүртгэлийн цэс; утсан дээр доод таб | `src/portals/me` |
| Байгууллагын | `/org/<slug>/*` | Ажлын shell: rail, зүүн цэс, «Удирдлага» | `src/portals/org` |
| Админ консол | `admin.*/cp`, консолын аппын хост | Консолын хүрээ | `src/portals/admin` |

Хүрээг session шийднэ, сонголт биш: гэртээ байгаа хүний бүх дэлгэц самбарын хүрээнд, байгууллагад байгаа хүнийх
shell-д (`shell/layout.tsx`, `portals/me/board/board-shell.tsx`).

#### ДҮРЭМ: хүний порталыг distribution бүр дураараа өөрчилнө

**Хүний порталыг distribution бүр дураараа өөрчилж, өөрийнхөөрөө customize хийж болно.** Цөмийн өгдөг нь бизнесийн
функцгүй, зөвхөн платформын нийтлэг зүйлсээр барьсан **суурь жишээ**. Distribution:

- `src/portals/me/` доорх аль ч файлыг **сольж, засаж, устгаж** болно — толгой (`board/frame.tsx`), нүүр (`home/`),
  тайлан, үйлчилгээ, тохиргоо, мэдэгдэл, загвар (`board/report.tsx`, `board/side-menu.tsx`) бүгд.
- `src/app/(board)/board/`, `src/app/(account)/me/` доор **өөрийн дэлгэц нэмж**, цөмийнхийг сольж болно.
- Цэсний бүтэц, хэсгүүдийн нэр, өнгө, хэмжээ, үйлчилгээний каталог (`board/catalog.tsx`), тайлангийн үзүүлэлтийг
  өөрийн бизнесээр (гэрээ, тамга, төлбөр гэх мэт) дүүргэж болно — бизнесийн дэлгэц distribution-д байх ёстой газар нь энэ.
- Цөмийн шинэчлэлт distribution-ий өөрчлөлтийг дарахгүй: frontend нь distribution-ий өөрийн хуулбар.

Цөм хоёр зүйлийг л баталгаажуулна, distribution эдгээрийг эвдэхгүй байх ёстой:

1. **Ажлын орчин өөрөө солигдохгүй.** Хуудас, цэс, үйлчилгээ рүү шилжихэд session-ий ажлын орчин (хувийн /
   байгууллага) хэвээр; зөвхөн хэрэглэгч өөрөө сонгоход солигдоно: байгууллагад байхад хажуугийн цэсний байгууллагын
   карт (`shell/tenant-switcher.tsx`) өөр байгууллага руу, профайлын цэсний «Хувь хүн» карт хувийн орчин руу; хувийн
   орчноос байгууллага руу «Миний тохиргоо» › «Харьяалагдах байгууллага»-аас.
2. **Эрхийг сервер шийднэ.** Цэсэнд нуух нь зөвхөн тав тух; API нь эрхээ өөрөө шалгадаг тул нуусан товчоор аюулгүй
   байдал хамгаалагдахгүй.

Цөм нэвтрэлт (нэвтрээгүй бол `/login`), API (`@/shell/api`), брэнд (`useBrand`), бүртгэлийн цэсийг (`AccountContext`)
өгнө.

| Зам | Файл (`src/portals/me/`) | Юу |
| --- | --- | --- |
Толгойн дөрвөн хэсэг — Харилцагчид, Үйлчилгээ, Самбар, Тохиргоо — бүгд `/me/…` дэлгэц рүү хөтөлнө; хажуугийн цэс нь
нээлттэй дэлгэцийн цэсний бүлэг (Тохиргоонд «Миний тохиргоо»), эсвэл аппын дэлгэцүүд.

| Зам | Файл (`src/portals/me/`) | Юу |
| --- | --- | --- |
| `/account/dashboard`, `/account/report` | `board/board-shell.tsx`, `home/`, `board/me-report.tsx` | Самбар: Тойм, Тайлан |
| `/account/messages` | `features/messages` | Харилцагчид; мэдэгдэл (хонх) нь `/account/messages/notifications` |
| `/account/services`, `/account/services/sign` | `board/services.tsx`, `board/catalog.tsx` | Үйлчилгээ: хувийн, байгууллагын, аппуудын |
| `/account/profile`, `/account/settings/…` | `profile/`, `board/me-profile.tsx`, `board/me-install.tsx` | Тохиргоо (цэс нь backend-ийн «Миний тохиргоо» бүлэг) |
| — | `board/frame.tsx`, `board/side-menu.tsx`, `board/report.tsx` | толгой, зүүн цэс, тайлангийн загвар |

Хуучин `/board/*`, `/me/*` хаяг бүр `/account/*` руу чиглэнэ (`next.config.ts`). Харилцагчид ба Үйлчилгээ хоёр порталд хоёуланд
байдаг: хүнийх `/me/…`, байгууллагынх `/org/<slug>/messages`, `/org/<slug>/services`; байгууллагад байгаа session
`/account/messages`-ийг нээвэл байгууллагын хаяг руу шилжинэ.

Өөрийн хаягаар дэлгэц гаргадаг distribution (жишээ нь `/home`, `/<handle>`)
`portals/me/board/board-shell.tsx`-ийн `ownsPath(pathname)`-д тэдгээрийг нэрлэнэ: shell тэр замд цэсээ зурахгүй,
хуудас өөрийн frame-ээ зурна. Хүний бусад дэлгэц самбарын хүрээнд нээгдэнэ. Дахин deploy хэрэггүй.

#### Цөмийн дэлгэц самбарын хүрээнд

Distribution цөмийн дэлгэцүүдийг (харилцаа, профайл, мэдээлэл ба хуваалцалт, тохиргоо г.м.)
өөрийн самбар дотор шууд ашигладаг. Тэд distribution-ий загвараар харагдахын тулд:

1. **Token.** Цөмийн дэлгэцүүд өнгөө зөвхөн token-оос авна (hex бичихгүй). `brand/theme.css`-д `:root`-ийн
   token-уудыг өгвөл тэд шууд тэр загварт орно: `--accent`, `--accent-subtle`, `--accent-subtle-foreground`,
   `--background`, `--card`, `--border`, `--ring` болон `--color-success-solid`, `--color-warning-solid`,
   `--color-danger-solid`, `--color-line`, `--color-line-strong`, `--color-subtle`, `--color-accent-border` г.м.
   Булан, сүүдэр, фонт нь Tailwind-ийн `--radius-*`, `--shadow-*`, `--font-sans`.
2. **Залгаас.** Самбарын ажлын хэсэг (`portals/me/board/frame.tsx`-ийн `<main>`) `data-board-area` шинжтэй. Цөмийн
   дэлгэцийг зөвхөн тэнд өөрчлөх бол сонгогчоо түүгээр эхлүүлнэ:

   ```css
   [data-board-area] [data-slot="card"] { border-radius: 12px; box-shadow: none; }
   [data-board-area] [data-slot="tabs-list"] { background: transparent; }
   ```

   Дэлгэцийн гарчиг: `[data-slot="screen-title"]` (толгой), `[data-slot="screen-title-icon"]` (гарчгийн
   дүрс — distribution-ий гарчиг дүрсгүй бол `display: none`), `[data-slot="screen-subtitle"]`. Саарал
   өнгө (бичвэр, шугам, табын ба хоосон төлвийн дэвсгэр) нь `--foreground`, `--foreground-muted`,
   `--foreground-subtle`, `--border`, `--border-strong`, `--border-input`, `--background-subtle`,
   `--background-muted`, `--secondary`, `--surface-hover` — эдгээрийг өгөөгүй бол цөмийн хөхөвтөр саарал үлдэнэ.

3. **Цөмийн CSS жингүй.** Цөмийн ажлын хэсгийн дүрэм (`src/app/tabs.css` г.м.) `:where()` дотор — жин нь тэг,
   тул `theme.css` (баримтын хамгийн сүүлд ачаалагддаг) ямар ч сонгогчоор давна.

### Суурь (core) апп — бүх байгууллагад автоматаар

Distribution өөрийн локал аппыг **бүх байгууллага (ба хүн бүрийн гэр)-д үргэлж байдаг суурь апп** болгож
болно — жишээ нь API hub-ийн `mn.gerege.api.gateway`:

```go
host.Run(host.Options{
	CoreApps: []string{"mn.gerege.api.gateway"},
	// …
})
```

Кодгүйгээр, оператор консолоос ч болно: **App Store → апп → «Эрх» → «Суурь апп»** (байгууллагын апп
л; `PUT /api/platform/v1/catalog/audience/{id}` `{"core": true}`, `registry.core_apps`). Хадгалмагц тухайн replica
бүх байгууллагад суулгана, бусад replica нэг минутын дотор дагана. «Бүгд» эсвэл «Зөвхөн сонгосон» руу
буцаахад апп энгийн апп болно, суулгалт нь хэвээр үлдэнэ.

Core апп: sweep (асахад ба минут тутамд) бүх байгууллагад суулгаж, унтарсан байвал буцааж асаана;
`DefaultRoles` эрхүүд нь суулгалтаар олгогдоно; консолын зөвшөөрлийн жагсаалт ба org audience хаахгүй
(gate, цэс, дэлгүүр); админ унтрааж, хасаж чадахгүй (`409`, дэлгүүрт «Үндсэн апп»). Модулийн kill switch
ба эрхийн шалгалт хэвээр. Зөвхөн нэг байгууллагад зориулсан апп (удирдлагын апп гэх мэт) core бус —
ердийн суулгалтаар үлдээнэ. Дэлгэрэнгүй: [APPS.md](APPS.md).

### Өөрийн нэвтрэх товч (Google, Apple, Facebook, X, GitHub-ийн оронд)

Цөм Google, Apple, Facebook, X, GitHub, `SSO_PEERS`-ийн товчийг өөрөө санал болгодог. Эдгээрийг өөрийн
болгож, өөр provider, scope нэмэх, profile-оос илүү мэдээлэл унших, урсгалыг өөрчлөх хэрэгтэй distribution
товчуудаа зарлана:

```go
host.Run(host.Options{
	SignInButtons: []nexus.SignInButton{
		{Key: "facebook", Name: "Facebook", Issuer: "facebook",
			StartURL: "https://gerege.mn/api/v1/auth/facebook/start", Enabled: fb.On},
	},
	// …
})
```

Нэг ч товч зарлавал цөм өөрийн бүх товчийг (Google-ийг ч) болон `/api/v1/auth/{google,apple,facebook,x,github,<peer>}/…`
маршрутаа бүртгэхээ болино. Тэдгээр замыг distribution-ий модуль `nexus.Public()`-ээр өөрөө үйлчилж,
provider-ийн урсгалыг (OAuth, OIDC) өөрөө явуулна. Баталсан бүртгэлээ `nexus.SignIns()`-д өгнө:

- `SignIn(w, r, key, id, next)`: танигдсан бүртгэлд session нээнэ, шинэ бүртгэлийг e-ID-ээр нэг удаа
  баталгаажуулахаар `/login/bind` руу явуулна.
- `CanLink(r)` → `Link(w, r, key, id, next)`: нэвтэрсэн хүний дансанд нэмнэ, өөр хүний дансанд
  холбогдсон бүртгэлийг шилжүүлэхгүй.
- `Fail(w, r, key, reason, link)`: нэвтрэх эсвэл profile дэлгэц рүү шалтгаантай нь буцаана.

Хэн бэ гэдгийг шийдэх дүрэм (e-ID binding, session, audit, `next` shell дотор үлдэх, баталгаажаагүй
имэйлийг хадгалахгүй, subject хоосон бол татгалзах) цөмд үлддэг. `Issuer`-ийг цөмийнхтэй ижил үлдээ
(`https://accounts.google.com`, `https://appleid.apple.com`, `facebook`, `x`, `github`), эс бөгөөс өмнө
холбогдсон бүртгэлүүд дахин танигдахгүй.

## Native клиентийн орчуулга

Native клиентийн мөр клиент бүрт гараар бичигдсэн, брэндийн нэр нь build-ийн тохиргооноос
ирнэ ([Native клиентүүд — Брэнд](../native-apps/README.md)). Вэб толиос экспортлох алхам
байхгүй: экспортлогч, синкийн скрипт, гаралтын хавтас 2026-11-12-нд хасагдсан — гаралтыг
нь ямар ч клиент уншдаггүй байв ([Орчуулга](TRANSLATION.md)).

## Шинэ distribution үүсгэх

1. `gerege-systems/<нэр>` private репо; `main.go` нь `host.Run`, app-ууд `modules/`-д.
2. Хэлбэрээ сонго. Анхдагч нь **Go dependency**: `go get …/backend@<сүүлийн tag>`,
   цөмийг `replace` хийхгүй (дээрх `digitorus/pdf`-ийн `replace` л заавал). Цөмд залгаас зайлшгүй бол л snapshot (`core/`, `core/SNAPSHOT`,
   `deploy/sync-core.sh`, `core-sync.yml`-ийг `gerege-contract-gerege-nexus`-ээс хуулж).
3. CI: `distribution-ci.yml@main` ба `distribution-security.yml@main`-ийг дууд
   (сүүлийнх нь долоо хоногийн cron-той), `PRIVATE_NEXUS_TOKEN` secret
   (цөм дээр contents:read).
4. Snapshot бол: upstream-аас sync-ээ өөрөө хуваариар тат (цөм дохио илгээхгүй).
5. Образ: `PlatformVersion`-ийг `-ldflags -X`-ээр дар; цөмийн `catalog/`-ийг өөрийн
   `catalog/apps.json`, manifests, chronicle-тай нийлүүл.
6. App бүр `nexus.Register`; өөрийн schema бол `nexus.Migrations`; манифест
   `catalog/manifests/<slug>.json`, chronicle `catalog/chronicle/<slug>.json`.
7. Брэнд: `BRAND_*`, `brand/copy.json`, «Get code» → `brand/theme.css`.
8. Native клиент гаргах бол брэндийн тохиргоо: iOS `Brand.local.xcconfig`, Android `-PbrandFile`
   ([Native клиентүүд — Брэнд](../native-apps/README.md)).
9. Миграцын дугаар цөмийнхтэй давхцах залгаас хийвэл цөмийн
   `numbering_test.go`-ийн `retiredMigrationNumbers`-д бүртгүүл.
10. App өөрийн дэлгэцтэй бол (`nexus.PageServer`, [MODULES](MODULES.md#app-ийн-өөрийн-дэлгэц-r))
    ingress `/r/`-ийг `/api/`-тай адил API руу, `add_header X-Frame-Options`-гүй дамжуулна;
    консолын host дээр `/r/cp/`.
11. Цөмийн зан засах шаардлагатай бол эхлээд цөмд засаж push хийнэ — `core/`-д
    шууд засвар дараагийн sync-д зөрчил болно.
12. Анхдагч суулгалт нь `host.Options`-ийн гурван жагсаалт: `DefaultApps` — байгууллага
    бүрт, `DefaultPersonApps` — хүн бүрт ([MODULES](MODULES.md)), `DefaultSandboxApps` —
    хүн бүрийн **sandbox байгууллагад** (`POST /api/v1/me/sandbox`, `00169_baseline`-д): хуулийн
    этгээдгүй хөгжүүлэгч test горимд туршина. Sandbox нь жинхэнэ `organisation` tenant
    (`registry.tenants.sandbox`), хуулийн нэр, регистр, ТТД хэзээ ч авахгүй; app
    `nexus.WorkspaceIsSandbox(ctx, id)`-ээр асууж live үйлдлийг өөрөө татгалзана.
    `DefaultSandboxApps`-ын id бүр binary-д байгаа, workspace surface-тэй апп байх ёстой —
    эс бөгөөс сервер асахгүй.
