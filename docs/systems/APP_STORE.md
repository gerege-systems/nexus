# App Store бүртгэл ба каталог

Суулгац ямар app санал болгохыг хаанаас мэддэг, App Store registry-тэй хэрхэн ярьдаг,
цөмийн шинэ хувилбарыг хэрхэн сонсдог тухай. Кодоос уншиж бичсэн (2026-11-19) —
зорилго биш, одоогийн байдал. Эх сурвалж:
[`backend/internal/platform/catalog`](../../backend/internal/platform/catalog/source.go),
[`backend/internal/platform/corerelease`](../../backend/internal/platform/corerelease/corerelease.go),
[`backend/cmd/publish-catalog`](../../backend/cmd/publish-catalog/main.go),
[`catalog/`](../../catalog/README.md).

[Баримтын төв](../README.md) · [App бичих](../MODULES.md) · [Distribution](../DISTRIBUTION.md) ·
[Багц](../PACKAGES.md) · [Ажиллагаа](../OPERATIONS.md)

---

## Гурван эх сурвалж

```
remote registry  → гарын үсэгтэй, ETag-тай татна, диск рүү cache хийнэ
disk cache       → энэ instance-ийн хамгийн сүүлд хүлээж авсан гарын үсэгтэй хариу
bundled file     → catalog/apps.json, release-тэй хамт ирдэг
```

Bundled файл нь self-hosted суулгацын үнэний эх сурвалж, бусад бүх суулгацын сүүлчийн
fallback. Тиймээс хэзээ ч уншихаа болихгүй: registry-г асаахад түүний **өмнө** хоёр эх
сурвалж нэмэгдэнэ, түүнийг орлохгүй. `APP_CATALOG_URL` хоосон бол эхний хоёр байхгүй,
багц зөвхөн файлтай байсан үеийнхтэй яг адил ажиллана (`config.go`).

`Provider.Load` ачаалах үед дарааллаар оролдоно:

1. **Registry** (`Remote()` үнэн бол) — `Refresh`. Амжилттай бол тэр.
2. **Disk cache** — гарын үсгийг **дахин** шалгана (дискэн дээр хоёр ачаалалтын хооронд
   хэвтсэн файл — түүнийг засаж чадах юм анхнаасаа бичиж ч чадна), replay-ийн доод
   хязгаартай тулгана, мөн энэ бинарийн `Verify`-д тулгана. Cache нь өмнөх build-ийн
   бичсэн, тэр үеэс хойш урагшилсан registry-ийн хариу байж болно: энэ build-ийн мэдэхгүй
   app нэрлэсэн cache-ээс cache-гүй нь дээр.
3. **Bundled file** — `LoadFile(APP_CATALOG_PATH)`. Энэ л унавал ачаалал унана.

Registry хүрэхгүй, удаан, худал хэлсэн эсвэл алга болсон — бүгд зөвхөн **анхааруулга**
(`slog.Warn`). Ачаалж чадахгүй instance хэнд ч үйлчлэхгүй, үүнд app-аа аль хэдийн
суулгасан, юу ч өөрчлөөгүй байгууллагууд ч орно.

`ListApps` нь хэзээ ч татахгүй, зөвхөн санах ойд байгаа хуулбарыг буцаана: өөр хэн нэгний
HTTP серверт гацаж болох унших зам — унших зам биш.

