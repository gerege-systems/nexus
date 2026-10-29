# Гурван түвшний App Store — console / workspace / person

**Огноо:** 2026-09-08
**Төлөв:** батлагдсан дизайн, хэрэгжүүлэлт хүлээж байна

## Одоогийн байдал

Апп нь `catalog.Manifest.Surfaces` талбартай, хоёр утга: `tenant` (default —
байгууллагын workspace) ба `operator` (операторын консол). Хоёр дэлгүүр:
операторын `/cp/apps` (`internal/operator/apps`, `operator` surface-ээр шүүнэ) ба
байгууллагын `/apps` (`internal/workspace/appinstall`, шүүлтгүй — каталогийн
бүх аппыг харуулна). Хувийн (personal/home) workspace нь тусдаа дэлгүүргүй,
`/apps` руу л заадаг. CҮүлийн үед консолын тал болон tenant профайл апп
хийгдсэн (spec 2026-09-08-console-apps, console-store-v2).

## Юу өөрчлөгдөх вэ

Гурван түвшин, тус бүр өөрийн App Store:

| Түвшин | Shell | Store зам | Surface | Суулгац |
|---|---|---|---|---|
| Console | операторын консол | `/cp/apps` | `console` | `operator.console_apps` |
| Organization | байгууллагын workspace | `/apps` | `workspace` | `workspace.app_installations` (tenant_id) |
| Personal | хувийн/гэрийн workspace | `/me/apps` | `person` | `workspace.person_app_installations` (user_id) — шинэ |

Апп нь manifest-даа `surfaces: ["console","workspace","person"]`-ийн аль нэг
буюу хэдийг ч зарлана. Нэг апп олон түвшинд гарч болно; тухайн апп нь тухайн
дэлгүүрт зөвхөн өөрийн surface-ийг зарласан үед л гарна. Аль ч дэлгүүр дэх
цэсний **харагдац RBAC-аар** шийдэгдэнэ (одоо байгаа механизм:
`AccessPolicy.MenuPermission` / `appReadPermission`).

### Surface нэрс ба нийцтэй байдал
- Шинэ тогтмолууд: `SurfaceConsole = "console"`, `SurfaceWorkspace = "workspace"`,
  `SurfacePerson = "person"`.
- Хуучин утгыг alias болгож хүлээн авна (гарын үсэгтэй каталог эвдэрдэггүй,
  байт-давтагдах хэвээр): `operator` → console, `tenant` → workspace.
  `HandleSurface`/`HasSurface` нь нормчилж харьцуулна.
- Хоосон `surfaces` = `["workspace"]` (хуучин `tenant` default-той ижил утга) —
  тиймээс аппыг personal дэлгүүрт гаргах бол `person`-ыг ил зарлана.
- Validation: зөвшөөрөгдөх утга console/workspace/person (+ operator/tenant
  alias); external апп нь `console`-д орохгүй (өмнөх дүрэм хэвээр — өөр газар
  ажилладаг зүйлийг консолын хэсэг мэт харуулж болохгүй), external нь
  workspace/person дээр SSO-оор нээгддэг хэвээр.

## Хэрэгжүүлэлт

### 1. Manifest surfaces (pkg/catalog)
`SurfaceConsole/Workspace/Person` тогтмол; `operator`/`tenant`-ыг alias-аар
дэмжих `normalizeSurface`; `HasSurface(surface)` нь нормчилсан харьцуулалт,
хоосон = workspace. `ValidateManifest`: шинэ утгууд + alias зөвшөөрнө, бусдыг
татгалзана; external + console татгалзана. Тест: alias, person, external-console
татгалзал, хоосон=workspace.

### 2. Console store (operator plane)
`store.go` `offered()`: `HasSurface(SurfaceConsole)` (одоогийн `SurfaceOperator`
alias-аар ажилласаар). Өөр өөрчлөлт хэрэггүй.

### 3. Organization store (workspace plane)
`internal/workspace/appinstall`:
- `HandleListStoreApps` нь одоо шүүдэггүй; каталогоос зөвхөн
  `HasSurface(SurfaceWorkspace)` аппыг харуулна.
