# Дата агуулах (reports.*)

Консолын дата агуулах: платформын бүх байгууллагын тоо, идэвх, хэрэглээг BI самбараар харуулж,
асуултыг AI-аар SQL болгон хариулдаг консолын app. Кодоос уншиж бичсэн (2026-11-19) — зорилго биш,
одоогийн байдал. Эх сурвалж:
[`backend/internal/console/dwh`](../../backend/internal/console/dwh/dwh.go),
[`frontends/classic/src/app/(console)/dwh`](../../frontends/classic/src/app/%28console%29/dwh/layout.tsx),
[`frontends/classic/src/shell/control-plane-host.mjs`](../../frontends/classic/src/shell/control-plane-host.mjs),
[`frontends/classic/src/portals/admin/console/console-app.ts`](../../frontends/classic/src/portals/admin/console/console-app.ts).

[Баримтын төв](../README.md) · [AI үйлчилгээ үзүүлэгчид](AI.md) · [Тайлан](../REPORTS.md) ·
[Нэвтрэлт ба эрх](../IDENTITY.md) · [Ажиллагаа](../OPERATIONS.md)

---

## Юу, хаана

`REPORTS_HOST` (жишээ нь `reports.<домэйн>`, local-д `reports.nexus.localhost`) дээр `/dwh` замд амьдардаг.
Хостын `/` нь `/dwh`-ийг хаяг өөрчлөхгүйгээр үзүүлнэ (rewrite), харин `/dwh` нь `/` руу 308.

**`/reports`-тэй андуурахгүй.** `/reports` бол workspace-ийн өөрийн тайлангийн дэлгэц — app-уудын
зарласан тайланг байгууллага дотор ажиллуулдаг ([Тайлан](../REPORTS.md)). Тэр зам эзэлсэн тул
агуулахын app `reports.*` хост дээр байсан ч `/dwh` гэсэн замтай (`frontends/classic/src/proxy.ts`-ийн тайлбар).
Агуулах нь байгууллага бүрийнх биш, **платформын** түвшний — операторт зориулсан.

Мониторинг (`MONITOR_HOST`), нөөцлөлт (`BACKUPS_HOST`)-ийн адил «консолын өөр хост дээрх app»
(`consoleAppHostDecision`): гурвуулаа хостын хамгаалалт, хаягийн тооцоогоо `portals/admin/console/console-app.ts`-ээс хуваалцана.

## Хостын шийдвэр

`frontends/classic/src/proxy.ts` нь `consoleAppHostDecision(host, REPORTS_HOST, path, "/dwh")`-ийг дуудна:

| Нөхцөл | Хариу |
| --- | --- |
| `REPORTS_HOST` хоосон | шийдвэр гаргахгүй (`other-host`) — доорх layout шийднэ |
| Өөр хост, зам `/dwh…` | 404 (`foreign`) |
| Энэ хост, `/` | `/dwh`-ийг хаяг өөрчлөхгүйгээр (rewrite) |
| Энэ хост, яг `/dwh` | 308 → `/` (query хэвээр) |
| Энэ хост, `/dwh…` эсвэл `/brand/…` | зөвшөөрнө, CSP-тэй |
| Энэ хост, бусад бүх зам | 404 |

Энэ хост өөрийн API үйлчлэхгүй — `/api` ч энд 404. `app/(console)/dwh/layout.tsx` (`consoleAppAddresses`) нь
дахин шалгана: хост таарахгүй бол `notFound()`; `REPORTS_HOST` тохируулаагүй бол **production-д app
байхгүй** (404), development-д ямар ч хост дээр нээгдэнэ.

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `REPORTS_HOST` | `frontends/classic/src/proxy.ts`, `app/(console)/dwh/layout.tsx` | анхдагчгүй; `docker-compose.yml`-д `reports.nexus.localhost`, `makefile`-д `DEV_REPORTS_HOST ?= reports.nexus.localhost` | Агуулахын хост. Хоосон бол production-д app байхгүй |
| `CONTROL_PLANE_HOST` | `portals/admin/console/console-app.ts` → `monitorAPIBase` | — | Консолын хост: хөтөч API-г тэнд дуудна, «Миний данс» `/cp/profile` руу |
| `NEXT_PUBLIC_CONTROL_PLANE_API_URL` | `monitorAPIBase` | — | Үнэмлэхүй (`http(s)://…`) өгвөл түүнийг ашиглана (development-д) |
| `ALLOWED_ORIGINS` | консолын API | — | `https://reports.<домэйн>`-ийг агуулах ёстой, эс бөгөөс credentialed дуудлагад хариу өгөхгүй |

