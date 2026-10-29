# Операторын консол апп-уудаас бүрдэнэ: нэг store, хоёр гадаргуу

**Огноо:** 2026-09-08
**Төлөв:** батлагдсан дизайн, хэрэгжүүлэлт хүлээж байна

## Одоогийн байдал

App Store нь **байгууллагын** апп-уудынх. Апп нь Go модуль (`nexus.Register`,
компайлын үед) эсвэл SSO-оор нээгддэг гадаад апп; каталог `catalog/apps.json`
(эсвэл `APP_CATALOG_URL`)-оос ирж, `app_installations (tenant_id NOT NULL)`
дээр байгууллага бүрд суудаг; shell нь `/api/v1/menus`-ээс суусан апп-уудын
цэсийг зурдаг (`internal/workspace/menu`), icon нь нэрээр (`lib/icons`
`MenuIcon`).

Операторын консол (`/cp`, `components/cp/Console.tsx`) нь `apps` prop авдаг ч
цөмийн tile-ууд (Консол, Байгууллагууд, Ops) `APPS` хатуу массив, icon нь React
node. Store-той огт холбоогүй. Операторын өөрийн зүйлс (нууц үг солих, eID
холбох) Операторууд хуудасны толгойд товч болж наалдсан, өөрийн гэсэн
дэлгэцгүй. 2026-09-08-нд Gerege CA-ийн админ консолыг
цөмөөс хассан (35d3c5d4): тэр нь зөвхөн eid-gerege-nexus түгээлтийнх байсан
ч цөмд хатуу бичигдсэнээс өөр орох зам байгаагүй.

Plane-ийн хил (`internal/planes_test.go`): operator plane workspace-ийг
импортлохгүй. `pkg/nexus`, `pkg/catalog`, `internal/kernel/*` нь хоёуланд
нээлттэй.

## Юу өөрчлөгдөх вэ

Store нэг хэвээр, каталог нэг хэвээр. Апп нь **гадаргуу** зарлана:
`tenant` (одоогийнх, default) ба/эсвэл `operator`. Операторын гадаргуутай апп
консолд tile болж, платформд (байгууллагад биш) суудаг. Түгээлт консолын
дэлгэцээ цөмд бичихийн оронд апп болгож компайлд оруулаад каталогоор зарлана.

Консолын өөрийн дэлгэцүүд ч апп болно — **built-in** апп: Профайл (шинэ),
Платформ, Байгууллагууд, Ops. Цөмтэй хамт ирнэ, үргэлж суусан, store-д
«цөмийнх» гэж харагдана, суулгах/устгах/унтраах товчгүй. Консолд хатуу
бичсэн tile үлдэхгүй: rail бүхэлдээ `/apps/menus`-ээс зурагдана.

Тусдаа операторын store хийхгүй: каталог, хувилбар, sync, аудит, gate
давхардана.

## Хэрэгжүүлэлт

### 1. SDK ба manifest

`pkg/nexus/module.go`:

```go
// ConsoleApp is a module that also has screens in the operator console.
// Optional, like AccessPolicy. A module may be console-only: its Menus() are
// empty and RegisterRoutes is a no-op.
type ConsoleApp interface {
    // ConsoleMenus are the console's tile and its groups: ParentID groups
    // items, Path is a route under /cp/apps/<slug>/…, Icon is a lib/icons name.
    ConsoleMenus() []MenuDefinition
    // RegisterConsoleRoutes mounts the app's API under
    // /api/platform/v1/apps/{id}. gate is the operator plane's: a signed-in
    // operator, the app installed and enabled, ConsoleCapability held.
    RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler)
    // ConsoleCapability is one operator capability ("tenant.read",
    // "settings.write" …) every route and every menu item of this app needs.
    // Empty means any signed-in operator.
    ConsoleCapability() string
}
```

`pkg/catalog/manifest.go`: `Surfaces []string json:"surfaces,omitempty"`
(хоосон = `["tenant"]`). Validate: утга нь `tenant`/`operator` л; `operator`
нь зөвхөн `type: module` (external апп консолд орохгүй — Chrome-той ижил
үндэслэл: өөр газар ажилладаг зүйлийг өөрийн хэсэг мэт харуулах амлалт
платформ барьж чадахгүй). Helper: `func (m Manifest) HasSurface(s string) bool`.