- Суулгах/идэвх нь `app_installations` (tenant_id) — хэвээр.
- Энэ дэлгүүр зөвхөн байгууллагын workspace-д (organisationScreensVisible).

### 4. Personal store (workspace plane, шинэ)
- Миграц: `workspace.person_app_installations (user_id UUID, app_id VARCHAR(128),
  installed_version VARCHAR(32), enabled BOOL, installed_at, updated_at,
  PRIMARY KEY (user_id, app_id))`, `person_isolation` RLS (`user_id =
  current_user setting`), tenant role-д GRANT. Ownership/hygiene тестүүдэд нэр.
- `PersonStore` (шинэ, эсвэл appinstall дотор): `List(ctx, userID)` = каталогийн
  `person` surface апп + суусан төлөв; `Install/Upgrade/SetEnabled/Uninstall(ctx,
  userID, appID, ...)`; `EnabledForPerson(userID)`.
- Замууд `/api/v1/person/apps*` (нэвтэрсэн хэрэглэгч бүрд; суулгах нь өөрийн
  дансанд тул admin шаардлагагүй). `/person/apps/{slug}/history` — audit.
- Frontend `/me/apps` хуудас (консолын `/cp/apps`, байгууллагын `/apps`-тай
  ижил `components/store/*` компонентоор). Профайл апп-ын «App Store» бүлгийн
  холбоос `/apps`-аас `/me/apps` руу (хувийн workspace дээр).

### 5. Menus — person surface апп-ыг хувийн цэст
`internal/workspace/menu.GetTenantMenus`: одоо built-in профайл апп-ыг бүх
tenant-д нэмдэг. Үүн дээр нэмж, **хувийн** (workspace-гүй/personal) хэрэглэгчид
`person_app_installations`-д суусан-идэвхтэй, RBAC зөвшөөрсөн person-surface
аппуудын цэсийг нэмнэ; байгууллагад workspace-surface аппуудыг (одоогийнх)
хэвээр. Store дуудагч (`GetEnabledAppIDsForTenant`-ийн хажууд
`GetEnabledAppIDsForPerson(userID)`).

### 6. Каталог manifest-ууд
Энэ репод: `catalog/apps.json` хоосон тул өөрчлөлтгүй. Түгээлтүүд (eid-gerege-nexus:
`mn.gerege.eid` → `["person"]` буюу `["person","workspace"]`; `mn.gerege.ca` →
`["console"]`; `io.gerege.nexus.sso_clients` → `["workspace"]`) surface-ээ
шинэчилнэ — тэр репод тусад нь (энэ spec-ийн гадна, гэхдээ core sync-ийн дараа).

### 7. Frontend surface тэмдэглэгээ store дээр
Гурван дэлгүүр тус бүр өөрийн surface-ийн аппыг л татна (backend шүүнэ), тул
UI-д surface шүүлт нэмэхгүй; «Эх сурвалж» баганад цөм/каталог хэвээр.

## Тест
- pkg/catalog: alias, person, external-console.
- operator/apps: console surface (одоогийн тестүүд ажилласаар).
- workspace/appinstall: org store зөвхөн workspace surface; person store суулгах/
  идэвх/устгах round-trip, RLS-ээр өөр хүний мөр харагдахгүй.
- menu: хувийн хэрэглэгч суусан person апп-аа цэсэндээ авна, RBAC-гүй бол үгүй.
- golden route table (person/apps замууд), pkg/nexus API (шинэ экспорт байвал).
- frontend: `/me/apps` дэлгүүр, профайл апп-ын App Store холбоос `/me/apps`.

## Юу ЗОРИУДААР өөрчлөгдөхгүй вэ
- Console суулгац (`operator.console_apps`) ба org суулгац (`app_installations`).
- External аппын SSO нээлт.
- Гарын үсэгтэй каталогийн байт-давтагдалт (alias + omitempty).

## Эрсдэл
- Surface нэр солих нь бүх manifest-д нөлөөлнө; alias + хоосон=workspace-аар
  хуучныг эвдэхгүй. Түгээлтийн manifest-уудыг core sync-ийн дараа шинэчилнэ.
- Personal install scope нь user-key — RLS зөв тавихгүй бол өөр хүний апп
  харагдана; тест үүнийг барина.
