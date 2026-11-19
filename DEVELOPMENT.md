# Дотоод хөгжүүлэлтийн заавар

**Gerege Nexus** (`gerege-systems/nexus`, Go module `github.com/gerege-systems/nexus/backend`) нь хувийн төсөл.
Энэ заавар нь эрх бүхий хөгжүүлэлтийн багт зориулагдсан.

---

## Хариуцагчид

Төслийг дараах баг хөгжүүлж, хариуцан ажиллуулна:

- **Gerege Systems Development Team** ([@gerege-systems](https://github.com/gerege-systems))
- **Gemini AI**, **Claude AI**

---

## Хөгжүүлэлтийн ажлын дараалал

### 1. Алдаа мэдээлэх

Алдаа мэдээлэхийн өмнө нээлттэй issue-үүдийг шалгаж, давхардал үүсгэхээс
сэргийлнэ үү. Мэдээлэлдээ дараахыг заавал оруулна:

- Алдааг давтан гаргах тодорхой алхмууд.
- Ажиллаж буй орчин (Go хувилбар, Node.js хувилбар, үйлдлийн систем,
  PostgreSQL хувилбар).
- Хүлээгдэж буй ба бодит үр дүн, боломжтой бол лог.

### 2. Шинэ боломж санал болгох

Санал болгож буй боломжийн хэрэглээний тохиолдол, шийдэх гэж буй асуудал,
төсөөлж буй шийдлээ тодорхой бичнэ үү.

### 3. Pull request илгээх

1. **Салбар үүсгэх** — `git checkout -b feature/amazing-feature`.
2. **Код бичих хэв маягийг мөрдөх**:
   - Backend: Go 1.26+, `gofmt` форматлалт, `slog` бүтэцтэй логлолт, алдааг
     тодорхой шалгах.
   - Frontend: Next.js 16 App Router, TypeScript strict горим, Tailwind CSS.
3. **Тест бичих** — backend-д нэмэгдсэн логик бүрт `*_test.go` тест дагалдана.
   Өгөгдлийн сантай тест шалгаж буй кодоо production-ий role-оор ажиллуулна:
   `testutil.AppPool(t)` (session user нь `gerege_nexus_api`, dbguard холбоостой) эсвэл
   `ctx, pool := testutil.AsTenant(t, tenantID, userID)` (`gerege_nexus_tenant`, тухайн байгууллагад).
   `testutil.DB(t)` (superuser) зөвхөн fixture бичих, буцааж уншихад — superuser-т ямар ч
   policy, GRANT үйлчлэхгүй тул дутуу эрхийг тест харахгүй. `internal/db_role_tests_test.go` role
   холбоогүй DB тестийн жагсаалтыг барьдаг; жагсаалт зөвхөн багасна, шинэ файл нэмэгдэхгүй.
4. **Шалгалтуудыг ажиллуулах**:

   ```bash
   # Backend: формат, статик шинжилгээ, тест
   cd backend
   gofmt -l .
   go vet ./...
   # Өгөгдлийн сангийн тестүүд нэг хувьсагч уншина (internal/testutil); байхгүй бол алгасна.
   # Тест бүр шинэ, migrate хийсэн DB дээр:
   #   ENVIRONMENT=test TEST_DATABASE_URL=postgres://… go test -race -p 1 ./...
   # ENVIRONMENT=test заавал: тавиагүй бол backend өөрийгөө production гэж уншина
   # (docs/OPERATIONS.md «ENVIRONMENT хувьсагч»), DB-тэй зарим тест тэр горимд унана.
   ENVIRONMENT=test go test -race ./...
   golangci-lint run

   # Frontend: төрлийн шалгалт ба build
   cd ../frontends/classic
   npx tsc --noEmit
   npm run build
   ```

5. **Commit бичлэг** — [Conventional Commits](https://www.conventionalcommits.org/)
   хэлбэрийг баримтална:
   - `feat: add invoice management module`
   - `fix: resolve stock level calculation rounding`
   - `docs: update module authoring guide`
6. **PR нээх** — `main` салбар руу чиглүүлнэ. CI дээрх lint, тест, frontend
   build, аюулгүй байдлын шалгалт бүгд ногоон байх шаардлагатай.

### Миграцтай PR: «Schema upgrade» шалгалт

Тестүүд бүх миграцыг **хоосон** санд ажиллуулдаг. Суулгац харин өмнөх schema, хүмүүсийн мөртэй сан
дээр зөвхөн шинийг нь ажиллуулна — default-гүй `NOT NULL` багана, байгаа мөр хангахгүй constraint
тэнд л унана. PR-ийн CI-ийн **«Schema upgrade»** job ([`ci.yml`](.github/workflows/ci.yml)) тэр
замыг давтана:

1. `main`-ийн (PR-ийн merge commit-ийн эхний эцэг) миграцуудыг `main`-ийн өөрийн `cmd/migrate`-ээр
   хоосон санд ажиллуулна.
2. `main` дахь [`backend/testdata/upgrade/seed.sql`](backend/testdata/upgrade/seed.sql)-ээр цөөн мөр
   оруулна: байгууллага ба админ, иргэн ба гэр, e-ID бичлэг, партнер холбоо.
3. PR-ийн `cmd/migrate up`-ийг дээр нь ажиллуулна. Алдаа гарвал job улаан.
4. PR-ийн seed-ийг PR-ийн миграцаар үүссэн хоёр дахь хоосон санд ажиллуулна: миграц seed-ийг
   хүчингүй болговол дараагийн PR-д биш, тэр PR-даа унана.

- Миграц, `backend/pkg/migrate`, `backend/cmd/migrate`, seed, `ci.yml`-ийн аль нь ч өөрчлөгдөөгүй
  PR-д job юу ч барихгүй, ногоон дуусна.
- `main`-ийн заавал шалгалт биш. Гэхдээ улаан бол тэр миграц суулгац дээр унана гэсэн үг.
- Seed-д нэрлэсэн хүснэгт, баганыг өөрчилсөн миграц seed-ийг мөн тэр PR-даа засна. Seed-д нэмэх
  мөр бүр тестийн fixture-д аль хэдийн байгаа `INSERT` байна (шалтгаан нь файлын толгойд).
- Барихгүй зүйл: seed-д байхгүй хэлбэрийн мөрөнд л таарах алдаа, том хүснэгт дээрх хугацаа ба түгжээ.

---

## Шинэ бизнес app нэмэх

Бизнес app энэ репод биш, **distribution репод** амьдарна —
цөмд аппын өөрийн багц байхгүй (`backend/internal/apps` 2026-10-30-нд хасагдсан).

1. Distribution репод (`modules/<module_name>/`) пакет үүсгэж
   `backend/pkg/nexus`-ийн `nexus.Module` интерфейсийг хэрэгжүүлнэ.
2. Конструктороос нь `nexus.Register(m)` дуудна; өөрийн schema бол
   `nexus.Migrations(id, fs)` (`public.goose_db_version_<slug>` хүснэгтэд ажиллана).
   Distribution-ий `main.go` app-аа бүтээгээд `host.Run`-ийг дуудна.
3. `catalog/manifests/<slug>.json` манифест (`pkg/catalog` `Manifest`-тэй яг таарах —
   алдаатай манифесттэй сервер асахгүй), `catalog/chronicle/<slug>.json`, мөн
   distribution-ий `catalog/apps.json`-д бүртгэнэ. Бинарь тээж буй app-аа каталог
   нэрлээгүй бол суулгац татгалзана.
4. Дэлгэц нь цөмийн бүрхүүлд `frontends/classic/src/app/(apps)/apps/<slug>/` дор; аппын толийг тэр
   route-ийн `layout.tsx`-ээс бүртгэнэ ([Орчуулга](docs/TRANSLATION.md)).

Дэлгэрэнгүйг [App бичих](docs/MODULES.md), цөмтэй гэрээг
[Distribution](docs/DISTRIBUTION.md)-оос үзнэ үү.

---

## `backend/pkg/nexus`-д хүрэх PR

Энэ пакет бол экосистемийн гэрээ: distribution repo бүр түүн рүү компилл
хийж, tag-аар түгжинэ. Тиймээс:

- **CODEOWNERS-ийн эзнээс review хүс** (`.github/CODEOWNERS`). Одоогоор энэ нь хаалт биш, хүсэлт:
  `main`-ийн хамгаалалт (2026-11-12-оос) PR ба 14 заавал шалгалтыг шаарддаг ч зөвшөөрөл (approval)
  шаарддаггүй — ганц эзэн өөрийн PR-ийг зөвшөөрч чадахгүй, GitHub PR-ийн зохиогчоос өөрөөс нь review
  нэхдэггүй. Шалгалтуудын нэрс, хаалт болгоход юу хэрэгтэйг тэр файлын тайлбар хэлнэ.
- Экспортолсон гадаргуу өөрчлөгдвөл `go test ./pkg/nexus -update` ажиллуулж,
  `testdata/api.txt`-ийн diff-ийг PR-даа оруулна. Тэр diff нь гэрээ юу авч,
  юу алдсаныг review-д яг хэлнэ.
- Эвдэх өөрчлөлт бол deprecation → нэг major цикл. Дүрмийг
  [App бичих](docs/MODULES.md)-ийн «Хувилбарын амлалт» хэсгээс үзнэ үү.

---

## Харагдацыг тохируулах (theme)

UI бүхэлдээ `@gerege-systems/ui` дээр суурилсан бөгөөд токены ганц эх сурвалж нь
сангийн `theme.css`. Хуучин `--gerege-*` нэрс нь тэдгээрийн alias
(`frontends/classic/src/app/globals.css`). Тиймээс суулгац бүр харагдацаа ui.gecore.mn/#theme
дээр тохируулаад **Get code**-оор авсан зүйлээ л өгнө:

1. Тэнд нэрлэсэн `<html>` атрибутууд → `BRAND_THEME_STYLE`, `BRAND_THEME_DEPTH`,
   `BRAND_THEME_RADIUS`, `BRAND_THEME_ACCENT` орчны хувьсагч.
2. Хэвлэсэн `:root` / `.dark` блок → `./brand/theme.css` файлд, `BRAND_THEME_CSS_FILE=/brand/theme.css`
   (эсвэл нэг-хоёр мөр бол `BRAND_THEME_CSS` дотор шууд).

Цөмийн код засах шаардлагагүй; блок нь `<body>`-ийн төгсгөлд орж сангийн болон
цөмийн токенуудыг дарна. Цөмийн өөрийн харагдац ч яг ийм блокоор бичигдсэн
(`globals.css`, «Theme editor» хэсэг; style `nexus`, depth `soft`, Gerege цэнхэр).
Хэрэглэгч Тохиргоо → Харагдац дээр accent сонгосон үед л `data-accent` тавигдаж
тухайн хөтөч дээр суулгацын өнгийг дарна; «Суулгацын өнгө» сонголт буцаана.

`BRAND_THEME_COLOR` нь эдгээрээс тусдаа: PWA manifest ба
`<meta name="theme-color">`-ийн hex өнгө (хөтчийн хэрэгслийн мөр, суулгасан
аппын цонх). UI-ийн токенд нөлөөлөхгүй тул accent-тайгаа ойролцоо өнгө өг.
Distribution-ий бүрэн жагсаалтыг [Distribution](docs/DISTRIBUTION.md)-оос.

## Release ба deploy

Цорын ганц суулгац (`nexus.gerege.net`) нь `main`-аас автоматаар гардаг: `main`-д push хийсэн CI
амжилттай дуусмагц [`deploy-dev.yml`](.github/workflows/deploy-dev.yml) self-hosted
runner дээр тэр commit-ийн SHA-тай image-уудыг GHCR-аас татаж гаргана — гэхдээ зөвхөн repo-ийн
`NEXUS_LIVE` хувьсагч `true` үед. Шинэ tag 3 минутад `/health` хариулахгүй бол өмнөх tag руу
автоматаар буцаана (2 минутын цонх), run улаан болно. Host-ын compose файл,
нууцууд [proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net) (`stack/nexus`)
репод; app host, deploy хэрэглэгч, stack-ийн хавтас нь GitHub-ийн `production` орчны хувьсагчид
([Ажиллагаа — Байршуулалт](docs/OPERATIONS.md#байршуулалт)). Хурдан, найдвартай байлгах дүрэм:

1. **Release нь feature PR дотор.** Тусдаа `release/vX.Y.Z` PR нээхгүй. PR хэзээ release-тэй
   байхыг 3-р дүрэм хэлнэ. Release-тэй feature PR-ийн
   сүүлийн commit нь: `node scripts/changelog.mjs collect`, `backend/internal/platform/config/version.go`-ийн
   `PlatformVersion`, `CHANGELOG.md`-д `## [X.Y.Z] - YYYY-MM-DD` (commit-ийн гарчиг `release: X.Y.Z`;
   алхмууд: [changelog.d/README.md](changelog.d/README.md)). Merge хийсний дараа merge
   commit дээр **annotated** tag тавина — `release.yml` GitHub release гаргана:

   ```bash
   git tag -a backend/vX.Y.Z <merge commit-ийн SHA> -m "backend/vX.Y.Z"
   git push origin backend/vX.Y.Z
   ```

   Lightweight tag тавихгүй, `## [X.Y.Z]` гарчигтай хувилбар бүр tag-тай байна (tag-гүй хувилбарыг
   distribution түгжиж чадахгүй, `release.yml` ажиллахгүй).
   `release.yml`-ийн эхний job («Check the tag») tag-ийг хэдхэн секундэд шалгана: нэр нь
   `backend/vX.Y.Z` биш, tag нь lightweight, эсвэл тэр commit-ийн `CHANGELOG.md`-д `## [X.Y.Z]` хэсэг
   байхгүй бол шалтгаанаа хэлж унана — release гарахгүй, App Store-д мэдэгдэхгүй. `PlatformVersion`
   tag-аас зөрвөл зөвхөн анхааруулга бичнэ.
   **Tag-ийг `main`-ийн CI ногоон болсны дараа тавь.** Тэр commit-ийг `main` руу түлхсэн CI амжилттай
   дууссан бол `release.yml` тестийг дахин ажиллуулахгүй; олдохгүй бол (CI дуусаагүй, улаан, эсвэл
   `main`-ийн толгой байгаагүй commit) бүтэн тестийг өөрөө ажиллуулна (~13 мин).
   Тусдаа release PR нь CI → main CI → deploy-г хоёр дахин ажиллуулж 40–50 минут болгодог байв.
2. **Merge хийхийн өмнө `main` дээр rebase.** `ci.yml`-ийн «Already tested» нь merge
   commit-ийн tree нь CI давсан PR-ийн head-тэй яг ижил үед Lint, Test, Frontend Build-ийг
   дахин ажиллуулахгүй (зөвхөн image build) — хоцорсон branch-ийн merge бүх CI-г дахин
   ажиллуулж ~10 минут нэмнэ.
3. **Анхдагч нь release-гүй merge. Жижиг засварыг нэг release-д цуглуул, засвар бүрд хувилбар
   гаргахгүй.** Суулгац `main`-аас гардаг тул deploy-д release хэрэггүй. Release хоёр л зүйл хийдэг:
   tag нь distribution цөмийг түгжих цорын ганц арга, `release.yml` нь шинэ цөм гарсныг App Store-оор
   суулгац бүрд зарладаг. Тиймээс release бүр distribution-д хэлэх зүйлтэй байх ёстой.
   - **PR зөвхөн фрагментуудтайгаа merge болно** (`collect`, хувилбар ахиулалт, tag-гүй) — distribution
     яг одоо авах шаардлагагүй бүх өөрчлөлт: засвар, дотоод цэгцлэлт, баримт, CI, тест. Фрагментууд
     `main`-д үлдэж, дараагийн release-ийн `collect` тэднийг авна.
   - **PR release-тэй байна** (сүүлийн commit нь `release: X.Y.Z`, merge-ийн дараа tag) — гурван
     тохиолдолд л: (a) distribution түгжиж авахыг хүлээж буй өөрчлөлт (`backend/pkg/`-ийн гэрээ, шинэ
     боломж, миграц); (b) distribution-ууд даруй авах ёстой аюулгүй байдлын засвар; (c) ажлын багцын
     төгсгөл — хуримтлагдсан фрагментуудыг гаргах ердийн release, өдөрт ихдээ нэг.
   - Эргэлзвэл release-гүй merge хий: фрагмент алдагдахгүй, release-ийг дараагийн PR-д хийж болно.
     Гаргасан tag-ийг харин буцааж болохгүй.
4. **Deploy унавал шалтгааныг хар, давтан бүү ажиллуул.** Deploy нь зөвхөн `main`-ийн
   push-ийн CI амжилттай дууссан үед эхэлнэ; унавал run-ийн логийг (`docker compose logs`
   хэвлэгддэг) уншиж шалтгааныг зас.
5. Merge-ийн дараа deploy амжилттай болсныг шалга:
   `gh run list --workflow deploy-dev.yml --limit 1` нь merge commit-ийн SHA дээр `success`
   байх ёстой.

Хүлээгдэх хугацаа: PR-ийн CI ~10–12 мин, merge-ээс nexus.gerege.net ~3–5 мин (тестүүдийг
алгассан үед), хоцорсон branch бол ~12 мин. PR-д шинэ commit түлхэхэд өмнөх head-ийн CI, Security,
Downstream гүйлт цуцлагдана (тус бүрийн `concurrency`) — «cancelled» нь алдаа биш; `main`-ийн гүйлт хэзээ ч
цуцлагдахгүй. Job бүр хугацааны хязгаартай (`timeout-minutes`): гацсан алхам 6 цаг биш, хэдэн арван
минутад унана.

## Баримт бичиг

- Баримт монгол хэлээр, сэдэв бүр нэг файл; орчуулсан хуулбаргүй.
- Код, кодын тайлбар англиар.
- Баримт бичигт **emoji ашиглахгүй**.

### Мэдлэгийн багц (`pack.json`)

Туслахын мэдлэгийн багц (`backend/internal/workspace/ai/knowledge/pack.json`) нь баримт,
маршрут, тохиргооноос `go run ./cmd/knowledge-pack`-аар (`backend/` дотор) үүсдэг бөгөөд
repo-д commit хийгдсэн байдаг; хуучирвал `TestThePackIsTheCheckoutsKnowledge` тест унана.
Локалд ажиллуулах боломжгүй бол CI үүсгэж өгнө:

1. Баримтаа засаад push хий. Багц хуучирсан тул тестийн нэг хэсэг улаан болно — энэ нь хүлээгдсэн.
2. PR-ийн CI-ийн **«Knowledge pack»** job багцыг дахин үүсгэж, commit хийгдсэнээс зөрвөл
   `knowledge-pack` нэртэй artifact болгон хадгална (3 хоног). Job өөрөө хоёр тохиолдолд
   ногоон; татах командыг run-ийн summary-д бичнэ.
3. Татаад commit хий:

   ```bash
   gh run download <run-id> -n knowledge-pack -D backend/internal/workspace/ai/knowledge
   git add backend/internal/workspace/ai/knowledge/pack.json
   git commit -m "chore: rebuild the knowledge pack"
   ```

CI багцыг өөрөө commit хийдэггүй: `GITHUB_TOKEN`-оор хийсэн push workflow эхлүүлдэггүй тул
PR-ийн head шалгагдаагүй үлдэх байсан, мөн workflow-ууд `contents: read` эрхтэй ажилладаг.
Багц нь PR-ийн merge commit-оос (салбар + одоогийн `main`) үүсдэг — тест ч мөн түүн дээр ажилладаг.