## Тохиргоо

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `APP_CATALOG_PATH` | сервер, `publish-catalog` | `catalog/apps.json` (`publish-catalog`-ийн анхдагч) | Bundled каталог; манифестууд хажуугийн `manifests/`-аас |
| `APP_CATALOG_URL` | `appcatalog.ConfigFromEnv` | хоосон = файлын горим | Registry-ийн үндсэн хаяг, төгсгөлийн `/` хасагдана |
| `APPSTORE_PUBLIC_KEY` | `appcatalog.ConfigFromEnv` | — | base64 Ed25519 нийтийн түлхүүр (32 байт). Байхгүй эсвэл буруу бол `APP_CATALOG_URL`-ийг хоосолж, файлын горимд үлдэнэ (`slog.Error`) |
| `APP_CATALOG_CHANNEL` | `appcatalog.ConfigFromEnv` | `stable` | Асуух нийтлэлийн суваг |
| `APP_CATALOG_TOKEN` | `appcatalog.ConfigFromEnv` | хоосон | Хувийн app олгогдсон суулгацын registry-д үзүүлэх токен |
| `CATALOG_CACHE_PATH` | `appcatalog.ConfigFromEnv` | `/var/lib/nexus/catalog.cache.json` | Сүүлийн хүлээж авсан гарын үсэгтэй баримт |
| `CATALOG_SYNC_INTERVAL` | `appcatalog.ConfigFromEnv` | `1h` | Go duration. Задлагдахгүй бол анхдагч; `1m`-ээс бага бол `1m` |

Энд гарах **ямар ч алдаа** (задлагдахгүй түлхүүр, утгагүй интервал) instance-ийг
эхлүүлэхээс татгалзуулахгүй — анхааруулгатайгаар файлын горимд үлдээнэ. Registry бол
шинэчлэлийн нэмэлт эх сурвалж, суулгасан app-уудад үйлчлэх чадварын үндэс биш.

Интервал нь мөн платформын тохиргоо `catalog.sync_interval` (`platform/settings`,
`KindDuration`, анхдагч `1h`, env `CATALOG_SYNC_INTERVAL`) хэлбэрээр бүртгэлтэй.

Нэг цагийн анхдагч зориуд тайван: каталогийн өөрчлөлт бол нийтлэгчийн үйлдэл, instance
бүр илүү ойр ойрхон асуух нь юу ч авчрахгүй. Минутаас доош — registry рүү чиглэсэн ачааллын
генератор.

## Registry-тэй харилцах

```
GET {APP_CATALOG_URL}/catalog?platform=<config.PlatformVersion>&channel=<channel>
Accept: application/json
Authorization: Bearer <APP_CATALOG_TOKEN>     # тавьсан бол
If-None-Match: <өмнөх ETag>                    # байвал
```

- `304` — өөрчлөлтгүй, хамгийн түгээмэл хариу. ETag-ийг хадгалдаг шалтгаан: юу ч
  өөрчлөөгүй sync өгөгдлийн санг хөдөлгөх, байгууллага бүрийн app-gate cache-ийг унагах
  ёсгүй.
- `200` — бие 8 MiB-ээс (`maxCatalogBytes`) хэтэрвэл татгалзана; бүх каталог арван
  хэдэн KB.
- Бусад код — `StatusError` («registry answered …»); кодыг админд харуулахад аюулгүй.
- Нэг оролдлогын timeout 15 секунд; ачаалал эхнийхийг хүлээнэ.
- `platform` ба `channel`-ийн утгаас `&`, `?`, `#`, зай хасагдана (`urlValue`) —
  тохиргооны утга query-ийн хэлбэрийг өөрчлөх ёсгүй.

**Токен яагаад.** Гарын үсэг баримтыг хэн бичсэнийг хэлдэг, хэн унших ёстойг хэлдэггүй.
Хувийн app олгогдсон суулгац токен үзүүлж, registry тэр суулгацын эрхтэй каталогийг
буцаана. Шүүлт **registry тал** хийгдэнэ: бүх хувийн app-ийг жагсаагаад уншигч бүрт шүүлгэх
баримт тэдний нэрийг аль хэдийн бүгдэд задруулсан байх байсан. Хоосон токен нь ердийн
тохиолдол, доройтол биш. Токен лог, cache файлд хэзээ ч бичигдэхгүй.

## Гарын үсэг ба хуучирсан каталогийн хамгаалалт

Registry-ийн хариу (`verify.go`):

```json
{ "generated_at": "<RFC 3339>", "key_id": "…", "apps": [ … ], "signature": "<base64>" }
```

