# Дэд домэйнууд — тойм

Платформын хажууд өөр өөр hostname дээр ажилладаг appууд: консол, мониторинг, дата агуулах,
нөөцлөлт, баримт, хөгжүүлэгчийн сайт, AI туслахын MCP хост, embed. Бүгд нэг Next.js frontend ба нэг Go API — hostname л
тэднийг салгана. Кодоос уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн байдал.

[Гадаад системүүд](README.md) · [Консол](CONSOLE.md) · [Мониторинг](MONITORING.md) ·
[Дата агуулах](DWH.md) · [Нөөцлөлт](BACKUPS.md) · [Баримт](DOCS_APP.md) ·
[Хөгжүүлэгч](DEVELOPER.md) · [Ажиллагаа](../OPERATIONS.md)

---

## Зураглал

| Хост | Хувьсагч | Зам | Хэн хэрэглэдэг | Session / нэвтрэлт | Backend API | Хуудас |
| --- | --- | --- | --- | --- | --- | --- |
| `admin.nexus.gerege.net` | `CONTROL_PLANE_HOST` | `/cp` | Оператор | `cp_session` (host-only, `SameSite=Strict`, 8 цаг / 30 мин идэвхгүй), нууц үг + TOTP эсвэл e-ID QR | `/api/platform/v1/*` | [CONSOLE.md](CONSOLE.md) |
| `monitoring.*` | `MONITOR_HOST` | `/monitoring` | Оператор | Консолынх — өөрийн session байхгүй | Консолын API, консолын хост дээр (`/metrics/series` …) | [MONITORING.md](MONITORING.md) |
| `reports.*` | `REPORTS_HOST` | `/dwh` | Оператор | Консолынх | Консолын API (`/dwh/overview`, `/dwh/ask`, `/dwh/load`) | [DWH.md](DWH.md) |
| `backups.*` | `BACKUPS_HOST` | `/backups` | Оператор | Консолынх | Консолын API (`/backups`, `/backups/restore-test`) | [BACKUPS.md](BACKUPS.md) |
| `docs.*` (статик MkDocs: `docs.nexus.gerege.net`) | `DOCS_HOST` | `/docs` | Хэн ч | Байхгүй — нээлттэй | Байхгүй (build үед бэлдсэн агуулга) | [DOCS_APP.md](DOCS_APP.md) |
| `developer.*` | `DEVELOPER_HOST` | `/dev` | Хөгжүүлэгч, байгууллагын хүн | Платформын өөрийн session (`session_token`, e-ID нэвтрэлт), cookie host-only | `/api/v1/*` ижил хост дээр | [DEVELOPER.md](DEVELOPER.md) |
| `embed.nexus.gerege.net` | (`EMBED_FRAME_ANCESTORS`, backend `EMBED_HOSTS`) | `/embed` | Telegram, өөр Nexus зэрэг host доторх хэрэглэгч | Host-ийн launch-аар; cookie `SameSite=None; Partitioned` | `/api/v1/*` | [../MINI_APPS.md](../MINI_APPS.md) |
| `mcp.nexus.gerege.net` | `MCP_HOST` (backend ба frontend) | `/assistants` (`/`), `/mcp` нь backend-ийнх | AI туслах (Claude, ChatGPT, Gemini CLI) ба хүн | OAuth token (`nexus.send`), нэвтрэлт үндсэн хост дээр | `POST /mcp`, `/.well-known/oauth-protected-resource` | [AI_CONNECTORS.md](AI_CONNECTORS.md) |

Production нэрийг код эсвэл баримт хэлсэн газар л бичив: `admin.nexus.gerege.net` ба статик
`docs.nexus.gerege.net` — [OPERATIONS.md](../OPERATIONS.md) «Үйлчилгээний хаягууд»,
`embed.nexus.gerege.net` — [MINI_APPS.md](../MINI_APPS.md). Мониторингийн хостыг changelog 1.63.0
«production-д хараахан нээгдээгүй» гэнэ; `reports.*`, `backups.*`, Next-ийн `docs.*`-ийн хувьд
changelog зөвхөн `<нэр>.<домэйн>` жишээ өгнө. Хөгжүүлэгчийн сайтыг кодын тайлбар
`developer.gerege.mn` гэж нэрлэдэг ([control-plane-host.mjs](../../frontends/classic/src/shell/control-plane-host.mjs)).
`mcp.nexus.gerege.net` — [AI_CONNECTORS.md](AI_CONNECTORS.md).

## Хостын хамгаалалт хэрхэн ажилладаг

