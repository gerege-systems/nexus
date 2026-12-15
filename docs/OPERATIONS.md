# Ажиллагаа

Байршуулалт ба платформын ажиллагааны дүрмүүд. `.github/workflows/deploy-dev.yml`
ба ажиллаж байгаа суулгацаас уншиж бичигдсэн.

[Баримтын төв](README.md) · [Архитектур](ARCHITECTURE.md) ·
[Гарын авлага](RUNBOOKS.md)

---

## Хаалттай хэрэглэгчийн бүртгэл

Gerege Nexus нь Gerege Eco System-ийн хаалттай суурь платформ.
`platform.access_mode=private` тохиргоо `registry.platform_settings` хүснэгтэд
хадгалагдана. Энэ нь `.env` хувьсагч биш бөгөөд deploy хийхэд хэвээр үлдэнэ.
`GET /api/v1/auth/sso/config` хариуны `access_mode` нь `private` байх ёстой.

e-ID нь хүнийг таньж баталгаажуулна. Нэвтрэх эрхгүй хэрэглэгчид байгууллагын
админ урилга эсвэл урьдчилсан бүртгэлээр эрх олгоно. Нэг хүнийг нэвтрүүлэхийн
тул платформыг `public` горимд шилжүүлэхгүй. Операторын консолын эрх болон
TOTP тохиргоо тусдаа хэвээр байна.

## Үйлчилгээний хаягууд

| Нэр | Юу | Ард нь |
| --- | --- | --- |
| `nexus.gerege.net` | Платформ өөрөө — frontend ба `/api/v1/*` | Next.js + Go |
| `admin.nexus.gerege.net` | Операторын консол — `/api/platform/v1/*` | Мөн тэр хоёр |
| `docs.nexus.gerege.net` | Энэ суулгацын баримт, нэвтрэлтгүй | Frontend-ийн docs app (`DOCS_HOST`) — [Баримт бичиг](systems/DOCS_APP.md) |

Хоёр урсгал өөр origin дээр байгаа нь гоо зүйн биш: cookie нь hostname-аар
хязгаарлагддаг тул тусдаа нэр нь тусдаа ambient authority гэсэн үг.

Платформын нүүр хуудас эдгээрийг карт болгож харуулна. Хаягууд нь кодод биш,
суулгацын орчинд (`SERVICE_URL_ADMIN`, `_DWH`, `_BACKUPS`, `_MONITOR`,
`_DOCS`, `_DEVELOPER`, `_MCP`, мөн үндэсний `_EID`): `admin.nexus.gerege.net` бол энэ суулгацынх,
өөр хэн ч биш. Тохируулаагүй үйлчилгээ зурагдахгүй, нэг ч тохируулаагүй бол
хэсэг бүхэлдээ зурагдахгүй.

Консолын хаалга нь мөн платформын landing дизайнтай: нэвтрэх маягт нь hero
дотор, доор нь эрхийн загвар ба impersonation-ий нөхцөлүүд. Session-гүй ирсэн
хүн ард нь юу байгааг мэдэлгүй үлдэх ёсгүй — тэр хаяг юу болохыг хэлэх нь
нууц задруулах биш, нэвтрэх шалгалт нь ард нь хэвээр байна.

## Байршуулалт