## Нэвтрэлт: консолын session

App өөрийн session-гүй. Оператор консолын API-д консолын хост дээр нэвтэрдэг — `cp_session` cookie
тэнд host-only, тэр API өөр хаана ч хариулахгүй. Тиймээс layout сервер дээр `CONTROL_PLANE_HOST`-оос
API-ийн хаягийг (`https://<консол>/api/platform/v1`) тооцож хөтөчид өгнө; нэвтрэх нь консолын widget
popup-аар (`DwhConsole`, консолын frame; e-ID-ийн буцалт `ReturnToApp`-аар энд ирнэ). `CONTROL_PLANE_HOST` хоосон бол харьцангуй `/api/platform/v1`.

Үүний үр дагавар:

- CSP-ийн `connect-src`-д консолын хост нэмэгдэнэ (`MONITOR_HOST`/`REPORTS_HOST`/`BACKUPS_HOST` ба
  `CONTROL_PLANE_HOST` хоёулаа өгөгдсөн үед, `proxy.ts`).
- Консолын хост `ALLOWED_ORIGINS`-доо энэ хостыг жагсаах ёстой; хоёр хост нэг сайт (нэг домэйны дэд
  домэйн) байна.
- Шинэ endpoint байхгүй — бүгд консолын API-ийн `dwh` бүлэг.

## Дэлгэцүүд

| Зам | Дэлгэц | Юу хийдэг |
| --- | --- | --- |
| `/dwh` | BI самбар | 4 тоо (байгууллага, 30 хоногт идэвхтэй, хүмүүс, 30 хоногийн үйлдэл), өдрийн үйлдлийн шугам (30 хоног), шинэ хүмүүс (90 хоног), хамгийн идэвхтэй 10 байгууллага, энэ сарын хэрэглээ metric-ээр |
| `/dwh/ask` | AI асуулт | Асуултаа үгээр (≤ 2000 тэмдэгт, Ctrl/⌘+Enter) — AI-ийн бичсэн SQL, тайлбар, мөрүүдийг хүснэгтээр |
| `/dwh/data` | Ачаалалт | Mart бүрийн сүүлийн ачаалалт (мөр, хэзээ, хэдэн ms), «Одоо ачаалах» |

Хоосон өдрийг 0-ээр бөглөнө (`generate_series`) — чимээгүй өдрийг алгасвал график түүгээр налуу зурна.
AI-ийн хариунд SQL үргэлж ил: оператор нэг өгүүлбэрт итгэхийн оронд юу тоолсныг харна.

## API

Консолын нэвтэрсэн бүлэгт (`dwh.Routes`), `/api/platform/v1` дор:

| Endpoint | Чадвар | Тайлбар |
| --- | --- | --- |
| `GET /dwh/overview` | `tenant.read` | BI самбарын бүх өгөгдөл + `loads` |
| `POST /dwh/ask` | `tenant.read` | `{"question": "…"}` → `{sql, explanation, rows}`. Юу ч өөрчлөхгүй тул audit мөргүй |
| `POST /dwh/load` | `settings.write` | Одоо дахин ачаална. Эхлээд audit (`dwh.load`) бичигдэнэ |

`tenant.read` дөрвөн үүрэгт бүгдэд байдаг тул уншиж, асуух нь ямар ч оператор; ачаалах нь
`superadmin`, `operator` ([Операторын эрх](../IDENTITY.md)).

## Агуулах: юу байдаг

`dwh` schema (одоо baseline migration `00169_baseline.sql`-д) — үйлдлийн хүснэгтийн хуулбар биш: нэг байгууллага нэг мөр, нэг
metric-ийн нэг өдөр нэг мөр. Өдөр нь платформын цагийн бүсээр (`dbguard` холболт бүрт тавина).

| Mart | Эх сурвалж | Агуулга |
| --- | --- | --- |
| `dim_organisation` | `registry.tenants`, `workspace.memberships` | slug, нэр, төрөл, sandbox, түр зогссон эсэх, үүссэн өдөр, идэвхтэй гишүүд |
| `fact_usage_daily` | `registry.usage_events` | өдөр × байгууллага × metric (`active_users`, `actions`, `ai_calls`, `reports_sent`, `storage_mb`) |
| `fact_activity_daily` | `workspace.audit_events` | өдөр × байгууллага × action-ийн тоо |
| `fact_growth_daily` | `registry.users`, `workspace.memberships`, `registry.tenants` | өдөрт шинэ хүн, гишүүнчлэл, байгууллага |
| `loads` | — | mart бүрийн сүүлийн ачаалалт |