Гарын үсэг зурагдах мессеж: `generated_at` + `"\n"` + `apps` массив **байтаар нь**. `apps`
нь `json.RawMessage` хэлбэрээр хадгалагдана — задлаад дахин кодлох нь энэ програмын
талбарын дараалал, тоо, escape-ийг нийтлэгчийнхтэй яг давтана гэж итгэх болно. Гарын үсэг
таарахгүй бол баримтаас **юу ч**, нэг талбар ч платформд хүрэхгүй.

Шалгалтын дараа: хуучин нэрсийг шинэ рүү буулгах (`alias.go`, DEPRECATED), bundled
файлыг дээр нь давхарлах (`overBundled`), `catalog.ValidateCatalog`, тэгээд `Verify` —
энэ бинарт хөрвүүлэгдсэн app-уудтай тулгах. Унасан нэр дэвшигч хаягдаж дараагийн эх
сурвалж оролдогдоно: муу publish instance-ийн **шинэчлэлийг** л алдагдуулна, store-ийг
биш.

**Bundled давхарлалт.** Энэ release тээж буй app бүрийг өөрийнх нь файл дүрсэлнэ;
registry зөвхөн энэ бинарийн тээдэггүй app-уудыг (гадаад app, бусад distribution-ий
app — store-д «энд ажиллахгүй» гэж харагдана) нэмнэ. Нэг registry бүх distribution-д
үйлчилдэг, хоёр distribution нэг app-ийг өөр хувилбараар хөрвүүлдэг; бүтнээр нь авбал
нэгээс бусад нь `Verify`-д унаж бүх гадаад app-аа алдах байсан. Хөрвүүлэгдсэн app-ийг
каталог биш, шинэ бинарь л шинэчилнэ. Bundled slug-ийг өөр id-аар давтсан registry бичлэг
хаягдана.

**Replay хамгаалалт.** `generated_at` гарын үсэг дотор байгаа нь барьж авсан хуучин
каталогийг одоогийнх мэт дахин тоглуулахаас хамгаална. `Provider` хүлээж авсан хамгийн
том `generated_at`-ийг (`newest`) барина; түүнээс **хуучин** баримт `ErrStaleCatalog`-оор
татгалзагдана (тэнцүүг хүлээнэ — restart ETag-ийг мартсан үед registry яг тэр баримтыг
дахин илгээдэг). Татгалзсан үед ETag ахихгүй, дараагийн sync дахин асууна. Доод хязгаар
restart-ийг давна: эхний татахаас өмнө disk cache-ийн `generated_at`-аас үрждэг
(`seedFloorFromCache`, зөвхөн гарын үсгийг шалгана). Cache-ийг хуучин гарын үсэгтэй
баримтаар сольсон ч `loadCache` мөн татгалзана (`stale_cache_test.go`, `replay_test.go`).

**Cache бичих.** Зөвхөн хүлээж авсны **дараа**, `.tmp` руу бичээд rename (`0600`).
Хагас бичигдсэн cache нь registry аль хэдийн унасан, өөрөөр хэлбэл түүний цорын ганц
ажилтай мөчид бүтэлгүйтэх fallback. Бичиж чадахгүй бол анхааруулга: restart bundled
файл руу буцна.

## Локал App Store

Дээрх аргаар ирсэн каталог бол **глобал** жагсаалт: registry-ийн бүх суулгацад үйлчилдэг апп бүр. Энэ суулгацын
дэлгүүрүүд (байгууллагын, хувийн, консолын) зөвхөн **локал** аппуудыг санал болгоно (migration 00173,
[`local.go`](../../backend/internal/platform/catalog/local.go)):

- `registry.local_apps` — операторын глобал каталогоос нэмсэн апп, `kind` = `console` | `organisation` (манифестын
  surface-ээс: зөвхөн консолынх бол `console`, workspace эсвэл person surface-тэй бол `organisation`);
- мөргүйгээр локал — энэ binary-д компайлдсан модуль, түгээлтийн default аппууд.