Хүсэлт бүр эхлээд [`frontends/classic/src/proxy.ts`](../../frontends/classic/src/proxy.ts)-ээр (Next 16-ийн middleware)
дамжина. Шийдвэрийн функцууд нь dependency-гүй
[`shell/control-plane-host.mjs`](../../frontends/classic/src/shell/control-plane-host.mjs)-д — Next асаалгүй Node-оор
тестлэгдэнэ. Дараалал: консол → хөгжүүлэгч → консолын appууд (`MONITOR_HOST`, `REPORTS_HOST`,
`BACKUPS_HOST`, `DOCS_HOST`, `MCP_HOST` → `/assistants`) → `MOVED` шилжүүлэлт → embed → native
бүрхүүлийн шугам.

| Шийдвэр | Хэзээ | Хариу |
| --- | --- | --- |
| `rewrite` | Өөрийн хост дээр `/` | Угтварын (`/cp`, `/dev`, `/monitoring` …) хуудсыг хаяг өөрчлөхгүйгээр үзүүлнэ — хаяг цэвэр |
| `redirect` | Өөрийн хост дээр яг угтвар (`/cp`, `/dwh` …) | 308 → `/`, query хэвээр (`?next=`) |
| `allow` | Өөрийн хост дээр өөрийн угтвар | CSP-тэй `next()` |
| `not-found` | Өөрийн хост дээр өөр зам | 404, `Cache-Control: no-store` |
| `foreign` | Өөр хост дээр `/dev`, `/monitoring`, `/dwh`, `/backups`, `/docs`, `/assistants` (хувьсагч нь тавигдсан үед) | 404 |
| `elsewhere` | Өөр хост дээр `/cp…` | 308 → консолын хост (зам, query хэвээр) |
| `other-host` | Хувьсагч хоосон, эсвэл энэ хостын асуудал биш | Дараагийн шалгалт руу |

- **Хост бүр юуг эзэмшдэг.** Консол — `/cp` ба `/api/platform/v1` (сүүлийнх нь local-д; production-д
  nginx түүнийг Next-ээс өмнө backend руу явуулна). Хөгжүүлэгч — `/dev`, `/login`, `/auth/eid/callback`,
  `/api`, `/oauth2`, `/.well-known`, `/brand`, учир нь түүний session платформынх. Консолын appууд — өөрийн
  угтвар ба `/brand`; API-гүй.
- **`/cp` л шилжүүлэгдэнэ.** Консол өөрийн хост руу нүүсэн тул хуучин холбоос, bookmark 308-аар хүрнэ.
  Бусад угтвар (`/dev`, `/monitoring` …) өөр хост дээр 404: layout-ын `notFound()` хариу stream
  эхэлсний дараа 200 + not-found хуудас болж ирж болдог тул middleware түрүүлж хариулна.
- **`Vary: Host`** шийдвэр бүрийн хариунд (redirect, allow, 404) тавигдана — нэг URL хостоос хамаарч өөр
  хариутай тул завсрын кэш хольж болохгүй.
- **Хувьсагч хоосон.** Proxy `other-host` гээд алгасна; дараа нь layout шийднэ:
  `app/cp/layout.tsx`, `app/dev/layout.tsx` ба [`portals/admin/console/console-app.ts`](../../frontends/classic/src/portals/admin/console/console-app.ts)
  (`monitoring`, `dwh`, `backups`) нь `NODE_ENV=production` үед `notFound()` — тохируулаагүй
  суулгацад тэр app **байхгүй**. Production биш үед аль ч хост дээр нээгдэнэ (`npm run dev`-д).
  `app/(public)/docs/layout.tsx` ба `app/(public)/assistants` хостыг шалгадаггүй: `DOCS_HOST`,
  `MCP_HOST` хоосон бол `/docs`, `/assistants` аль ч хост дээр нээлттэй.
- **Хөрөнгө.** `proxy.ts`-ийн `matcher` нь `_next/static`, `public/`-ийн файлууд, `brand/`, `r/`-ийг
  алгасна — `theme-init.js`, `sw.js` консолын хост дээр ч 404 болохгүй.
- **Гурван давхарга.** Консолын хувьд ижил дүрмийг backend дахин шалгана
  (`operator.HostGate`, [CONSOLE.md](CONSOLE.md)) — буруу Host-той хүсэлт 404. Хувьсагчийг
  `NEXT_PUBLIC_*` биш серверээс уншдаг: консолын hostname олон нийтийн bundle-д орох ёсгүй.

## Яагаад тусдаа хост

Cookie hostname-аар хязгаарлагдана. Тусдаа нэр = тусдаа ambient authority
([OPERATIONS.md](../OPERATIONS.md)). `cp_session` нь консолын хост дээр host-only,
`SameSite=Strict` (`backend/internal/console/operator/session.go`); tenant талын cookie өөр
нэртэй, хоёр нь хэзээ ч бие биенийхээ оронд хариулахгүй. Байгууллагын админы данс хулгайлагдсан ч
консолд хүрэхгүй.

