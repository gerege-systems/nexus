# Нэг төрлийн tenant — хувь хүн, байгууллага гэж ялгахгүй

**Огноо:** 2026-10-30 · **Төлөв:** дизайн, батлуулахаар

## Зорилго ба яагаад

Одоо платформ хоёр төрлийн орон зайтай: хүний «хувийн гэр» (`registry.tenants.kind = 'personal'`) ба
байгууллага (`'organisation'`), дээр нь гуравдахь хагас төрөл — хүний sandbox байгууллага (`tenants.sandbox`).
Гэр консол ажиллуулж чадахгүй (эзэн нь зөвхөн `user` role-той, 00092), тиймээс sandbox нэмэгдсэн; хүнд хамаарах
бүхэн (мэдэгдэл, байгууллага нээх, төлөөлөл…) tenant-аас гадуур `/me/...` гэсэн тусдаа «person» API-д амьдардаг.
Энэ ялгаа 35 Go сайт, 20 гаруй migration, frontend-ийн `isHome`, `HomeOnly`/`OrganisationOnly`, «Хувийн гэр»,
«Sandbox»-оор тархсан бөгөөд өөртэйгөө зөрчилддөг: 00094 хувийн гэрүүдийг устгаж «session-д workspace хэрэггүй»
гэсэн ч `auth/tenants.go` `HomeFor` нэвтрэх бүрт гэрийг дахин үүсгэдэг.

Эзэмшигчийн шийдвэр (2026-10-30):

- **Tenant бол tenant.** Хувь хүн, байгууллага гэж ялгах бүх зүйл устна. Slug үлдэнэ.
- **Хэрэглэгч бүр tenant-тай.** Хүн бүр өөрийн tenant-тай; түүнийг ч, компанийн tenant-ыг ч ижил байдлаар хэрэглэнэ.
- **Tenant бүр хоёр орон зайтай:** tenant-ын нийтийн орон зай (гишүүд бүгд хардаг өгөгдөл) ба гишүүн бүрийн
  **хувийн орон зай** — ноорог, файл, мэдэгдэл; зөвхөн тэр гишүүн хардаг.
- **Backend-ийн person API (`/me/...`) бүхэлдээ устна**, үүрэг нь tenant руу шилжинэ.
- Хонх зөвхөн одоогийн tenant-ын мэдэгдлийг харуулна (миний шийдвэр, эзэмшигч «proceed» гэсэн).

## Зорилтууд

1. `tenants.kind`, `tenants.sandbox`, `owner_user_id`-ийн «нэг хүнд нэг гэр» дүрэм, тэдгээр дээр салаалдаг бүх
   код, migration-ий дүрэм, frontend-ийн шошго ба guard байхгүй.
2. Хүн бүр нэвтрэхэд өөрийн tenant-тай (байхгүй бол үүснэ), тэнд **admin**. Өөр tenant-ууд (компани) нь ижил
   замаар — гишүүнчлэл, role — нээгдэнэ.
3. Хувийн орон зай нэг загвартай: мөр нь `tenant_id` + `user_id`, RLS нь «одоогийн tenant ба одоогийн хэрэглэгч».
   Мэдэгдэл, person feed (`person_items`), хувийн апп суулгалт, хувийн файл энэ загварт орно.
4. `/api/v1/me/*` route-ууд байхгүй. Ажил нь tenant-ын session-ий дор шинэ замуудад (доорх хүснэгт).
5. Сэлгэгч (switcher) tenant бүрийг ижил: нэр + slug. Бусад tenant-ын уншаагүй мэдэгдлийн тоо мөрөнд нь.

## Зорилт биш

- Хувийн ноорогт зориулсан нийтлэг хүснэгт. Модуль бүр ноорогоо өөрөө хадгалдаг (одоо ч тийм); харин хувийн
  мөрийн загвар (3-р зорилт) ба туслах (`nexus` дээр) өгнө — модуль өөрийн ноорогийн хүснэгтэд хэрэглэнэ.
- Нэвтрэлт, eID, session cookie-ийн механизм. Зөвхөн «аль tenant руу буух» дүрэм өөрчлөгдөнө.
- Нэг хүний хоёр tenant-ыг нэгтгэх (гэр + хуучин sandbox). Хоёулаа энгийн tenant болж үлдэнэ.