Консол `/cp/apps`-ын «Глобал» табаас хайж нэмнэ, «Локал»-аас хасна (`/api/platform/v1/catalog/global`,
`/catalog/local`; `settings.write`, аудит `catalog.local_add` / `catalog.local_remove`). Локал биш аппыг суулгах,
идэвхжүүлэхийг installer «апп олдсонгүй» гэж татгалзана; хассан аппын суулгац, өгөгдөл, цэс, шинэчлэл хэвээр.

**Хэн ашиглах вэ (audience).** Апп бүр анхдагчаар бүгдэд нээлттэй; оператор зөвхөн жагсаасан байгууллага, хүнд
нээж болно (`registry.app_audience`, migration 00174; `GET|PUT /api/platform/v1/catalog/audience/{id}`). Ажлын тал
үүнийг апп санал болгох, суулгах, нээх, цэсэнд зурах бүх газар шалгана (`workspace/appinstall/audience.go`). Цөмийн
аппыг (`registry.core_apps`) хязгаарлахгүй.

Консол каталогийг гараар шинэчилж болно (`POST /catalog/sync`, `settings.write`); багц аппын төлөвийг
`/catalog/packages`-оос харж, HELD major шинэчлэлийг зөвшөөрөх (`…/approve`), унасныг дахин оролдуулна
(`…/retry`) — [Багц](../PACKAGES.md).

## Каталогийн файлууд

| Зам | Юу вэ |
| --- | --- |
| [`catalog/apps.json`](../../catalog/apps.json) | Энэ бинарийн санал болгох app-ууд. Одоо `[]` — app бүр distribution-ий каталогоос ирнэ |
| `catalog/manifests/<slug>.json` | App-ийн манифест (`id`, `type`, `version`, `platform`, `dependencies`, `permissions`, `menus`, гадаад app-д `external`) |
| `catalog/chronicle/<slug>.json` | `{app_id, retired?, entries: [{version, released_at, kind, summary{mn,en}, details?, authors?, refs?}]}` — ачаалахад манифестын `release_notes` болно |

`LoadFile` манифест бүрийг `config.PlatformVersion`-той тулгана; манифест ачаалагдахгүй
бол эхлэлийн алдаа. Өмнө нь чимээгүй хоосон stub-аар солигддог байсан — гурван манифест
үнэндээ эвдэрхий байсан ч хэн ч анзаараагүй. Distribution өөрийн `apps.json`-ийг образ
барихдаа цөмийнхтэй нийлүүлнэ — [Distribution](../DISTRIBUTION.md),
[catalog/README.md](../../catalog/README.md).

## Нийтлэх урсгал

```
v* tag → .github/workflows/publish-catalog.yml → cmd/publish-catalog
       → POST {registry}/api/v1/ci/apps/<slug>/versions  {"channel", "manifest"}
       → registry: in_review → хүн developer.gerege.mn/review-д publish хийнэ
       → instance-ууд дараагийн sync дээрээ авна
```

`publish-catalog` нь **submit** хийнэ, publish биш: өөрийн илгээснийг өөрөө нийтэлж
чаддаг pipeline бол хэн ч уншдаггүй review дараалал. Каталогийг серверийн яг тэр
`appcatalog.LoadFile`-аар уншдаг тул илгээх манифест нь instance-ийн хүлээж авах
манифест.

| Флаг / хувьсагч | Анхдагч | Тайлбар |
| --- | --- | --- |
| `-registry` / `APP_CATALOG_REGISTRY` | `https://appstore.gerege.mn` | Registry |
| `-token` / `APPSTORE_PUBLISH_TOKEN` | — | Зөвхөн submit хийх токен; `-dry-run`-аас бусад үед заавал |
| `-catalog` / `APP_CATALOG_PATH` | `catalog/apps.json` | |
| `-channel` | `stable` | `stable` эсвэл `beta` |
| `-only` | бүгд | Таслалаар slug |
| `-dry-run`, `-timeout` | `false`, `30s` | |