Release хийх, deploy-ийн хугацаа, унавал юу хийх дүрэм: [DEVELOPMENT.md — Release ба deploy](../DEVELOPMENT.md#release-ба-deploy).

Цорын ганц суулгац: `https://nexus.gerege.net` (консол `admin.nexus.gerege.net`),
өөрийн (self-hosted) дэд бүтэц дээр. `nexus.gerege.mn` 2026-10-25-нд хаагдсан.

- `main` руу push хийхэд CI ажиллана. Image-уудыг CI (`ci.yml`, `images` ажил)
  тестүүдтэй зэрэг НЭГ удаа барьж, GHCR руу commit-ийн SHA-гаар түлхэнэ.
- CI ногоон болмогц [`deploy-dev.yml`](../.github/workflows/deploy-dev.yml)
  self-hosted runner (`[self-hosted, core-dev]`) дээр яг тэр SHA-ийн `migrate`, `backend`, `frontend`
  image-уудыг app host дээр татаж, `docker compose up -d --remove-orphans`-ээр гаргаад `/health` ба нүүр хуудсыг (3 мин),
  дараа нь `https://nexus.gerege.net`-ийг шалгана. Эрүүл болохгүй бол өмнөх
  хувилбарыг өөрөө буцааж асаана ([доор](#rollout-эрүүл-болохгүй-бол-автомат-буцаалт)).
  Өөр SHA-г гаргах бол `gh workflow run deploy-dev.yml -f tag=<SHA>`.
- Deploy (ба [e-ID smoke](RUNBOOKS.md#e-id-sign-in-smoke)) зөвхөн репогийн `NEXUS_LIVE` хувьсагч
  (Settings → Secrets and variables → Actions → Variables) `true` үед ажиллана; бусад үед job
  алгасагдана, юу ч гарахгүй.
- Хаашаа гаргах нь репод биш, GitHub-ийн `production` орчны хувьсагчид (Settings → Environments →
  production): `DEPLOY_SSH_HOST` (app host), `DEPLOY_SSH_USER` (deploy хэрэглэгч),
  `DEPLOY_STACK_DIR` (compose stack-ийн хавтас, `/opt/<stack>` хэлбэрийн үнэмлэхүй зам). Аль нэг нь
  хоосон, эсвэл энгийн нэр/зам биш бол deploy эхний алхам дээрээ нэрийг нь хэлж зогсоно — юу ч
  гарахгүй. Хостын нэр, хаяг, хэрэглэгч, замыг баримт, кодод бүү бич.
- Compose файл, нууцууд (`.env`) ба нөөцлөлт энэ репод биш:
  [proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net) (`stack/nexus`).
  Тохиргоог тэндээс өөрчилнө.

**Хувилбар нь image дотор ldflags-аар шатаагдана.** Тэгэхгүй бол суулгац
бүр өөрийн хувилбарыг мэдэхгүй болно — каталог `"platform": ">=1.1.0"`
шаардахад хариулах зүйлгүй.

### Deploy-ийн runner-ийг хэн ашиглаж болох

Deploy-ийн self-hosted runner app host руу өөрийн түлхүүрээр нэвтэрдэг: түлхүүр нь GitHub-ийн secret
биш, runner дээр байдаг. Тиймээс хамгаалах зүйл нь «тэр runner дээр хэний job буух вэ». Дүрэм:
**зөвхөн `deploy-dev.yml`-ийн rollout job, зөвхөн `main`-аас.**

Репо дотор (файлаар илэрхийлж болох хэсэг):

- Runner-ийн шошгыг ганц [`deploy-dev.yml`](../.github/workflows/deploy-dev.yml) нэрлэнэ. Өөр workflow
  нэрлэвэл `ci.yml`-ийн Lint job PR-ийг унагана («Only the rollout asks for the app host's runner»).
- Rollout job `pull_request` / `pull_request_target`-ээр эхэлдэггүй; зөвхөн `main` руу түлхсэн CI
  амжилттай дууссаны дараа, эсвэл гараар эхэлнэ (fork-ийн PR-ийн CI нь push биш тул тооцогдохгүй).
- Job `production` орчныг нэрлэдэг. Орчны дүрмийг GitHub job-ыг runner-т өгөхөөс **өмнө** шалгадаг тул
  түлхүүр хэрэглэх алхам бүрийн өмнө байна.

Тохиргоонд (репо/байгууллагын админ). Салбар дээрх workflow PR-гүйгээр ажилладаг тул доорхыг файл
орлож чадахгүй:

1. Runner нь анхдагч бүлэгт биш, тусдаа runner group-д; бүлэг зөвхөн энэ репод нээлттэй
   (Organization → Settings → Actions → Runner groups → Repository access: Selected repositories).
   «Workflow access: Selected workflows» сонголт байвал зөвхөн
   `<org>/<repo>/.github/workflows/deploy-dev.yml@main`.
2. `production` орчны Deployment branches and tags = Selected → зөвхөн `main` (2026-11-12-нд ийм
   байсан). Өөр салбараас гараар эхлүүлсэн rollout татгалзагдана.
3. Runner group-ийг workflow-оор хязгаарлах сонголт төлөвлөгөөнд байхгүй бол түлхүүрийг runner дээр
   биш, `production` орчны secret болгож хадгална (`deploy-dev.yml`-ийн өөрчлөлттэй хамт) — тэгвэл
   түлхүүрийг зөвхөн 2-ын дүрмийг давсан job авна.

### Rollout эрүүл болохгүй бол: автомат буцаалт

`deploy-dev.yml`-ийн «Roll out» алхам нэг SSH session дотор:

1. `.env`-ийг шинэ tag-аар дарж бичихээсээ **өмнө** тэнд байсан `IMAGE_TAG`-ийг (одоо ажиллаж буй
   хувилбар) уншиж хадгална.
2. `IMAGE_TAG`-ийг шинэ SHA болгож `docker compose up -d`, дараа нь `/health` ба нүүр хуудсыг
   180 секунд (`HEALTH_WINDOW`) хүлээнэ. Эрүүл болмогц хуучин dangling image-ийг цэвэрлээд дуусна.
3. Эрүүл болохгүй, эсвэл `up` өөрөө унавал (migrate алдаатай гарсан, хамаарал unhealthy) —
   контейнерүүдийг дахин үүсгэхээс өмнө `docker compose ps` ба backend, migrate, frontend-ийн
   сүүлийн 80 мөр логийг хэвлэнэ (`.env`, `docker compose config` хэзээ ч хэвлэгдэхгүй).
4. `.env`-д өмнөх tag-ийг буцааж бичээд `docker compose up -d`, 120 секунд
   (`ROLLBACK_HEALTH_WINDOW`) хүлээнэ; энэ нь ч эрүүл болохгүй бол дахин `ps` ба лог.
5. Job **ямар ч тохиолдолд унана** — merge улаан харагдана. Run-ийн хураангуй (Summary) аль tag
   сэргээгдсэн, тэр нь эрүүл эсэхийг нэг мөрөөр хэлнэ.

Буцаахгүй тохиолдлууд — логт шалтгаанаа хэлээд өмнөх шигээ унана, `.env`-д шинэ tag үлдэнэ:
`.env`-д өмнө нь `IMAGE_TAG` байгаагүй (анхны deploy), тэр нь энгийн image tag биш, эсвэл шинэ
tag-тай ижил. `https://nexus.gerege.net`-ийн нийтийн шалгалт (дараагийн алхам) унавал буцаахгүй:
host дотор эрүүл тул асуудал reverse proxy, DNS талд байх магадлалтай. Job-ийн хугацааны хязгаар
20 минут: хоёр `up` ба хоёр цонх багтана.

**Буцаалт зөвхөн image-ийг буцаана, схемийг биш.** Шинэ image-ийн `migrate` хэрэгжүүлсэн миграц
хэрэгжсэн хэвээр үлдэж, сэргээсэн хуучин binary шинэ схем дээр ажиллана. Автомат буцаалт бүхэлдээ
доорх дүрэм дээр тулгуурладаг: **өмнөх хувилбарын binary-г эвдэх миграцыг merge хийхгүй** — тийм
миграцтай image эрүүл болохгүй бол буцаасан хувилбар ч эрүүл болохгүй, сайт унасан хэвээр үлдэнэ.

Сэргээсэн image-ийг `ghcr-retention.yml` устгахгүй: тэр deploy-ийн run-уудыг шинээс нь хойш
явж, унасан run бүрийн tag-ийг хамгаалсаар хамгийн сүүлийн амжилттай run-ийг (өмнөх tag) хүртэл
орно. Host дээр өмнөх tag-ийн image байх ёстой (deploy зөвхөн dangling image цэвэрлэдэг); хэн нэгэн
гараар устгасан бол буцаалтын `up` түүнийг нэвтрэлтгүй татах гэж оролдоод унана.

### Миграцын дүрэм: нэг хувилбарын турш хойш нийцтэй

Migrate-ийн дараа шинэ backend бэлэн болох хүртэл **хуучин binary шинэ схем
дээр ажиллана**, буцаахад ч мөн адил — эрүүл болоогүй rollout-ийг deploy өөрөө буцаадаг
([автомат буцаалт](#rollout-эрүүл-болохгүй-бол-автомат-буцаалт)) ба схемийг буцаадаггүй. Өмнөх
хувилбарын binary-г эвдэх миграц merge хийгдэхгүй. Тиймээс миграц бүр expand/contract хэлбэртэй:

- **Expand** (энэ хувилбар): багана/хүснэгт нэмэх, nullable эсвэл default-той;
  хуучин код түүнийг мэдэхгүй ч эвдрэхгүй.
- **Contract** (дараагийн хувилбар): хуучин код ашиглахаа больсны ДАРАА л
  устгах, нэрлэх, NOT NULL болгох.

Жишээ — `users.name`-ийг `display_name` болгох:

```sql
-- 00091 (хувилбар N): нэмэх, хуулах. N-1 нь `name`-ийг уншсаар.
ALTER TABLE users ADD COLUMN display_name VARCHAR(200);
UPDATE users SET display_name = name WHERE display_name IS NULL;
-- Код N: хоёуланд нь бичиж, display_name-ийг уншина.

-- 00095 (хувилбар N+1): N нь `name`-ийг уншихаа больсон тул одоо л хасна.
ALTER TABLE users DROP COLUMN name;
```

Шууд `RENAME COLUMN` эсвэл `DROP` нь хуучин backend-ыг солигдох хүртэл 500
болгоно. API нь эхлэхдээ өөрийн миграцын хамгийн сүүлийн хувилбарыг
өгөгдлийн сангийнхтай харьцуулж, **схем хоцорсон** бол `/ready` 503 буцаана
(урагшилсан бол үгүй — хуучин хувилбар бэлэн хэвээр байх ёстой).
Харьцуулалт нь зөвхөн **цөмийн** миграц (`db/migrations`, өөр байрлалтай бол
`CORE_MIGRATIONS_DIR`) ба `public.goose_db_version`-ийг хардаг. `MIGRATIONS_DIR` /
`MIGRATIONS_TABLE` нь зөвхөн `cmd/migrate`-ийнх (distribution-ий өөрийн миграц) —
API-д өгсөн ч энэ шалгалтад нөлөөлөхгүй.
API-ийн нэвтрэх роль (`API_DATABASE_URL`) `public.goose_db_version`-ийг унших
эрхгүй (42501) бол шалгалт өөрөө унтарч, логт нэг удаа
`schema version check is off` гэж WARN бичнэ; `/ready` үүнээс болж 503 болохгүй.
Шалгалтыг буцааж асаах бол тэр рольд `SELECT` эрх өг.

Tenant isolation-ий нөхцөл: `/ready` ба бусад route нь dbguard-ийн probe
**дуусах** хүртэл 503. Бодлого/роль огт суугаагүй өгөгдлийн сан (probe амжилттай,
guard асаагүй) нь хэвийн төлөв тул үйлчилнэ; зөвхөн probe унасаар/хүлээгдэж
байвал хаалттай үлдэнэ.

App-ийн миграц (API эхлэхэд `appinstall`) нь pool-оос биш тусдаа холболтоор
`statement_timeout=0`, `lock_timeout=10s`-тэй ажиллана: удаан `CREATE INDEX`
тасрахгүй, харин хуучин ба шинэ API давхцах үед түгжээ 10 секундээс удаан хүлээвэл
унаж (уншигчдыг түгжээний дараалалд удаан барихгүйн тулд), дараагийн
эхлэлт/суулгалтаар дахин оролдоно. Байгууллага устгах sweep ба өдрийн metering
нь өөрийн транзакцад `SET LOCAL statement_timeout = '5min'` тавина.

API-ийн хүсэлтийн pool (`backend/internal/server/pool.go`): `DB_MAX_CONNS` (анхдагч 25, 1–200),
`DB_MIN_CONNS` (5), `DB_STATEMENT_TIMEOUT` (`15s`), `DB_IDLE_IN_TX_TIMEOUT` (`30s`; Go duration,
`0` = унтраах), `lock_timeout` тогтмол 10 секунд. Холболтыг бүтэн ажлын турш барьдаг арын ажлууд
(module job-ийн түгжээ, каталогийн автомат шинэчлэлт) тусдаа жижиг pool-оос авна:
`DB_JOB_MAX_CONNS` (анхдагч 5). Буруу утгатай бол API асахгүй.

**Миграц унавал.** `goose` миграц бүрийг өөрийн транзакцад ажиллуулдаг тул
унасан файл өөрөө буцна, харин түүнээс өмнөх энэ deploy-ийн файлууд
хэрэгжсэн хэвээр. **Ажиллаж буй өгөгдлийн сан руу автоматаар `pg_restore`
хийхгүй.**

## Ажиглалт

Ажиглалтын стек (Prometheus, Loki, Grafana, Alertmanager) хаагдсан
nexus.gerege.mn-тэй хамт энэ репоос хасагдсан. Платформ өөрөө доорх
хэмжүүрийг гаргасаар байна.

### Хэмжүүр

Хэмжүүр бүр `client_golang`-ийн default registry-д бүртгэгдэж, API-ийн `/metrics` дээр
(нэвтрэлтгүй) гарна; нэрс нь OpenTelemetry-ийн
Prometheus exporter өгдөг байсантай ижил (`telemetry/metrics_test.go` бэхэлнэ). HTTP-ийнх нь
semantic convention-ыг дагана:

```
http_server_request_duration_seconds{http_request_method,http_route,http_response_status_code}
```

Хүсэлтийн тоо нь тусдаа counter биш — тэр гистограммын `_count` цуврал. Клиент хариуг
хүлээлгүй салсан хүсэлт 5xx биш, `499`-өөр бичигдэнэ.

Ханалт: `pgxpool_acquired_conns`, `_idle_conns`, `_total_conns`, `_max_conns`,
`pgxpool_empty_acquire_total`, `pgxpool_canceled_acquire_total`,
`pgxpool_acquire_duration_seconds_total` (хүсэлтийн pool), `resilience_in_flight_requests`
(load shedder, тааз 1000 — `/health`, `/ready`-д хамаарахгүй), мөн `go_*`, `process_*`.

`http.request.method` нь **хаалттай олонлог**. Танихгүй үйл үг
`_OTHER` болж нугалагдана: `PROPFIND` гэж дуудсан сканнер time series
үүсгэх ёсгүй.

Гадаад систем бүр нэг histogram-аар хэмжигдэнэ —
`external_request_duration_seconds{system,operation,status}` — системийн нэр
нь мөн адил хаалттай олонлог (`eid`, `esign`, `gemini`, `emailverify`, `gerege_api`,
`registry`, `apns`, `fcm`, `wns`), танихгүй нь `other`.

Платформын үечилсэн ажил (session цэвэрлэгээ, гарын үсгийн stamp-ийн давталт,
байгууллага устгах sweep, тохиргооны refresh гэх мэт — `async.Every`-ээр
эхэлсэн бүхэн) нэрээрээ хоёр хэмжүүр гаргана:

```
periodic_job_runs_total{job,result}
periodic_job_last_success_timestamp_seconds{job}
```

`result` нь `ok`, `error`, `panic`. Нэг удаагийн ажиллагаа panic хийвэл stack-тай
нь лог болж, тоологдоод, ажил дараагийн ээлжиндээ дахин ажиллана — өмнө нь нэг
panic тэр ажлыг процесс дахин асах хүртэл чимээгүй зогсоодог байв. Зогссон ажлыг
`time() - periodic_job_last_success_timestamp_seconds` өсөж буйгаар олно; утга нь
процесс асснаас хойш нэг ч удаа амжилттай ажиллаагүй бол `0`. Алдаагаа өөрөө лог
бичээд буцаадаггүй ажлууд (sweep-үүдийн ихэнх) `error`-оор тоологдохгүй —
тэдгээрт `ok` нь «panic-гүй дууссан» гэсэн үг. Апп-ын зарласан ажлууд
(`nexus.JobRunner`) тусдаа: `module_job_runs_total`.

### Exemplar

Trace асаалттай үед гистограммын сэмпл бүр `trace_id` авч явна. Латенси
графикийн удаан цэг дээр дарахад Grafana тэр яг тэр хүсэлтийн trace-ыг
нээнэ — «аль хүсэлт удаан байсан бэ» гэдгийг таамаглах хэрэггүй.

`/metrics` нь OpenMetrics хэлбэрээр үйлчилдэг байх ёстой, эс бөгөөс exemplar
дамжихгүй.

## Нөөцлөлт

nexus.gerege.net-ийн нөөцлөлт энэ репод биш —
[proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net) (`stack/nexus`).

## Олон байгууллагыг нэг дор нээх

Консолын маягт нэгийг нээдэг. Суулгац эхлэх өдөр — зохицуулагч хоёр зуун
лицензтэй компанийг, яам харьяа агентлагуудаа оруулах — тэр нь ажлын урсгал
биш, хэн ч зарцуулахгүй үдэш болно. Setup wizard ч тусалдаггүй: тэр нь
эхний байгууллагыг л нээдэг.

```
POST /api/platform/v1/tenants/bulk
{"organisations":[{"registration_number":"…","admin_email":"…","reason":"…"}, …]}
```

Мөр бүр зөвхөн регистрийн дугаартай: нэр, хуулийн нэр, slug (= регистр) Gerege API
Gateway-ийн бүртгэлээс ирнэ (`gerege.api_key`). Бүртгэлд байхгүй дугаар нь тэр мөрийн
`failed`.

Гурван шинж чанар, ач холбогдлын дарааллаар:

* **Гүйлгээ БИШ.** 137 дахь мөр унасан нь өмнөх 136 байгууллагыг устгах ёсгүй.
  Мөр бүр өөрийн аудитын бичлэгтэй, өөрийн үйлдэл — оператор маягтыг 200 удаа
  илгээсэнтэй яг адил.
* **Мөр бүр тайлагнана.** Хариу нь тоо ч биш, эхний алдаа ч биш, үр дүнгийн
  жагсаалт. 200 мөр илгээсэн хүн алийг нь буугаагүйг, яагаад гэдгийг мэдэх
  ёстой.
* **Дахин илгээх нь аюулгүй.** Аль хэдийн нээгдсэн регистр (slug) нь `exists`, алдаа биш. Файл
  засагдаад дахин илгээгддэг; хоёр дахь ажиллуулалт нь шинэ хоёр мөрийг
  нуусан алдааны хана байвал гурав дахь удаа хэн ч илгээхгүй.

Нэг хүсэлтэд дээд тал нь 200 байгууллага. Энэ нь гүйцэтгэлийн хязгаар биш,
дэлбэрэлтийн радиус: дуудагч талын давталтын алдаа нь татгалзсан хүсэлт байх
ёстой болохоос, тус бүрдээ хоёр superadmin шаардах дөрвөн мянган байгууллага
биш.

CSV, Excel, файл байхгүй. Консол JSON ярьдаг бөгөөд компанийн жагсаалт
барьсан хүн түүнийг хөрвүүлж чадна; энд задлагч бичих нь кодчиллын алдаа
амьдрах хоёр дахь газар болох бөгөөд доор нь энэ endpoint хэвээр хэрэгтэй.

## Байгууллагын зөвшөөрөгдсөн аппууд

Консол байгууллага бүрд аль аппыг эзэмшиж болохыг шийднэ: **Бүгд** (анхдагч — каталогийн
бүх апп, дараа нэмэгдэх нь ч) эсвэл **Сонгосон** жагсаалт. Байгууллага нээх формд
(«Зөвшөөрөгдсөн аппууд», доор нь апп бүрийн «Суулгах») ба байгууллагын хуудасны «Суусан
аппууд» картын «Зөвшөөрөгдсөн аппууд» товчоор тавина.

- **Хадгалалт:** `registry.tenant_app_access` (миграц 00165, одоо `00169_baseline`-д). Мөр байхгүй = бүгд. Бичих нь
  зөвхөн operator role; байгууллагын role өөрийн мөрийг уншина, бичихгүй.
- **Мөрдөх газар** (`backend/internal/workspace/appinstall/allowed.go`): дэлгүүрийн жагсаалт
  ба дэлгэрэнгүй (харагдахгүй), суулгах/шинэчлэх/идэвхжүүлэх (403, dependency-г ч шалгана),
  gate (`AppInstalled`), цэс ба `nexus.InstalledApps`, default аппын sweep, автомат
  шинэчлэлт, суусан аппуудын дэлгэц.
- **Хассан апп:** хаагдана — суулгалт, өгөгдөл хөндөгдөхгүй; буцааж зөвшөөрвөл хэвээрээ
  сэргэнэ. Бүр устгах нь тусдаа үйлдэл.
- **API:** `GET /api/platform/v1/tenants/apps` (байгууллагад санал болгож болох аппууд —
  дэлгүүрийн жагсаалт, `default` тэмдэгтэй), `GET/PUT /api/platform/v1/tenants/{id}/apps`
  (`{"all": false, "allowed": ["<id эсвэл slug>"], "reason": "…"}`; эрх `tenant.create`,
  аудит `tenant.apps.allow`), `POST /tenants`-ийн `allowed_apps` (байхгүй/`null` = бүгд).
- **Анхаарах:** distribution-ий default апп (`host.Options.DefaultApps`) жагсаалтад байхгүй
  бол тэр байгууллагад суухгүй — консол түүнийг «Анхдагч» гэж тэмдэглэнэ.

## Клиентийн хаяг ба консолын хаягийн жагсаалт

`security.ClientIP` (rate limiter, аудит, консолын хаягийн шалгалт) нь
`X-Real-IP` / `X-Forwarded-For`-г **хоёр нөхцөл зэрэг биелэхэд л** уншина:
`TRUST_PROXY_HEADERS=true`, мөн хүсэлт ирсэн peer (`RemoteAddr`)
`TRUSTED_PROXY_CIDRS` дотор байх. Анхдагч нь loopback (`127.0.0.0/8`, `::1`).
Өмнө нь эхний нөхцөл л хангалттай байсан тул API-ийн socket-д шууд хүрсэн
хэн ч өөрийн хаягаа сонгож, login limiter болон консолын allowlist-ийг
тойрч чаддаг байв.

Хаяг нь `X-Forwarded-For`-ийг баруунаас зүүн тийш уншиж, итгэмжит hop-уудыг
алгасаад анхны итгэмжит биш хаяг (header-ийн бүх мөрийг дарааллаар нь).
`X-Real-IP`-г **зөвхөн `X-Forwarded-For` ирээгүй үед** уншина (2026-11-12-өөс;
өмнө нь `X-Real-IP` түрүүлж итгэгддэг байсан). nginx-ийн ердийн тохиргоо
(`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`) хангалттай —
тэр нь хүсэлт ирсэн хаягийг баруун талд нь нэмдэг.

**Docker-ийн урхи.** nginx нь хост дээр `127.0.0.1:<порт>` руу proxy хийдэг ч
контейнер доторх API нь тэр холболтыг Docker bridge-ийн gateway хаягаас
(`172.x.0.1`) ирсэн гэж хардаг — loopback биш. Тиймээс compose-оор ажилладаг
суулгацад `TRUSTED_PROXY_CIDRS`-г **proxy-ийн өөрийнх нь ганц хаягаар** тавина:
хост дээрх nginx бол тухайн compose сүлжээний gateway
(`docker network inspect <сүлжээ> --format '{{(index .IPAM.Config 0).Gateway}}'`),
nginx контейнерт бол тэр контейнерийн хаяг. Эс бөгөөс бүх хэрэглэгч нэг хаяг
болж, login limiter бүгдийг хамт хаана. Буруу үед API нэг удаа
`ignoring forwarding headers from a peer outside TRUSTED_PROXY_CIDRS` гэж
ERROR лог бичнэ — түүний `peer` нь proxy-ийн хаяг. Хувьсагч контейнерт хүрэхийн тулд compose файлын backend
`environment:`-д `TRUSTED_PROXY_CIDRS: ${TRUSTED_PROXY_CIDRS:-}` мөр байх ёстой.

**Бүхэл сүлжээг (`172.16.0.0/12`, `/16`) бүү итгэ.** Багц аппын контейнерүүд
API-тай нэг Docker сүлжээнд ажилладаг (`PACKAGE_NETWORK`, [PACKAGES.md](PACKAGES.md)) —
API тэднийг нэрээр нь proxy хийдэг тул. Сүлжээ бүхэлдээ итгэмжит бол аль ч багц
`X-Forwarded-For`/`X-Real-IP`-ээр өөрийн хүссэн клиентийн хаягийг rate limiter,
аудит, консолын хаягийн жагсаалтад харуулж чадна. `TRUST_PROXY_HEADERS=true` үед
жагсаалтад IPv4 `/24`-өөс, IPv6 `/64`-өөс өргөн муж (loopback-аас бусад) байвал
API эхлэхдээ нэг удаа `TRUSTED_PROXY_CIDRS trusts a wide range` гэж WARN бичнэ.
Багцуудыг API-ийн итгэмжит замаас тусдаа сүлжээнд гаргах нь compose-ийн бүтцийн
өөрчлөлт (API хоёр сүлжээнд) — одоогоор хийгдээгүй.

Консолын хаягийн жагсаалт (`CONTROL_PLANE_ALLOWED_CIDRS`) нь платформын
access mode-оос **хамааралгүй** болсон: жагсаалт байвал public ч, private ч
үед шалгана. Production-д жагсаалт хоосон бол консол хаалттай (404) —
`CONTROL_PLANE_ALLOW_ALL=true` эсвэл `CONTROL_PLANE_ALLOWED_CIDRS=open` гэж
илт бичсэн үед л нээлттэй. Хаалттай үед нэг удаа
`production has no console allowlist` гэж ERROR лог гарна.

Суулгацын `.env`-д (proxmox-gerege-net):

```
TRUSTED_PROXY_CIDRS=<compose сүлжээний gateway, ж: 172.18.0.1>
CONTROL_PLANE_ALLOWED_CIDRS=<операторуудын сүлжээ>   # эсвэл: open
```

Өмнө нь энд `172.16.0.0/12` гэж зөвлөдөг байсан (2026-11-12 хүртэл); тийм утгатай
суулгац proxy-ийн ганц хаяг руу нарийсгана.

## Операторын TOTP нууц

`operator.operator_accounts.totp_secret` нь `INTEGRATION_ENCRYPTION_KEY`-ээр
битүүмжлэгдэж (`sealed:v1:` угтвар) хадгалагдана. Өмнөх plaintext мөрүүд
хэвээр уншигдаж, дараагийн нэвтрэлт дээр автоматаар битүүмжлэгдэнэ —
SQL migration түлхүүр мэдэхгүй. Production-д түлхүүргүй бол шинэ оператор
бүртгэхээс татгалзана. **Түлхүүрийг хуучныг нь үлдээлгүй солих нь бүх операторын TOTP-г
уншигдахгүй болгоно** — `operator-bootstrap` командаар дахин бүртгэнэ. Хуучин түлхүүрийг
`INTEGRATION_ENCRYPTION_KEY_PREVIOUS`-д үлдээвэл уншигдсаар байна:
[Битүүмжлэлийн түлхүүрийг солих](#битүүмжлэлийн-түлхүүрийг-солих).

Консол нэвтэрсний дараа үйлдэл бүрт TOTP код (step-up) ба шалтгаан асуухгүй
(2026-10-04); хамгаалалт нь нэвтрэлтийн хоёр хүчин зүйл ба үүргийн эрх.
`/me/password` нь IP тутамд rate limit-тэй. Нууц үг солиход тухайн операторын бусад бүх session нэг
транзакцид цуцлагдана.

## e-ID нэвтрэлт: хариуны баталгаажуулалт ба flow token

**Хариуны баталгаажуулалт.** Зөвшөөрөгдсөн e-ID session-ийн ACSP_V2 гарын
үсэг ба гэрчилгээний гинжийг `EID_VERIFY_RESPONSE` удирдана. `EID_RP_UUID`
тавьсан production API нь `enforce`-оос өөр утгатай бол **асахгүй** (логт
`EID_VERIFY_RESPONSE must be enforce in production`). Шалгалт амжилтгүй
approval-ыг `enforce` 502-оор татгалзаж, иргэн нэвтрэхгүй; `warn`-д
`VerifiedStatus=false` болж зөвхөн `warn` зөвшөөрөгдсөн суулгацад нэвтэрнэ.

Шилжих дараалал:

1. Одоогийн prod лог дээр `approved session did not verify` мөр байгаа эсэхийг
   шалга. Байхгүй бол шууд `EID_VERIFY_RESPONSE=enforce`.
2. Байвал (CA-ийн гинж embedded-ээс өөр) `EID_ROOT_CA_PEM`/`EID_ROOT_CA_FILE`-оор
   anchor нэм, эсвэл түр `EID_VERIFY_RESPONSE=warn` +
   `EID_VERIFY_RESPONSE_ALLOW_WARN=true` (асах бүрд ERROR лог).
3. Лог цэвэр болсны дараа `enforce`, `ALLOW_WARN`-ыг устга.

`off` production-д ямар ч override-оор зөвшөөрөгдөхгүй.

**Иргэний гэрчилгээ олгогч (issuer allowlist).** Гинж үндэсний root руу
хүрэх нь хангалтгүй: e-ID Mongolia-ийн Organization Issuing CA (05) ижил root
дор clientAuth гэрчилгээ (RP mTLS, байгууллагын төлөөлөгч) олгодог. Тиймээс
гэрчилгээг шууд олгосон CA-ийн Subject Key Identifier allowlist-д байх ёстой;
үгүй бол `enforce` татгалзана (логт `the certificate's issuer "…" is not a
citizen sign-in CA`). Анхдагч — зөвхөн e-ID Mongolia Issuing CA (04,
`b8a37f2c64ad677912db7d9e34f246358a2fb909`); rp.eidmongolia.mn руу заасан
суулгацад юу ч тохируулах шаардлагагүй. **Өөр CA** (staging г.м.) руу заасан
distribution `EID_ROOT_CA_PEM`/`_FILE`-тэй хамт `EID_CITIZEN_ISSUER_SKIS`-д
тэр CA-ийн иргэний issuing CA-ийн SKI-г заавал тавина (таслалаар, hex, `:`
зөвшөөрнө; анхдагчийг **солино** — хоёуланг нь хүсвэл хоёуланг нь жагсаа):
`openssl x509 -in issuing.pem -noout -ext subjectKeyIdentifier`. Буруу утга
ERROR лог бичээд анхдагчаар үргэлжилнэ. Эхлэх лог:
`eid: response verification … anchors=1 intermediates=4 citizen_issuers=1`.
Embedded trust store (`backend/internal/platform/eid/rp/trust/`) нь CA репогийн
`pki/chain/` 01–05; хуучин self-signed ба DPoD-ийн issuing CA-ууд 2026-09-26-нд
хасагдсан (тэдгээрээр олгосон амьд гэрчилгээ 0).

**Device link (`EID_DEVICE_LINK_MODE`).** `v3` (анхдагч, 2026-10-02-оос) —
e-ID Mongolia хуучин статик `…/dl?sessionId=…&vc=…` холбоосыг 2026-10-02-нд
унтраасан (апп `DEVICE_LINK_REQUIRED`, session TIMEOUT болно —
developer.eidmongolia.mn §4.2). `legacy` — тэр статик холбоос, зөвхөн түүнийг
дэмждэг CA-д. `v3` — Smart-ID v3 динамик холбоос (ca-eidmongolia-mn
`docs/DEVICE_LINK_V3.md`): QR нь `elapsedSeconds` + `authCode`
(HMAC-SHA256, CA-ийн `sessionSecret`)-тэй, дэлгэц `POST /api/v1/auth/eid/qr`
(консол: `POST /api/platform/v1/session/eid/qr`)-оос секунд тутам шинээр авна;
утсан дээрх товч нь `Web2App` холбоос — зөвхөн callback-тай session-д, тиймээс
утсан дээрх binding (`/auth/bind/eid/start`), профайлын холбох
(`/profile/identities/eid/start`) ба консол (`/api/platform/v1/session/eid/start`
`{"same_device":true,"browser":"retScheme=…"}`) v3 горимд callback илгээнэ
(legacy-д үл тооно, callback-гүй хэвээр). Бүгд `PUBLIC_ORIGIN/auth/eid/callback`
(CA-д бүртгэлтэй ганц host) руу буцна; тэр хуудас note-ийн төрлөөр (sign-in /
link / bind) зохих дуусгалтыг `userChallengeVerifier`-тэй асууна; консол
`?to=cp` тэмдэгтэй буцаж `https://$CONTROL_PLANE_HOST/cp/eid/callback` руу
(зөвхөн `sessionId` + verifier) дамжина. Санал болгосон flowType = олгосон
холбоосын төрлүүд (QR; + Web2App/App2App).
`sessionSecret` нь `registry.eid_rp_pending`-д `INTEGRATION_ENCRYPTION_KEY`-ээр
битүүмжлэгдэж хадгалагдана — browser/лог руу хэзээ ч гарахгүй; legacy горимд ч
хадгалагдана (шилжихээс өмнө битүүмжлэл ажиллаж буйг харах; амжилтгүй бол
`the v3 device-link fields could not be kept` WARN). v3 холбоосыг e-ID
Mongolia апп 2.2.3-аас уншина. Эхлэх лог: `eid: device links mode=…`.

**RP mTLS (rp.eidmongolia.mn).** e-ID Mongolia нь RP бүрд `require_mtls`
асааж болно — тэгвэл Bearer secret-ээс гадна CA-ийн олгосон client cert
шаардана. Cert-ийг CA-ийн admin `sign-csr` (`profile=rp`, Organization CA,
EKU clientAuth) олгоно; түлхүүр хост дээр үүсэж хэзээ ч гадагш гарахгүй.
Хосыг compose-ийн хажуугийн `./eid-client/` (контейнерт `/run/eid-client`,
read-only; түлхүүр image-ийн хэрэглэгчид уншигдах) хавтаст тавьж
`EID_CLIENT_CERT_FILE` + `EID_CLIENT_KEY_FILE`, `EID_BASE_URL=https://rp.eidmongolia.mn` (`/v3`-гүй — 2026-09-29-өөс тэнд 404).
Хос нь handshake бүрд уншигдана (сунгасан cert restart-гүй орно); production
нэг нь дутуу, уншигдахгүй эсвэл хугацаа дууссан хостой **асахгүй**.

**Flow token.** `session_id` QR код дотор ил тул дангаараа e-ID session-ийг
дуусгах эрх олгохгүй. `/auth/eid/start`, `/auth/eid/start-id`,
`/auth/bind/eid/start`, `/profile/identities/eid/start`, консолын
`/session/eid/start` нь санамсаргүй токен өгнө: хөтөчид HttpOnly
`gerege_eid_flow` cookie (`/api/v1`, консолд `/api/platform/v1`), native
клиентэд хариуны `flow_token`. Дуусгах бүх endpoint (`/auth/eid/poll`,
`/auth/bind/eid/poll`, `/profile/identities/eid`, `/session/eid`, `/account/eid`)
токен шаардаж, `registry.eid_flows` (00118, одоо `00169_baseline`-д) дахь мөрийг нэг удаа зарцуулна —
давтан poll 403. Токенгүй poll CA-аас асуухаас өмнө татгалзагдана (RUNNING
эсэхийг ч мэдэхгүй) — ажлын талд ч, консолын `/session/eid`, `/account/eid` дээр ч. Профайлаас e-ID холбох session-ийг зөвхөн
`/profile/identities/eid/start` эхлүүлнэ (утсан дээр «e-ID холбох: <данс>»);
flow нь `link:<session_id>` түлхүүрээр бичигддэг тул нийтийн
`/auth/eid/start`-аар эхэлсэн («нэвтрэх» гэж уншигддаг) session-ийг
`/profile/identities/eid` хэзээ ч дуусгахгүй. **Native аппын хуучин build
(`flow_token` буцааж илгээдэггүй) e-ID-ээр нэвтэрч чадахгүй** — энэ өөрчлөлтийг
deploy хийхээс өмнө шинэ build-ийг тараа.

**Binding cookie.** Google-ээр анх нэвтэрсэн хүний `/login/bind?b=<token>`
холбоос дангаараа binding-ийг нэрлэхгүй: callback нь токены SHA-256-г HttpOnly
`gerege_bind` cookie-д (`/api/v1/auth/bind`, 20 мин, production-д Secure,
SameSite=Lax) тавьдаг ба `/auth/bind/*` дөрвөн endpoint хоёулаа таарахыг
шаардана — өөр хөтчөөс ирсэн токен 404. Poll амжилттай дуусахад cookie
арилна.

Регистрээр push
(`/auth/eid/start-id`, `/auth/bind/eid/start`) нь нэг регистрт нэг IP-ээс 10
минутад 3, бүх IP-ээс нийт 10 удаа (Redis байвал бүх replica-д нийт). Өмнө нь
регистр тутамд 3 байсан тул регистр мэдэх хэн ч иргэний push нэвтрэлтийг
хааж чаддаг байв (аудит №28); одоо нэг халдагч өөрийнхөө төсвийг л дуусгана.

**Дансны түлхүүр (`EID_ACCOUNT_KEY`).** e-ID дансны синтетик хаяг
(`eid+<digest>@identity.invalid`) ба хуучин нууц үгийн шалгалт нь
`EID_ACCOUNT_KEY`-ээр HMAC хийгдэнэ; тавиагүй бол `EID_RP_SECRET` (өмнөх
зан төлөв, өөрчлөлтгүй). `EID_RP_SECRET`-ийг солихын **өмнө**
`EID_ACCOUNT_KEY`-г одоогийн `EID_RP_SECRET`-ийн утгаар суулгацын `.env`-д
тавь — эс тэгвэл e-ID холбоос мөргүй, синтетик хаягаар л олддог данс бүр
дараагийн нэвтрэлтэд олдохгүй болж шинэ хоосон данс үүснэ (аудит №30).
Тавьсны дараа `EID_ACCOUNT_KEY`-г хэзээ ч бүү соль.

**Relying party-г консолоос (1.28.0-аас).** `EID_RP_UUID`, `EID_RP_SECRET` нь
консолын Тохиргоо → Түлхүүрүүд дахь `eid.rp_uuid`, `eid.rp_secret` болсон:
консолын утга env-ээс давуу, нэвтрэлт, гарын үсэг, консолын e-ID клиентүүд
утга өөрчлөгдөхөд дахин ачаалалгүй шинээр үүснэ. Production-д
`EID_VERIFY_RESPONSE=enforce` (эсвэл `warn` + `EID_VERIFY_RESPONSE_ALLOW_WARN`)
биш бол консолоос тавьсан relying party ажиллахгүй — boot-ийн шалгалттай ижил
дүрэм. Дансны түлхүүрийн дараалал: `EID_ACCOUNT_KEY` → env-ийн `EID_RP_SECRET`
→ консолын нууц; консолоос л холбосон суулгацад ч нууцыг солихоос өмнө
`EID_ACCOUNT_KEY`-г одоогийн утгаар тавь.

IP тутмын төсөв (Redis байвал бүх replica-д нийт): QR/App2App `/auth/eid/start`
минутад 30, burst 20 — push илгээдэггүй, carrier NAT-ын ард олон иргэн нэг
хаягтай; `/auth/eid/start-id` ба нууц үгээр нэвтрэх нь минутад 5, burst 5.
Иргэний CA дахь өөрийн бүртгэл (`/profile/eid/*`, платформын RP credential
зарцуулна) минутад 60, burst 20. Тоонууд `auth.EIDStartRatePerMinute`,
`auth.EIDRecordRatePerMinute`, `auth.LoginRatePerMinute`.

## e-ID гарын үсэг: хариуны баталгаажуулалт ба stamp

**Баталгаажуулалт.** e-ID-ийн `endResult: OK`-д дангаар нь итгэхгүй: PDF/digest-ийн
гарын үсэг `completed` болохын өмнө `eidrp.VerifySignedDigest` гэрчилгээний гинж
(нэвтрэлттэй ижил trust store — embedded + `EID_ROOT_CA_PEM`/`_FILE` +
`EID_CITIZEN_ISSUER_SKIS`), emailProtection EKU + non-repudiation (SIGN profile —
нэвтрэлтийн гэрчилгээ татгалзагдана), `QUALIFIED` түвшин, Nexus-ийн өөрийн
хадгалсан SHA-256 digest дээрх гарын үсэг, `PNOMN-<person.civilId>` = subject serial,
эхлүүлсэн иргэн (civil id эсвэл `person.regNo`)-ийг шалгана. Нэвтрэлтээс ялгаатай нь
`warn`/`off` горим **байхгүй**: амжилтгүй бол session `failed`, логт
`eidsign: e-ID reported a signature that does not verify` (`reason`-той, PII-гүй).
`EID_SIGN_MOCK_MODE`-д баталгаажуулалт ажиллахгүй.

**PDF-ийн урсгал (client-side PAdES).** e-ID 2026-10 сард `/signature/stamp`-ийг хассан
(бүх хост дээр 404). PDF e-ID-д очихгүй: `eidsign` нь e-ID-ийн SDK
(`eid-mongolia-sdk-go/pades`)-аар баримтыг өөрөө угсарна — (1) иргэний утсанд
гэрчилгээ сонгуулах хүсэлт (certificate choice, PIN-гүй, нэг товшилт), (2) тэр
гэрчилгээгээр `pades.Prepare`, DTBS-ийг ЯГ тэр төхөөрөмж рүү PIN2-оор
(`/signature/notification/linked/{documentNumber}`), (3) гарын үсгийг дээрх
шалгалтаар (digest = DTBS, гэрчилгээ = сонгосон гэрчилгээ), (4) татахад
`pades.Complete` (TSA + OCSP/CRL → PAdES-BASELINE-LT) ба e-ID-д бүртгэл
(`POST /pdf/signatures`, `/verify` хуудас). Дуудагчид нэг session: хоёр алхмын турш
`running`. e-ID state-ийн хугацаа e-ID-ийн session-ий `expiresAt`-аас тоологдоно.
Document-Signer-ийн орлуулга (`EID_SIGN_SIGNER_CERT_PEM`/`_KEY_PEM`) хасагдсан —
тохируулсан утга нөлөөгүй.

**Хэмжээ.** e-ID-ийн PAdES профайл 10 223 616 байтаас (`pades.MaxInputBytes`) их PDF
зурдаггүй тул e-ID-ээр зурах PDF ~9.75 MiB хүртэл (тавиур дээрх баримт 25 MB хүртэл байж
болно — түүнийг e-ID-ээр зурахад 413 `PAYLOAD_TOO_LARGE`).

**Complete унавал.** `/esign` app баталгаажсан гарын үсгийг эхлээд `stamping`
төлөвт бичнэ (migration 00136, одоо baseline-д): e-ID state (бэлтгэсэн PDF, гарын үсэг, гэрчилгээ) 25 цаг,
session 24 цаг (`eidsign.StampWindow`) хадгалагдаж, хүлээлтийн sweep (70 мин) түүнийг
`abandoned` болгохгүй. TSA эсвэл OCSP/CRL унавал (`TSA_UNAVAILABLE`,
`LTV_UNAVAILABLE`) `ErrStampUnavailable` — PIN2 дахин асуухгүйгээр ижил гарын үсгийг
дахин complete хийнэ. e-ID-ийн бүртгэл амжилтгүй бол PDF өгөгдөж, дараагийн татахад
дахин бүртгэнэ (`ERROR eidsign: e-ID did not register the signed document`); оролдлого бүрийг мөр дээр `claimStampAttempt` (`stamp_next_at <= NOW()`
нөхцөлтэй UPDATE … RETURNING) эзэмшдэг тул олон poll / олон replica зэрэг
10 MiB-ийг давтан илгээхгүй; backoff 30с → 1м → 2м → 4м → 5м (дээд). Frontend энэ үед
«Гарын үсэг баталгаажлаа — e-ID-ийн тамгыг хүлээж байна» гэж харуулж 5 секунд тутам
poll хийнэ. Лог: `ERROR esign: the signed document cannot be completed yet; the verified signature is kept`.
24 цагт stamp ирээгүй бол sweep `failed` / `stamp_unavailable` болгож
`ERROR esign: signed ceremonies closed because e-ID never stamped them` бичнэ.
Харин PDF-ийн ажил өөрөө хугацаандаа багтаагүй оролдлого (`eidsign.ErrPDFTooSlow`) цонх дуустал
давтагдахгүй: 10 дахь оролдлого (`stampTimeoutAttempts`, эхнийхээс ~30 минутын дараа) мөн тэгж
дуусвал ёслол тэр дороо `failed` / `stamp_unavailable` болно. TSA, OCSP/CRL-ийн өөрсдийн мэдээлсэн
тасалдал энэ хязгаарт орохгүй.
Шалгах: `SELECT state, stamp_attempts, stamp_next_at, expires_at FROM
workspace.esign_sign_sessions WHERE state = 'stamping';`. Удаан үргэлжилбэл
`tsa.timeserver.mn` ба гэрчилгээний OCSP/CRL-ийг шалга. Retry-г poll хийгээд зогсохгүй: иргэн хуудсаа хаасан ч housekeeping
5 минут тутам хугацаа нь болсон `stamping` мөрүүдийг (нэг удаад 10) ижил claim-ээр
оролдоно. e-ID state алга болсон (`ErrStampUnavailable` биш) бол дахин оролдохгүй —
`failed` / `stamp_state_lost`. PDF сан panic хийсэн оролдлого (`eidsign.ErrPDFPanicked`,
лог: `ERROR eidsign: the PDF library panicked`) ёслолыг шууд хаахгүй: 3 дахь оролдлого
(`stampPanicAttempts`) хүртэл ижил backoff-оор давтаад, тэр нь бас panic хийвэл `stamp_state_lost`. e-ID state-д `completed` бичиж чадаагүй poll алдаа буцааж
session `pending` үлдэнэ. `nexus.Signer.SignedDocument` ижил `Stamp`-ийг дуудна.

**Trust store.** Production-д `EID_RP_UUID` тохируулсан үед e-ID-ийн trust store
(embedded гинж) угсрагдахгүй бол API эхлэхгүй (`config.ValidateProduction` →
`validateEIDTrustStore`; `eidmongolia.New` → `requireSignTrust`). Өмнө нь нэвтрэлт
чимээгүй `off` болж, гарын үсэг бүр PIN2-ын дараа унадаг байв. Бусад орчинд лог л бичнэ.

## API-ийн өгөгдлийн сангийн role

API `DATABASE_URL`-ийн role-оор холбогддог; хувьсагч анхдагч утгагүй, тавиагүй бол API
асахгүй. Хөгжүүлэлтийн `docker-compose.yml` анхдагчаар `postgres` superuser-ийг өгдөг
(`API_DATABASE_URL`-ээр солино). dbguard тенант ба
консолын хүсэлтэд эрхгүй role руу `SET ROLE` хийдэг ч session-гүй зам
(нэвтрэх, e-ID/DAN, `/oauth2/*`, setup, sweep) login role
дээрээ ажилладаг — тэр нь superuser бол процесс дотор код ажиллуулсан хэн ч
`COPY … TO PROGRAM`, `ALTER TABLE … DISABLE ROW LEVEL SECURITY`, `CREATE ROLE`
хийж чадна.

Migration `00115` (одоо `00169_baseline`; 00001–00169 2026-10-30-нд нэг файл болсон) нь
`gerege_nexus_api` role-ийг нууц үггүй үүсгэнэ: `LOGIN NOSUPERUSER
NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT`, юу ч эзэмшихгүй, схемд `CREATE`
эрхгүй, tenant/operator role-ийн гишүүн, бүх хүснэгтэд DML (audit хүснэгтэд
UPDATE/DELETE-гүй), RLS-тэй хүснэгт бүр дээр өөрийн `platform_path` бодлоготой.
Нууц үг migration-д байхгүй тул role үүссэн ч шилжүүлэх хүртэл юу ч
өөрчлөгдөхгүй.

API эхлэхэд dbguard login role-ыг шалгана. Superuser, BYPASSRLS,
тийм role болж чадах (`SET ROLE`), эсвэл RLS-тэй хүснэгтийн эзэмшигч (шууд эсвэл
гишүүнчлэлээр — `ALTER TABLE … NO FORCE ROW LEVEL SECURITY` хийж чадна) бол production-д эхлэл бүрт ERROR
`dbguard: the API connects to the database as a privileged role` бичиж,
`db_login_role_privileged` хэмжүүрийг `1` болгоно (Prometheus-д
`db_login_role_privileged == 1` сэрэмжлүүлэг тавих боломжтой), мөн консолын нүүр
хуудасны тохиргооны анхааруулгад «API өгөгдлийн санд эрх ихтэй role-оор … холбогдож
байна» гэж гарна (ямар ч орчинд). Эхлэлийг зогсоохгүй — шилжээгүй суулгац ажилласаар байна.

### Шилжүүлэх дараалал

1. `00169_baseline` хүртэл хэрэгжсэн байх (migrate контейнер `postgres`-ээр
   ажилласаар байна — migration нь эзэмшигч role шаарддаг).
2. Нууц үг үүсгээд role-д өгнө (утгыг shell түүхэнд үлдээхгүйн тулд `\password`):

   ```
   docker exec -it <угтвар>_postgres psql -U postgres -d platform_db
   platform_db=# \password gerege_nexus_api
   ```

3. Шалгана:

   ```sql
   SELECT rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolinherit, rolcanlogin
     FROM pg_roles WHERE rolname = 'gerege_nexus_api';
   -- f, f, f, f, f, t  байх ёстой
   SELECT pg_has_role('gerege_nexus_api', 'gerege_nexus_tenant', 'MEMBER'),
          pg_has_role('gerege_nexus_api', 'gerege_nexus_operator', 'MEMBER');
   -- t, t
   SELECT count(*) FROM pg_class c WHERE c.relrowsecurity AND NOT EXISTS (
     SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'platform_path');
   -- 0 (0 биш бол тэр хүснэгтийг session-гүй зам харахгүй)
   ```

4. Суулгацын `.env`-д нэмнэ (`API_DATABASE_URL` нэр нь жишээ):

   ```
   API_DATABASE_URL=postgres://gerege_nexus_api:<нууц үг>@postgres:5432/platform_db?sslmode=disable
   ```

   Compose файлын `backend` үйлчилгээний `DATABASE_URL` `postgres`-ээр хатуу
   бичигдсэн бол тэр мөрийг
   `DATABASE_URL: ${API_DATABASE_URL:-postgres://postgres:${POSTGRES_PASSWORD}@postgres:5432/platform_db?sslmode=disable}`
   болгоно. `migrate` үйлчилгээнийх `postgres` хэвээр үлдэнэ. Нууц үгэнд
   URL-д тусгай утгатай тэмдэгт (`@ : / ? #`) байвал percent-encode хийнэ.
5. Deploy хийсний дараа логт `dbguard: the database login role is unprivileged`
   гарч, `db_login_role_privileged` `0` болсныг шалгана. Дараа нь хөндөгдсөн
   бүх session-гүй замыг гараар туршина: нууц үгээр нэвтрэх, e-ID/DAN нэвтрэлт,
   Google нэвтрэлт, `/oauth2/authorize` → `/oauth2/token`,
   консолын нэвтрэлт (TOTP), имэйл баталгаажуулах холбоос, апп суулгах, мөн
   sweep-ийн логт `permission denied` байхгүй эсэх
   (`docker logs <угтвар>_backend 2>&1 | grep -i "permission denied\|42501"`).

Буцаах: `API_DATABASE_URL`-ыг `.env`-ээс хасаад backend-ыг дахин асаа —
compose-ийн анхдагч утга `postgres` руу буцна.

### Цаашдын migration ба app

- RLS идэвхжүүлсэн шинэ хүснэгт бүр `platform_path` бодлогоо нэмнэ:
  `CREATE POLICY platform_path ON <schema>.<table> TO gerege_nexus_api USING (true) WITH CHECK (true);`
  Мартвал `db/migrations/api_role_test.go` CI дээр унана. `gerege_nexus_api`-ийн
  grant-ыг `ALTER DEFAULT PRIVILEGES` шийднэ (migration `postgres`-ээр ажиллах үед).
  `gerege_nexus_tenant`-д 00209-өөс хойш юу ч автоматаар олгогдохгүй (`workspace`,
  `public` хоёуланд): migration (app-ийнх ч) хүснэгтээ үүсгэхдээ tenant role-д кодын
  хэрэглэдэг эрхийг яг нэрлэж `GRANT` бичнэ, бичих эрх бүрд тэр командыг зөвшөөрөх
  бодлого байна (платформын хүснэгтэд `db/migrations/tenant_role_privileges_test.go`
  шалгана).
  App-ийн `tenant_id`-тай хүснэгтэд энэ бодлого дутуу бол консолын
  байгууллагын экспорт (`GET /api/platform/v1/tenants/{id}/export`) тэр
  хүснэгтийг нэрлэж унана — хоосон мэт алгасахгүй.
- App-ийн өөрийн migration (`nexus.Migrations`) API ажиллах үед API-ийн
  pool-оор хэрэгждэг. `gerege_nexus_api` DDL хийж чадахгүй тул тэнд хэрэгжээгүй
  app-ийн migration «permission denied for schema» гэж лог бичнэ — тиймээс
  app-ийн schema-г migrate алхам эзэмшигч role-оор хэрэгжүүлдэг: distribution-ий
  app-ийг тухайн distribution-ий `cmd/migrate`
  (`migrate.Main(migrate.Options{Modules: map[string]fs.FS{<ID>: <FS>}})`,
  `backend/pkg/migrate`). Цөм өөрөө app тээдэггүй (API гарц 2026-10-25-нд хасагдсан) тул
  цөмийн `cmd/migrate up` зөвхөн платформын migration-ыг ажиллуулна. Түлхүүр нь app-ийн бүртгэлийн ID —
  `public.goose_db_version_<ID-ийн сүүлийн хэсэг>` хүснэгт API-ийнхтай ижил тул
  хэрэгжсэн хувилбар дахин ажиллахгүй, API-ийн дараагийн sweep юу ч хийхгүй.
  Зөвхөн платформын өөрийн түүхээр (`MIGRATIONS_TABLE` тавиагүй) `up` хийхэд.
  App-ийн шинэ хүснэгт RLS-тэй бол `platform_path` бодлогыг мөн нэмнэ.
  Deploy-ийн `down-to` буцаалт тэдгээрийг хөндөхгүй.

## Цөмийн шинэчлэл (`/cp/ops/updates`)

Дистрибуц (жишээ нь `petronet-gerege-nexus`) энэ репог `core/` болгон авч явдаг,
`core/SNAPSHOT` нь аль commit болохыг тэмдэглэдэг, тэр репогийн
`.github/workflows/core-sync.yml` нь `core-sync/<sha12>` салбараас
`core: nexus@<sha8>` PR нээдэг. **Юу ч цагийн хуваариар (cron)
ажиллахгүй**: оператор консолын «Шинэчлэл» дэлгэц дээр «Шинэчлэлт бэлдэх»-ийг
дарахад PR нээгдэнэ. Дэлгэц тэр PR-ийг (ямар commit авчирч байгаа, CI ногоон
эсэх) харуулж, CI ногоон болмогц «Шинэчлэх»-ээр **workflow-оор** merge
хийлгэнэ. Консол өөрөө merge хийхгүй: бичих токен workflow-д, салбарын
хамгаалалт хэвээр.

### Шинэ цөм App Store-оос

Цөмийн `release.yml` нь `backend/vX.Y.Z` tag бүрийг App Store registry-д
бүртгэнэ (`POST {APP_CATALOG_REGISTRY}/api/v1/ci/core/releases`,
`APPSTORE_PUBLISH_TOKEN` secret; payload нь `scripts/core-release-payload.sh`).
`APP_CATALOG_URL` + `APPSTORE_PUBLIC_KEY`-тэй instance бүр каталогийн адил
давтамжаар `{APP_CATALOG_URL}/core`-ийг гарын үсгийг нь шалгаж уншина
(`internal/platform/corerelease`): шинэ хувилбар байвал энэ дэлгэц тэдгээрийг
жагсаана. Хэрэглэгчийн shell үүнийг хэлэхгүй — цөмийн хувилбар ба шинэчлэл зөвхөн
консолд. Юу ч өөрөө суулгахгүй — цөм PR ба deploy-оор л орно.

`go.mod`-оор цөм авдаг дистрибуцид core-sync PR-ийг тэр дистрибуцын өөрийн
`.github/workflows/core-sync.yml` нээнэ (registry-ийн хамгийн сүүлийн
хувилбар → `go get`, `go mod tidy`, shell image, build, PR; `merge_pr`-ээр
нэгтгэнэ). Дистрибуц бүр `CORE_SYNC_TOKEN` (Contents + Pull requests write) secret нэмнэ.

Env (backend; хоёр эхнийх нь хоосон бол дэлгэц «тохиргоогүй» гэж дутуу нэрийг
харуулна, GitHub руу юу ч асуухгүй):

| Хувьсагч | Утга |
| --- | --- |
| `CORE_SYNC_REPOSITORY` | Дистрибуцын репо, `owner/name`. |
| `GITHUB_SYNC_TOKEN` | Fine-grained PAT, **зөвхөн тэр репо**: Actions — Read and write, Pull requests — Read, Commit statuses — Read, Checks — Read (сонголтын жагсаалтад байвал), Contents — Read; токен check run уншиж чадахгүй бол дэлгэц `unauthorized` гэнэ. Merge эрх **өгөхгүй** — merge-ийг workflow өөрийн токеноор хийнэ. |
| `CORE_SYNC_WORKFLOW` | Анхдагч `core-sync.yml`. |
| `CORE_SNAPSHOT_FILE` | Анхдагч `/app/CORE_SNAPSHOT` — image-д хуулсан `core/SNAPSHOT`. |

API (консолын `/api/platform/v1`):

- `GET /updates` (`tenant.read`) — `{configured, missing[], repository,
  running: {core_sha, core_date, platform, release}, pending: null | {number,
  url, title, branch, head_sha, target_sha, created_at, ci:
  success|pending|failure, mergeable_state, commits: [{sha, subject}]},
  github_error?: unauthorized|not_found|unavailable, checked_at}`. GitHub-ийн
  хариуг процесс дотор 60 секунд хадгална.
- `POST /updates/apply` `{pr_number}` (`deploy.trigger`, аудит
  `core.sync.apply`) — PR-ийг GitHub-аас **дахин** уншиж, одоогийн core-sync PR
  биш бол 409, CI ногоон биш бол 409. Тэгээд `CORE_SYNC_WORKFLOW`-ийг `main`
  дээр `inputs: {merge_pr: "<дугаар>"}`-тэй dispatch хийж, `202 {status:
  "started", url: <Actions хуудас>}` буцаана.
- `POST /updates/prepare` (`deploy.trigger`, аудит `core.sync.prepare`) —
  App Store-д ажиллаж буй хувилбараас шинэ цөм байхгүй, эсвэл core-sync PR
  аль хэдийн нээлттэй бол 409. Тэгээд `CORE_SYNC_WORKFLOW`-ийг `main` дээр
  input-гүй dispatch хийж PR нээлгэнэ, `202 {status: "started", url}`. GitLab
  дистрибуцад 400 (pipeline нь зөвхөн merge хийдэг).

`pending` нь нээлттэй PR-уудаас head салбар нь `core-sync/`-ээр эхэлсэн,
**тэр репогийн өөрийнх** (fork биш) хамгийн шинэ нь. CI: head commit-ийн
combined status ба check run-ууд — аль нэг нь унасан бол `failure`, дуусаагүй
эсвэл юу ч мэдээлээгүй бол `pending`, бусад үед `success`.

Дистрибуцын хийх гурван зүйл:

1. **Snapshot-ийг image-д хуулах** `CORE_SNAPSHOT_FILE` руу (жишээ нь
   `COPY core/SNAPSHOT /app/CORE_SNAPSHOT`). Формат: мөр бүр `түлхүүр: утга`;
   `ref: <sha>` заавал, `date: <RFC 3339>` (цөмийн commit-ийн огноо) сонголттой.
   Файлгүй бол дэлгэц «Snapshot файл алга» гэнэ, бусад нь ажиллана.
2. **`core-sync.yml`** нь `workflow_dispatch`-д `merge_pr` input хүлээн авч, тэр
   PR өөрийн `core-sync/` салбар мөн эсэхийг шалгаад merge хийнэ. PR-ийн body-д
   авчирч буй commit-уудыг дараах блокоор бичнэ (мөр бүр `<hash> <subject>`,
   hash 7–40 hex; блокоос гадуурх бүхэн үл тоомсорлогдоно; эхний 200 мөр л
   уншигдана):

   ````
   ```core-commits
   1a2b3c4d fix(eid): bind the signed-in identity to the certificate (#76)
   5e6f7a8b feat(console): core updates screen
   ```
   ````

3. Консолоор merge хийхээр шилжихдээ `gh pr merge … --auto`-г **хасна** —
   эс бөгөөс CI ногоон болмогц GitHub өөрөө merge хийж, дэлгэцэд шийдэх зүйл
   үлдэхгүй.

### GitLab дээрх дистрибуц (`CORE_SYNC_PROVIDER=gitlab`)

Гэрээ ижил, GitLab-ийн үгээр: PR-ийн оронд MR, CI-ийн оронд MR-ийн head
pipeline, workflow dispatch-ийн оронд pipeline trigger. JSON хариу ижил
(`provider: "gitlab"` нэмэгдэнэ; `number` = MR-ийн `iid`; `github_error` нэр нь
хуучин дэлгэцүүдийн төлөө хэвээр, GitLab-ийн алдааг ч мөн тэнд бичнэ).
Код: `backend/internal/console/releases/updates_gitlab.go`.

| Хувьсагч | Утга |
| --- | --- |
| `CORE_SYNC_PROVIDER` | `gitlab` (анхдагч `github`; өөр утга → «дутуу: CORE_SYNC_PROVIDER»). |
| `CORE_SYNC_GITLAB_URL` | GitLab-ийн хаяг, жишээ нь `https://gitlab.example.mn` (төгсгөлийн `/`-гүй ч, тэй ч болно). |
| `CORE_SYNC_REPOSITORY` | Төслийн зам (`group/sub/project`, API дуудлагад `%2F`-ээр escape хийгдэнэ) эсвэл тоон id. |
| `CORE_SYNC_GITLAB_TOKEN` | **Уншихад л**: Project access token, role **Reporter**, scope **`read_api`**. MR, pipeline уншина; merge, push эрхгүй. `PRIVATE-TOKEN` header-ээр явна. |
| `CORE_SYNC_TRIGGER_TOKEN` | **Зөвхөн «Шинэчлэх» товчинд**: Settings → CI/CD → Pipeline trigger tokens. Унших токентой хэзээ ч холилдохгүй. |

Дөрөв нь бүгд байхгүй бол дэлгэц «тохиргоогүй» гэж дутууг нэрлэнэ, GitLab руу
юу ч асуухгүй. `CORE_SYNC_WORKFLOW` GitLab-д хэрэглэгдэхгүй.

- `pending`: `GET /projects/:id` → `default_branch`; `GET
  /projects/:id/merge_requests?state=opened&target_branch=<default>` — `source_branch`
  нь `core-sync/`-ээр эхэлсэн, `source_project_id == target_project_id` (fork
  биш) хамгийн шинэ нь; дараа нь `GET /projects/:id/merge_requests/:iid`
  (`head_pipeline`, `detailed_merge_status`, `description`).
- CI: `head_pipeline.status` — `success` → success; `failed`, `canceled` →
  failure; бусад бүх төлөв ба pipeline огт үгүй → pending.
- `mergeable_state` = `detailed_merge_status` (`mergeable`, `ci_still_running`,
  `conflict`…), зөвхөн харуулна.
- `POST /updates/apply` `{reason, pr_number: <iid>}` — MR-ийг дахин уншиж (409:
  одоогийнх биш / pipeline ногоон биш), аудит `core.sync.apply`, тэгээд:

  ```sh
  curl -X POST "$CORE_SYNC_GITLAB_URL/api/v4/projects/<id|escaped path>/trigger/pipeline" \
    --form "token=$CORE_SYNC_TRIGGER_TOKEN" \
    --form "ref=<MR-ийн target_branch = default branch>" \
    --form "variables[MERGE_MR]=<iid>"
  ```

  201-ийн `web_url`-ийг (тэр GitLab-ийн хаяг мөн бол, эс бөгөөс MR-ийн хуудсыг)
  `202 {status: "started", url}`-ээр буцаана. 201-ээс өөр бол 400 «GitLab refused
  to start the pipeline», GitLab-ийн хариу биеийг хэзээ ч дамжуулахгүй, статус нь
  лог-д. Уншихад 401/403 → `unauthorized`, 404 → `not_found`, бусад →
  `unavailable`.

Дистрибуцын `.gitlab-ci.yml` хийх зүйл: `core-sync/<sha12>` салбараас default
branch руу MR нээж, description-д дээрх ```` ```core-commits ```` блокыг бичих;
`MERGE_MR` хувьсагчтай trigger pipeline дээр (`$CI_PIPELINE_SOURCE == "trigger"`)
`core-merge` job ажиллаж, тэр iid өөрийн `core-sync/` салбар, pipeline ногоон
эсэхийг **өөрөө** шалгаад merge хийх; MR-т «auto-merge»/«merge when pipeline
succeeds» тавихгүй (GitHub-ийн `--auto`-той ижил шалтгаанаар).

## ENVIRONMENT хувьсагч

Платформ энэ утган дээр **хаалттай талдаа унана** (fail closed): зөвхөн нэрлэсэн
хоёр утга л ямар нэг зүйлийг сулруулна, бусад бүх утга production.

| `ENVIRONMENT` | Юу гэж уншигдах |
| --- | --- |
| `production` | Production. |
| `development` | Хөгжүүлэгчийн машин (`docker-compose.yml`, `.env.example`, `make dev-backend`). |
| `test` | Тестийн гүйлт (CI, `make test`). |
| тавиагүй, хоосон, бусад бүх утга (`prod`, `staging`, `dev`, буруу бичсэн) | **Production**. Асах үед лог-д нэг удаа `ERROR` — `ENVIRONMENT is unset or not a recognised value; this deployment is treated as production`, `value`-д бичсэн утга нь. |

Том жижиг үсэг, эргэн тойрны хоосон зайг үл тооно (`" Production "` = `production`).
Гурав дахь горим байхгүй: staging сервер платформын хувьд production.

Production гэдэг нь (бүгд `config.IsProduction()` гэсэн нэг шийдвэрээс):

- Session, операторын, SSO-ийн cookie `Secure`; хариу бүрд HSTS.
- Mock (`*_MOCK_MODE`) ажиллахгүй, нэвтрэх дэлгэцийн mock товч гарахгүй.
- Операторын консол зөвхөн `CONTROL_PLANE_HOST` дээр, зөвхөн
  `CONTROL_PLANE_ALLOWED_CIDRS`-ийн хаягаас (эсвэл `CONTROL_PLANE_ALLOW_ALL=true`);
  аль нь ч тавиагүй бол консол хаалттай.
- Операторын TOTP нууц ба OIDC гарын үсгийн түлхүүр битүүмжлэгдэнэ:
  `INTEGRATION_ENCRYPTION_KEY` байхгүй бол бүртгэл, түлхүүр солилт татгалзана.
- Буцах хаягт loopback (`localhost`, `127.0.0.1`) зөвшөөрөгдөхгүй, e-ID callback
  зөвхөн HTTPS.
- Доорх «асахгүй тохиргоонууд»-ын шалгалт асах үед хийгдэнэ.

`development` ба `test` эдгээрийг сулруулна — нийтэд нээлттэй сервер дээр хэзээ ч
тавихгүй.

**Шинэчлэхэд анхаарах (2026-11-12-оос):** өмнө нь зөвхөн яг `production` гэсэн утга
л хатуу горим асаадаг, бусад бүх утга (тавиагүйг оролцуулаад) хөгжүүлэлтийн горим
байсан. `ENVIRONMENT`-д `prod`, `staging` зэрэг утгатай, эсвэл огт тавиагүй суулгац
шинэчлэлтийн дараа production болж асна: cookie `Secure` болно (HTTP-ээр нэвтрэлт
ажиллахгүй), консол host ба хаягийн жагсаалт шаардана, доорх шалгалтуудын аль нэгэнд
тэнцэхгүй бол backend асахгүй. Шинэчлэхийн өмнө суулгацын `.env`-д
`ENVIRONMENT=production` (эсвэл локал бол `development`) гэж тодорхой бич. Локалд
backend-ыг гараар асаахдаа `ENVIRONMENT=development`, тест ажиллуулахдаа
`ENVIRONMENT=test` өг (`make dev-backend`, `make test` өөрсдөө өгнө).

## Production орчны асахгүй тохиргоонууд

Production гэж уншигдсан ямар ч суулгац (`ENVIRONMENT=production`, эсвэл дээрх
хүснэгтийн сүүлийн мөр — staging ч гэсэн) дараахтай **асахгүй**:

- `DATABASE_URL`, `PUBLIC_ORIGIN`, `ALLOWED_ORIGINS`, `SSO_DEFAULT_CLIENT_SECRET`-ийн
  аль нэг хоосон, эсвэл `PUBLIC_ORIGIN` нь замгүй HTTPS origin биш.
- `EID_MOCK_MODE`, `EID_SIGN_MOCK_MODE` эсвэл `ESIGN_MOCK_MODE` = `true`/`1`/`yes` —
  дурын регистрийг баталгаажсан иргэн болгож нэвтрүүлдэг (e-sign-ийнх нь
  гарын үсгийг хуурамчаар «баталгаажуулна»). Mock зөвхөн `ENVIRONMENT=development`
  эсвэл `test` үед ажиллана; интернэтэд нээлттэй staging-д mock тавихгүй.
- `EID_RP_UUID` тавьсан бөгөөд `EID_VERIFY_RESPONSE` нь `enforce` биш (`warn` +
  `EID_VERIFY_RESPONSE_ALLOW_WARN=true`-ээс бусад; дээрх e-ID хэсгийг үз), эсвэл e-ID-ийн trust
  store угсрагдахгүй.
- e-ID-ийн mTLS хос (`EID_CLIENT_CERT_FILE`/`EID_CLIENT_KEY_FILE`) тавьсан ч нэг нь дутуу,
  уншигдахгүй эсвэл хугацаа дууссан.
- `SSO_CLIENT_ISSUER` тавьсан ч HTTPS origin биш, эсвэл `SSO_CLIENT_ID` хоосон.

`SEED_DEMO_DATA` энэ жагсаалтад **ороогүй**: production-д `true`/`1`/`yes` байсан ч
backend хэвийн асна, гэхдээ туг үл хэрэгсэгдэнэ — нийтэд ил нууц үгтэй demo бүртгэл
(`admin@example.com`) үүсэхгүй, асах үед лог-д нэг `ERROR` мөр гарна
(`SEED_DEMO_DATA refused in production; the demo account is not created`). Засах нь:
мөрийг суулгацын `.env`-ээс хасах, эсвэл `false` болгох. Өмнө нь үүссэн demo бүртгэл
өөрөө устахгүй. `.env.example` тугийг унтраалттай өгдөг; зөвхөн `docker-compose.yml`
(локал хөгжүүлэлт) асаана.

Танигдаагүй утга өөрөө асахгүй байх шалтгаан биш: `ENVIRONMENT=prod` гэж бичсэн
суулгац тохиргоо нь production-ынх бол хатуу горимд асна, зөвхөн лог-д дээрх `ERROR`
мөр гарна. Mock (`*_MOCK_MODE`) болон `SEED_DEMO_DATA` нь зөвхөн explicit `true` үед,
зөвхөн `ENVIRONMENT=development` эсвэл `test` орчинд асна.

`INTEGRATION_ENCRYPTION_KEY`-г **хуучныг нь үлдээлгүй солихгүй**: операторын TOTP нууц,
OIDC гарын үсгийн түлхүүр, холболтын токенууд түүгээр битүүмжлэгддэг. Солих дарааллыг доорх
хэсэг хэлнэ.

## Битүүмжлэлийн түлхүүрийг солих

Суулгац нэг түлхүүртэй (`INTEGRATION_ENCRYPTION_KEY`), түүгээр AES-256-GCM-ээр битүүмжилнэ. Шифрийн
хэлбэрт түлхүүрийн дугаар байхгүй тул солих үед хоёр түлхүүрийг зэрэг уншдаг болгосон:

- **Бичих** — үргэлж `INTEGRATION_ENCRYPTION_KEY`.
- **Унших** — эхлээд `INTEGRATION_ENCRYPTION_KEY`; таарахгүй (GCM-ийн шалгалт унавал) бөгөөд
  `INTEGRATION_ENCRYPTION_KEY_PREVIOUS` тавигдсан бол түүгээр. Хоёулаа таарахгүй бол урьдын алдаа
  (`the stored credential could not be decrypted`).
- `INTEGRATION_ENCRYPTION_KEY_PREVIOUS` заавал биш, production-ийн асах шалгалт түүнийг шаардахгүй.
  Тавиагүй үед зан төлөв нэг түлхүүртэй үеийнхтэй яг ижил. Хэлбэр нь үндсэн түлхүүртэй адил
  (base64 32 байт, hex 32 байт, эсвэл дурын мөр — SHA-256-аар түлхүүр болно).

Түлхүүр битүүмжилдэг зүйлс: операторын TOTP (`operator.operator_accounts.totp_secret`), хэрэглэгчийн
TOTP (`registry.user_totp.secret`), OIDC гарын үсгийн түлхүүр
(`registry.oauth2_signing_keys.private_key_pem`), консолоос тавьсан нууцууд
(`operator.platform_credentials.ciphertext`), байгууллагын холболт
(`workspace.integrations.secret_ciphertext`, `oauth_ciphertext`), хүний холболт
(`registry.person_connectors`-ийн `token`, `refresh_token`, `client_secret`, `oauth_verifier`),
e-ID v3-ийн `sessionSecret` (`registry.eid_rp_pending`, 15 минутад өөрөө дуусна), мөн
`nexus.SecretSealer`-ээр битүүмжилдэг app бүрийн өөрийн хүснэгт.

Дараалал:

1. **Хоёр түлхүүр уншдаг хувилбарыг бүх replica-д гарга.** Хуучин бинарь `…_PREVIOUS`-ийг мэдэхгүй:
   шинэ түлхүүртэй асвал хадгалсан бүхнийг уншиж чадахгүй.
2. **Шинэ түлхүүр тавь, хуучныг `INTEGRATION_ENCRYPTION_KEY_PREVIOUS`-д шилжүүл — replica бүрд, нэг
   дор.** Нэг replica хуучин түлхүүрээр бичсээр байвал нөгөө нь уншина (previous-аар), харин шинэ
   түлхүүрээр бичсэнийг хуучин тохиргоотой replica уншихгүй. Асах үед лог-д нэг мөр гарна:
   `a previous sealing key is configured…`.
3. **Дахин битүүмжил.** Хуучин түлхүүрээр бичигдсэн мөр бүрийг нээгээд шинэ түлхүүрээр бичнэ.
   **Үүнийг хийдэг ажил одоогоор байхгүй** (дээрх жагсаалтын багана бүрийг багцаар гүйх ажил —
   төлөвлөгдсөн). Тэр болтол: OIDC түлхүүрийг `oidc-signing-key -rotate`-ээр шинэчилж болно, бусад
   мөр хэрэглэгдэх бүрдээ шинэчлэгдэхгүй — тиймээс `…_PREVIOUS` хэвээр үлдэнэ.
4. **Баталгаажуул.** Хуучин түлхүүрээр нээгдсэн зүйл байвал процесс бүр нэг удаа
   `a stored credential was opened with the previous sealing key` гэж WARN бичнэ. Дахин битүүмжилсний
   дараа шинээр ассан replica-ууд энэ мөрийг бичихгүй болсон байх ёстой.
5. **`INTEGRATION_ENCRYPTION_KEY_PREVIOUS`-ийг хас.** 4-р алхам цэвэр болсны дараа л. Эрт хасвал
   хуучин түлхүүрээр үлдсэн мөрүүд уншигдахгүй — буцааж тавихад дахин уншигдана, юу ч устахгүй.

Хуучин түлхүүр алдагдсан (эсвэл задарсан тул үлдээж болохгүй) бол дахин битүүмжлэх зам байхгүй:
`oidc-signing-key -rotate`, операторуудыг `operator-bootstrap`-ээр дахин бүртгэх, хэрэглэгчид TOTP-ээ
дахин тохируулах, холболтуудыг дахин холбох.

## OAuth2: introspection ба refresh token

- `/oauth2/introspect` нь `active:true`-г зөвхөн токен олгогдсон клиентэд эсвэл
  тухайн байгууллагад бүртгэлтэй confidential клиентэд өгнө. Гадны resource
  server токен эзэмшигчийн байгууллагад confidential клиентээр бүртгэгдэнэ.
- Refresh token ашиглах бүрд эргэнэ. Нэг токеныг зэрэг хоёр удаа илгээвэл
  (хоёр tab) replay гэж тооцогдож хэрэглэгч гарна — клиент refresh-ийг
  single-flight хийнэ. 5xx хариу хуучин токеныг хүчинтэй үлдээдэг тул дахин
  оролдох аюулгүй.

## CONCURRENTLY migration-ууд

Хуучин 00119, 00120 (`-- +goose NO TRANSACTION`, `CREATE INDEX CONCURRENTLY`) одоо
`00169_baseline`-д энгийн `CREATE INDEX` болсон; одоогоор `NO TRANSACTION` migration байхгүй.
Ийм файл нэмэгдвэл: тасалдсан `CONCURRENTLY` INVALID индекс үлдээж, `IF NOT EXISTS` түүнийг
алгасна. Шалгах: `SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;` — байвал
`DROP INDEX CONCURRENTLY <нэр>;` хийгээд migrate-ийг дахин ажиллуул. `pg_trgm` extension-ийг
baseline үүсгэнэ (migrate `postgres`-ээр ажилладаг тул болно).

API-ийн ажилладаг ямар ч роль (`gerege_nexus_api`, `gerege_nexus_tenant`,
`gerege_nexus_operator`, `gerege_nexus_public`, `gerege_nexus_dwh_reader`) goose-ийн
хувилбарын хүснэгтэд (`goose_db_version`, `goose_db_version_<slug>`) бичих эрхгүй.
00115-ийн `ALTER DEFAULT PRIVILEGES` дараа үүссэн хүснэгтэд API-ийн роль руу эрхийг дахин
олгодог тул `cmd/migrate` ажил бүрийн төгсгөлд эзэмшигчээр бүх runtime ролиос REVOKE-г
давтана; `api_role_test.go` эрх үлдсэн бол унана.

## OIDC гарын үсгийн түлхүүр

id_token-д гарын үсэг зурдаг RSA түлхүүр `registry.oauth2_signing_keys`-д
`INTEGRATION_ENCRYPTION_KEY`-ээр битүүмжлэгдэж хадгалагдана (migration 00116, одоо baseline-д;
`sealed:v1:` угтвартай). Хуучин энгийн PEM мөрүүдийг API эхлэхдээ битүүмжилнэ
(`sealed legacy OIDC signing keys` лог).

- **`INTEGRATION_ENCRYPTION_KEY` production-д заавал.** Байхгүй бол одоо
  байгаа түлхүүр ажилласаар (ERROR лог), харин шинэ түлхүүр үүсгэх/эргүүлэх
  татгалзана — хоосон DB дээр SSO нэвтрэлт id_token-гүй болно.
- **Түлхүүрийг хуучныг нь үлдээлгүй солихгүй.** Битүүмжилсэн түлхүүрийг өөр
  `INTEGRATION_ENCRYPTION_KEY`-ээр нээж чадахгүй: API id_token гаргахаа болино.
  Хуучныг `INTEGRATION_ENCRYPTION_KEY_PREVIOUS`-д үлдээвэл нээгдсээр байна; дарааллыг
  [Битүүмжлэлийн түлхүүрийг солих](#битүүмжлэлийн-түлхүүрийг-солих) хэлнэ.
- **Migration-аар буцаах зам байхгүй.** 00116 `00169_baseline`-д орсон бөгөөд baseline-ийн
  `goose down` зориуд унана (`the 00169 baseline cannot be migrated down; restore a backup
  instead`).

Эргүүлэх (`backend/cmd/oidc-signing-key`, API-тай ижил `DATABASE_URL` ба
`INTEGRATION_ENCRYPTION_KEY`-ээр):

```sh
cd backend
go run ./cmd/oidc-signing-key            # жагсаалт, хувийн хэсэггүй
go run ./cmd/oidc-signing-key -rotate    # шинэ идэвхтэй түлхүүр
go run ./cmd/oidc-signing-key -seal      # энгийн PEM үлдсэн бол
```

Эргүүлсний дараа replica бүр 5 минутын дотор шинэ түлхүүрээр зурна; хуучин
түлхүүр JWKS-д 1ц15м (access token-ы TTL + кэш + JWKS max-age) нийтлэгдсээр
байна. Relying party-ууд JWKS-ээ үл мэдэгдэх `kid` дээр дахин татах ёстой.
Бинарь одоогоор Docker image-д ороогүй (`deploy/Dockerfile`).

## Windows push (WNS)

Windows desktop апп (Store-оос суулгасан, багцалсан) хаалттай үед ч хонхны мэдэгдлийг Windows toast-оор
авна: апп нэвтрэх бүрд WNS channel URI-гаа `POST /push-tokens` (`provider: "WNS"`)-оор бүртгэж, push sweep
түүн рүү илгээнэ. Яаж ажилладаг нь: [Мэйл ба push — WNS](systems/NOTIFY.md).

**Итгэмжлэл хаанаас.** Partner Center → апп → **Product management → WNS/MPNS** хуудсанд:

- **Package SID** (`ms-app://s-1-15-2-…`) → `WNS_PACKAGE_SID`.
- Тэр хуудасны **App Registration portal** холбоосоор аппын бүртгэл рүү орж **client secret** үүсгэнэ →
  файлд ганцаараа (мөр шилжүүлэг хамаагүй) бичээд замыг нь `WNS_SECRET_PATH`-д. Secret-ийг env-д шууд
  бичихгүй, repo-д оруулахгүй; файлыг зөвхөн backend унших эрхтэйгээр mount хий
  (жишээ `/run/secrets/wns-client-secret`).

Хоёулаа хоосон бол Windows push унтраалттай; нэг нь л бол backend асахдаа
`push: WNS is misconfigured; Windows computers hear nothing` гэж ERROR бичээд Windows руу илгээхгүй. Утгыг
процесс эхлэхэд уншина — солисны дараа backend-ийг дахин асаа.

**Ажиллаж байгааг шалгах.**

1. Backend-ийн эхлэлийн логт `WNS is misconfigured` байхгүй, `none of APNs, FCM, WNS or Web Push is configured`
   ч байхгүй.
2. Windows апп-аар нэвтэрсний дараа channel бүртгэгдсэн:
   ```sql
   SELECT count(*) FROM workspace.push_tokens WHERE provider = 'WNS';
   ```
3. Аппыг хааж, тэр хүнд мэдэгдэл үүсгэ (жишээ нь тэмдэглэл хуваалц). 10 секундын дотор toast гарна;
   мөрийн төлөв:
   ```sql
   SELECT push_state FROM registry.notifications WHERE user_id = '<хүний id>' ORDER BY created_at DESC LIMIT 1;
   ```
   `sent` байх ёстой. Toast дээр дарахад апп мэдэгдлийн холбоос руу нээгдэнэ.
4. Хэмжүүр: `external_request_duration_seconds_count{system="wns"}` — `operation="token"` өдөрт нэг орчим,
   `operation="push"` мэдэгдэл тутамд, `status="ok"`.

**Татгалзвал.** Логт `Microsoft refused this deployment's WNS credentials` (нэг удаа, дараагийн амжилттай
илгээлт хүртэл), мэдэгдэл `failed` — SID буруу, эсвэл secret-ийн хугацаа дууссан/солигдсон. Бүх channel
`WNS 403` (WARN `Windows delivery failed`) бол SID өөр аппынх — Store-ийн апп биш багцын SID-ийг тавьсан. App
Registration portal-д шинэ secret үүсгэж файлыг солиод backend-ийг дахин асаа. Portal secret-д дуусах хугацаа
заасан бол түүнээс өмнө соль. Channel-ийн `404`/`410` нь апп устгагдсан эсвэл channel хугацаа дууссан гэсэн
үг — token өөрөө устана, апп дараагийн нэвтрэлтээр шинийг бүртгэнэ.