`pkg/nexus` API golden (`go test ./pkg/nexus -update`) санаатай шинэчлэгдэнэ.

### 2. Operator plane

**Миграц 00108** `operator.console_apps`:

```sql
CREATE TABLE operator.console_apps (
    app_id            VARCHAR(128) PRIMARY KEY,
    installed_version VARCHAR(32)  NOT NULL,
    enabled           BOOLEAN      NOT NULL DEFAULT TRUE,
    installed_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON operator.console_apps TO gerege_nexus_operator;
```

`app_installations`-д хүрэхгүй (байгууллагын хүснэгт, workspace-ийнх).
Хэн суулгасныг аудит хэлнэ (`operator_audit`), хүснэгтэд давхардуулахгүй.

**Шинэ дэлгэц** `internal/operator/apps` (people-тэй ижил загвар:
`Deps{DB, Catalog}`, `New(op, deps)`, `Routes(r)`):

| Зам | Хэн | Юу |
|---|---|---|
| `GET /apps` | оператор бүр | каталогийн `operator` гадаргуутай апп бүр: id, slug, name, version, description, `runnable` (registry-д `ConsoleApp` бүртгэлтэй), `installed_version`, `enabled` |
| `POST /apps/{id}/install` | `settings.write` + step-up, шалтгаантай | runnable ба каталогт байгааг шалгаад мөр бичнэ; аудит `operator.app.install` |
| `POST /apps/{id}/upgrade` | мөн адил | `installed_version` = каталогийн хувилбар; аудит `operator.app.upgrade` |
| `POST /apps/{id}/enable`, `/disable` | мөн адил | `enabled` тогло; аудит `operator.app.enable/disable` |
| `DELETE /apps/{id}` | мөн адил | мөр устгана; аудит `operator.app.uninstall` |
| `GET /apps/menus` | оператор бүр | суусан-идэвхтэй, `ConsoleCapability`-г энэ операторын role `Can` хийдэг апп-уудын tile: `[{id, name, icon, order, sections:[{id, label, items:[{href, label, icon}]}]}]` |

`settings.write` нь platform-ын тохиргооны capability (superadmin ба
operator); суулгах нь код нэмдэггүй (модуль компайлд орсон), гадаргуу асаадаг
тул deploy шиг superadmin-only биш.

**Built-in апп** (`internal/operator/apps/builtin.go`): Go-д бичсэн дөрвөн
тодорхойлолт `{ID, Name, Icon, Order, Menus}` — одоогийн `APPS` массивын
агуулга, icon нь `lib/icons` нэрээр. ID: `nexus.console.profile`,
`nexus.console.platform`, `nexus.console.tenants`, `nexus.console.ops`.
Каталогт байхгүй, `console_apps`-д мөргүй: `GET /apps` тэднийг
`builtin: true`, `installed`, `enabled` гэж жагсаана; install/upgrade/
enable/disable/uninstall нь built-in id-д 400. `GET /apps/menus`-д эхэнд,
`order`-оор. Backend замууд нь одоогийн дэлгэцүүдийнх хэвээр (`/tenants`,
`/audit` …), gate-ээр давхар хүрээлэгдэхгүй — тэд аль хэдийн capability-тай.

**Профайл апп** — операторын өөрийн зүйлс нэг дэлгэцэд: данс (нэр, и-мэйл,
role), нууц үг солих (`POST /me/password`, байгаа), eID холбох/салгах
(`POST|DELETE /me/eid`, байгаа). Операторууд хуудасны толгойн хоёр товч
тийш нүүнэ. Хуудас `frontend/app/cp/profile/page.tsx`; цэс: «Миний данс».
Шинэ backend зам хэрэггүй.

`GET /apps/menus`-ийн хэл: MenuDefinition label нь модулийн өгсөн (mn);
каталогийн `translations`-аас апп-ын нэрийг `LocaleFromRequest`-ээр авна.
Цэсний label-ийн орчуулга v1-д байхгүй (tenant тал ч `menu` package-д
ижил хязгаартай).

**Mount** (`internal/operator/service.go` `console()`, signedIn бүлэгт):

```go
for _, m := range nexus.List() {
    app, ok := m.(nexus.ConsoleApp)
    if !ok { continue }
    id := m.ID()
    signedIn.Route("/apps/"+id, func(r chi.Router) {
        app.RegisterConsoleRoutes(r, s.apps.Gate(id, app.ConsoleCapability()))
    })
}
```

