# Операторын консол (admin.*)

Платформыг бүхэлд нь ажиллуулдаг хүмүүсийн газар: байгууллага нээх, түдгэлзүүлэх, тохиргоо, хувилбар,
нөөцлөлт, аудит. Нэг байгууллагын нэрийн өмнөөс биш, суулгацын нэрийн өмнөөс ажилладаг. Энэ хуудас
зураглал — гарын авлага биш. Кодоос уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн байдал.

[Дэд домэйнууд](SUBDOMAINS.md) · [Танилт — операторын эрх](../IDENTITY.md#операторын-эрх) ·
[Impersonation](../IDENTITY.md#impersonation) · [Ажиллагаа](../OPERATIONS.md) · [Архитектур](../ARCHITECTURE.md)

---

## Хаана, юугаар

| | |
| --- | --- |
| Хост | `admin.nexus.gerege.net` ([OPERATIONS.md](../OPERATIONS.md)); `CONTROL_PLANE_HOST` |
| Frontend | [`frontends/classic/src/app/cp`](../../frontends/classic/src/app/cp), frame нь [`portals/admin/console/console.tsx`](../../frontends/classic/src/portals/admin/console/console.tsx) |
| Консолын апп | Мониторинг, агуулах (DWH), нөөцлөлт — өөрийн хост дээр, консолын session-тэй: код нь `frontends/classic/src/portals/admin/{monitor,dwh,backups}`, хуудас нь `src/app/(admin)` |
| API | `/api/platform/v1/*` — [`backend/internal/console/service.go`](../../backend/internal/console/service.go) |
| Session | `cp_session` — host-only, `HttpOnly`, `SameSite=Strict`, production-д `Secure`; 8 цаг (`SessionTTL`), 30 минут идэвхгүй бол дуусна (`SessionIdleTimeout`) |
| DB role | `gerege_nexus_operator` (`dbguard.AsOperator`) |

Нэг binary, гэхдээ tenant талтай юу ч хуваалцахгүй: тусдаа данс (`operator_accounts`), session
(`operator_sessions`), cookie, DB role, audit хүснэгт. `internal/workspace` ба `internal/console`
бие биенээ import хийхгүй. Байгууллагын админы данс хулгайлагдсан ч энд хүрэхгүй.

`service.go`-ийн тайлбарт байгаа гурван дүрэм:

- **Консол ганц hostname дээр хариулна** — `operator.HostGate`, урд нь nginx.
- **Бичилт бүр audit-тай, нэг транзакцид** — `operator.Do`, дээр нь `operator.RequireAudit`: audit мөр
  буугаагүй бичилт амжилттай гэж хариулахгүй.
- **Login role-оор юу ч ажиллахгүй** — асуулт бүр `operator.Scoped`. Ганц үл хамаарах нь байгууллагын
  экспорт (`tenants/export.go`) — `CapTenantDelete`-ийн ард
  `dbguard.OnPlatformPath`.

## Хаалга

Хүсэлт бүр ийм дарааллаар (`operator/middleware.go`, `service.go`):

1. **`HostGate`** — Host буруу эсвэл хаяг жагсаалтад ороогүй бол **404** (403 биш: «энд юм байна» гэж
   хэлэхгүй). `CONTROL_PLANE_HOST` хоосон: production-д консол бүхэлдээ унтарна, бусад үед нээлттэй.
2. **Хаягийн жагсаалт** (`operator/address.go`) — `CONTROL_PLANE_ALLOWED_CIDRS` өгсөн бол хаяг түүнд
   байх ёстой (access mode-оос үл хамаарна); `CONTROL_PLANE_ALLOW_ALL=true` эсвэл `open`/`any`/`all`/`none`
   — хязгааргүй, шийдвэрээр; жагсаалтгүй production — татгалзана (fail closed). Буруу CIDR-ийг
   анхааруулгатай хаяж, бусад нь хэвээр.
3. **Rate limit** — нэвтрэлт 5 burst, дараа нь 12 секундэд нэг; step-up өөрийн ижил төсөвтэй; e-ID poll
   ба QR тусдаа. Redis байвал replica хоорондоо нэг тоолуур (`console-login` …).
4. **`RequireAudit`** — нэвтрэлтийн route-ыг ч хамарна: session эхлүүлэх нь бичилт. e-ID QR-ийн хаалга
   (`/session/eid*`) түүний гадна: e-ID session энэ DB-д биш, session нээх эцсийн алхам өөрөө audit
   (`operator.session.begin`) бичнэ.
5. **`RequireOperator`** — session-ийг шийдэж хүсэлтийг операторын DB role руу шилжүүлнэ; хүчингүй
   cookie-г цэвэрлэнэ.
6. **`RequireCapability(...)`** — route бүр өөрийн чадварыг зарлана.

Frontend талд `app/cp/layout.tsx` ижил хостын шалгалтыг server component-оор хийнэ (буруу хост дээр
404 хуудас, консолын HTML биш), `proxy.ts` бусад хост дээрх `/cp`-г консолын хост руу 308-аар
шилжүүлнэ ([SUBDOMAINS.md](SUBDOMAINS.md)). Нийт гурван давхарга, нэг нь нөгөөдөө итгэхгүй.

## Нэвтрэх

- **Нууц үг + TOTP** (`operator/login.go`) — «мэддэг зүйл ба барьж буй зүйл». Аль нь буруу байсныг,
  данс байгаа эсэхийг хариу хэлэхгүй; байхгүй дансанд dummy bcrypt-ээр ижил хугацаа зарцуулна.
- **e-ID QR** (`operator/eid.go`) — e-ID холбосон операторт: `POST /session/eid/start`, `/session/eid`
  (long poll), `/session/eid/qr`; mock rail дээр `/session/eid/mock-approve` («Dev нэвтрэх», бусад үед 404).
  e-ID gateway тохируулаагүй (`ConsoleDeps.EID == nil`) бол эдгээр 404,
  хаалганд зөвхөн нууц үг. Утсан дээрх буцалт `/cp/eid/callback`-аар.
- **Step-up** — `POST /step-up` TOTP-г дахин шалгаж session-д 5 минутын цонх (`StepUpWindow`)
  тэмдэглэнэ, `/me` `stepped_up`-ийг хэлнэ; нэвтрэлт өөрөө session-ийг stepped-up эхлүүлнэ. Буруу код
  нэвтрэлтийн тоолуурт нэмэгдэж, хязгаарт хүрвэл данс түгжигдэн бүх session нь дуусна. Гэхдээ **ямар ч
  route step-up шаардахгүй** — `Session.SteppedUp`-ийг ямар ч хаалга дууддаггүй: 2026-10-04-нөөс үйлдэл
  бүрт код асуухгүй, хамгаалалт нь нэвтрэлтийн хоёр хүчин зүйл ба role ([Ажиллагаа](../OPERATIONS.md)).
  Handler-уудын тайлбар дахь «second factor» нь хуучирсан.
- **Хаалганы хуудас** — `portals/admin/console/console-landing.tsx`: консол юу хийдгийг платформын landing
  загвараар, доор нь нэвтрэх карт (нууц үг / e-ID хоёр tab, e-ID байхгүй бол нууц үг л).
- **Анхны оператор** — шинэ суулгацад нэвтрэх формын оронд эхлүүлэх шидтэн
  (`portals/admin/console/setup-wizard.tsx`, `backend/internal/console/setup`: системийн шалгалт → superadmin
  данс → authenticator). Эсвэл хост дээр `backend/cmd/operator-bootstrap`. Дараагийнхыг консол өөрөө
  үүсгэнэ (`/cp/operators`).
  Шидтэний алхам бүр (`/checks`, `/enrol`, `/complete`) `X-Setup-Token` толгой шаардана: шинэ суулгацад
  процесс асахдаа санамсаргүй түлхүүр үүсгэж, WARN логт (`setup_token`) **нэг удаа** хэвлэнэ; тохиргоо
  дуусмагц түлхүүр хүчингүй болно. Буруу эсвэл байхгүй бол `403` (`code: setup_token`). Тохируулагдсан
  суулгац түлхүүр үүсгэхгүй, алхмууд `404` хэвээр. Replica бүр өөрийн түлхүүртэй тул анхны тохиргоог
  нэг replica-тай хий; дахин асаавал шинэ түлхүүр гарна.

## Эрх

Дөрвөн role (`operator/operator.go`), шат биш:

| Role | Товч |
| --- | --- |
| `superadmin` | Бүгд — устгал, deploy, оператор нэмэх (`operator.write`) |
| `operator` | Өдөр тутмын ажил: байгууллага, тохиргоо, flag, мэдэгдэл. Устгал, impersonation байхгүй |
| `support` | Хүнд туслах: хайх, түгжээ тайлах, impersonation |
| `auditor` | Бүгдийг уншина, ямар ч товчгүй |

Чадварын хүснэгт нэг газар (`capabilities`); handler дотор `if role == …` байхгүй. Дэлгэрэнгүй:
[IDENTITY.md — Операторын эрх](../IDENTITY.md#операторын-эрх).

## Impersonation

`support` ба `superadmin` (`user.impersonate`) байгууллагын хуудаснаас гишүүнээр нэвтэрч харна:
`POST /tenants/{id}/impersonate`. Гишүүн биш хүн, түдгэлзсэн байгууллага руу болохгүй.

- **30 минут**, сунгагдахгүй; tenant UI-д баннер.
- **Хоёр audit** — операторын ба байгууллагын өөрийн `audit_events`; байгууллагын админ «хэн манай
  өгөгдлийг харсан»-ыг өөрөө уншина.
- **Handover** — cookie hostname давж чадахгүй тул консол нэг удаагийн token (1 минут) гаргаж,
  платформын тал `/api/v1/auth/impersonation/redeem`-ээр session болгоно (`operator/impersonation.go`).

Дэлгэрэнгүй: [IDENTITY.md — Impersonation](../IDENTITY.md#impersonation).

## Дэлгэцүүд (`frontends/classic/src/app/cp`)

Цэс нь backend-ийн суурь appуудаас ирнэ (`backend/internal/console/apps/builtin.go`,
`nexus.RegisterConsoleBase` — distribution ижил id-гаар сольж болно).

**Платформ** (`nexus.console.platform`, үргэлж суусан)

| Зам | Юу |
| --- | --- |
| `/cp/start` | «Эхлэл»: сайт нээгдэхээс өмнөх жагсаалт ба нээх товч (`launch`) — сайт нээгдтэл л цэсэнд |
| `/cp/profile` | «Хянах самбар»: мэндчилгээ, тоо, сүүлийн үйлдлүүд; `?tab=activity` — бүх түүх. Данс (нэр, нууц үг, e-ID) нь Тохиргоо › Бүртгэлд |
| `/cp` | Эрүүл мэнд — самбарын гурав дахь tab, өөрийн цэсгүй (`dashboard-tabs.tsx`): хүсэлт, алдаа, latency, төрийн системүүд, дохио, хувилбар, сүүлийн нөөц, зогссон ажил. Гүнзгийг Grafana руу |
| `/cp/inbox` | «Ирсэн»: шийдэх RP өргөдөл ба дуугарч буй дохио |
| `/cp/rp-applications` | Хөгжүүлэгчдийн e-ID CA RP өргөдөл — цэсгүй, Inbox-оос нээгдэнэ ([DEVELOPER.md](DEVELOPER.md#e-id-ca-д-rp-өргөдөл)) |
| `/cp/operators` | Операторууд (нэмэх, role, идэвхгүй болгох — superadmin); tab-д аудит (`?tab=audit`; `/cp/audit` энд шилжинэ) |
| `/cp/tenants` | Бүх байгууллага, төлөвийн шүүлтүүр, шинээр нээх, зөвшөөрөгдсөн appууд |
| `/cp/tenants/[id]` | Нэг байгууллага: appууд, хүмүүс, audit, impersonation; түдгэлзүүлэх, сэргээх, устгал хүсэх/цуцлах, quota, засвар |
| `/cp/tenants/[id]/usage` | 90 хоног, таван хэмжүүр, хязгаартай нь |
| `/cp/people`, `/cp/people/[id]` | Бүх данс — эхлээд тоолно; нэг хүн: нэвтрэх замууд, гишүүнчлэл, session, impersonation. Хүнийг регистрээр урьдчилан бүртгэж болно |

**Системийн үйл ажиллагаа** (`nexus.console.ops`, App Store-оос суулгадаг)

| Зам | Юу |
| --- | --- |
| `/cp/ops` | Тоогоор: API-ийн гурван үзүүлэлт, гадаад систем, дүүрдэг дөрвөн хэмжүүр |
| `/cp/ops/alerts` | Alertmanager-ийн дохио ба тохиргооны анхааруулга |
| `/cp/ops/jobs` | Арын ажил, товлосон тайлан (`/cp/ops/schedules` энд шилжинэ) |
| `/cp/ops/usage` | Бүх байгууллагын хэрэглээ |
| `/cp/ops/backups` | Нөөцийн түүх, сэргээлтийн туршилтыг гараар бүртгэх |

Ops-ийг устгавал tile нуугдана, route нь хэвээр (`/cp` нүүр `/health`, `/backups`-ыг уншдаг).
`/cp/ops/packages` (package-runner: major шинэчлэл зөвшөөрөх, алдаатайг дахин оролдох) цэсгүй — хаалганы
хуудаснаас холбоостой.

**Тохиргоо** (`nexus.console.settings`, үргэлж суусан)

| Зам | Юу |
| --- | --- |
| `/cp/config/account` | «Бүртгэл»: операторын өөрийн данс — нэр, нууц үг, e-ID (`/cp/profile/account` → `/cp/profile`) |
| `/cp/config` | «Платформ»: тохиргоо ба нууц түлхүүр нэг хуудсанд хэсгээр — ерөнхий, нэвтрэлт, AI ба туслахын prompt/мэдлэг, мониторинг, интеграц (`portals/admin/console/platform-settings.tsx`) |
| `/cp/announcements` | Баннер — бүгдэд эсвэл нэг байгууллагад, хоёр огнооны хооронд |
| `/cp/ops/updates` | Цөмийн шинэчлэлийн PR/MR, CI, merge хүсэх товч |
| `/cp/apps` | Консолын App Store: суурь, цөмийн суулгадаг, каталогийн appууд — цэсний сүүлийн мөр |

Цэсгүй: `/cp/apps/<slug>/…` — суулгасан консол appын өөрийн хуудас, `/r/cp/<slug>/…`-ийг frame-д
(`nexus.ConsolePageServer`, ижил хаалганы ард); `/cp/eid/callback`.

## Backend багцууд (`backend/internal/console`)

Бүгд `operator`-ийн дээр зогсоно, бие биенийхээ route дээр биш.

| Багц | Юу | Гол route (`/api/platform/v1`) |
| --- | --- | --- |
| `operator` | Данс, role, session, TOTP, e-ID, impersonation, дөрвөн middleware, `Do` | `/session`, `/session/eid*`, `/me`, `/step-up`, `/account/eid` |
| `operators` | Оператор нэмэх, role, идэвхгүй болгох (`operator.write`, audit) | `/operators…`, `/me/password`, `/me/name`, `/me/activity` |
| `tenants` | Байгууллагын амьдрал: нээх (ганцаар, `bulk`), түдгэлзүүлэх, засвар, экспорт, 30 хоногийн устгал, quota, appууд, гишүүд ба role, impersonate; хөгжүүлэгч байгууллагын анхны админ | `/tenants…`, `/deletions`, `/directory/*`, `/root-admin` |
| `support` | Түгжээ тайлах, session дуусгах, нэвтрэх холбоос — route-гүй, бусдад үйлчилнэ | — |
| `people` | Бүх данс, зөвхөн унших; хүнийг урьдчилан бүртгэх | `/people…` |
| `audit` | Консолын бичилт бүрийн мөр | `/audit` |
| `settings` | Deploy-гүйгээр өөрчлөх тохиргоо, түүх, буцаах; нууц түлхүүр | `/settings…`, `/credentials…` |
| `launch` | Сайт нээгдэж болох эсэхийн жагсаалт | `/launch` |
| `flags` | Feature flag — бүгдэд, нэг байгууллагад | `/flags…` |
| `announce` | Мэдэгдэл | `/announcements…` |
| `assistant` | AI туслахын prompt, мэдлэг | `/assistant/*` |
| `observability` | Эрүүл мэнд, тайлангийн хуваарь, Prometheus цуваа | `/health`, `/report-schedules`, `/metrics/series` |
| `backups` | `platform_backups`, сэргээлтийн туршилт | `/backups`, `/backups/restore-test` |
| `releases` | Deploy workflow, цөмийн шинэчлэл (GitHub/GitLab) — бичилт `deploy.trigger` (superadmin) | `/deploy`, `/updates…` |
| `metering` | Байгууллагын хэрэглээ, CSV; шөнийн тоолуур | `/usage`, `/tenants/{id}/usage(.csv)` |
| `catalog` | Каталог хэзээ татагдсан, дахин татах, локал апп, хэнд нээлттэй; багц апп | `/catalog/*` |
| `apps` | Консолын App Store, суулгасан консол appууд | `/apps…`, `/r/cp/*` |
| `dwh` | Дата агуулах — mart, ачаалагч, AI SQL | `/dwh/*` |
| `rpapplications` | Хөгжүүлэгчийн e-ID CA RP өргөдлийг шийдэх | `/rp-applications…` |
| `setup` | Анхны шидтэн, консолын хост дээр | `/api/platform/v1/setup/*` |

Арын ажил (`StartBackgroundJobs`): шөнийн хэрэглээ, операторын session цэвэрлэх, хугацаа дууссан
байгууллагыг устгах, DWH-г цаг тутам ачаалах.

## Консолын session-ийг ашигладаг бусад хостууд

Эдгээр нь өөр hostname дээр, гэхдээ консолын данс, `cp_session`, консолын API-тай — өөрийн session
байхгүй ([SUBDOMAINS.md](SUBDOMAINS.md)):

| App | Хост | Консолын API |
| --- | --- | --- |
| [Мониторинг](MONITORING.md) | `MONITOR_HOST` → `/monitoring` | `observability` |
| [Дата агуулах](DWH.md) | `REPORTS_HOST` → `/dwh` | `dwh` |
| [Нөөцлөлт](BACKUPS.md) | `BACKUPS_HOST` → `/backups` | `backups` |

Тэдний origin консолын `ALLOWED_ORIGINS`-д байх ёстой. Консол хаалттай (`CONTROL_PLANE_HOST` хоосон,
хаягийн жагсаалтад ороогүй, эсвэл унасан) бол тэд ч нэвтэрч чадахгүй. Хөгжүүлэгчийн сайт
([DEVELOPER.md](DEVELOPER.md)) ижил frame-ийг (`portals/admin/console/console.tsx`) ашигладаг ч session нь платформынх.