## Анти-зорилт (техникийн хувьд ажилласан ч бүтэлгүйтэл)

- Хувийн орон зайн мөр өөр гишүүнд, эсвэл өөр tenant-д харагдах. RLS-ээр баталгаажна, тестээр нотлогдоно.
- Хуулийн этгээдгүй tenant бодит мөнгө, гэрээ, live түлхүүр рүү хүрэх. Sandbox тэмдэг алга болсон ч энэ хаалга
  үлдэнэ — доорх «Live хаалга».
- Хуучин өгөгдөл алдагдах: гэр, sandbox дахь апп суулгалт, мэдэгдэл, feed бүгд шилжинэ.
- Distribution-ууд (16 репо) анхааруулгагүйгээр эвдрэх: `pkg/nexus` өөрчлөлт нь 1.83.0-ийн breaking тэмдэглэлд,
  хуучин нэрс deprecated adapter-аар нэг хувилбар амьдарна.

## Шийдвэрүүд

### Өгөгдөл

- `tenants.kind`, `tenants.sandbox`, CHECK-ууд, `tenants_one_home_per_person`, `tenants_one_sandbox_per_person`,
  `sandbox_stays_a_sandbox`, `sandbox_has_no_legal_identity` trigger, `registry.found_sandbox` устна.
  **Миний шийдвэр:** `owner_user_id` багана үлдэх үү гэдгийг builder шийднэ — «өөрийн tenant» нь `founded_by`-аар
  тодорхойлогддог тул `owner_user_id` илүүдэл; хэрэглэгч устахад tenant cascade-аар устдаг дүрэм хэрэгтэй эсэх
  доор.
- **Хэрэглэгчийн өөрийн tenant:** `HomeFor` → `OwnTenantFor`: хэрэглэгч `founded_by` болсон tenant байхгүй бол
  нэг үүсгэнэ (нэр — хүний нэр, дагаваргүй; slug ба регистр — доор), хүнийг **admin** болгоно. `seed_tenant_access_roles`
  бүх tenant-д ижил role (admin, manager, user) өгнө.
- **Өөрийн tenant-ын регистр ба slug (эзэмшигч, 2026-10-30):**
  - Регистр (`tenant_profiles.registration_number`) = хүний eID-ийн **civil_id**
    (`registry.user_eid_identities.civil_id`). Хүн өөрөө бичдэггүй — eID-ээс ирсэн утга; eID-гүй хэрэглэгчийн
    tenant регистргүй үлдэж, eID-ээр анх нэвтрэхэд бөглөгдөнө. Civil_id нь хувийн танигч тул **slug-д, URL-д,
    нийтийн join холбоост хэзээ ч орохгүй** (`/api/v1/join/{slug}` нэвтрэлтгүй нээгддэг).
  - Slug = хүний нэр латинаар: `batbold`, давхцвал `batbold-2`, `batbold-3`… Монгол кирилл → латин хөрвүүлэх
    жижиг хүснэгт (MNS 5217, Go-д, тесттэй); нэргүй бол имэйлийн эхний хэсэг; аль нь ч `slugPattern`-д
    таарахгүй бол одоогийн санамсаргүй slug. Одоо байгаа `home-<uid>`, `sbx-…` slug-ууд migration-д нэрээр
    дахин үүснэ (**миний шийдвэр**; хуучин slug-аар хадгалсан холбоос эвдэрнэ — join холбоос slug-тай тул
    builder хуучин slug-аас шинэ рүү redirect хэрэгтэй эсэхийг шалгана).
  - Одоогийн sandbox-ын `sandbox_has_no_legal_identity` trigger регистрийг хориглодог — тиймээс энэ нь sandbox
    дээр биш, энэ төслийн `OwnTenantFor`-д хийгдэнэ.
- **Байгаа өгөгдөл (migration):** `kind='personal'` мөрүүд → энгийн tenant (`founded_by = owner_user_id`, эзэн нь
  admin, role-ууд seed). Sandbox мөрүүд → энгийн tenant; нэрийн « · Sandbox» дагавар арилна. Нэг хүн хоёр tenant-тай
  үлдэж болно — **миний шийдвэр**, нэгтгэхгүй (зорилт биш).
