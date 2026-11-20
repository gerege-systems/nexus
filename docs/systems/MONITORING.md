# Мониторинг (monitoring.*)

Операторын консолын хажууд, өөрийн дэд домэйн дээр ажилладаг мониторингийн app: API, гадаад
систем, дэд бүтэц, дохиог хугацааны графикаар харуулна. Кодоос уншиж бичсэн (2026-11-19) —
зорилго биш, одоогийн байдал.

[Ажиллагаа](../OPERATIONS.md) · [Runbook](../RUNBOOKS.md) · [Архитектур](../ARCHITECTURE.md) ·
[Нөөцлөлт](BACKUPS.md) · [Баримт бичиг](DOCS_APP.md)

---

## Юу вэ, яагаад тусдаа хост

Консолын нүүр (`/cp`, `GET /health`) нь «одоо ямар байна» гэсэн хураангуй — тоо нэг удаа.
Мониторингийн app нь ижил тоонуудыг **хугацаагаар** харуулна (15м / 1ц / 6ц / 24ц / 7х). 1.62.0-д
(2026-10-28) `monitor.*` / `/monitor` нэрээр нэмэгдэж, 1.63.0-д `monitoring.*` / `/monitoring`
болсон.

Өөрийн session, өөрийн API байхгүй: дэлгэц нь консолын frame
([`portals/admin/console/app-frame.tsx`](../../frontends/classic/src/portals/admin/console/app-frame.tsx)), өгөгдөл ба нэвтрэлт нь
консолын API (`/api/platform/v1`) консолын хост дээр. Тиймээс тусдаа хост нь зөвхөн хаяг —
консолын эрх, аудит, хаягийн жагсаалт бүгд хэвээр үйлчилнэ.

## Тохиргоо

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `MONITOR_HOST` | frontend — [`proxy.ts`](../../frontends/classic/src/proxy.ts), [`app/(console)/monitoring/layout.tsx`](../../frontends/classic/src/app/%28console%29/monitoring/layout.tsx) | анхдагчгүй; local-д `monitoring.nexus.localhost` (`docker-compose.yml`, `makefile`) | App-ийн хост. Нэр нь `MONITOR_HOST` хэвээр, утга нь `monitoring.*` |
| `CONTROL_PLANE_HOST` | frontend ба backend | local-д `admin.nexus.localhost` | Хөтөч API-г энэ хост дээр дуудна (`monitorAPIBase`) |
| `NEXT_PUBLIC_CONTROL_PLANE_API_URL` | frontend (`monitorAPIBase`) | local-д `http://admin.nexus.localhost:8080/api/platform/v1` | Үнэмлэхүй URL тавьсан бол түүнийг шууд хэрэглэнэ |
| `ALLOWED_ORIGINS` | backend | local-д `http://monitoring.nexus.localhost:3000` багтсан | Консолын API-д мониторингийн хостоос credentials-тэй хүсэлт зөвшөөрөх |
| `PROMETHEUS_URL` | backend, `settings.PrometheusURL` (`observability.prometheus_url`) | хоосон | Графикийн эх. Консолын Тохиргооноос ч солигдоно |
| `ALERTMANAGER_URL` | backend, `settings.AlertmanagerURL` | хоосон | «Дохио» дэлгэцийн эх |
| `GRAFANA_URL` | backend, `settings.GrafanaURL` | хоосон | Консолын «дэлгэрэнгүй» холбоос; хоосон бол гарахгүй |
| `SERVICE_URL_MONITOR` | frontend ([`features/site/services-data.ts`](../../frontends/classic/src/features/site/services-data.ts)) | хоосон | Платформын нүүрэнд үйлчилгээний карт; хоосон бол зурагдахгүй |

Production-д deploy хийхэд гурван зүйл зэрэг хэрэгтэй (1.62.0): nginx `monitoring.<домэйн>` →
frontend, frontend env-д `MONITOR_HOST`, консолын API-ийн `ALLOWED_ORIGINS`-д
`https://monitoring.<домэйн>`. Консол ба мониторинг **нэг домэйны дэд домэйн** байх ёстой — cookie
нэг сайтынх байх ёстой.

## Хостын хамгаалалт

`consoleAppHostDecision` ([`shell/control-plane-host.mjs`](../../frontends/classic/src/shell/control-plane-host.mjs))
`proxy.ts`-д `[MONITOR_HOST, "/monitoring"]` хосоор дуудагдана:

| Нөхцөл | Хариу |
| --- | --- |
| `MONITOR_HOST` хоосон | proxy шийдэхгүй; layout ([`portals/admin/console/console-app.ts`](../../frontends/classic/src/portals/admin/console/console-app.ts)) production-д 404, бусад орчинд нээлттэй |
| Мониторингийн хост, `/` | `/monitoring`-ийг хаяг өөрчлөхгүйгээр (rewrite); `/monitoring` → 308 `/` |
| Мониторингийн хост, `/monitoring/*` эсвэл `/brand/*` | зөвшөөрнө (CSP nonce-той) |
| Мониторингийн хост, өөр зам (үүнд `/api` ч орно) | 404 |
| Өөр хост, `/monitoring/*` | 404 (`foreign`) |

