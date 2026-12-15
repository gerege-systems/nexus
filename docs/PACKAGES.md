# Багц апп (`type: "package"`)

[Баримтын төв](README.md) · [App бичих](MODULES.md) · [Distribution](DISTRIBUTION.md)

Апп гурван төрөлтэй:

| Төрөл | Код хаана | Суулгах | Шинэчлэх | Өгөгдөл |
| --- | --- | --- | --- | --- |
| `module` (анхдагч) | Платформын binary дотор compile хийгдсэн | Асаах | Платформыг дахин build хийх | Платформын DB |
| `external` | Publisher-ийн сервер дээр | OIDC client бүртгэх | Publisher өөрөө | Publisher дээр |
| **`package`** | Каталогт нэрлэсэн container image | Платформ image-ийг татаж **өөрөө ажиллуулна** | Каталогт шинэ хувилбар гармагц | **Энэ платформын** DB, аппын өөрийн schema |

Багц бол апп нийтлэгч ба host-ийн хоорондох гэрээ: апп кодыг host-д нэг ч мөр
нэмэлгүйгээр App Store-оор хүргэж, суулгаж, шинэчилнэ. Код:
[`backend/pkg/catalog/package.go`](../backend/pkg/catalog/package.go).

> **Төлөв (2026-10-29):** P0 (манифест), P1 (App SDK), P2 (package-runner, `/api/v1/apps/<slug>/{api,ui}`
> proxy) хийгдсэн. Суулгац `PACKAGES_ENABLED=true` ба package-runner service-тэй үед л багц дэлгүүрт
> санал болгогдож суулгагдана (`appinstall.runnableHere`); runner нь цөмийн image-д `/app/package-runner`.

## Манифест

```json
{
  "id": "mn.contract.contracts",
  "name": "Contracts",
  "version": "2.0.0",
  "type": "package",
  "platform": ">=1.50.0 <2.0.0",
  "surfaces": ["person", "workspace"],
  "package": {
    "image": "ghcr.io/gerege-systems/contract-mn@sha256:<64 hex>",
    "port": 8080,
    "services": ["eid.sign", "pdf.convert", "sms.send"],
    "config": ["CONTRACT_PUBLIC_ORIGIN"]
  },
  "dependencies": [],
  "permissions": [],
  "menus": [
    { "id": "contract_list", "label": "Contracts", "path": "/contracts", "icon": "scroll-text" }
  ]
}
```

Бусад талбар (`permissions`, `menus`, `dependencies`, `publisher`, `visibility`,
`release_notes` …) module-ийнхтэй ижил дүрмээр шалгагдана.