Үүнээс гарах үр дагавар — impersonation: консол cookie-г платформын хост дээр тавьж чадахгүй тул нэг
удаагийн token гаргаж, платформын тал (`/api/v1/auth/impersonation/redeem`) түүнийг session болгоно
([CONSOLE.md](CONSOLE.md)).

## Консолын session-ийг зээлдэг appууд

`monitoring.*`, `reports.*`, `backups.*` өөрийн session, өөрийн API-гүй. Оператор консолын API-д,
**консолын хост дээр** нэвтэрнэ, учир нь `cp_session` тэнд л байдаг, API өөр хаана ч хариулдаггүй.

- **Сервер тал** — [`portals/admin/console/console-app.ts`](../../frontends/classic/src/portals/admin/console/console-app.ts) `consoleAppAddresses`:
  хостын хамгаалалт, API-ийн хаяг (`monitorAPIBase`: `https://<CONTROL_PLANE_HOST>/api/platform/v1`,
  эсвэл бүрэн `NEXT_PUBLIC_CONTROL_PLANE_API_URL` өгсөн бол түүнийг) ба «Миний данс» холбоос
  (консолын `/cp/profile`).
- **Клиент тал** — [`portals/admin/console/app-frame.tsx`](../../frontends/classic/src/portals/admin/console/app-frame.tsx):
  консолын frame, appын цэс, `cp.me()`-ээр session; appын нүүрэн дээрх «Консолоор нэвтрэх» нь консолын
  нэвтрэх widget-ийг (нууц үг + TOTP, e-ID байвал e-ID) popup болгож нээнэ (`SignInPopup`). e-ID-ийн
  ижил төхөөрөмжийн буцалт консолын хост дээр (`/cp?next=<appын хаяг>`) буудаг тул `app/cp/layout.tsx`-ийн
  `ReturnToApp` операторыг буцаана — зөвхөн `MONITOR_HOST`, `REPORTS_HOST`, `BACKUPS_HOST`-ийн хаяг руу
  (open redirect биш). Гарах нь консолын session-ийг дуусгана.
- **CORS.** Консолын API-ийн `ALLOWED_ORIGINS`-д app бүрийн origin заавал байна, эс бөгөөс
  credentialed дуудлага хариугүй. Жагсаалтыг таслалаар, зайг тайрч уншина
  (`backend/internal/platform/security/security.go`); production-д `ALLOWED_ORIGINS` заавал
  (`backend/internal/platform/config/production.go`).
- **Нэг сайт.** `SameSite=Strict` cookie cross-origin fetch-д дагалдахын тулд хоёр хост нэг домэйны
  дэд домэйн байх ёстой (changelog 1.62.0).
- **CSP.** `proxy.ts` `connect-src`-д `https://<CONTROL_PLANE_HOST>`-ийг
  `MONITOR_HOST`, `REPORTS_HOST`, `BACKUPS_HOST`-ийн аль нэг ба `CONTROL_PLANE_HOST` хоёулаа
  тавигдсан үед нэмнэ. `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CONTROL_PLANE_API_URL`-ийн origin ч мөн
  нэмэгдэнэ. `form-action` нь зөвхөн `'self'` — консолын хост түүнд орохгүй.

Консол унасан эсвэл `CONTROL_PLANE_HOST` хоосон бол эдгээр appууд нэвтэрч чадахгүй — тэдний бүх өгөгдөл
консолын API-гаас ирдэг. Хөгжүүлэгчийн сайт ба `docs.*` консолоос хамаардаггүй.

## Embed

`embed.*` хувьсагчаар биш, hostname-ын эхний шошгоор танигдана (`isEmbedHost`:
`shared/miniapp-guest.ts`, backend `security.IsEmbedHost`). Энэ ганц хост л frame-д орж болно:
`frame-ancestors` = `EMBED_FRAME_ANCESTORS`-ийн https origin-ууд (`embedFrameAncestors` — https биш
утгыг хаяна, хоосон бол `'none'`, зөвхөн top-level webview). `/` ба `/login` → `/embed`. Бусад бүх хост
`frame-ancestors 'none'`. Дэлгэрэнгүй: [MINI_APPS.md](../MINI_APPS.md).

## Local хөгжүүлэлт