CSP-ийн `connect-src`-д `https://${CONTROL_PLANE_HOST}` нэмэгдэнэ — `MONITOR_HOST`,
`REPORTS_HOST`, `BACKUPS_HOST`-ийн аль нэг ба `CONTROL_PLANE_HOST` тохируулсан үед (`proxy.ts`).
`/monitoring` нь `isPublicPath`-д ([`shell/public-routes.ts`](../../frontends/classic/src/shell/public-routes.ts)) байгаа
тул workspace-ийн shell түүнийг өөрийн rail-аар ороохгүй, `/api/v1/me` асуухгүй.

## Нэвтрэлт

Операторын консолын данс, консолын маягт. `ConsoleAppFrame` нь:

- `setConsoleAPI(api)` — хуудаснаас гарах бүх дуудлага консолын хост руу;
- `cp.me()` — `401` бол мониторингийн нүүр хуудас; «Консолоор нэвтрэх» дармагц консолын нэвтрэх
  widget (нууц үг + TOTP, e-ID) popup болж гарна (`SignInPopup`), хуудас шилжихгүй. e-ID-ийн ижил
  төхөөрөмжийн буцалт консолын хост дээр (`/cp?next=…`) буугаад `ReturnToApp`-аар энд буцна. Mock e-ID
  дээр (production биш) карт «Dev: e-ID mock» товчтой;
- гарахад консолын session-ийг өөрийг нь хаана (`cp.signOut()`);
- «Миний данс» нь консолын `/cp/profile` руу (`consoleAddress`).