- **Хэрэглэгч устах:** одоо гэр нь `owner_user_id` cascade-аар хүнтэй хамт устдаг. Шинэ дүрэм: хэрэглэгч устахад
  түүний **цорын ганц гишүүн нь байсан** tenant-ууд устах хуваарьт ордог (30 хоногийн ижил sweep); өөр гишүүнтэй
  tenant үлдэнэ, гишүүнчлэл нь л арилна. `schedule_account_deletion`-ий `sole_admin` дүрэм хэвээр.

### Live хаалга (sandbox-ыг орлох)

`nexus.WorkspaceIsSandbox` → `nexus.WorkspaceIsVerified` (эсрэг утга): tenant **хуулийн этгээдтэй** (eID-ээр
төлөөлөл баталгаажсан регистр `tenant_profiles`-д) бол live; үгүй бол test горим. Энэ нь төрөл биш, өгөгдлөөс
гарах шинж. Хүний өөрийн tenant регистргүй тул test горимд; хүн өөрийн tenant-аа eID-ээр компанийн регистртэй
холбож live болгож болно — **миний шийдвэр**; одоо `found_organisation` шинэ tenant нээдэг, тэр зам хэвээр.
`WorkspaceIsSandbox` нэг хувилбар deprecated adapter (`!WorkspaceIsVerified`).

### Хувийн орон зай

- Загвар: `tenant_id UUID NOT NULL`, `user_id UUID NOT NULL`, RLS policy
  `tenant_id = current_tenant() AND user_id = current_user()`. Нэг SQL туслах функц эсвэл policy загвар
  (builder сонгоно) — шинэ хүснэгт бүр нэг мөрөөр нэмнэ.
- `registry.notifications`, `notification_email_mutes` → `tenant_id NOT NULL` нэмэгдэнэ. Backfill: `sender_tenant_id`
  байвал түүнийг, үгүй бол хэрэглэгчийн өөрийн tenant. `registry.notify` tenant авна. Unique түлхүүр
  `(tenant_id, user_id, app_id, key)`.
- `person_items` (person feed), `workspace.person_app_installations` → ижил загвар; backfill хэрэглэгчийн өөрийн
  tenant.
- `workspace.files` → `personal_to UUID NULL` (NULL = tenant-ын нийтийн файл; утгатай = зөвхөн тэр гишүүн). RLS
  нэмэгдэнэ.
- Push token (`workspace.push_tokens`) аль хэдийн tenant + user — өөрчлөхгүй.

### API — `/me` устна

| Одоо | Шинэ (tenant session-ий дор, `/api/v1`) | Тэмдэглэл |
|---|---|---|
| `GET /me/notifications`, `/unread-count`, `POST /read-all`, `/{id}/read` | `/notifications…` | одоогийн tenant + гишүүн |
| `GET/PUT/DELETE /me/notifications/email-mutes…` | `/notifications/email-mutes…` | frontend дуудагчгүй — хадгална, хөрвүүлнэ |
| — | `GET /auth/tenants` хариунд tenant бүрийн `unread` | сэлгэгчийн тоо |
| `GET /me/items` | `/personal/items` | хувийн feed |
| `POST /me/join-requests` | `POST /tenants/{slug}/join-requests` | |
| `GET /me/representations`, `POST /me/organisations`, `GET /me/organisations/founded` | `GET /tenants/representations`, `POST /tenants`, `GET /tenants/founded` | |
| `POST/DELETE /me/organisations/{id}/deletion` | `POST/DELETE /tenants/{id}/deletion` | |
| `GET/POST /me/sandbox` | устна | |
| `POST /me/deletion` | `POST /auth/account/deletion` | бүртгэл tenant-ын биш |
| `GET /me/directory` | `/directory` | |
| `GET/POST /me/rp-applications` | `/rp-applications` | **миний шийдвэр:** RP өргөдлийг tenant гаргана |
| `/api/v1/person/apps*` (8) | `/personal/apps*` | хувийн апп суулгалт |
| `/r/me/<slug>` person хуудас | tenant-ын хувийн орон зайн хуудас | builder замыг сонгоно |