`*.localhost` нь хөтөчид өөрөө `127.0.0.1` руу шийдэгдэнэ — DNS, hosts файл хэрэггүй.
[`docker-compose.yml`](../../docker-compose.yml) ба [`makefile`](../../makefile)-ийн утгууд:

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `CONTROL_PLANE_HOST` | backend, frontend | `admin.nexus.localhost` | Хоёуланд ижил байх ёстой |
| `MONITOR_HOST` | frontend | `monitoring.nexus.localhost` | |
| `REPORTS_HOST` | frontend | `reports.nexus.localhost` | |
| `BACKUPS_HOST` | frontend | `backups.nexus.localhost` | |
| `DOCS_HOST` | frontend | `docs.nexus.localhost` | |
| `DEVELOPER_HOST` | frontend | (compose-д байхгүй) | Хоосон + development → `/dev` аль ч хост дээр |
| `ALLOWED_ORIGINS` | backend | `http://nexus.localhost:3000,http://admin.nexus.localhost:3000,http://monitoring.nexus.localhost:3000,http://reports.nexus.localhost:3000,http://backups.nexus.localhost:3000` | Хоосон бол `http://localhost:3000`, `http://127.0.0.1:3000` |
| `NEXT_PUBLIC_CONTROL_PLANE_API_URL` | frontend (build arg) | `http://admin.nexus.localhost:8080/api/platform/v1` | Бүрэн URL бол консолын appууд үүнийг ашиглана |

Жишээ: `http://admin.nexus.localhost:3000/cp`, `http://monitoring.nexus.localhost:3000/monitoring`,
`http://reports.nexus.localhost:3000/dwh`. Development хост (`localhost`, `*.localhost`) дээр `/cp` руу
шилжүүлэхэд scheme ба порт хадгалагдана; бусад үед `https`, портгүй (`consoleAddress`).

## Нүүр хуудасны үйлчилгээний картууд

[`features/site/services-data.ts`](../../frontends/classic/src/features/site/services-data.ts) `servicesFromEnv` — нийтийн хуудас бүрийн
`SiteShell`-ээр `SiteFooter`-т дамжина. Хаяг кодод биш, суулгацын орчинд: `admin.nexus.gerege.net` бол энэ
суулгацынх.

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `SERVICE_URL_EID` | frontend, сервер | хоосон | e-ID Mongolia — жагсаалтын эхэнд |
| `SERVICE_URL_DEVELOPER` | frontend, сервер | хоосон | Хөгжүүлэгчийн сайт |
| `SERVICE_URL_ADMIN` | frontend, сервер | хоосон | Консол |
| `SERVICE_URL_DWH` | frontend, сервер | хоосон | Дата агуулах |
| `SERVICE_URL_BACKUPS` | frontend, сервер | хоосон | Нөөцлөлт |
| `SERVICE_URL_MONITOR` | frontend, сервер | хоосон | Мониторинг |
| `SERVICE_URL_DOCS` | frontend, сервер | хоосон | Баримт |
| `SERVICE_URL_MCP` | frontend, сервер | хоосон | AI туслахын MCP хост |

Хоосон бол карт зурагдахгүй; `http(s)://` биш утга `console.warn`-тэй хаягдана (scheme мартсан
холбоос эвдэрсэн амлалт). Нэг ч тохируулаагүй бол хэсэг бүхэлдээ зурагдахгүй. Хувьсагч тус бүр
тусдаа — нэг хаягийн алдаа бусдыг унагахгүй. Картууд нь `*_HOST` хувьсагчаас үл хамаарна.

## Шинэ дэд домэйн app нэмэх

Консолын session зээлдэг app-ийн жишээгээр (changelog 1.64.0 нөөцлөлтийн app яг ингэж нэмэгдсэн):

1. `frontends/classic/src/app/(admin)/<угтвар>/layout.tsx` — `consoleAppAddresses(process.env.<NEW>_HOST, "/<угтвар>")`,
   `portals/admin/console/app-frame.tsx`-ээр frame. Workspace-ийн замтай давхцахгүй угтвар сонго (`/org/reports`
   workspace-ийнх тул DWH `/dwh` дээр).
2. `frontends/classic/src/proxy.ts` — консолын appын давталтад `[process.env.<NEW>_HOST, "/<угтвар>"]`; session
   зээлдэг бол CSP-ийн `external` нөхцөлд `<NEW>_HOST`, `app/cp/layout.tsx`-ийн `appHosts()`-д (e-ID буцалт).
3. `frontends/classic/src/shell/public-routes.ts` — угтварыг shell-ийн chrome-гүй замд.
4. Шинэ backend endpoint хэрэгтэй бол `backend/internal/console/<багц>`-д, capability-тай
   ([CONSOLE.md](CONSOLE.md)).
5. Тохиргоо: `.env.example`, `docker-compose.yml` (`<нэр>.localhost`), `makefile`; консолын
   `ALLOWED_ORIGINS`-д origin.
6. Deploy: nginx-д хост → frontend (compose, nginx нь
   [proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net) репод), TLS гэрчилгээ.
7. Хүсвэл нүүрний карт: `features/site/services-data.ts`-ийн `SERVICE_IDS`, `ENV_VARS`, `COPY` ба
   `website.service.<id>_*` орчуулга.
8. Тест: хостын шийдвэр (`control-plane-host.mjs`) ба туслах функцууд.

Тохируулаагүй суулгацад шинэ app 404 байх нь зөв анхдагч — байхгүй hostname руу заасан холбооноос
байхгүй app дээр.