`Gate` = `flags.ModuleKillSwitch(id)` (503) → `console_apps` мөр enabled эсэх
(403, memo cache, install/enable/disable үед forget) → capability (403).
RequireAudit бүлэг дотор байгаа тул апп-ын бичих замууд аудит мөр үлдээх
ёстой — тэр нь модулийн үүрэг (`nexus.Audit`); үлдээхгүй бол RequireAudit
500 өгнө, энэ нь зорилготой.

Golden route table-д `/api/platform/v1/apps/*` замууд нэмэгдэнэ; апп-ын
өөрийн замууд тестийн router-т байхгүй (модуль бүртгэлгүй).

**ConsoleDeps** (`pkg/host/server.go`): `Catalog func(context.Context)
([]catalog.CatalogApp, error)` — tenantPlane-ийн `appcatalog.Provider.ListApps`.
Host хоёр plane-ийг нэрлэдэг цорын ганц газар тул энд.

### 3. Консолын frontend

`lib/cp.ts`: `consoleApps()`, `consoleAppMenus()`, `installApp(id, reason)`,
`upgradeApp`, `enableApp`, `disableApp`, `uninstallApp`; төрлүүд.

`Console.tsx`: `APPS` массив устна. `me()`-тэй зэрэг `consoleAppMenus()`
асууж, ирсэн бүрийг `ConsoleApp`-д хөрвүүлнэ: built-in-ийн label нь
translation key (`cp.app.*`, `cp.section.*` — одоогийн үгс), каталогийн
аппынх бэлэн текст; `ConsoleApp`-д `literal?: boolean`. Icon бүгд
`<MenuIcon name=…/>` (`lib/icons` ICONS-д консолын дүрсүүд нэмэгдэнэ).
Дараалал `order`. Ачаалж амжаагүй үед rail хоосон биш — skeleton; алдаа
гарвал Профайл ба Платформ хоёрыг frontend-ийн fallback-аас зурна, ингэснээр
API-гийн саатал консолыг хаахгүй. Developer сайтын `apps` prop хэвээр.

Store дэлгэц `/cp/apps` (Консол tile → Платформ бүлэгт «Апп-ууд»):
хүснэгт (нэр, эх сурвалж: цөм/каталог, хувилбар, runnable, суусан хувилбар,
идэвх), товч бүр `useAction` (шалтгаан + step-up). Built-in мөрөнд товчгүй,
«цөмийнх» шошготой. Runnable биш апп суулгах товчгүй, шалтгааныг нь хэлнэ
(энэ түгээлтэд компайлд ороогүй). i18n `cp.apps.*` (mn/en),
`cp.section.apps`, `cp.app.profile`.

Апп-ын хуудсууд түгээлтийн `frontend/app/cp/apps/<slug>/…`-д (компайлд).
`/cp/layout.tsx` Console-оор хүрээлдэг тул шууд ажиллана; суулгаагүй апп-ын
хуудас руу шууд орвол API 403 → хуудас өөрөө хэлнэ, v1-д нэмэлт хамгаалалт
байхгүй (tile харагдахгүй).

### 4. Эхний апп (eid-gerege-nexus, тусдаа ажил)

Gerege CA консол → `modules/ca` (`Module` + `ConsoleApp`,
`ConsoleCapability() = ""`, CA-ийн өөрийн RBAC шийддэг хэвээр), backend
`internal/operator/ca` → тийш, хуудсууд `app/cp/ca/*` → `app/cp/apps/ca/*`,
каталогт `mn.gerege.ca` `surfaces:["operator"]`. Цөмийг тэр репогийн `core/`
рүү sync хийсний дараа. Энэ spec-ийн хамрах хүрээнд ОРОХГҮЙ.

## Тест

- Go DB тест (`internal/operator/apps`): fake `ConsoleApp` бүртгэж —
  суулгаагүй → gate 403; суулгаад → 200; disable → 403; capability-гүй role →
  403; аудит мөр бүр нэг; `GET /apps/menus` role-оор шүүнэ.