`storage_mb`, `active_users` нь өдрийн уншилт — хугацаагаар **max**; бусад нь тоо — **sum**. BI-ийн
«энэ сарын хэрэглээ» ингэж нийлүүлнэ; загварт ч мөн ингэж хэлнэ.

## Ачаалалт

`Load` mart бүрийг эх хүснэгтээс **бүтнээр** дахин бичнэ (`DELETE` + `INSERT … SELECT`), mart тус бүр
өөрийн транзакцид: уншигч mart-ыг өмнөх эсвэл шинэ байдлаар нь л харна, нэг нь унавал бусад нь шинэ
хэвээр. Алдааг `slog.Warn("dwh: could not load a mart")`-аар бичээд дараагийнхыг үргэлжлүүлнэ.

- Backend асахад нэг удаа, дараа нь **цаг тутам** (`loadEvery = time.Hour`), ачаалалт бүр 10 минутын
  timeout-той (`Start`, `internal/console/service.go`).
- Эх сурвалж нь бүх байгууллагынх тул platform замаар (`dbguard.OnPlatformPath`) ажиллана.
- Хэзээ ч ачаалагдаагүй бол дэлгэц «Агуулах хараахан ачаалагдаагүй байна» гэнэ.

Гурван role, тус бүр өөрийн хэмжээгээр: ачаалагч (login role) бичнэ, BI дэлгэц operator role-оор
уншина, загварын бичсэн SQL `gerege_nexus_dwh_reader`-ээр ажиллана.

## AI асуулт

`Ask` (`ask.go`):

1. Асуултыг trim хийж 1–2000 тэмдэгт эсэхийг шалгана.
2. Загварт system instruction-оор дүрэм + `dwh` schema-гийн тайлбар (`schema` const) өгнө: зөвхөн
   эдгээр хүснэгт, нэг `SELECT` (`WITH` болно), хариу нь зөвхөн JSON
   `{"sql": "…", "explanation": "…"}`, тайлбар нь асуултын хэлээр. Хариулж боломжгүй бол `sql` хоосон.
3. Загвар code fence нэмбэл (`unfence`) авч хаяна, JSON задлана.
4. `selectOnly`: төгсгөлийн `;`-ийг тайрсны дараа `select`/`with`-ээр эхлээгүй, эсвэл `;` агуулсан бол
   татгалзана.
5. `run`-аар ажиллуулж мөрүүдийг JSON массиваар буцаана.

**Загвар** нь консолын **Тохиргоо → AI**-д сонгосон provider ба model, AI-ийн өгөгдлийн бодлогын
хамгаалалтаар ороосон: `llm.Guard(llm.Chat(settings.AIProvider, GEMINI_API_BASE, credentials.AIKey(), settings.AIModel))`. Workspace-ийн
copilot ч мөн `llm.Chat`-ыг ашигладаг — хоёр plane бие биенээ import хийж болохгүй тул kernel-д
(`backend/internal/platform/llm/chat.go`). Provider-ууд, анхдагч model, түлхүүрийн талаар
[AI үйлчилгээ үзүүлэгчид](AI.md).

## Хамгаалалт

Загварын SQL-ийг итгэлгүй гэж үзнэ. `query` (`ask.go`) нь консолын role-оор (`gerege_nexus_operator`)
read-only транзакц нээж, SQL-ийг migration 00210-ийн `dwh.ask` функцэд өгнө; транзакц commit хийгдэхгүй,
үргэлж rollback:

```
BEGIN READ ONLY
SET LOCAL statement_timeout = '5s'
SELECT dwh.ask(<sql>, 200)
ROLLBACK
```

- `dwh.ask` нь `SECURITY DEFINER`, эзэмшигч нь `gerege_nexus_dwh_reader` (NOLOGIN, NOINHERIT, ямар ч role-ийн
  гишүүн биш; `dwh`-д USAGE ба таван хүснэгтэд SELECT — registry, workspace, operator-т юу ч үгүй). SQL
  эзэмшигчийнхээ эрхээр ажиллана. Security-definer функц дотор PostgreSQL `role`-ийг солихыг
  (`SET ROLE`, `set_config('role', …)`) хориглодог тул SQL сессийн role руу буцаж чадахгүй — өмнө нь
  `SET LOCAL ROLE`-ийн ард ажилладаг байсан тул чаддаг байв.