`cp_session` нь консолын хост дээрх host-only cookie, API өөр хаана ч хариулахгүй
(`HostGate`, [`operator/middleware.go`](../../backend/internal/console/operator/middleware.go)). Тэр нь
консолын хаягийн жагсаалтыг (`CONTROL_PLANE_ALLOWED_CIDRS`) мөн шалгадаг тул жагсаалтаас гадуурх
сүлжээнээс app нээгдэж, API нь 404 өгнө — [Ажиллагаа](../OPERATIONS.md#клиентийн-хаяг-ба-консолын-хаягийн-жагсаалт).

Бүх route `CapTenantRead` асууна — дөрвөн үүрэг (superadmin, operator, support, auditor) бүгд
эзэмшинэ.

## Дэлгэцүүд

| Зам | Файл | Юу харуулна | Эх |
| --- | --- | --- | --- |
| `/monitoring` | [`page.tsx`](../../frontends/classic/src/app/%28console%29/monitoring/page.tsx) | Тойм: RPS, алдааны хувь (босго 1%), p95, идэвхтэй дохионы тоо; RPS, алдаа, p95, CPU, санах ойн график | `/health` + `rps`, `error_rate`, `p95`, `cpu`, `memory` |
| `/monitoring/api` | [`api/page.tsx`](../../frontends/classic/src/app/%28console%29/monitoring/api/page.tsx) | Хүсэлт хариултын төлөвийн кодоор, RPS, алдаа, p95 | `requests_by_status`, `rps`, `error_rate`, `p95` |
| `/monitoring/external` | [`external/page.tsx`](../../frontends/classic/src/app/%28console%29/monitoring/external/page.tsx) | Гадаад систем бүр өөрийн шугамаар — алдааны хувь ба p95 | `external_error_rate`, `external_p95` |
| `/monitoring/infra` | [`infra/page.tsx`](../../frontends/classic/src/app/%28console%29/monitoring/infra/page.tsx) | CPU, санах ой, диск, Postgres-ийн холболт (%) | `cpu`, `memory`, `disk`, `postgres_connections` |
| `/monitoring/alerts` | [`alerts/page.tsx`](../../frontends/classic/src/app/%28console%29/monitoring/alerts/page.tsx) | Alertmanager одоо юу дуугарч байгаа: нэр, тайлбар, severity, чимээгүйлсэн эсэх, эхэлсэн цаг | `/health` → `alerts` |

Дохионы жагсаалтад чимээгүйлээгүй нь эхэндээ, дотроо `severity = page` эхэндээ. Хугацааны
сонголт ба `ChartCard` нь `features/monitor/parts`-аас; графикууд минут тутам шинэчлэгдэнэ (1.62.0).

## Backend

[`backend/internal/console/observability`](../../backend/internal/console/observability/handlers.go) —
консолын «нэвтэрсэн» бүлэгт холбогдоно (`internal/console/service.go`).

| Endpoint | Эрх | Юу |
| --- | --- | --- |
| `GET /api/platform/v1/health` | `CapTenantRead` | Консолын нүүр: API-ийн RED, гадаад систем, дэд бүтцийн gauge, дохио, арын ажил, нөөцлөлт, каталог, хувилбар |
| `GET /api/platform/v1/metrics/series?names=…&range=…` | `CapTenantRead` | Нэрлэсэн цуваа хугацаагаар (Prometheus `query_range`) |
| `GET /api/platform/v1/report-schedules` | `CapTenantRead` | Нүүрэнд тоологдож буй товлосон тайлан |

**Утсаар PromQL дамжихгүй.** Хөтөч нэрээс сонгоно, нэр бүрийн ард байгаа query нь `/health`-ийн
нэг тоотой ижил ([`series.go`](../../backend/internal/console/observability/series.go)) — графикийн шугам
ба нүүрний тоо хоёр өөр утгатай байж чадахгүй.

| Нэр | Юу | Хуваалт |
| --- | --- | --- |
| `rps`, `error_rate`, `p95` | `http_server_request_duration_seconds` — 5м-ийн rate; алдаа нь `5..` | — |
| `requests_by_status` | хүсэлт/сек | `http_response_status_code` |
| `external_error_rate`, `external_p95` | `external_request_duration_seconds`, 15м | `system` |
| `cpu`, `memory`, `disk` | node exporter, % | — |
| `postgres_connections` | `pg_stat_activity_count` / `pg_settings_max_connections` (postgres exporter), % | — |

Хугацаа ба алхам: `15m`/15с, `1h`/1м, `6h`/2м, `24h`/5м, `7d`/30м — шугам хэдэн зуун цэгээс
хэтрэхгүй. Нэг хүсэлтэд 12 нэр хүртэл. Мэдэгдэхгүй нэр эсвэл хугацаа ирвэл бүхэлд нь `400 unknown
series or range`.

Хэмжүүрүүдийг өөрөө `backend/internal/platform/telemetry` гаргана
([`metrics.go`](../../backend/internal/platform/telemetry/metrics.go),
[`external.go`](../../backend/internal/platform/telemetry/external.go)): `system` label нь хаалттай
жагсаалт (`eid`, `esign`, `gemini`, `emailverify`, `gerege_api`, `registry`, `apns`), байгууллагын label ямар ч хэмжүүрт
байхгүй. Дэлгэрэнгүй — [Ажиглалт](../OPERATIONS.md#ажиглалт).

### Өнгөний босго (`/health`)

`tone()` нэг функц тул «шар» хаана ч ижил утгатай:

| Gauge | Шар | Улаан |
| --- | --- | --- |
| `disk` | 80% | 90% |
| `memory` | 85% | 95% |
| `postgres_connections` | 70% | 85% |
| `redis_memory` (зөвхөн `/health`-д) | 80% | 90% |
| Гадаад системийн алдааны хувь | 5% | 20% |

## Prometheus байхгүй эсвэл унасан үед

- `PROMETHEUS_URL` хоосон → `monitoring: false`; дэлгэц тэгээр биш «PROMETHEUS_URL тохируулаагүй»
  гэсэн мэдэгдэл харуулна (`cp.message.no_monitoring`). Хөгжүүлэлтийн машин бүр ийм байдалд байна.
- Нэг цуваа уншигдаагүй → тэр цуваа л `error: "could not read"`, бусад нь зурагдана. Prometheus-д
  өгөгдөлгүй цуваа `measured: false` — хавтгай тэг биш, «хэмжээгүй».
- NaN ба ±Inf цэгүүд хаягдана — графикт тэг биш завсар.
- `/health` хэзээ ч 500 өгөхгүй: хэсэг бүр бие даан унана. Prometheus унасан ч Alertmanager-ийн
  жагсаалт ба өгөгдлийн сангаас уншдаг хэсгүүд (арын ажил, нөөцлөлт, каталог) хэвээр.
- Нэг асуулга 5 секундээр хязгаарлагдана (`monitoringTimeout`). Monitoring client нь link-local
  (169.254.169.254), multicast, unspecified хаяг руу залгахгүй, redirect дагахгүй.
- Хариу ирэхгүй үед дэлгэцийн дээд хэсэгт `MonitorNotice` алдааг хэлнэ.

## `/monitor` → `/monitoring`

1.63.0 (2026-10-28): «monitor» биш «monitoring» — app-ийн нэртэй тааруулав. Хост production-д
хараахан нээгдээгүй байсан тул хуучин хаягаас шилжүүлэлт **байхгүй**: `proxy.ts`-ийн `MOVED`-д
`/monitor` ороогүй, `/monitor` нь энгийн 404. Хувьсагчийн нэр `MONITOR_HOST`, компонентын хавтас
`features/monitor/*` хэвээр.

## Local-д

```sh
make dev-backend    # ALLOWED_ORIGINS-д monitoring.nexus.localhost:3000 багтсан
make dev-frontend   # MONITOR_HOST=monitoring.nexus.localhost
# http://monitoring.nexus.localhost:3000/monitoring
```

Бодит график хэрэгтэй бол local Prometheus-ийн хаягийг `PROMETHEUS_URL`-д (эсвэл консолын
Тохиргоонд) өгнө; үгүй бол «тохируулаагүй» мэдэгдэл гарна.

## Дохио ирэхэд

Дохионы нэрээр [Runbook](../RUNBOOKS.md)-ийг нээнэ: API, гадаад систем, инфраструктур, консолын
хэсэгтэй. Ажиглалтын стек (Prometheus, Loki, Grafana, Alertmanager) энэ репод байхгүй — хаагдсан
nexus.gerege.mn-тэй хамт хасагдсан ([Ажиллагаа](../OPERATIONS.md#ажиглалт)).