- `pkg/catalog`: `operator` гадаргуу external-д татгалзана.
- Golden: route table, `pkg/nexus` API.
- vitest: Console mock `consoleAppMenus`-ээс tile зурна (built-in label
  key-ээр, каталогийнх literal, icon нэрээр); API унасан үед fallback tile;
  store дэлгэц built-in мөрөнд товч харуулахгүй; console-frame тестүүд шинэ
  эх сурвалжтай нийцнэ.
- Go: built-in id-д install 400; `GET /apps` built-in дөрвийг үргэлж буцаана.

## Юу ЗОРИУДААР өөрчлөгдөхгүй вэ

- Байгууллагын store, `app_installations`, `menu` package, tenant gate.
- Built-in апп-ууд store-оос суудаггүй, устгагддаггүй: консол өөрөө.
- Гадаад (external) апп консолд орохгүй.
- Runtime plugin биш: апп-ын frontend/backend түгээлтийн build-д компайлд.

## Эрсдэл

- `pkg/nexus` API өөрчлөгдөж буй тул golden санаатай шинэчилнэ; түгээлтүүд
  `ConsoleApp`-г хэрэгжүүлэх шаардлагагүй (сонголтот interface).
- Модулийн бичих зам аудит мөргүй бол RequireAudit 500 өгнө — MODULES.md-д
  бичнэ.
- Каталог RP-ээс sync хийгддэг суулгацад `operator` апп харагдана, харин
  компайлд ороогүй бол runnable биш гэж л харагдана; суулгагдахгүй.

## Нэмэлт — 2026-09-08, хоёр дахь давалгаа

Хэрэглэгчийн шийдвэр: консолын App Store нь байгууллагын App Store-той **яг
ижил** харагдана (карт grid, хайлт, шүүлт, grid/list, «Түүх», Banner);
Платформ, Байгууллагууд, Ops гурав **суулгаж/хасаж болдог** апп; зөвхөн
Профайл built-in. Байгууллагын ба хувийн tenant-ийн workspace-д ч built-in
«Профайл» апп (tile) байна.

- **Built-in** = Профайл л (`nexus.console.profile`). Түүний tile хоёр бүлэгтэй:
  «Данс» → `/cp/profile`; «App Store» → `/cp/apps` — store үргэлж хүрэгддэг.
- **Цөмийн апп** (`apps.Core`): `nexus.console.platform|tenants|ops` — цөм өөрөө
  санал болгодог, каталогт байхгүй, `runnable` үргэлж; `console_apps` мөрөөр
  суусан/идэвхтэй; хувилбар = платформын хувилбар (`config.PlatformVersion`),
  upgrade нь түүнийг л бичнэ. Миграц 00109 гурвыг нь суусан төлөвтэй seed хийнэ
  (`ON CONFLICT DO NOTHING`) — одоо байгаа суулгац консолоо алдахгүй.
- `GET /apps` мөр бүрд `source: "builtin"|"core"|"catalog"`, `icon` (lucide нэр),
  `category`; `GET /apps/{id}/history` = `operator_audit`-ийн `console_app`
  target-тай мөрүүд (action, оператор, огноо, шалтгаан).
- Frontend: `app/apps/page.tsx`-ийн toolbar ба карт нь `components/store/`
  дахь хуваалцсан компонент болж, tenant хуудас нь өмнөх шигээ ажиллана;
  консолын `/cp/apps` тэдгээрийг ашиглана (шүүлт: Бүгд/Цөм/Каталог/Суусан;
  `gerege_cp_apps_view`). Built-in картад товчгүй.
- Tenant: `internal/workspace/menu.GetTenantMenus` нь эхэнд built-in
  `nexus.profile` апп (бүлэг + `/profile` зүйл, icon `circle-user`, AppOrder 0)
  нэмнэ — байгууллага, хувийн tenant хоёуланд, `app_installations`-д мөргүй.
- **Профайл апп**: tile-ийн эхний зүйл «Хянах самбар» (`/cp/profile`) — оператор
  өөрийн тухай: хэн бэ (нэр, role), сүүлийн нэвтрэлт, eID холбоотой эсэх,
  сүүлийн 7 хоногийн үйлдлийн тоо, сүүлийн 20 үйлдэл (`GET /me/activity`,
  зөвхөн өөрийнх), богино холбоосууд; дараа нь «Миний данс»
  (`/cp/profile/account`) — консолын Card загвараар: данс, аюулгүй байдал
  (нууц үг, eID).