- Функц read-only транзакц, 0 < `statement_timeout` ≤ 5 сек биш бол ажиллахгүй (25000). Дуудах эрх зөвхөн
  `gerege_nexus_operator`-т; PUBLIC, `gerege_nexus_api`-д үгүй.
- Query-г ямар нэг SQL-д наалгүй яг өгсөн хэвээр нь нэг cursor-оор нээнэ (`OPEN … FOR EXECUTE`) — хоёр дахь
  statement алдаа болно; бичилтийг read-only транзакц ба reader-ийн эрх хоёулаа татгалзана.
- Хариу 200 мөрөөр хязгаарлагдана (`maxRows`, функц дотор мөн 200): функц мөрийг давталтаар `FETCH` хийж
  тоолоод хязгаарт хүрмэгц зогсоно. Хязгаар SQL текстэд байхгүй тул асуулга хаалт хааж түүнээс гарч
  чадахгүй. Асуулт 2000 тэмдэгт (`maxQuestion`).
- `selectOnly` нь хоёр дахь давхарга, ойлгомжтой мэдэгдлийн төлөө.

**Migrate-ийн role superuser байх шаардлагатай.** `dwh.ask`-ийг reader-т шилжүүлэх (`ALTER FUNCTION … OWNER`)
нь superuser-ийг шаардана — reader-т `dwh`-д CREATE өгөхгүй. Distribution superuser биш role-оор migrate
хийвэл migration 00210 унахгүй: функц migrate-ийн role-ийнх үлдэж, хэнд ч EXECUTE өгөгдөхгүй (NOTICE гарна) —
тэгэхгүй бол загварын SQL migrate-ийн role-ийн эрхээр ажиллах байсан. Тэр үед «агуулахаас асуух» унтарсан:
`POST /dwh/ask` → 400 «the query did not run; …», серверийн log-д ERROR зөвлөмжтэй (`askIsOff`: context-гүй 42501). Асаахын тулд superuser
`ALTER FUNCTION dwh.ask(text, integer) OWNER TO gerege_nexus_dwh_reader;` ба
`GRANT EXECUTE ON FUNCTION dwh.ask(text, integer) TO gerege_nexus_operator;`-ийг ажиллуулна.

## Унавал / тохируулаагүй бол

| Нөхцөл | Юу болох |
| --- | --- |
| `REPORTS_HOST` хоосон (production) | App байхгүй — 404 |
| `ALLOWED_ORIGINS`-д хост байхгүй | Хөтчийн консол руу хийх дуудлага CORS-оор унана |
| AI түлхүүр тохируулаагүй (`ErrNotConfigured`) | `POST /dwh/ask` → 503 «no AI model is configured: set one under Settings → AI». BI ба ачаалалт хэвийн |
| AI-ийн өгөгдлийн бодлого унтраалттай (`llm.ErrRefused`) | `POST /dwh/ask` → 503 «the AI data policy is off: set it under Settings → ai.data_policy» |
| Загвар JSON-гүй хариулсан | Алдаа «the model did not answer in JSON» |
| Загвар SELECT биш зүйл бичсэн | 400 (`operator.Invalid`) — бичсэн SQL нь мессежид |
| SQL ажиллаагүй (алдаа, 5 сек) | 400 «the query did not run; the server log has the reason» — 500 биш. PostgreSQL-ийн текст schema-г тайлбарладаг тул клиентэд биш, WARN логт |
| Нэг mart ачаалагдаагүй | Бусад нь шинэчлэгдэнэ; `loads` дахь хуучин огноо хэвээр — `/dwh/data`-д харагдана |

## Deploy-д

- nginx: `reports.<домэйн>` → frontend.
- Консолын API-ийн `ALLOWED_ORIGINS`-д `https://reports.<домэйн>`.
- Frontend env-д `REPORTS_HOST`.

Шалгалт: `go test ./internal/console/dwh/` (ачаалалт, BI, AI-ийн SQL `registry` уншиж,
`dwh.loads`-аас устгаж, role сольж чадахгүйг, reader role-ийн эрх яг `dwh`-ийн SELECT болохыг баталдаг
`dwh_db_test.go`).