`internal/workspace/person` багц устна; үлдэх ажил нь `workspace` (tenants, notifications) ба `auth` (account)-д.

### Session ба буух

- Session үргэлж tenant-тай (`sessions.tenant_id` NOT NULL болно; null-tenant `audit_events`, person scope —
  `WithPersonScope`, `IsPersonScoped`, `dbguard`-ийн «tenant-гүй» зам — устна).
- Нэвтрэхэд: сүүлд ашигласан tenant; байхгүй бол өөрийн tenant. `AUTH_SIGNIN_LANDING` устна.
- `/auth/me`-ийн `workspace_kind`, `sandbox` талбар устна.

### Frontend

- `isHome`, `workspace-kind.mjs`, `HomeOnly`/`OrganisationOnly`, «Хувийн гэр», `only_you`, `line.ws.personal`, sandbox
  шошго/тэмдэг/товч, `(account)` бүлгийн «гэр»-ийн хуудсууд устна эсвэл tenant хуудас болно.
- Сэлгэгч: tenant бүр нэр + slug, уншаагүй тоо. Read-alongside бүх tenant-д.
- Хонх: одоогийн tenant-ын хувийн мэдэгдэл.
- Хувийн орон зай tenant дотор нэг цэсээр («Миний…»): мэдэгдэл, хувийн файл, хувийн апп, feed.

### `pkg/nexus` (distribution-ий гадаргуу)

`PersonApp`, `PersonPageServer`, `PersonFeed`, `PersonItem`, `PersonIdentities`, `WithPersonScope`,
`IsPersonScoped`, `SandboxWorkspaces`, `WorkspaceIsSandbox` → хувийн орон зайн нэрс (`PersonalApp`,
`PersonalFeed`…) ба `WorkspaceIsVerified`. Хуучин нэрс 1.83.0-д deprecated adapter, 1.84.0-д устна. `api.txt`
шинэчлэгдэнэ; CHANGELOG-д breaking.

## Хэрэгжүүлэх дараалал (builder дэлгэрүүлнэ)

1. Өгөгдөл: `OwnTenantFor`, ижил role, kind/sandbox устгах migration + backfill. Хуучин код компиляцлагдана
   (kind-ийн салаа «organisation» мэт).
2. Хувийн орон зай: notifications, person_items, person_app_installations, files — tenant + user, RLS, тест.
3. API: шинэ замууд, `/me` устгах, `person` багц устгах; route golden файл.
4. Frontend: дуудагчид шинэ замаар, kind/sandbox UI устгах, сэлгэгч, хонх.
5. `pkg/nexus`: шинэ нэрс, adapter, `api.txt`, distribution тэмдэглэл.

Алхам бүр тусдаа PR биш — CLAUDE.md-ийн дагуу нэг feature PR-д цуглуулж болно; builder хуваана.

## Builder-т үлдээсэн

- `owner_user_id`-ийг устгах эсвэл «үүсгэгч» гэж үлдээх.
- Хувийн RLS-ийг функц эсвэл policy загвараар.
- Хувийн орон зайн хуудасны URL.
- Console (operator) дээр гэр нуух салаанууд устахад жагсаалт, metering-ийн тоо өөрчлөгдөнө — тестийн хүлээлтийг
  шинэчлэх.

## Нотлох шалгалтууд

- Нэг гишүүний хувийн мэдэгдэл/файл/feed өөр гишүүнд, өөр tenant-д харагдахгүй (DB тест, RLS-ээр).
- Шинэ хэрэглэгч нэвтрэхэд өөрийн tenant-тай, тэнд admin, консол ажиллана.
- Регистргүй tenant `WorkspaceIsVerified=false`; live түлхүүр/төлбөр хаалттай.
- Backfill-ийн дараа хуучин гэр, sandbox дахь апп суулгалт, мэдэгдэл тоо нь тэнцүү.
- `git grep -nE "kind = 'personal'|'personal'|isHome|HomeOnly|sandbox" backend/internal frontend/src` — зөвхөн
  mini app-ын тест төлбөрийн «sandbox» (өөр ойлголт) үлдэнэ.