`publisher` нь `gerege` биш app-ыг алгасна (бусдын ажлыг өөрийн нэрээр илгээхгүй).
`201` — илгээсэн, `200` — тэр хувилбар аль хэдийн бий (дахин ажиллуулах нь алдаа биш),
бусад — алдаа. Нэг ч манифест хүрээгүй бол non-zero гарна: юу ч нийтлээгүй ногоон
pipeline бол энэ командын урьдчилан сэргийлэх гэсэн алдаа өөрөө.

## Цөмийн release-ийн мэдэгдэл

`backend/vX.Y.Z` tag бүрийг `release.yml` (гараар бол `record-core-release.yml`)
registry-д бүртгэнэ: `POST {APP_CATALOG_REGISTRY}/api/v1/ci/core/releases`,
`APPSTORE_PUBLISH_TOKEN`, payload нь `scripts/core-release-payload.sh`. Энэ хоёр
workflow-ийн registry-ийн анхдагч `https://appstore.gerege.mn`.

Instance тал (`corerelease.Watcher`): `{APP_CATALOG_URL}/core`-ийг ETag-тай, 15 секундийн
timeout-тэй, 1 MiB хүртэл уншиж, каталогийн адил хэлбэрийн гарын үсгийг
(`generated_at` + `"\n"` + `releases` байт) `APPSTORE_PUBLIC_KEY`-ээр шалгана. Strict
semver биш бичлэг хаягдана, шинээс хуучин руу эрэмбэлнэ. `Newer(config.PlatformVersion)`
нь ажиллаж буйгаас дээрх хувилбаруудыг `/health` ба консолын шинэчлэлийн дэлгэцэд
(`console/releases`, `GET /api/platform/v1/updates`-ийн `newer`, `registry_checked_at`) өгнө.

Энд юу ч шинэчлэлийг **хэрэгжүүлэхгүй**: distribution шинэ цөмийг PR ба deploy-оор
авна. `APP_CATALOG_URL` эсвэл түлхүүр байхгүй бол watcher юу ч хийхгүй; хүрэхгүй эсвэл
шалгагдахгүй хариу сүүлийн сайн жагсаалтыг үлдээнэ. Core-sync PR-ийг уншиж, merge
хийлгэх (`CORE_SYNC_PROVIDER`, `CORE_SYNC_REPOSITORY`, `GITHUB_SYNC_TOKEN`,
`CORE_SYNC_WORKFLOW`, `CORE_SNAPSHOT_FILE`, GitLab-ийн `CORE_SYNC_GITLAB_*`,
`CORE_SYNC_TRIGGER_TOKEN`) ба гараар deploy (`GITHUB_DEPLOY_TOKEN`,
`GITHUB_REPOSITORY`, `GITHUB_DEPLOY_WORKFLOW` — анхдагч `deploy-dev.yml`) нь
[Ажиллагаа](../OPERATIONS.md)-д дэлгэрэнгүй. Хоёулаа env-ийг хүсэлт бүрд уншина; дутуу
бол дэлгэц аль нэр дутуу байгааг хэлнэ, GitHub/GitLab руу юу ч асуухгүй.

## Унасан эсвэл тохируулаагүй үед

| Нөхцөл | Үр дүн |
| --- | --- |
| `APP_CATALOG_URL` хоосон | Файлын горим — self-hosted-ийн ердийн байдал |
| URL байгаа, `APPSTORE_PUBLIC_KEY` алга/буруу | `slog.Error`, файлын горим. Гарын үсэггүй каталог хэзээ ч хүлээж авагдахгүй |
| Ачаалах үед registry хүрэхгүй | Анхааруулга → disk cache → bundled файл |
| Ажиллаж байхад registry хүрэхгүй | Одоогийн каталог хэвээр |
| Гарын үсэг таарахгүй / хуучин `generated_at` | Хаягдана, одоогийнх хэвээр, ETag ахихгүй |
| Cache энэ build-тэй таарахгүй | Анхааруулга, bundled файл |
| Bundled файл эвдэрхий | Эхлэлийн алдаа — instance асахгүй |
| Core watcher тохиргоогүй/унасан | `newer` хоосон, `registry_checked_at` байхгүй |
