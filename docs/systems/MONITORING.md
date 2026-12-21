# Мониторинг

Хоёр давхарга, хоёр уншигч. **Оператор** платформын API, гадаад систем, дэд бүтцийг консол дотроос
хугацааны графикаар харна. **Байгууллага ба хүн** өөрийн workspace-д одоо юу болж байгааг «Тайлан»
хуудсан дээрх картаас харж, дэлгэрэнгүйг хэрэглэгчийн Grafana-д нээнэ. Кодоос уншиж бичсэн
(2026-11-28) — зорилго биш, одоогийн байдал.

[Ажиллагаа](../OPERATIONS.md) · [Runbook](../RUNBOOKS.md) · [Архитектур](../ARCHITECTURE.md) ·
[Консол](CONSOLE.md) · [Нөөцлөлт](BACKUPS.md)

---

## Тусдаа хост байхгүй

1.62.0–1.182.0-д мониторинг `monitoring.<домэйн>` гэсэн өөрийн хост дээр (`MONITOR_HOST`, `/monitoring`)
ажилладаг байв. 2026-11-28-нд тэр хост хасагдсан: дэлгэцүүд консол дотор орж, `MONITOR_HOST`,
`SERVICE_URL_MONITOR`, `ALLOWED_ORIGINS` дахь мониторингийн origin, nginx-ийн vhost хэрэггүй болсон.
Хуучин хаягаас шилжүүлэлт байхгүй — `/monitoring` нь энгийн 404.

Deploy хийхдээ хасах зүйл: nginx-ийн `monitoring.<домэйн>` vhost ба сертификат, frontend-ийн
`MONITOR_HOST`, `SERVICE_URL_MONITOR`, backend-ийн `ALLOWED_ORIGINS` дахь `https://monitoring.<домэйн>`.

## Операторын график (консол › Ops › «Хяналт»)

Консолын нүүр ба `/cp/ops` нь «одоо ямар байна» гэсэн тоо. Доорх дэлгэцүүд ижил тоонуудыг
**хугацаагаар** харуулна (15м / 1ц / 6ц / 24ц / 7х), минут тутам шинэчлэгдэнэ. Консолын session,
консолын API (`/api/platform/v1`) — нэг хост дээр, CORS хэрэггүй. Цэс нь
[`console/apps/builtin.go`](../../backend/internal/console/apps/builtin.go)-ийн Ops апп.

| Зам | Файл | Юу харуулна | Эх |
| --- | --- | --- | --- |
| `/cp/ops/monitoring` | [`page.tsx`](../../frontends/modern/src/app/cp/ops/monitoring/page.tsx) | RPS, алдааны хувь (босго 1%), p95, идэвхтэй дохионы тоо; RPS, алдаа, p95, CPU, санах ойн график | `/health` + `rps`, `error_rate`, `p95`, `cpu`, `memory` |
| `/cp/ops/monitoring/api` | [`api/page.tsx`](../../frontends/modern/src/app/cp/ops/monitoring/api/page.tsx) | Хүсэлт хариултын төлөвийн кодоор, RPS, алдаа, p95 | `requests_by_status`, `rps`, `error_rate`, `p95` |
| `/cp/ops/monitoring/external` | [`external/page.tsx`](../../frontends/modern/src/app/cp/ops/monitoring/external/page.tsx) | Гадаад систем бүр өөрийн шугамаар — алдааны хувь ба p95 | `external_error_rate`, `external_p95` |
| `/cp/ops/monitoring/infra` | [`infra/page.tsx`](../../frontends/modern/src/app/cp/ops/monitoring/infra/page.tsx) | CPU, санах ой, диск, Postgres-ийн холболт (%) | `cpu`, `memory`, `disk`, `postgres_connections` |
| `/cp/ops/alerts` | консолын өөрийн дэлгэц | Alertmanager одоо юу дуугарч байгаа | `/health` → `alerts` |

Хугацааны сонголт ба `ChartCard` нь [`portals/admin/monitor/parts.tsx`](../../frontends/modern/src/portals/admin/monitor/parts.tsx)-д.

### Backend

[`backend/internal/console/observability`](../../backend/internal/console/observability/handlers.go) —
консолын «нэвтэрсэн» бүлэгт. Бүх route `CapTenantRead` асууна (дөрвөн үүрэг бүгд эзэмшинэ).

