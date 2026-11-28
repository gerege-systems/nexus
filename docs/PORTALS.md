# Гурван портал руу шилжих төлөвлөгөө

Энэ бол **зорилго ба ажлын дараалал** — бусад баримтаас ялгаатай нь одоогийн байдал биш, хүрэх байдлыг
тодорхойлно. Алхам бүр дууссаны дараа «Төлөв» багана шинэчлэгдэж, эцэст нь энэ баримт
[Архитектур](ARCHITECTURE.md)-т шингээд устна.

[Баримтын төв](README.md) · [Архитектур](ARCHITECTURE.md) · [Distribution](DISTRIBUTION.md)

---

## Яагаад

Backend гурван урсгалтай (хүн, байгууллага, оператор) бөгөөд хилээ тестээр сахидаг
([Архитектур — Нэг бинарь, гурван урсгал](ARCHITECTURE.md#нэг-бинарь-гурван-урсгал)). Frontend ижил гурван
зүйлийг долоон route бүлгээр (`(account)`, `(organisation)`, `(work)`, `(apps)`, `(board)`, `(console)`, `cp`),
хоёр горимоор (Classic, Easy) дүрсэлдэг байсан бөгөөд «console» гэдэг үг хоёр өөр зүйлийг нэрлэдэг:
операторын консол (`/cp`) ба түүний аппууд (`(console)`: backups, dwh, monitoring).

Үр дүн нь: хүний нүүр хоёр (`/account/dashboard`, `/board`), байгууллагын тохиргоо хоёр
(`/settings/*`, `/board/org/settings/*`), тайлан хоёр, гишүүдийн жагсаалт хоёр.

## Хүрэх бүтэц

| Портал | Хэнд | Хаяг | API | Нэвтрэлт | Хүрээ |
| --- | --- | --- | --- | --- | --- |
| Хүний портал | Хүн өөрөө | `nexus.gerege.net/account` | `/api/v1/me` | `session_token` | Самбарын хүрээ (`features/board/frame.tsx`): дээд мөр, утсан дээр доод таб |
| Байгууллагын портал | Гишүүн ба админ | `nexus.gerege.net/org/<slug>` | `/api/v1` | `session_token` | Ажлын shell (`shell/layout.tsx`): rail, зүүн цэс |
| Админ консол | Суулгацын оператор | `admin.nexus.gerege.net` | `/api/platform/v1` | `cp_session` | Консолын хүрээ (`features/console/console.tsx`) |

Байгууллагын портал хоёр хэсэгтэй: **Ажил** (суулгасан аппууд, `/work`, мессеж) ба **Удирдлага** (гишүүд,
эрх, апп суулгалт, интеграц, API, хадгалалт, тайлан, audit). Удирдлага бол байгууллагын control panel;
зөвхөн эрхтэй хүнд харагдана.

### Дүрэм

1. **Нэг ойлголт, нэг үг.** Интерфэйс ба замд «байгууллага / org». «Console» зөвхөн операторынх.
2. **Хүрээг session шийднэ, сонголт биш.** Гэртээ байгаа хүн самбарын хүрээнд, байгууллагад байгаа хүн shell-д.
   Хүн, суулгац аль аль нь үүнийг сольдоггүй.
3. **Порталууд бие биенээ import хийхгүй**; дундын зүйл `src/shared`, `src/shell`-д. `tests/structure.test.mjs`
   шалгана (backend-ийн `internal/planes_test.go`-той ижил санаа).
4. **Эрхийг сервер шийднэ.** Цэсэнд нуух нь тав тух; API өөрөө шалгана.
5. **Операторын хил хөдлөхгүй.** Тусдаа бүртгэл, cookie, DB role, хост, impersonation-ий audit хэвээр.

## Алхмууд

Алхам бүр тусдаа commit (боломжтой бол тусдаа PR), `changelog.d/`-ийн фрагменттэй. Салбар: `refactor/three-portals`.

| # | Алхам | Хаяг өөрчлөгдөх үү | Төлөв |
| --- | --- | --- | --- |
| 1 | Classic / Easy сонголтыг нэг болгох | `/board` → `/account/dashboard` | Хийгдсэн (2026-11-20) |
| 1b | Backend-ээс `platform.dashboard` тохиргоог хасах | Үгүй | Хийгдсэн (2026-11-20) |
| 2 | Файлуудыг `src/portals/{me,org,admin}` руу зөөх, import-ийн хилийн тест | Үгүй | Хийгдсэн (2026-11-20) |
| 3 | Байгууллагын удирдлагыг нэг хэсэгт цуглуулах, давхардлыг арилгах | `/board/org/*` → shell-ийн дэлгэц | Хийгдсэн (2026-11-20) |
| 4 | `(console)`-ийн аппуудыг админ консолын апп болгох | Үгүй | Хийгдсэн (2026-11-20) |
| 5 | Хаягийг `/me`, `/org` болгох, native клиентүүдийг шинэчлэх | Тийм | Хийгдсэн (2026-11-20), staging шалгалт үлдсэн |
| 6 | Баримт ба `CLAUDE.md`-ийг шинэ бүтцээр засах | Үгүй | Хийгдсэн (2026-11-20) |
| 7 | Байгууллага руу орох: сүүлд ажилласан орчинд буух, хаягт байгууллагын id | Тийм | Хийгдсэн (2026-11-20), staging шалгалт үлдсэн |
| 8 | Хүний хаяг `/me` → `/account`, байгууллагын хаягт id-ийн оронд slug | Тийм | Хийгдсэн (2026-11-21) |

### 1. Classic / Easy сонголтыг нэг болгох — хийгдсэн

- Гэртээ байгаа хүний (`workspace_kind = personal`) бүх дэлгэц самбарын хүрээнд; байгууллагын бүх дэлгэц shell-д
  (`shell/layout.tsx`, `features/board/board-shell.tsx`).
- Хүний нүүр нэг: `/account/dashboard` (v1.118.0-ийн загвар, `features/home`), самбарын хүрээн дотор, хажуудаа
  «Тойм / Тайлан» цэстэй. `/board` түүн рүү чиглэнэ; самбарын өөрийн нүүр (`features/board/me.tsx`) устсан.
- Устсан: бүртгэлийн цэсний «Самбар: Classic | Easy», `shared/dashboard-choice.ts`, `boardFor`,
  `NEXT_PUBLIC_BOARD_HOME`.
- Ажлын орчин солиход тухайн талд сүүлд байсан газраа буух (2026-11-22): байгууллагаас байгууллага руу — яг тэр
  цэс; гэрт — хүний сүүлд үзсэн хуудас; байгууллага руу — байгууллагын сүүлд байсан цэс. Анх удаа бол тэр талын
  «Нүүр». Шинэ байгууллагад тэр цэс (эрх, апп) байхгүй бол хамгийн ойрхныг нь: харьяалагдах жагсаалт, ижил хэсгийн эхний
  цэс, эцэст нь «Нүүр». Хөтөч дээр хадгална (`shell/switch-landing.ts`, `shell/user-menu.tsx`).
- Засвар: самбарын хүрээнд Maintenance, зарлал, impersonation-ий туузууд зурагддаг болсон (өмнө нь Easy-д
  зурагддаггүй байв).

**Зориуд үлдээсэн:**

- `/board/org/*` ба `features/board`-ийн байгууллагын файлууд (`org.tsx`, `overview.tsx`, `people.tsx`,
  `billing.tsx`, `settings.tsx`, `pulse.tsx`) хаягаараа нээгдсээр байгаа, гэхдээ аль ч цэснээс хүрэхгүй. 3-р алхам
  тэдгээрийг shell-ийн дэлгэцтэй харьцуулж, давтагдаагүй чадварыг нь зөөсний дараа устгана.

### 1b. Backend-ээс `platform.dashboard`-ыг хасах — хийгдсэн

Тохиргоо, `/auth/me`-ийн `dashboard` талбар, `PLATFORM_DASHBOARD` устсан. Өмнө нь хадгалсан
`registry.platform_settings`-ийн мөр үлдэж болох ч уншигдахгүй (бүртгэлгүй түлхүүрийг `settings.Load` үл тоомсорлоно).


- `backend/internal/platform/settings/keys.go` (`Dashboard`, `PLATFORM_DASHBOARD`),
  `backend/internal/workspace/auth/me.go` (`Dashboard` талбар, `dashboardOf`),
  `backend/internal/workspace/auth/testdata/me.json`, AI-ийн мэдлэгийн багц (`knowledge/pack.json`, тест нь
  `platform.dashboard`-ыг нэрлэдэг), `.env.example`.
- Frontend: `shell/access.ts`-ийн `Identity.dashboard`, `cp.setting.platform.dashboard` орчуулга.
  `tests/me-contract.test.tsx` хоёр талыг тулгадаг тул хоёулаа нэг commit-д.
- Шалгах: `go test ./...` (migration-тэй), vitest.

### 2. Порталын хавтас — хийгдсэн

| Хаана | Юу |
| --- | --- |
| `src/portals/me/` | `board` (хүний самбарын хүрээ, цэс, тайлан, тохиргоо), `home`, `profile` |
| `src/portals/org/` | `organisation` (хуучин `/board/org/*`-ийн 6 файл 3-р алхамд устсан) |
| `src/portals/admin/` | `console`; 4-р алхмаас `backups`, `dwh`, `monitor` |
| `src/shared/audit-action.ts` | аудитын үйлдлийн нэр: гурван портал бүгд хэрэглэдэг тул консолоос гарсан |
| `src/features/` | олон портал ашигладаг чадвар хэвээр (`messages`, `store`, `auth`, `esign`, `profile-detail`, …) |

`tests/structure.test.mjs`: портал нөгөө порталыг (`crossPortal`), feature порталыг (`featurePortal`) зөвхөн
`structure-allowlist.json`-д шалтгаантай нь бүртгэсэн газар import хийнэ. Портал feature-ийг чөлөөтэй ашиглана.
Үлдсэн зөрчлүүд: `work` → `me/home`-ийн өгөгдөл, `profile-detail` → `me/profile`-ийн баталгаажуулах мөр, консолын самбар →
`me/home`-ийн карт.

Анхны төлөвлөгөө:


- `src/features/*` ба `src/app/*`-ийн файлуудыг эзэмшигч порталаар нь `src/portals/me`, `src/portals/org`,
  `src/portals/admin` руу зөөнө. Route бүлгүүд (`src/app`) хаягаа хадгална.
- `features/console` + `app/cp` → `portals/admin`. `features/board`-ийн хувийн хэсэг + `features/home` +
  `features/profile*` → `portals/me`. `features/organisation` + `(organisation)` → `portals/org`.
- `tests/structure.test.mjs`-д «портал нөгөө порталыг import хийхгүй» дүрэм; одоогийн зөрчлүүдийг
  `structure-allowlist.json`-д шалтгаантай нь бүртгэж, дараагийн алхмуудад цөөрүүлнэ.

### 3. Байгууллагын удирдлага — хийгдсэн

- **«Удирдлага»** (`internal/workspace/menu`, өмнө нь «Байгууллагын тохиргоо»): байгууллагын мэдээлэл, ажилтан
  (өмнө нь «Байгууллага» бүлэгт), элсэх QR, үйлчилгээний хүртээл, дүр ба эрх, холболт, файлын сан, **багц ба
  хязгаар** (шинэ), API ба Webhook, Апп Дэлгүүр. Ажилтан, эрх, холболт — админд; мэдээлэл ба багц — эрх
  удирдах эрхтэйд (admin, manager); бусад гишүүнд бүлэг харагдахгүй.
- **Багц ба хязгаар** (`/settings/plan`, `portals/org/organisation/plan-limits.tsx`): хуучин самбарын
  «Төлбөр, багц» — shell-д ижил дэлгэц байгаагүй тул зөөгдсөн. `GET /tenant/plan`.
- **Устсан:** `/board/org/*` ба түүний 6 файл (`org`, `overview`, `pulse`, `people`, `settings`, `billing`). Харьцуулалт:
  нүүр ба тойм — `/organisation/dashboard` (ижил өгөгдөл, `getOrganisationDashboard`); хүлээгдэж буй зүйл — «Мессеж»;
  гишүүд — `/settings/access` (ижил `getAccessOverview`); тохиргооны хэсгүүд — shell-ийн дэлгэцүүд өөрсдөө. Хуучин хаяг
  бүр `next.config.ts`-д тохирох дэлгэц рүү чиглэнэ. Самбарын хүрээ байгууллагын session-д shell-ийн дэлгэц рүү
  заана. Ашиглагдахгүй болсон 118 `board.*` орчуулга устсан.
- **Анхны хүснэгтээс зөрсөн:** `/work`-ийн `api-keys`, `usage`, `channels` нь хүний туслахынх (backend `person/`) —
  байгууллагын удирдлага биш, Work-д үлдэв. `/apps/sso-clients` ба `/reports` — аппын дэлгэц (цөмд
  `/api/v1/reports` зам байхгүй, тайланг апп бүртгэнэ): апп цэсээ өөрөө зарладаг тул цөмийн бүлэгт ороогүй.

Анхны төлөвлөгөө:


| Одоо | Удирдлага дахь хэсэг |
| --- | --- |
| `settings/general`, байгууллагын профайл | Ерөнхий |
| `settings/members`, урилга, `settings/join`; `board/people.tsx` | Гишүүд ба элсэлт |
| `settings/access` | Эрх |
| `settings/services`, `apps/appstore` | Апп ба үйлчилгээ |
| `settings/integrations`, `settings/api`, `apps/sso-clients`; `/work`-ийн `api-keys`, `usage`, `channels` | Интеграц ба API |
| `settings/storage` | Хадгалалт |
| `organisation/dashboard`; `board/org.tsx`, `board/pulse.tsx` | Тойм ба audit |
| `reports`; `board/overview.tsx` | Тайлан |
| `board/billing.tsx` | Харьцуулж шийднэ: shell-д ижил дэлгэц байхгүй бол зөөнө |

Дараа нь `/board/org/*` устаж, хуучин хаягууд нь шинэ дэлгэц рүү чиглэнэ. Операторын консолд байгаа, байгууллагын
талд дутуу зүйлс (хэрэглээний график, бүрэн audit trail) байгууллагын хүрээтэй endpoint шаардаж магадгүй — эхлээд
`internal/server/testdata/routes.txt`-ээс шалгана.

### 4. Консолын аппууд — хийгдсэн

`features/{backups,dwh,monitor}` → `portals/admin/{backups,dwh,monitor}`; route бүлэг `(console)` → `(admin)` —
«console» гэдэг үг одоо зөвхөн операторын консолыг (`/cp`, `portals/admin/console`) нэрлэнэ. Хаяг (`/backups`, `/dwh`,
`/monitoring`), хост ба session-ий зохицуулалт өөрчлөгдөөгүй (2026-11-28-наас мониторинг өөрийн хостгүй —
графикууд консолын `/cp/ops/monitoring`-д, [Мониторинг](systems/MONITORING.md)). Эдгээр аппын `admin/console` руу хийх import одоо нэг
порталын дотор тул allowlist-ээс 14 мөр хасагдсан.

Анхны төлөвлөгөө:


`(console)` (backups, dwh, monitoring) → админ консолын апп, `portals/admin` дор. Тэдгээр нь өөрийн хост
(`backups.*`, `reports.*`, `monitoring.*`) дээр ажилладаг тул хост ба session-ий зохицуулалт
([Дэд домэйнууд](systems/SUBDOMAINS.md)) хэвээр; зөвхөн кодын байрлал ба нэр өөрчлөгдөнө.

### 5. Хаяг — хийгдсэн

| Хуучин | Шинэ |
| --- | --- |
| `/account/*` | `/me/*` |
| `/organisation/dashboard` | `/org/dashboard` |
| `/settings/*` | `/org/settings/*` |
| `/reports` | `/org/reports` |

- **Route хавтас:** `app/(account)/account` → `app/(account)/me`, `app/(organisation)/{organisation,settings,reports}` →
  `app/(organisation)/org/…`.
- **Redirect** (`next.config.ts`): хуучин хаяг бүр шинэ рүүгээ нэг алхмаар, query-тойгоо. Өмнөх шилжүүлэлтүүдийн эх
  `/:portal(account|me)/…` болсон тул хуучин ба шинэ хаяг хоёулаа зөв газарт очно; ерөнхий `/account/:path*` → `/me/:path*`
  гэх мэт нь жагсаалтын төгсгөлд. Хуучин `/me` → `/account` урвуулагдсан, `/my` → `/me`.
- **Backend:** цэсний зам (`menu.go`), мэдэгдлийн холбоос (мессеж, түнш, элсэлт, санал, AI-аас ирсэн), нэвтрэлтийн
  анхдагч `next` (`/account/dashboard`), холболтын буцах дэлгэц. DB-д хадгалагдсан хуучин холбоос redirect-ээр очно.
  API (`/api/v1/me`, `/api/v1/organisation`, …) өөрчлөгдөөгүй.
- **Native:** клиентүүд хуудасны замыг өөрсдөө нэрлэдэггүй (`native-apps`-д ганц ч `/account` байхгүй); universal link
  зөвхөн `/auth/eid/callback`. PWA-ийн `start_url` → `/account/dashboard` (`id` нь тогтмол тул суулгасан апп хэвээр).
- **Илэрсэн алдаа:** `shell/switch-landing.ts` ихэр замыг хүний талын уртаар эрэмбэлдэг байсан тул `/org/settings/…`-ээс
  гэртээ ирэхэд самбарын тохиргоо руу буруу очиж болох байв — одоо шилжиж буй талын уртаар.
- **Үлдсэн:** staging дээр native клиент бүрээр (iOS, Android, macOS, Windows) нэвтрэх, мэдэгдэл нээх, ажлын орчин
  солихыг шалгах.

Анхны төлөвлөгөө:


- `/account/*` → `/me/*`, `/organisation/*` + `/settings/*` + `/reports` → `/org/*`; хуучин хаяг бүр
  `next.config.ts`-д redirect-тэй (суулгасан native аппын хуучин хувилбар, имэйл ба мэдэгдлийн холбоос).
  Одоо `/me` → `/account` чиглүүлэлт байгаа — урвуулна.
- Backend: цэсний зам (`internal/workspace/menu/menu.go`), мэдэгдлийн холбоос, нэвтрэлтийн `next`.
- Native: [Bridge гэрээ](SHELL_CONTRACT.md), `native-apps/shared`, `apple-app-site-association`, PWA-ийн
  `start_url`.
- Хамгийн эрсдэлтэй алхам: тусдаа PR, staging дээр native клиент бүрээр шалгана.

### 6. Баримт — хийгдсэн

- [Архитектур](ARCHITECTURE.md#нэг-бинарь-гурван-урсгал): гурван урсгалын хүснэгтэд frontend портал, хаяг, хүрээ; зурагт
  порталын нэр; frontend-ийн хил ба «Удирдлага»-ын тухай догол мөр.
- [Distribution](DISTRIBUTION.md#хүний-портал-account): «Easy горим» → «Хүний портал»; Classic / Easy, `platform.dashboard`,
  `NEXT_PUBLIC_BOARD_HOME`, `/board/org`-ийн тухай хуучирсан өгүүлбэр устсан. Холбоосууд шинэ гарчиг руу.
- [Операторын консол](systems/CONSOLE.md): консолын аппын кодын байрлал. `CLAUDE.md`: гурван порталын дүрэм, Easy
  горимын дүрэм «хүний портал» болсон.
- Баримт дахь хуудасны зам `/me`, `/org` болсон (API-ийн зам ба «хуучин … тийш шилжинэ» гэсэн өгүүлбэр хэвээр).
- `backend/internal/console` → `internal/operator` нэр солилт **хийгдээгүй** («хүсвэл»): Go багцын нэр, импорт
  ба тест олон, үр ашиг нь зөвхөн нэр — тусдаа шийдвэр.

Анхны төлөвлөгөө:


[Архитектур](ARCHITECTURE.md), [Диаграмм](DIAGRAMS.md), [Distribution](DISTRIBUTION.md) (Easy горимын хэсэг),
[Операторын консол](systems/CONSOLE.md), `frontends/README.md`, `CLAUDE.md` (Easy горимын дүрэм). Хүсвэл
`backend/internal/console` → `internal/operator`.

### 7. Байгууллага руу орох — хийгдсэн

- **Сүүлд ажилласан орчин.** Session одоо сүүлийн орчноо санадаггүй байсан (`auth.FirstTenantFor` — 2026-09-25-ны
  шийдвэрээр үргэлж гэр). Шинэ багана нэмэлгүй: хамгийн сүүлийн session-ий орчин (ажлын орчин солиход шинэ мөр
  бичигддэг) — `auth.LastTenantFor`. Impersonation, идэвхгүй гишүүнчлэл, түдгэлзсэн байгууллага алгасагдана; session
  цэвэрлэгдсэн бол (хугацаа дууссанаас 7 хоногийн дараа) гэр. `?next=`-гүй нэвтрэлт `/dashboard` руу —
  session-ий орчны самбар руу чиглэнэ (`/account/dashboard` нь `HomeOnly`-оор session-ийг гэрт буцаадаг тул хүрэлцэхгүй).
- **Хаягт id.** `app/(organisation)/org/[org]/…`; `src/shared/org-path.ts` (`withOrgId`, `withoutOrgId`), `useOrgPath`.
  Id-гүй `/org/…` → `next.config.ts` rewrite-аар `/org/_/…` → layout (`portals/org/organisation/org-address.tsx`)
  session-ий id-г хаягт оруулна. Id session-ийнхээс өөр (эсвэл гэрээс) бол «Тэр байгууллага руу шилжих» санал;
  татгалзвал «хандах эрхгүй, эсвэл ийм байгууллага байхгүй» — `POST /auth/switch-tenant` гишүүн биш, байхгүй,
  хэлбэр буруу id-г ижил 403-аар хариулна (өмнө нь хэлбэр буруу нь 500 байв). Backend цэс, холболтын OAuth-ийн буцах
  хаяг id-тай.
- **Id-гүй үлдсэн:** `src/shared/request-table.tsx` (shared нь shell-ийг import хийхгүй) — rewrite-аар зөв очно.
- **Шалгах үлдсэн:** staging дээр олон байгууллагатай хүний мэдэгдлийн холбоос, native клиентүүд.

Анхны төлөвлөгөө:


Одоо хүн нэвтрээд өөрийн порталд (`/account/dashboard`) ирж, тэндээсээ байгууллагаа сонгоно: «Миний тохиргоо» › «Харьяалагдах
байгууллага», нүүрний «Харьяалагдах байгууллага» карт, шуурхай үйлдэл «Байгууллага руу». Нэвтрэхийн өмнө
орчин сонгуулах дэлгэц нэмэхгүй — ихэнх хүн нэг байгууллагатай, заримд нь байхгүй.

- **Сүүлд ажилласан орчинд буух.** Өдөр бүр байгууллагадаа ажилладаг хүн нэвтрэх бүртээ гэрээсээ дахин шилжих ёсгүй.
  Эхлээд шалгана: session одоо сүүлийн орчноо санадаг эсэх (`internal/workspace/auth`-аас ийм талбар олдоогүй,
  гэхдээ бүрэн нягтлаагүй). Санадаггүй бол нэвтрэлтийн анхдагч `next`-ийг сүүлд идэвхтэй байсан орчны самбар болгоно;
  `?next=`-тэй ирсэн нэвтрэлт хэвээр `next` рүүгээ очно.
- **Хаягт байгууллагын slug.** `/org/…` → `/org/<slug>/…` (`tenant_slug`, `/auth/me`-ийн илгээдэг утга). Эхэндээ
  id (UUID) байсан ч хэт урт тул slug болгосон (2026-11-21): бүртгэхэд сонгогддог (анхдагч нь регистрийн дугаар),
  давтагдашгүй, өөрчлөгддөггүй тул байгууллага нэрээ солиход хуучин холбоос эвдрэхгүй. Хэсгийн нэртэй давхцах slug
  (`dashboard`, `settings`, `reports`, `messages`, `services`) бүртгэгдэхгүй. Хуучин id-тай хаяг slug-тай руугаа шилжинэ.
  Мэдэгдэл, имэйл, хуваалцсан холбоос зөв байгууллагад шууд нээгдэнэ; одоо холбоос тухайн үед session аль орчинд
  байгаагаас хамаарна. Хаягийн id session-ийнхээс өөр бол shell тэр байгууллага руу шилжихийг санал болгоно — чимээгүй
  шилжихгүй (дүрэм 2: хүрээг session шийднэ; дүрэм 4: гишүүн биш бол сервер татгалзана). Id-гүй `/org/…` нь
  session-ий байгууллагын slug-тай хаяг руу чиглэнэ.
- **Шалгах:** гишүүн биш байгууллагын id-аар орох (403; байгаа ба байхгүй id ижил хариу авна), олон байгууллагатай
  хүний мэдэгдлийн холбоос, native клиентүүд.

### Засвар: хоёр давхар дэлгэц (2026-11-21)

Локалд хоёр порталыг бүхэлд нь гараар үзэхэд хүн ба байгууллагын дэлгэц холилдсон байв:

- Хүний толгойн «Үйлчилгээ», «Тохиргоо», хонх, «Тайлан» хуучин `/board/*` дэлгэц рүү, хажуугийн цэс `/me/*` рүү
  хөтөлж, нэг зүйл хоёр өөр дэлгэцтэй байсан; хажуугийн цэс толгойн хэсгүүдийг давтаж, «Тохиргоо» дээр «Самбар»
  тодорч байв. Одоо `(board)` бүлэг устсан: дөрвөн хэсэг бүгд `/me/…`, Тохиргооны цэс нь «Миний тохиргоо» бүлэг
  (backend-д «Баталгаажуулалт», «Апп болгож суулгах» мөр нэмэгдсэн), хуучин хаяг бүр `next.config.ts`-д чиглэнэ.
- Байгууллагын цэсний «Харилцагчид», «Үйлчилгээ» `/account/messages`, `/account/services` рүү хөтөлж байв. Одоо
  `/org/<slug>/messages`, `/org/<slug>/services` (`ORG_SECTIONS`-д нэмэгдсэн); байгууллагад байгаа session `/me/…`-ийг
  нээвэл `MovesToOrganisation` (`shell/permissions.tsx`) байгууллагын хаяг руу шилжүүлнэ. Мэдэгдлийн `&w=` холбоос
  хэвээр: мессенжер эхлээд тэр орчин руу шилжээд, дараа нь зөв хаягт буух.
- Байгууллагын session-д `/board/*` хүний хүрээнд байгууллагын өгөгдөлтэй нээгддэг, `/board/settings/appearance`
  404 байсан — хаяг устсанаар арилсан.

## Шалгах жагсаалт (алхам бүрд)

```bash
cd frontends/classic
npx tsc --noEmit && npm run lint && npm test
npm run i18n:check && npm run api:check && npm run links:check && npm run host:check
npm run test:e2e
```

Backend хөндөгдсөн бол `go test ./...`; баримт хөндөгдсөн бол `node scripts/check-doc-links.mjs`.