| Талбар | Дүрэм | Яагаад |
| --- | --- | --- |
| `package.image` | Заавал `repository@sha256:<64 hex>`; tag-аас татгалзана | Signed каталог digest-ийг баталгаажуулна. Tag-ийн гарын үсэг өнөөдөр заасан зүйлийг л баталдаг |
| `package.port` | 1–65535 | Контейнерийн сонсох порт |
| `package.services` | `eid.sign` маягийн цэгтэй нэр | Host-оос дуудах чадварууд. Host-д байхгүй бол суулгахаас татгалзана |
| `package.config` | Орчны хувьсагчийн нэр (`A_Z0_9`); `PORT`, `DATABASE_URL`, `PATH`, `HOME`, `HOSTNAME`, `NEXUS_*` хориотой (платформынх) | Оператор суулгах үед бөглөнө. Утга нь манифестаар хэзээ ч дамжихгүй |
| `package.public` | `/`-ээр эхэлсэн зам (`/verify/` — доорх бүгд, `/terms` — тэр ганц зам); `..`, `.`, `//`-гүй | Session-гүй `/public/…`-ээр зөвхөн эдгээр зам дамжина. Зарлаагүй бол `enforce` үед 404 ([Апп тусгаарлалт](#апп-тусгаарлалт-appsisolation)) |
| `package.memory_mb`, `package.milli_cpu` | 64–4096, 100–4000; хоосон бол runner-ийн анхдагч (512 MB, 1 CPU) | Контейнерийн санах ой (swap-гүй), CPU. Хоёуланг зарласан багц шинэ контейнерийн дүрэмд бэлэн гэж тооцогдоно |
| `menus[].path` | `/`-ээр эхэлж, `..`-гүй; `external_url` хориотой | Shell цэсийг `/app/<slug><path>` дээр нээнэ |
| `surfaces` | `console` хориотой | Binary-д ороогүй апп консолын хэсэг мэт харагдах ёсгүй (external-тай ижил) |
| `chrome` | Хориотой | Мөн адил |
| `external` | Хориотой | Апп нэг л төрөлтэй байна |

## Тогтсон дүрэм (талбар биш)

Хоёр багц санал зөрөх боломжтой бол host хоёуланг нь дэмжих шаардлагатай болно.
Тийм болохгүйн тулд дараах зүйлс тохиргоо биш, тогтсон дүрэм:

| Юу | Хаана |
| --- | --- |
| API | контейнерийн `/api/` → host дээр `/api/v1/apps/<slug>/api/` |
| Дэлгэц | контейнерийн `/ui/entry.js` (ESM, `export function mount(el, ctx) → unmount`) → host дээр `/api/v1/apps/<slug>/ui/` → shell `/app/<slug>/…`-д өөрийн layout дотор mount хийнэ (iframe-гүй) |
| Health | контейнерийн `GET /healthz` → 200 |
| DB | host-ийн Postgres, апп id-гаас гаргасан schema, зөвхөн тэр schema-д эрхтэй өөрийн role, RLS |
| Migration | Апп асахдаа өөрийн schema-д ажиллуулна (App SDK, P1) |
| Хэн дуудаж байгаа | Host proxy tenant/хэрэглэгч/эрхийг гарын үсэгтэй толгойгоор дамжуулна (App SDK шалгана) |

## App SDK ([`backend/pkg/appsdk`](../backend/pkg/appsdk))

```go
func main() {
	err := appsdk.Run(appsdk.Options{
		ID:         "mn.contract.contracts",
		API:        api,        // /api/ — зөвхөн шалгагдсан caller-тай хүсэлт
		UI:         uiFS,       // /ui/
		Migrations: migrations, // goose SQL, асахад апп өөрийн schema-д ажиллуулна
	})
	...
}

// handler дотор:
caller, _ := appsdk.CallerFrom(r.Context())          // UserID, TenantID, TenantSlug, Roles …
err := appsdk.InTenant(ctx, db, caller, func(tx pgx.Tx) error { … })
```

- **Орчин:** host дараах хувьсагчдыг тавина:
  - `PORT`;
  - `NEXUS_ISSUER`: платформын OIDC issuer;
  - `DATABASE_URL`: аппын өөрийн role. Түүний `search_path` нь аппын schema байна.
- **Нэвтрэлт:** browser токен барихгүй. Дэлгэц `/api/v1/apps/<slug>/api/`-г ердийн
  session-оор дуудна. Host proxy нэвтрэлт болон суулгалтыг шалгаж, хүсэлт бүрт
  `aud = апп id`-тэй богино хугацааны токен гарын үсэг зурж,
  `Authorization: Bearer`-ээр контейнер руу дамжуулна. SDK үүнийг
  `<issuer>/.well-known/jwks.json`-оор (эсвэл `NEXUS_JWKS_URL`) RS256-аар шалгаж,
  `iss`, `aud`, `exp`, `sub`-ийг тулгана. Аль нэг нь тохирохгүй бол 401 буцаана.
  Сүлжээнээс ирсэн толгойд итгэхгүй. e-ID-ээр баталгаажсан хүний токенд
  `eid_reg_number`, `eid_given_name`, `eid_surname` claim-ууд бас орно.
- **RLS:** `InTenant` transaction дотор `app.current_tenant`, `app.current_user`-ийг
  тавина. Энэ нь платформын өөрийн policy-уудын уншдагтай ижил тохиргоо.
- **Migration:** goose, session lock-той. Тиймээс шинэчлэлийн үед хоёр хувилбар
  зэрэг асахад давхар ажиллахгүй. Түүхийн хүснэгт аппын schema-д байна.
- **Frontend:** багц `/ui/entry.js`-ийг ESM хэлбэрээр өгнө:
  ```js
  export function mount(el, ctx) {
    // ctx: { slug, locale, theme, path, navigate(path), onPathChange(fn), apiBase }
    const root = createRoot(el); root.render(<App ctx={ctx} />);
    return () => root.unmount();
  }
  ```
  Shell (`frontends/modern/src/app/(apps)/apps/[slug]/[[...path]]`) энэ app-ийг `/app/<slug>/…` дээр динамикаар import хийж, өөрийн
  layout (цэс, толгой) дотор mount хийнэ. iframe ашиглахгүй. Апп доторх шилжилт
  дээр дахин mount хийхгүй: `onPathChange` шинэ замыг мэдэгдэнэ. React болон бусад
  сангаа багц өөрөө bundle-даа авч явна, shell-ийн хувилбартай уягдахгүй.
  Харагдацыг shell-ийн theme-ийн CSS хувьсагчаас авна. API-г
  `fetch(ctx.apiBase + "/…")`-ээр session-оор дуудна.
  **Итгэлцэл:** багцын JS shell-ийн origin дээр ажилладаг тул compile хийсэн
  app-тай ижил итгэлтэй. Тиймээс App Store-ийн review бол итгэлцлийн хил.

## Compile хийсэн app-ийг багц болгох ([`backend/pkg/appsdk/modulehost`](../backend/pkg/appsdk/modulehost))

`pkg/nexus` дээр бичсэн app кодоо өөрчлөхгүйгээр багц болж ажиллана:

```go
func main() {
	err := modulehost.Run(modulehost.Options{
		ID:         "mn.contract.app",           // каталог дахь багцын id
		Build:      func(p nexus.Platform) { contract.New(p) },
		Migrations: packageMigrations,           // багцын өөрийн schema
		UI:         uiFS,
	})
	...
}
```

- **DB:** `dbguard`-тай ижил аргаар connection бүрийг холбоно:
  - `app.current_tenant`, `app.allowed_tenants`, `app.current_user`, мөн
    токеноос ирсэн `app.current_reg_number`-ийг тавина;
  - байгууллага эсвэл хүнтэй холбогдсон хүсэлт `SET ROLE <login role>_tenant`-ээр
    ажиллана (энэ role-ийг runner үүсгэнэ);
  - caller байхгүй (sweep, нийтийн хуудас) бол login role-оор ажиллана. Энэ нь
    багцын «платформын зам».
  Багцын policy-ууд эдгээр role ба тохиргоон дээр бичигдэнэ. Хүснэгт эзэмшигч
  role-д `FORCE ROW LEVEL SECURITY` хэрэглэнэ.
- **Gate:** workspace болон хувь хүний gate хоёулаа host-ийн токеныг шаардана.
  `nexus.PersonOf` нь токены `eid_reg_number`-аас хариулна.
- **Нийтийн route:** host-ийн `/api/v1/apps/<slug>/public/…` (GET/HEAD,
  session-гүй, токенгүй) → контейнерийн `/public/…`. Gate-тэй route нь
  токенгүй хүсэлтээс татгалзана. Host багцыг энэ суулгацад хэн нэгэн суулгаж
  идэвхжүүлсэн (`operator.packages.wanted`) үед л дамжуулна; `..`, `.`, `//`,
  `\`-тэй зам 404 — хоёр горимд хоёуланд. Манифестын `package.public`-д
  зарлаагүй зам `enforce` үед 404, `warn` үед өмнөх шигээ дамжиж анхааруулга бичигдэнэ.
- **Баримт (HTML, SVG, XML):** `enforce` үед багцаас ирсэн ийм хариу бүрт host
  `Content-Security-Policy: sandbox …` (`allow-same-origin`-гүй) нэмнэ — хуудас
  opaque origin-д нээгдэж, платформын cookie, storage, хуудсанд хүрэхгүй. Нийтийн
  хуудас өөрийн `/public/` API-г JS-ээр дуудвал тэр хариу
  `Access-Control-Allow-Origin`-той байх ёстой; `localStorage`, cookie ажиллахгүй.
  `warn` үед толгой нэмэгдэхгүй, анхааруулга бичигдэнэ — багц өөрөө
  `Content-Security-Policy: sandbox …`-ийг (`allow-same-origin`-гүй) өгвөл
  анхааруулга гарахгүй. `Service-Worker-Allowed` толгойг хоёр горимд хасна.
- **Байхгүй зүйлс:** консолын гадаргуу, `nexus.Notify` (алдаа буцаана), rate
  limiter (бүгдийг нэвтрүүлнэ). Тэдгээрийг дараа нь host service болгоно.

## package-runner ([`backend/cmd/package-runner`](../backend/cmd/package-runner))

Docker socket болон DB-ийн эзний эрхийг барьдаг цорын ганц процесс нь runner.
API эдгээрийн алинд нь ч хүрэхгүй. Хоёр тал зөвхөн `operator.packages`
хүснэгтээр (анх migration 00162, одоо `00169_baseline`-д) ярилцана: API юу ажиллах ёстойг бичиж, runner юу
болсныг бичнэ.

| Хувьсагч | Утга |
| --- | --- |
| `DATABASE_URL` | DB-ийн эзэн (role, schema үүсгэх эрхтэй) |
| `PACKAGE_NETWORK` | Багцууд, API, runner гурвын хуваалцдаг Docker network |
| `PACKAGE_ISSUER` (анхдагч `SSO_ISSUER`) | Багцад `NEXUS_ISSUER` болж очно |
| `PACKAGE_JWKS_URL` | Багц платформыг дотоод хаягаар хардаг бол JWKS-ийн хаяг |
| `PACKAGE_SECRET` | ≥32 тэмдэгт. Багц бүрийн DB нууц үг үүнээс гарна, тиймээс нууц үг хадгалахгүй |
| `PACKAGE_DB_HOST` | Контейнерээс харагдах Postgres-ийн `host:port`, хэрэв өөр бол |
| `DOCKER_SOCKET` | Анхдагч `/var/run/docker.sock` |
| `PACKAGE_REGISTRY_USER`, `PACKAGE_REGISTRY_TOKEN` | Хувийн image татах эрх (ghcr) |
| `PACKAGE_REGISTRIES` | Татаж болох image-ийн угтварууд, таслалаар (анхдагч `ghcr.io/gerege-systems/`). Бусад registry-ийн image-ээс татгалзана |
| `PKG_<SLUG>_<NAME>` | Манифестын `package.config`-т нэрлэсэн тохиргооны утга |
| `PACKAGE_RECONCILE_INTERVAL` | `Reconcile`-ийн давтамж, Go duration (анхдагч `15s`) |

Нэг удаагийн ажиллагаа (`Reconcile`, анхдагчаар 15 секунд тутам) багц бүрийн хувьд:

1. Role ба schema (`nexus_pkg_<slug>`) үүсгэнэ. Role нь өөрийн schema-г
   эзэмшинэ, `NOBYPASSRLS`, платформын хүснэгтийг уншиж чадахгүй (тест бий).
2. Мөрийг runner **өөрөө шалгасан** гарын үсэгтэй каталогтой тулгана: тэр
   app id, хувилбар, slug, image яг таарах ёстой, контейнер каталогийн
   манифестаар (мөрийнхөөр биш) асна. Таарахгүй бол татахгүй, `last_error`-д
   бичиж дараагийн удаа дахин асууна. Каталогийг `APP_CATALOG_URL`,
   `APPSTORE_PUBLIC_KEY` (шаардлагатай бол `APP_CATALOG_TOKEN`,
   `APP_CATALOG_CHANNEL`)-ээр API-тай ижил уншина — runner-ийн орчинд эдгээр
   байхгүй бол шалгалт алгасагдаж, эхлэхдээ ERROR лог бичнэ. Каталогийг минут тутам шинэчилнэ;
   шинэчилж чадахгүй бол сүүлд шалгасан каталогоороо үргэлжилнэ.
3. Image-ийг digest-ээр татаж, шинэ хувилбарыг хуучны **хажууд** тусдаа
   контейнерт асаана. Контейнерт үргэлж: capability байхгүй,
   `no-new-privileges`, read-only root (бичих боломжтой нь зөвхөн `/tmp`,
   64 MB), 256 pid, порт нийтлэхгүй. `enforce` үед нэмж: uid `65532` (root биш,
   image-ийн `USER` үл тоогдоно), анхдагч 512 MB (swap-гүй), 1 CPU. `warn` үед
   image-ийн өөрийн `USER`, 512 MB (Docker-ийн swap), CPU хязгааргүй — өмнөх шиг;
   манифест `package.memory_mb` / `package.milli_cpu`-г зарласан бол тэр нь
   (`enforce`-тэй адил) хэрэгжинэ.
4. `/healthz` 2 минутын дотор 200 буцаавал `endpoint`-ийг шилжүүлж, хуучныг
   устгана. Буцаахгүй бол шинийг устгана. Хуучин хувилбар үйлчилсээр байж,
   `failed_version` тэмдэглэгдэнэ, тиймээс тэр хувилбарыг дахин оролдохгүй.
5. Major шинэчлэл (`1.x` → `2.0.0`) `HELD` төлөвт орж, оператор
   `approved_version`-оор зөвшөөртөл хүлээнэ.
6. `wanted = false` бол контейнерийг зогсооно. Өгөгдөл (schema) үлдэнэ.

**Локал хөгжүүлэлт:** `make dev-backend`-ийн API багцын контейнерт нэрээр нь хүрч чадахгүй (Docker Desktop
контейнерийн нэрийг Mac руу чиглүүлдэггүй). `make dev-packages` API ба runner-ийг Docker-т багцуудтай нэг
network дээр асаана; API өмнөх шигээ `:8080` дээр, DB нь локал хэвээр ([`scripts/dev-packages.sh`](../scripts/dev-packages.sh)).
Эхлээд `make dev-backend`-ийг зогсооно; `make dev-packages-down` хоёуланг нь зогсооно. Хувийн image-д
`PACKAGE_REGISTRY_USER`/`PACKAGE_REGISTRY_TOKEN`, эсвэл нэг удаа `docker pull` — daemon-д байгаа digest-ийг
runner дахин татахгүй.

**Migration ба rollback:** rollback нь зөвхөн контейнерт хамаарна. Шинэ
хувилбарын ажиллуулсан migration буцаагдахгүй. Тиймээс багцын migration
өмнөх хувилбартайгаа нийцтэй байх ёстой (expand → contract).

## Апп тусгаарлалт (`apps.isolation`)

Багц ба mini app-ыг платформоос тусгаарлах дүрмүүд өмнө нь ажиллаж байсан багц,
mini app-ыг distribution шинэчлэх өдөр эвдэж болзошгүй тул нэг тохиргоогоор шилжилт
хийнэ: консолын `apps.isolation` (env fallback `APPS_ISOLATION`, runner-ийн
орчинд ч; консолын утга давуу). Анхдагч нь `enforce`: `warn` үед багцын HTML
платформын origin дээр хүний cookie-тэй ажилладаг тул багцын зохиогч бүр тухайн
хүний бүртгэлийг бүрэн эзэмшинэ. Хуучин багц, mini app эвдэрвэл distribution `warn`-ийг
санаатайгаар тавьж, анхааруулга алга болмогц буцаана.

| Дүрэм (`rule`) | `warn` | `enforce` (анхдагч) |
| --- | --- | --- |
| `package_container` — манифест `memory_mb`, `milli_cpu`-гүй | image-ийн `USER`, 512 MB, CPU хязгааргүй | uid 65532, `/tmp`-ээс өөр газар бичихгүй, 512 MB swap-гүй, 1 CPU |
| `package_public_path` — `package.public`-д зарлаагүй `/public/` зам | дамжина | 404 |
| `package_document` — өөрийн sandbox-гүй HTML/SVG/XML | толгойгүй | sandbox CSP |
| `miniapp_same_site` — `launch_url` суулгацын өөрийн site дээр ([Mini App](MINI_APPS.md)) | нээгдэнэ | 403, shell алдааны төлөв |

`warn` үед дүрэм бүр шалгагдаж, хэрэгжихгүй: зөрчил бүр
`app_isolation_violations_total{rule}`-д тоологдож, процесс бүрт апп, дүрэм бүрээр
нэг WARN лог (`rule`, `app_id`), консолын нүүрний «Тохиргооны анхааруулга»-д дүрэм,
апп id-тай мөр гарна. `package_container`-ийг API каталог sync хийхэд (суулгасан
багц бүр), runner deploy хийхэд логлоно. Хоёр горимд хоёуланд хэрэгжих зүйл:
суулгалтын шалгалт, замын шалгалт, `Service-Worker-Allowed` хасах, гарын үсэгтэй
каталогийн тулгалт, capability/`no-new-privileges`/read-only root.

Анхааруулгыг арилгах нь: image-ийг uid 65532-оор, зөвхөн `/tmp`-д бичдэг болгоод
`memory_mb`, `milli_cpu`-г зарлах; нийтийн хуудсаа `package.public`-д зарлах;
баримтаа sandbox-д ажилладаг болгоод өөрөө sandbox CSP өгөх; mini app-ыг тусдаа
домэйнд эсвэл `embed: "new_tab"` болгох. Консолын мөр тухайн API процесс эхэлснээс
хойш харсан зүйл тул засварын дараа API дахин асахад л алга болно.

**Төлөвлөгөө:** консол анхааруулгагүй болмогц оператор `enforce` болгоно. Дараагийн
release-үүдийн нэгд анхдагч `enforce` болно (changelog-д «Зан үйл өөрчлөгдсөн» гэж
урьдчилан зарлана).

## Итгэлцэл

Publisher CI-аас **submit** хийнэ (`cmd/publish-catalog`) → registry шалгана →
хүн **review / publish** хийнэ → registry каталогийг **гарын үсэг**-ээр баталгаажуулна
→ host `APPSTORE_PUBLIC_KEY`-ээр шалгаад digest-ээр татна. Image-ийг digest-ээр
бэхэлсэн тул каталогийн гарын үсэг image-ийн агуулгыг баталгаажуулна. Тусдаа
image signing (cosign) одоогоор шаардлагагүй; publisher-ийн өөрийн гарын үсэг
хэрэгтэй болсон үед нэмнэ.

## Хувилбар ба шинэчлэл

- `version` нь semver. Шинэ эсэхийг `catalog.IsNewerVersion` шийднэ.
- Host-ийн бодлого: patch/minor автоматаар, major-д операторын товч.
  Дараалал: татах → шинэ контейнер → migrate → `/healthz` → урсгал шилжүүлэх →
  хуучныг зогсоох. Алдаа гарвал хуучин хувилбар үлдэж, операторт мэдэгдэнэ (P2).

## Дараагийн үе шат

P2 host runtime · P3 registry-ийн image digest · P4 Гэрээ → багц ·
P5 e-Notary · P6 end-to-end.
Төлөвлөгөө: `appstore-package-builder/docs/PLAN.md`.