| Endpoint | Юу |
| --- | --- |
| `GET /api/platform/v1/health` | Консолын нүүр: API-ийн RED, гадаад систем, дэд бүтцийн gauge, дохио, арын ажил, нөөцлөлт, каталог, хувилбар |
| `GET /api/platform/v1/metrics/series?names=…&range=…` | Нэрлэсэн цуваа хугацаагаар (Prometheus `query_range`) |
| `GET /api/platform/v1/report-schedules` | Нүүрэнд тоологдож буй товлосон тайлан |

**Утсаар PromQL дамжихгүй.** Хөтөч нэрээс сонгоно, нэр бүрийн ард байгаа query нь `/health`-ийн
нэг тоотой ижил ([`series.go`](../../backend/internal/console/observability/series.go)).

| Нэр | Юу | Хуваалт |
| --- | --- | --- |
| `rps`, `error_rate`, `p95` | `http_server_request_duration_seconds` — 5м-ийн rate; алдаа нь `5..` | — |
| `requests_by_status` | хүсэлт/сек | `http_response_status_code` |
| `external_error_rate`, `external_p95` | `external_request_duration_seconds`, 15м | `system` |
| `cpu`, `memory`, `disk` | node exporter, % | — |
| `postgres_connections` | `pg_stat_activity_count` / `pg_settings_max_connections`, % | — |

Хугацаа ба алхам: `15m`/15с, `1h`/1м, `6h`/2м, `24h`/5м, `7d`/30м. Нэг хүсэлтэд 12 нэр хүртэл;
мэдэгдэхгүй нэр эсвэл хугацаа бол `400 unknown series or range`. Хэмжүүрт байгууллагын label
байхгүй ([Ажиглалт](../OPERATIONS.md#ажиглалт)) — тиймээс tenant-ийн тоо Prometheus-ээс биш,
өгөгдлийн сангаас гарна (доор).

Өнгөний босго (`/health`, `tone()`): диск 80/90%, санах ой 85/95%, Postgres-ийн холболт 70/85%,
Redis-ийн санах ой 80/90%, гадаад системийн алдаа 5/20%.

### Prometheus байхгүй эсвэл унасан үед

- `PROMETHEUS_URL` хоосон → `monitoring: false`; дэлгэц тэг биш, «тохируулаагүй» гэсэн мэдэгдэл
  харуулна. Хөгжүүлэлтийн машин бүр ийм.
- Нэг цуваа уншигдаагүй → тэр цуваа л `error: "could not read"`. Өгөгдөлгүй цуваа `measured: false`.
- `/health` хэзээ ч 500 өгөхгүй: хэсэг бүр бие даан унана. Нэг асуулга 5 секундээр хязгаарлагдана.

Тохиргоо: `PROMETHEUS_URL`, `ALERTMANAGER_URL`, `GRAFANA_URL` (операторын дотоод Grafana руу
«дэлгэрэнгүй» холбоос) — консолын Тохиргооноос ч солигдоно. Ажиглалтын стек (Prometheus, Loki,
дотоод Grafana, Alertmanager) энэ репод байхгүй.

### Хуваалцсан Prometheus

Нэг Prometheus хэд хэдэн суулгацыг уншдаг бол консолын асуулгууд job-оор шүүгдэхгүй — бусдын
траффик энэ суулгацынх мэт харагдана. `PROMETHEUS_SELECTOR` (хаалтгүй label matcher-ууд, жишээ нь
`job="geregeapp"`) асуулга бүрийн хэмжүүр бүрт нэмэгдэнэ; хост ба өгөгдлийн сангийн хэмжүүрт
(`node_*`, `pg_*`, `redis_*`) `PROMETHEUS_HOST_SELECTOR` (жишээ нь `instance="10.131.0.20"`), хоосон бол
эхнийх. Буруу утга шүүлтүүргүй асуулга болж хувирахгүй — самбар «уншиж чадсангүй» болно.
Кодод: `backend/internal/console/observability/scope.go`; асуулга бүр хэмжүүрээ `name{}` хэлбэрээр
бичих ёстой (`TestEveryMetricHasBraces`).

## Workspace-ийн шууд мониторинг («Тайлан» хуудас)

Байгууллагын «Тайлан» (`/org/<slug>/reports`) хуудасны дээд хэсэгт бараан картууд:
[`features/monitoring/reports-home.tsx`](../../frontends/modern/src/features/monitoring/reports-home.tsx).
Карт бүр нэг самбар — нэр, хариулдаг асуулт, 3–4 гол тоо (тус бүр төлөвтэй), «Grafana-д нээх».
Апп дотор график зурахгүй; дэлгэрэнгүй бүгд Grafana-д. 30 секунд тутам шинэчлэгдэнэ; асуудалтай
карт эхэндээ (улаан → шар → ногоон). Хэрэглэгчийн Grafana тохируулаагүй суулгацад энэ хэсэг огт
харагдахгүй — тайлан хэвээр.

### Хэн юу харах вэ

| Хүрээ | Хэн | Юу |
| --- | --- | --- |
| `me` «Миний» | Workspace-ийн гишүүн бүр | Зөвхөн өөрийн үйлдэл, нэвтрэлт, сесс |
| `org` «Байгууллага» | Байгууллагын админ | Байгууллагын нийлбэр тоо |

Эрхгүй хүрээ харагдахгүй (идэвхгүй биш — байхгүй). Хэн, аль workspace гэдгийг **сервер** session-оос
(Grafana асуухад хүний өөрийн токеноос) уншина; хаяг, самбарын хувьсагч зөвхөн нарийсгана, байгууллага
нэрлэж чадахгүй. Query бүр тэр workspace-д холбогдсон холболтоор явна (`dbguard`, RLS).
`TestAWorkspacesFiguresAreItsOwn` үүнийг барина. Самбар нээсэн бүрийг аудитад
(`monitoring.dashboard_opened`) бичнэ.

### API

[`backend/internal/workspace/monitor`](../../backend/internal/workspace/monitor/monitor.go):

| Endpoint | Нэвтрэлт | Юу |
| --- | --- | --- |
| `GET /api/v1/monitoring/cards?scope=&range=` | session | Боломжит хүрээнүүд ба тэр хүрээний картууд |
| `GET /api/v1/monitoring/series?names=&scope=&range=` | session | Нэрлэсэн цуваа: одоогийн тоо, өмнөх үе, шугам |
| `GET /api/v1/monitoring/open/{uid}?scope=&range=` | session | Аудитад бичээд Grafana-гийн самбар руу шилжүүлнэ |
| `GET /api/v1/monitoring/grafana/{whoami,series,points,stats}` | Bearer — хүний өөрийн токен | Хэрэглэгчийн Grafana-гийн datasource |

Хугацаа: `24h` (цагаар), `7d`, `30d` (өдрөөр). Нэг хүсэлтэд 12 нэр хүртэл; мэдэгдэхгүй нэр `400`,
өөр хүрээний нэр хариунд орохгүй.

| Нэр | Хүрээ | Юу |
| --- | --- | --- |
| `members` | org | Идэвхтэй гишүүд (одоо, цонхны эхэнд) |
| `active_people` | org | Цонхонд үйлдэл хийсэн хүн |
| `actions` | org | Аудитын мөр |
| `apps` | org | Идэвхтэй суулгасан апп |
| `sign_ins` | org | Амжилттай нэвтрэлт |
| `join_requests` | org | Хүлээж буй элсэх хүсэлт — 0-ээс их бол шар |
| `seats` | org | Хэрэглэгчийн хязгаарын хэдэн хувь дүүрсэн (80% шар, 100% улаан); хязгааргүй бол тоо биш «Хязгаар тавиагүй» |
| `me_actions`, `me_sign_ins`, `me_sessions` | me | Өөрийн үйлдэл, нэвтрэлт, нээлттэй сесс |

Цөм зөвхөн өөрийн мэддэг зүйлийг (хүн, үйлдэл, апп, элсэх хүсэлт) тоолно — бизнесийн үзүүлэлт
distribution-ийх ([APPS.md §0](../APPS.md#0-хатуу-дүрэм-nexus-дээр-бизнесийн-апп-хөгжүүлэхгүй)).
Зөвхөн тоо: мөрийн агуулга, хүний нэр гарахгүй.

## Хэрэглэгчийн Grafana ба загвар самбарууд

[`deploy/grafana`](../../deploy/grafana/README.md) — платформ бүр өөртөө суулгах **загвар**: нэг image,
ялгаа нь зөвхөн орчны хувьсагч. Операторын дотоод Grafana биш (тэр бүх төслийн лог, дэд бүтцийг
барьдаг, хэрэглэгч хэзээ ч орохгүй).

- **Нэвтрэлт** — платформ өөрөө (OIDC). Client `nexus-monitor`-ийг backend асахдаа бүртгэж, нууцыг
  орчинтой нийцүүлнэ (`EnsureMonitorClient`). Хүн workspace бүрт нэг удаа зөвшөөрөл өгнө. Бүгд
  Viewer; нэвтрэх маягт, Explore, alerting, snapshot, нийтийн самбар унтраалттай.
- **Datasource** — ганц: платформын `/api/v1/monitoring/grafana`, «Forward OAuth identity»-ээр хүний
  өөрийн токеныг дамжуулна. Зөвхөн `nexus-monitor`-т, хүнд олгосон, хүчинтэй токенд хариулна.
- **Самбар** — кодоор: [`boards.mjs`](../../deploy/grafana/boards.mjs) → `dashboards/*.json`.
  **Нэг багц, бүх tenant-д ижил** — аль workspace-ийн тоо гэдгийг токен шийднэ, самбарын эхэнд
  workspace-ийн нэр бичигдэнэ.
- **Каталог** — «Тайлан» хуудасны картуудыг backend Grafana-гийн `monitor` хавтаснаас уншина
  (минутад нэг удаа). Самбарын шошго: `scope:<хүрээ>`, `stat:<n>:<цуваа>`, `order:<n>`; нэр нь
  картын нэр, тайлбар нь асуулт. Grafana-д самбар нэмэхэд frontend өөрчлөхгүйгээр карт гарна.

| Самбар | Хүрээ | Асуулт | Тоонууд |
| --- | --- | --- | --- |
| Байгууллагын тойм | org | Хүмүүс идэвхтэй ажиллаж байна уу? | `members`, `active_people`, `actions`, `apps` |
| Хандалт ба эрх | org | Хэн орж ирж байна, эрх хүрэх үү? | `sign_ins`, `join_requests`, `seats` |
| Миний тойм | me | Би энд юу хийсэн бэ? | `me_actions`, `me_sign_ins`, `me_sessions` |

`TestEveryDashboardNamesSeriesOfItsOwnReach` — репо дахь самбар бүр байгаа цуваа, өөрийн хүрээг
нэрлэсэн эсэхийг барина.

### Тохиргоо (backend)

| Хувьсагч | Юу |
| --- | --- |
| `MONITOR_GRAFANA_URL` | Хүмүүсийн нээх хаяг. Хоосон бол шууд мониторинг байхгүй |
| `MONITOR_GRAFANA_INTERNAL_URL` | Backend самбарын жагсаалтыг уншдаг хаяг (анхдагч: дээрхтэй ижил) |
| `MONITOR_OAUTH_SECRET` | `nexus-monitor` client-ийн нууц — Grafana-гийнхтай ижил |
| `MONITOR_GRAFANA_ADMIN_PASSWORD` | Grafana-гийн admin — зөвхөн жагсаалт уншихад |

Grafana-гийн талын хувьсагчид: [`deploy/grafana/README.md`](../../deploy/grafana/README.md).

### Grafana унасан үед

Хуудас нээгдэнэ, тайлан ажиллана. Карт «Одоогоор холбогдохгүй байна» гэж хэлнэ, тоо зурахгүй —
тэг харуулахгүй. Нэг цуваа уншигдаагүй бол тэр мөр л «Уншиж чадсангүй».

## Local-д

```sh
make dev-grafana                                              # http://localhost:3300
MONITOR_GRAFANA_URL=http://localhost:3300 make dev-backend
make dev-frontend
# http://nexus.localhost:3000/org/<slug>/reports — картууд; http://admin.nexus.localhost:3000/cp/ops/monitoring — график
```

Операторын бодит график хэрэгтэй бол local Prometheus-ийн хаягийг `PROMETHEUS_URL`-д өгнө.

## Дохио ирэхэд

Дохионы нэрээр [Runbook](../RUNBOOKS.md)-ийг нээнэ.
