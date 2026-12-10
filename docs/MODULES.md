# App бичих

Бизнес апп нь энэ репод байдаггүй. Өөрийн репод амьдарч, `pkg/nexus`-ээр
өөрийгөө бүртгүүлж, каталогоор ирдэг. Энэ баримт нь `backend/pkg/nexus`-ийн
кодоос уншиж бичигдсэн.

[Баримтын төв](README.md) · [Архитектур](ARCHITECTURE.md)

---

## Хамгийн бага app

`main.go` дотор хэдхэн мөр (`pkg/host`):

```go
func main() {
    if err := host.Run(host.Options{
        Modules: func(p nexus.Platform) { mymodule.New(p) }, // өөрөө nexus.Register дуудна
    }); err != nil {
        log.Fatal(err)
    }
}
```

`host.Options`-оор distribution `DefaultApps`, `DefaultPersonApps`, `DefaultSandboxApps`,
`CoreApps`, өөрийн нэвтрэх товч (`SignInButtons`), апп дотор нээх host-уудын эх сурвалж (`EmbedHosts`,
[MINI_APPS.md](MINI_APPS.md#host-ийг-бүртгэх--embed_hosts)) ба бүтээгдэхүүний `Version`-оо өгнө.

`nexus.Register` нь компиляцын үеийн бүртгэл. Платформ маршрут mount хийх,
цэс барих, суулгасан апп ард нь код байгаа эсэхийг шалгахдаа энэ бүртгэлээс
асууна. Багцын түвшний төлөв байдаг нь зориуд: «энэ програм ямар app
агуулж байна» гэдэг нь програмын шинж чанар бөгөөд бүртгэлийг конструктор
болгоноор дамжуулбал зөвхөн хоёр нь зөрөх боломж л нэмэгдэнэ.

Нэг id-г хоёр app нэхэх нь угсралтын алдаа, ажиллагааны нөхцөл биш —
хоёулаа нэрээрээ компиляцлагдсан байдаг — тиймээс сүүлийнх нь ялна.

## App юу зарлах вэ

```go
type Module interface {
    ID() string
    Name() string
    Version() string
    Dependencies() []Dependency
    Permissions() []PermissionDefinition
    Menus() []MenuDefinition
    RegisterRoutes(r chi.Router, workspaceAuth func(http.Handler) http.Handler)
}
```

`RegisterRoutes` нь урьдчилан хүрээлэгдсэн бүлэг биш, үндсэн router-ыг авна.
Хамт ирэх middleware нь платформын аль хэдийн гаргасан хоёр шийдвэрийг авч
явна: энэ байгууллага аппыг суулгасан эсэх, ба — платформ эрхийн угтварыг нь
мэддэг апп бол — дуудагч ийм төрлийн хүсэлт хийж болох эсэх. Route тэр
middleware-ийн ард орох эсэх нь app-ийн өөрийн мөр тул route бүр хэн дуудаж
болохоо хэлнэ: [Route бүр хэн дуудаж болохоо хэлнэ](#route-бүр-хэн-дуудаж-болохоо-хэлнэ).

## Цэсний бүлэг

Апп цэсээ **өөрийн нэрлэсэн бүлгүүдэд** хуваана. Платформ «App», «Тохиргоо»
гэсэн тогтмол хоёр толгой өгөхөө больсон (тэр нь апп бүрт ижил хоёр хайрцаг
тулгадаг, ихэнх нь хоосон эсвэл утгагүй нэртэй байв).

Дүрэм:

1. **Бүлэг** нь `Path`, `ExternalURL`, `Frame`, `ParentID`-гүй мөр. Нэрийг
   дотор нь юу байгаагаар нь өгнө — «Гэрээ», «Загвар», «Тайлан», «Хүсэлт»,
   «Оффис». «App», «Modules», «Цэс», «Бусад» гэх ерөнхий нэр хэрэглэхгүй
   (manifest-ийн шалгалт нэргүй бүлэг ба «Modules/Module/Модуль/Модулиуд»-ийг татгалзана).
2. **Дэлгэц** бүр `ParentID`-ээр **өөрийн аппын** бүлгийг нэрлэнэ. Manifest-ийн шалгалт
   өөр аппын (эсвэл байхгүй) бүлэг рүү заасан `parent_id`-ийг татгалзана. Бүлэг нэрлээгүй
   мөр аппын нэртэй нэг бүлэгт ордог — энэ нь хуучин manifest-ийг эвдэхгүй байх нөөц,
   зорилго биш.
3. Монгол нэрийг `labels`-ээр өгнө (`{"mn": "Гэрээ", …}`); `label` нь англи.
4. Нэг бүлэгтэй апп ч бүлгээ нэрлэнэ; нэг дэлгэцтэй бол бүлэг нь аппын нэр байж
   болно.
5. `MenuDefinition.Group` (`nexus.MenuGroupSettings`) хуучирсан, үл тоомсорлоно.

```json
"menus": [
  { "id": "contracts", "label": "Contracts", "labels": { "mn": "Гэрээ" }, "icon": "file-text", "order": 10 },
  { "id": "setup", "label": "Setup", "labels": { "mn": "Тохируулга" }, "icon": "settings", "order": 20 },
  { "id": "contract_list", "parent_id": "contracts", "label": "All contracts", "labels": { "mn": "Бүх гэрээ" }, "path": "/apps/contracts", "icon": "list", "order": 10 },
  { "id": "contract_templates", "parent_id": "setup", "label": "Templates", "labels": { "mn": "Загвар" }, "path": "/apps/contracts/templates", "icon": "copy", "order": 10 }
]
```

Платформ бүлгийн id-д аппын slug-ийг угтвар болгож (`contracts:setup`) хоёр апп
ижил id-тэй бүлэгтэй байсан ч салгана (`internal/workspace/menu`, `grouped`).
Консолын `ConsoleMenus` яг ийм дүрмээр уншигддаг.

### Цэсний icon

`icon` нь [lucide](https://lucide.dev/icons)-ийн kebab-case нэр (`graduation-cap`, `calendar-clock`).
Shell icon-уудыг ажиллах үед нэрээр татдаггүй — `frontends/modern/src/shell/icons.generated.ts`-ийн статик
жагсаалтаар зурна; жагсаалтад байхгүй нэр `package` (хайрцаг) icon болж харагдана. Жагсаалтыг
`frontends/modern/scripts/generate-icon-map.mjs` гурван эх сурвалжаас бүтээнэ:

1. Энэ модны Go цэс (`Icon: "..."`), каталогийн манифест (`"icon": "..."`), shell-ийн өөрийн хайлт.
2. `commonAppIcons` — боловсрол, бизнесийн аппын хамгийн түгээмэл 65 icon (хичээл, хүн, цаг,
   мөнгө, баримт, мессеж…): ямар ч distribution зарласан зурагдана.
3. `forDistributionsWithoutAFrontend` — энэ image-ийг өөрөө зурдаг тодорхой аппын icon.

Distribution icon нэмэх:

- **Өөрийн frontend build-тэй бол** юу ч хийхгүй: генераторыг өөрийн модонд ажиллуулахад таны Go
  цэс, манифест уншигдана (`npm run icons:generate`, CI-д `-- --check`).
- **Цөмийн web image-ийг ашигладаг бол** эхлээд `commonAppIcons`-д байгаа icon-оос сонго. Байхгүй
  бол цөмд PR: `commonAppIcons`-д нэг мөр нэмээд `npm run icons:generate`-ийн гаралтыг commit хий.
  Жагсаалт хязгаартай (`frontends/modern/tests/menu-icons.test.tsx`, 150) — icon бүр нэвтэрсэн shell-ийн
  chunk-д нэг статик import.
- Нэр lucide-д байгаа эсэхийг `backend/internal/workspace/menu/testdata/lucide-icons.txt` хэлнэ.

### Хүсэлтийн төрөл (`request`)

Хүсэлтийн бүх урсгал (үйлчилгээ → хүсэлт → Ирсэн/Илгээсэн → төлөв → мэдэгдэл) нэг загварыг
дагана: [REQUESTS.md](REQUESTS.md).

Апп хүлээн авдаг хүсэлтээ — «Чөлөөний хүсэлт», «Гарын үсэг хүсэх» — цэсний мөр
шиг зарлаад `"request": true` гэж тэмдэглэнэ. `path` (эсвэл `frame`,
`external_url`) нь тэр хүсэлтийн форм руу заана; формыг ба хүсэлтийн цаашдын
урсгалыг апп өөрөө эзэмшинэ.

- Ийм мөр **цэсэнд гарахгүй** (`GET /menus` түүнийг хасна, зөвхөн хүсэлтийн
  мөртэй аппын бүлэг ч хасагдана). Тусдаа «Хүсэлт гаргах» үйлдэл байхгүй: хүсэлтийн
  төрөл бүр «Үйлчилгээ»-д аппынхаа нэрийн доор үйлчилгээ болж гарна (`GET /menus/requests`),
  хүсэлт тэндээс эхэлнэ.
- Бусад бүх зүйл цэсний мөрийнхтэй ижил: суусан, идэвхтэй байх, `surface`,
  аппын `.read` эрх, `labels`, `icon`, `order`.
- Хүсэлт илгээсэн хүн өөрийн хуулбарыг (`nexus.PersonItem`) хүлээж авбал
  «Мессеж»-ийн «Хүсэлт» жагсаалтад илгээсэн чиглэл, төлөвтэйгөө харагдана.

```json
{ "id": "leave_request", "label": "Leave request", "labels": { "mn": "Чөлөөний хүсэлт" }, "path": "/apps/hr/leave/new", "icon": "file-text", "request": true }
```

### Платформын байр (`place`): Ирсэн, Илгээсэн, Тохиргоо

**Дүрэм:** апп өөрийн Inbox, Outbox, Тохиргоо цэс зурахгүй. Платформын хүсэлт нэг
жагсаалт: «Мессеж»-ийн «Хүсэлт» шүүлтүүр (`/account/messages?f=requests`) — ирсэн, илгээсэн
хоёулаа, мөр бүр аль чиглэлд явсныг хэлнэ ([REQUESTS.md](REQUESTS.md)). Апп өөрийн
бүтэн жагсаалт, тохиргооны дэлгэцээ `place`-ээр зарлана (`nexus.PlaceInbox`, `PlaceOutbox`,
`PlaceSettings`, `PlaceServices`). Мэдэгдэл (зөвхөн мэдээлдэг зүйл) хонхонд гарна.

| `place` | Юу | Хаана гарна |
| --- | --- | --- |
| `inbox` | Аппын ирсэн зүйлсийн бүтэн жагсаалт: гарын үсэг зурах баримт, батлах хүсэлт | Аппын panel-ийн эхний бүлгийн дээд мөр. Хүсэлт бүр өөрөө `ask.` мэдэгдлээр «Мессеж» › «Хүсэлт»-д гарна |
| `outbox` | Аппын илгээсэн зүйлсийн бүтэн жагсаалт | Аппын panel-ийн эхний бүлгийн дээд мөр. Хүсэлт бүр өөрөө `PersonItem`-ээр «Мессеж» › «Хүсэлт»-д гарна |
| `settings` | Аппын тохиргоо: гарын үсгийн зураг, загвар, дүрэм | Аппын өөрийн panel-ийн төгсгөлд «Тохиргоо» бүлэг (`<app id>:settings`) |
| `services` | Аппын иргэнд үзүүлэх үйлчилгээ: нотариат захиалах, гэрээ байгуулах | «Үйлчилгээ»-д аппын нэрийн доор card (утсанд icon) |

- `place`-тэй мөр аппын энгийн бүлэгт **орохгүй** (`parent_id` үл хамаарна) — дээрх
  байранд л гарна. Аппын бүлэгт өөр мөр үлдээгүй бол бүлэг ч, rail дээрх icon ч гарахгүй.
- Багцын дэлгэц (`/apps/<slug>/…`) tab дотроо шууд нээгдэнэ; бусад аппынх өөрийн
  хуудас руу холбоос болно.
- **Дүрэм:** апп өөрийн хийж чадах, иргэнд чиглэсэн **бүх** үйлчилгээгээ `place: "services"`-ээр
  зарлана. Нэг үйлчилгээ нь нэг мөр бөгөөд `description`/`descriptions`-ээр card дээр нэг
  мөр тайлбар өгнө. «Үйлчилгээ» нь бүх workspace-ийн цэсэнд, утасны доод tab-д байнга харагдана
  (`/account/services`).
- «Үйлчилгээ»-ний card бүрийг хэнд харуулахыг (ажилтан, түнш, нийтэд) байгууллага
  «Үйлчилгээний хандалт» (`/org/settings/services`, migration 00204) дээр шийднэ.
- Платформд үл мэдэгдэх утга (`"place": "home"`) энгийн цэсний мөр гэж тооцогдоно.
- Бусад нь цэсний мөрийнхтэй ижил: `surface`, аппын `.read` эрх, `labels`, `icon`, `order`.

```json
{ "id": "contract_inbox", "label": "Inbox", "labels": { "mn": "Ирсэн баримт" }, "path": "/my", "icon": "file-text", "place": "inbox" }
{ "id": "contract_signature", "label": "My signature", "labels": { "mn": "Гарын үсгийн зураг" }, "path": "/my/signature", "icon": "shield-check", "place": "settings" }
{ "id": "contract_new", "label": "Make a contract", "labels": { "mn": "Гэрээ байгуулах" }, "description": "Two parties sign with e-ID", "descriptions": { "mn": "Хоёр тал e-ID-ээр гарын үсэг зурна" }, "path": "/apps/contract/new", "icon": "file-signature", "place": "services" }
```

### Rail дээрх богино нэр (`short_name`)

Апп бүр manifest-даа rail-ийн tile доор гарах богино нэр зарлана: `short_name`
(анхдагч) ба хэлээр нь `short_names` (`{"mn": "Цаг"}`), **12 үсгээс ихгүй**
(`catalog.MaxShortName`, `ValidateManifest` шалгана). Tile доор богино нэр, hover/tooltip-д
бүтэн `name` гарна. Зарлаагүй бол нэрийн эхний үг гарна («Цагийн бүртгэл» → «Цагийн»).

```json
{ "id": "mn.example.timesheet", "name": "Цагийн бүртгэл", "short_name": "Time", "short_names": { "mn": "Цаг" } }
```

### Цэсний badge (`badge`)

Цэсний мөр тоо харуулж болно (уншаагүй мессеж, хүлээгдэж буй хүсэлт): `Badge` (manifest-д
`"badge"`) нь энэ сайт дээрх API-ийн зам. `GET <badge>` нь `{"count": n}` буцаана; бүрхүүл
түүнийг цэс ачаалахад, дараа нь live үйл явдал (`notifications`, `messages`, `partners`,
`contracts`) ирэх бүрд ба хуудас дахин харагдахад (нуугдсан үед биш) уншиж мөр ба аппын
rail tile дээр харуулна — 0 бол юу ч үгүй, 99-өөс дээш бол `99+`. Хэд хэдэн мөр нэг замыг заавал нэг л
удаа уншина; алдаа гарвал тоо л алга болно (`frontends/modern/src/shell/menu-badge.tsx`).

```go
{ID: "messenger_inbox", Label: "Мессеж", Frame: "/r/messenger/", Badge: "/api/v1/messenger/unread"}
```

Зам нь `/api/`-аар эхэлж, scheme, `?`, `#`, `//`, `..`, хоосон хэсэг, төгсгөлийн `/`-гүй
байна (`MenuDefinition.ValidateBadge`). Буруу badge-ийг цэс хасна, мөр нь үлдэнэ. Endpoint
нь аппын бусад route шиг session-оор хамгаалагдана; сервер зөвхөн илгээсэн мөрийн badge-ийг
уншдаг тул суугаагүй апп хэзээ ч асуугдахгүй.

## Эрхийг платформд даалгах

```go
type AccessPolicy interface {
    MenuPermission() string
    RoutePermissionPrefix() string
}
```

Хэрэгжүүлэх нь заавал биш. Хэрэгжүүлээгүй app зөвхөн «суулгасан эсэх»-ээр
хамгаалагдана, эрхээ өөрөө шалгах үүрэгтэй.

Хоосон мөр нь **бодит хариулт**, орхигдсон зүйл биш: «платформ үүнийг бүү
хаа» гэсэн үг. Үүнийг чангаар хэлэх нь чухал — өмнө нь чимээгүй байх нь
«эрх шаардлагагүй» ба «энэ app өөрөө шалгадаг» хоёрыг хоёуланг нь
илэрхийлдэг байсан бөгөөд кодод тэднийг ялгах арга байгаагүй.

`RoutePermissionPrefix` нь GET/HEAD-д `prefix.read`, өөрчилж чадах бүхэнд
`prefix.manage` шаардана. Дүрэм нь үйл үгээр илэрхийлэгдэхээс нарийн бол —
жишээ нь өргөдөл гаргагчийн харьяалагдах нэгжээс хамаарах зөвшөөрлийн алхам —
хоосон үлдээгээд өөрөө шалгана.

Энэ нь өмнө нь платформ дотор апп бүрийг нэрээр нь жагсаасан хоёр `switch`
байсны оронд бий болсон. Өөр репод амьдардаг app энэ репо доторх `switch`-д
өөрийгөө нэмж чадахгүй, тэгээд юу болдог вэ гэвэл compile алдаа биш —
**чимээгүй сулрал**: салгагдсан апп ажилласаар, хажуугийн самбарт харагдсаар,
харин хаагдахаа болино. Refactor-ийн үеэр чимээгүй алга болдог эрхийн шалгалт
бол энэ төрлийн алдааны хамгийн муу хэлбэр.

### Route бүр хэн дуудаж болохоо хэлнэ

`RegisterRoutes` үндсэн router-ыг авдаг тул gate-ийн гадна үлдсэн route ба
дотор нь байгаа route хоёр нэг үгээр л ялгаатай, gate-ийн ард эрхгүй үлдсэн
route-ыг аппыг суулгасан байгууллагын **гишүүн бүр** дуудаж чадна. Аль нь ч
build, тестийг унагахгүй. Тиймээс route бүр хэн дуудаж болохоо өөрийн
middleware-ээр хэлнэ:

| Хэн дуудах вэ | Хэрхэн хэлэх вэ |
| --- | --- |
| Эрхтэй гишүүн | gate + `RoutePermissionPrefix()` хоосон биш (gate өөрөө `prefix.read`/`prefix.manage` шаардана), эсвэл gate + route дээр `nexus.RequirePermission(store, "код")` |
| Аппыг суулгасан байгууллагын гишүүн бүр | gate + `nexus.MembersOnly()` — нарийн шалгалтыг handler өөрөө хийдэг, эсвэл шалгах зүйлгүй |
| Хүн өөрийнхөө төлөө | `RegisterPersonRoutes`-ийн `personGate` — өөр юм хэрэггүй |
| Session-гүй хэн ч | gate-гүй + `nexus.Public()` — шалгах холбоос, өөрийн нууцтай webhook, нийтийн бүртгэл |

```go
func (m *Module) RegisterRoutes(r chi.Router, gate func(http.Handler) http.Handler) {
    r.Route("/api/v1/notes", func(nr chi.Router) {
        nr.Use(gate)
        nr.With(nexus.RequirePermission(m.perms, "notes.read")).Get("/", m.list)
        nr.With(nexus.RequirePermission(m.perms, "notes.manage")).Post("/", m.create)
        nr.With(nexus.MembersOnly()).Get("/mine", m.mine) // гишүүн бүр; үлдсэнийг handler шийднэ
    })
    r.With(nexus.Public()).Get("/api/v1/notes/verify/{ref}", m.verify) // зориуд нээлттэй
}
```

- **Эрхийг handler биш, middleware шалгана.** `nexus.RequirePermission` эрхгүй
  гишүүнд 403 өгч, handler огт ажиллахгүй. `nexus.MembersOnly()` нь gate
  нэвтрүүлээгүй (хэрэглэгчгүй, байгууллагагүй) хүсэлтэд 401 өгдөг тул gate-ийн
  гадна мартагдсан ч нээгдэхгүй; gate-ийн **дараа** тавина.
- **Юу ч хэлээгүй route хуучин шигээ ажиллана** — одоо ажиллаж буй апп
  эвдрэхгүй. Платформ эхлэхдээ тийм route-уудыг апп бүрээр нэг `WARN` мөрөөр
  нэрлэнэ (`a module's routes do not say who may call them`, `app_id`,
  `routes`). Мөрийг арилгахын тулд route бүрд хүснэгтийн тохирох мөрийг хийнэ.
- **Аппын CI-д барих:** `nexustest.RequireDeclaredRoutes(t, m)` — хэлээгүй route
  бүрд тест унана, юу дутууг нэрлэнэ. DB шаардахгүй, хүсэлт явуулахгүй.

  ```go
  func TestEveryRouteSaysWhoMayCallIt(t *testing.T) {
      nexustest.RequireDeclaredRoutes(t, notes.New(nexus.NewPlatform(nil, nil)))
  }
  ```

- Зарлалтыг middleware-ийн буцаасан handler-аас уншдаг (`nexus.RouteAccessOf`),
  хүсэлт явуулж биш. Тиймээс өөрийн бичсэн middleware (handler дотроо эрх
  шалгадаг ч) зарлалт болохгүй: `nexus.RequirePermission`-ийг шууд ашигла,
  эсвэл `nexus.MembersOnly()`-оор «үлдсэнийг би шалгана» гэж хэл. `Public` ба
  gate хоёрыг нэг route дээр тавьбал зөрчил гэж нэрлэгдэнэ.
- Хуудас (`/r/…`) ба консолын route-д хамаарахгүй — тэдгээрийн mount-ыг
  платформ өөрөө хаадаг.

### Санал болгох дүрүүд (`RoleTemplates`)

Байгууллага Access control-оо тохируулаагүй үед зөвхөн `manager`, `user` гэсэн анхдагч дүр байдаг.
Ажилтнууд нь өөр өөр ажил хийдэг апп (сургуулийн «Багш», «Нягтлан», «Номын санч») байгууллагад
бэлэн дүр санал болгож болно:

```go
func (m *Module) RoleTemplates() []nexus.RoleTemplate {
    return []nexus.RoleTemplate{
        {Code: "eduge.teacher", Name: "Багш", Description: "Анги, хичээл, ирц",
            Permissions: []string{"edu.read", "edu.learners.read"}},
    }
}
```

Гадаад болон package апп үүнийг манифестын `roles` талбарт бичнэ (`catalog.Manifest.Roles`).

- **Хэзээ үүсэх вэ:** installer дүрийг тухайн байгууллагад **нэг удаа** үүсгэнэ: апп суулгах, эсвэл энэ
  загварыг анх авчирсан хувилбар руу шинэчлэх үед. Үүссэн дүрд загварт нэрлэсэн бүх эрх олгогдоно.
  Тэр мөчөөс хойш дүр байгууллагын өөрийнх болно: нэрийг нь солих, эрхийг нь хасах, устгах боломжтой.
  Дараагийн суулгалт, шинэчлэл тэдгээр өөрчлөлтийг буцаахгүй. Шинэчлэл зөвхөн шинэ хувилбарын
  нэмсэн эрхийг (`newPermissionCodes`) дүрд олгоно. Энэ нь анхдагч дүрүүдийн дүрэмтэй адил.
  Аль загвар байрлуулагдсаныг суулгалтын event-ийн `role_codes` хадгална.
- **Ямар эрх нэрлэж болох вэ:** `Permissions` зөвхөн аппын **өөрийн**, root-only биш эрхийг нэрлэнэ
  (`nexus.ValidateRoleTemplates`). Апп өөр аппын, платформын, эсвэл root-ын эрхийг дүрээр тарааж чадахгүй.
  Хоёр апп ижил `Code`-той загвар зарлаж болно. Тэр тохиолдолд дүрийг эхэлж суусан апп нь үүсгэнэ,
  харин апп бүр суух үедээ өөрийн эрхийг тэр дүрд нэмнэ.
- **Кодын нэршил:** `admin`, `root`, `manager`, `user` кодыг ашиглаж болохгүй. Админы гараар үүсгэсэн
  дүртэй давхцуулахгүйн тулд кодыг аппын нэрээр эхлүүлнэ (`eduge.teacher`). Тухайн кодтой дүр
  байгууллагад аль хэдийн байвал installer түүнийг дарж бичихгүй, зөвхөн эрх нэмнэ.

## Операторын консолд дэлгэцтэй байх

```go
type ConsoleApp interface {
    ConsoleMenus() []MenuDefinition
    RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler)
    ConsoleCapability() string
}
```

Сонголтот. Хэрэгжүүлсэн app операторын консолын App Store-д гарч, оператор
суулгамагц rail-д tile болно; API нь `/api/platform/v1/apps/{id}` дор,
`gate`-ээр (нэвтэрсэн оператор, апп суусан-идэвхтэй, `ConsoleCapability`)
хүрээлэгдэнэ. Manifest-д `"surfaces": ["operator"]` (эсвэл хоёулаа) зарлана;
гадаад (`external`) апп консолд орохгүй.

**Маршрут тус бүрийн эрх.** Gate-ийн дараа request-ийн context-д нэвтэрсэн оператор байна:
`nexus.ConsoleOperatorFrom(ctx)` нь id, и-мэйл, нэр, дүр (`superadmin`, `operator`, `support`, `auditor`)
ба `May(capability)`-г өгнө. Апп бүх дүрд уншуулаад бичихийг өөр өөр эрхээр хаах бол `ConsoleCapability`-г
хоосон буцааж, маршрутаа `nexus.RequireConsoleCapability("settings.write")`, `("support.act")` гэх мэтээр
хаана — цөмийн өөрийн маршрутуудын шийдэх ижил хүснэгтээр.

`ConsoleMenus`: `Path`-гүй тодорхойлолт нь бүлэг, `ParentID`-тэй нь тухайн
бүлгийн зүйл. `Path` нь `/cp/apps/<slug>/…` (`<slug>` = `nexus.AppSlug(id)`) —
консол тэр замыг app-ийн өөрийн `/r/cp/<slug>/…` хуудсаар frame хийж зурна
(`nexus.ConsolePageServer`, доорх [App-ийн өөрийн дэлгэц](#app-ийн-өөрийн-дэлгэц-r)).
Icon нь lucide нэр ([Цэсний icon](#цэсний-icon)); tile эхний бүлгийн icon-ыг авна.

Консол дундуур ирэх бичих хүсэлт бүрийг `gate` өөрөө `operator.app.write`
action-аар аудит мөр болгож бичдэг (`TargetID` нь апп-ын id, `X-Reason`
header нь шалтгаан); app `internal/workspace/audit`, тэр байтугай
operator plane-ийг ч import хийж чадахгүй тул аудит мөрийг өөрөө бичих
шаардлагагүй бөгөөд боломжгүй ч юм.

Консол өөрөө хоёр **суурь** апптай: «Платформ» (`nexus.console.platform` — самбар,
ирсэн, операторууд, байгууллагууд, хүмүүс) ба «Тохиргоо» (`nexus.console.settings` — өөрийн
данс, платформын тохиргоо, зарлал, шинэчлэлт, App Store; rail-ийн ёроолд). Хоёулаа заавал суусан, авч хаяшгүй. «Үйл ажиллагаа» (Ops, `nexus.console.ops`) нь **core**
апп — каталогоос биш цөмөөс ирдэг ч `/cp/apps`-аас суулгаж/хасдаг; хасахад
зөвхөн tile нь алга болж, API маршрутууд нь операторын эрхийн ард үлдэнэ.
Каталогийн апп консолд гарахын тулд manifest-даа `"surfaces": ["operator"]`
зарлана.

Цөмийн консол апп бүр `nexus.RegisterConsoleBase`-ээр бүртгэгддэг
(`backend/pkg/nexus/console.go`, `internal/console/apps/builtin.go`). Түгээлт
аль нэгийг нь цөмд гар хүрэлгүй өөрчилж болно: `host.Options.Modules` дотроос
ижил tile id-тай `ConsoleBaseApp` бүртгэвэл (сүүлд бүртгэсэн нь давамгайлна)
tile, цэс, `/api/platform/v1/apps/{id}` доорх API нь солигдоно.
`nexus.StaticConsoleApp` нь зөвхөн tile-тай апп; цөмийнхийг
`nexus.ConsoleBase(id)`-ээр авч, хуулбарыг нь засаад буцааж бүртгэж болно.

Байгууллагын ажлын муж яг ийм загвартай (`internal/workspace/menu`,
`internal/workspace/coreapps`). **Ганц built-in**: «Самбар» (`nexus.platform`,
`coreapps.PlatformID`) — `app_installations` мөр шаарддаггүй, агуулга нь ажлын мужийн
төрлөөс хамаарна:

- **Хүний гэр:** «Хувийн» (самбар `/account/dashboard`, харилцагчид `/account/messages`,
  үйлчилгээ) ба «Миний тохиргоо» (хувийн мэдээлэл, харагдац, миний байгууллагууд,
  аюулгүй байдал, холболт, файлын сан). App Store байхгүй.
- **Байгууллага:** «Байгууллага» (самбар `/org/dashboard`, харилцагчид,
  үйлчилгээ, ажилтан `/org/settings/members`) ба «Байгууллагын тохиргоо» (байгууллагын
  мэдээлэл, элсэх QR, үйлчилгээний хандалт, дүр ба эрх, холболт, файлын сан, API ба
  webhook, App Store `/apps`). `HandleMenus` эрхгүй гишүүнээс тус бүрийг нууна.

Хандалт, connector-ууд тусдаа апп биш, «Тохиргоо»-ны мөр (өмнөх `nexus.access` core апп
байхгүй). Manifest-даа `chrome: true` зарласан апп-ын дэлгэцүүд Самбарын цэс дотор
нэгддэг (`frontends/modern/src/shell/layout.tsx`).

## App-ийн өөрийн дэлгэц (`/r/`)

Distribution цөмийн Next.js-д хуудас нэмж чадахгүй. Тиймээс compiled app
дэлгэцээ **өөрөө**, shell-тэй ижил origin дээр HTML-ээр үйлчилнэ; бүрхүүл (цэс,
tenant сэлгэгч, native shell) хэвээр үлдэж, хуудсыг same-origin iframe-д зурна.
Session cookie ижил origin-оор явдаг тул нэмэлт SSO хэрэггүй.

```go
type PageServer interface {        // /r/<slug>/     — workspace gate
    RegisterPages(r chi.Router, gate func(http.Handler) http.Handler)
}
type PersonPageServer interface {  // /r/me/<slug>/  — person gate
    RegisterPersonPages(r chi.Router, personGate func(http.Handler) http.Handler)
}
type ConsolePageServer interface { // /r/cp/<slug>/  — консолын gate
    RegisterConsolePages(r chi.Router, gate func(http.Handler) http.Handler)
}
```

`<slug>` нь `nexus.AppSlug(id)` — id-ийн сүүлийн хэсэг, `_` нь `-`
(`mn.eproperty.units` → `units`). `r` аль хэдийн тэр угтвар дээр байна; gate-ийг
платформ бүх mount-д өөрөө тавьдаг (app мартсан ч хаалттай), мөн
`RegisterRoutes`-ийнх шиг app-д дамжуулна: session-гүй бол 401, апп суугаагүй
бол 403, `RoutePermissionPrefix` зарласан бол GET-д `prefix.read`. `me`, `cp`
slug нь нөөцлөгдсөн (эхлэх үед panic).

Цэсэнд `MenuDefinition.Frame`-ээр холбоно: `Frame: "/r/units/list"`. Платформ
түүнийг `ValidateFrame`-ээр шалгаад (өөрийн `/r/<slug>/` дор, scheme, `?`, `#`,
`//`, `..` байхгүй) `Path`-ийг бүрхүүлийн frame дэлгэц `/apps/frame/units/list`
болгоно. Хувь хүний (personal) дуудагчид ижил мөр `/account/frame/units/list`
→ `/r/me/units/list` руу заана. App тухайн гадаргуунд хуудас үйлчилдэггүй
бол, эсвэл `Frame` буруу бол мөр цэснээс хасагдана. `Frame` manifest-ээс
уншигддаггүй (`json:"-"`): гадаад апп энэ замыг авахгүй, тэдэнд
[mini app](MINI_APPS.md) бий.

```go
//go:embed pages
var pages embed.FS
var tpl = template.Must(template.ParseFS(pages, "pages/*.html"))

func (m *Module) Menus() []nexus.MenuDefinition {
    return []nexus.MenuDefinition{{ID: "units_list", Label: "Нэгжүүд", Icon: "building", Frame: "/r/units/list"}}
}

func (m *Module) RegisterPages(r chi.Router, gate func(http.Handler) http.Handler) {
    static, _ := fs.Sub(pages, "pages")
    r.Handle("/static/*", http.StripPrefix("/r/units", http.FileServerFS(static)))
    r.Get("/list", func(w http.ResponseWriter, r *http.Request) {
        w.Header().Set("Content-Type", "text/html; charset=utf-8")
        _ = tpl.ExecuteTemplate(w, "list.html", map[string]string{"Workspace": nexus.WorkspaceOf(r.Context())})
    })
}
```

```html
<!-- pages/list.html -->
<!doctype html><meta charset="utf-8"><title>Нэгжүүд</title>
<p>Ажлын муж: {{.Workspace}}</p>
<button id="save">Хадгалах</button>
<script src="/r/units/static/list.js"></script>
```

```js
// pages/static/list.js — inline script CSP-д хориотой ('self' л)
document.getElementById("save").onclick = () =>
  fetch("/api/v1/units/items", {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "A-101" }),
  });
addEventListener("message", (e) => {
  if (e.origin !== location.origin || e.data?.type !== "nexus:context") return;
  document.documentElement.classList.toggle("dark", e.data.theme === "dark");
});
```

- **Толгой:** зөвхөн `/r/` дор `X-Frame-Options: SAMEORIGIN` ба CSP
  `frame-ancestors 'self'`; бусад бүх зам `DENY` хэвээр. CSP нь
  `script-src 'self' 'wasm-unsafe-eval'` — script-ээ файлаар, үнэмлэхүй замаар (`/r/<slug>/…`).
  `'wasm-unsafe-eval'` нь зөвхөн WebAssembly хөрвүүлэхийг зөвшөөрнө; JavaScript-ийн `eval`,
  inline script хориотой хэвээр.
- **CSRF:** frame доторх `fetch` нь same-origin (`Sec-Fetch-Site: same-origin`)
  тул cookie-тэй бичих хүсэлт `CSRFMiddleware`-ийг давна; өөр origin-оос ирсэн нь
  403 хэвээр.
- **Контекст:** URL-д `?tenant=&lang=&theme=`, дараа нь `nexus:context`
  postMessage — [SHELL_CONTRACT](SHELL_CONTRACT.md#11-app-ийн-өөрийн-хуудас-r).
  Tenant-ийг өөрөө session-оос (`nexus.WorkspaceOf`) уншина; query нь мэдээлэл.
- **Ingress:** `/r/`-ийг API руу (`/api/`-тай адил, `add_header`-гүй) дамжуулна.
  Консолын host дээр `/r/cp/`.
- App-ийн хуудас бүрхүүлтэй ижил origin дээр ажилладаг тул бүрхүүлтэй адил
  итгэлтэй код: compiled app л үүнийг авна.

## Гурван түвшний App Store: console / workspace / person

App Store нэг биш, гурав: консол өөрийн (`/cp/apps`, дээрх хэсэг), байгууллагын
өөрийн (`/apps`) ба одоо хүн өөрийнхөө өөрийн (`/account/apps`). Аль нь ч бусдынхыг
дуурайдаггүй — гурвуулаа `catalog.CatalogApp`-аас ирдэг ижил каталогийг өөр өөр
шүүлтүүрээр харна.

Manifest `"surfaces": [...]`-ээр аль хэлбэрт нь өөрийгөө санал болгохоо хэлнэ:
`"console"`, `"workspace"`, `"person"` — эдгээрийн хослол ч болно, нэг апп
зэрэг гурван дэлгэцтэй байж болно. `"operator"` ба `"tenant"` нь
`"console"`/`"workspace"`-ийн хуучин нэр, alias хэлбэрээр хэвээрээ хүлээн
зөвшөөрөгдөнө (`normalizeSurface`); хоосон `surfaces` бол `["workspace"]`
гэсэн үг — энэ талбар байхаас өмнө бичигдсэн manifest бүр урьдын адилаараа л
ажиллана. Зөвхөн app консолын гадаргуу нэхэж болно; гадаад (`external`) апп
консолд орохгүй ([Операторын консолд дэлгэцтэй байх](#операторын-консолд-дэлгэцтэй-байх)-ийг үз).

Апп нэг л удаа catalog.json-д бичигддэг ч гурван дэлгэц дээр гурван өөр
шийдвэрээр гарч ирнэ:

- **Консол** (`console/apps/store.go`): `HasSurface(catalog.SurfaceConsole)`.
- **Байгууллага** (`workspace/appinstall/store_handlers.go`,
  `HandleListStoreApps`): `HasSurface(catalog.SurfaceWorkspace)`.
- **Хувь хүн** (`workspace/appinstall/person_handlers.go`,
  `person_store.go`-гийн `personApp`): `HasSurface(catalog.SurfacePerson)`;
  таарахгүй бол суулгах/идэвхжүүлэх/устгах/түүх — бүх бичих зам
  `ErrNotPersonApp` → 404 буцаана, каталогт байхгүй slug-тай адилхан.
  2026-10-21-ээс хойш хүнд дэлгүүрийн дэлгэц (`/account/apps`) байхгүй: person-surface
  аппыг дистрибуц `DefaultPersonApps`-аар хүн бүрд суулгана (power-grid-mn-ийн
  PowerGrid App). API (`/person/apps*`) ба person gate хэвээр.

Хэдийгээр каталог нэг ч гурван дэлгэц өөр өөр эрхийн загвартай:

- Консолын суулгац бүр (`operator.console_apps`) — платформын хэмжээнд нэг.
- Байгууллагын суулгац (`workspace.app_installations`) — `tenant_id`-аар
  тусгаарлагдсан.
- Хувийн суулгац (`workspace.person_app_installations`, migration 00112 — одоо `00169_baseline`-д) —
  `tenant_id` огт байхгүй, `user_id`-аар (`PRIMARY KEY (user_id, app_id)`)
  тусгаарлагдсан: хүн байгууллагад орсон ч, ороогүй ч адилхан ажиллана.
  Row-level security нь 00111-ийн `person_isolation` хэлбэрийг дагана —
  `user_id = app.current_user` — байгууллагын мөр рүү огт хамаарахгүй. RLS нь
  00128-аас хойш **FORCE** (хүснэтийн эзэн роль ч бодлогод захирагдана).
  Хэрэглэгч бүрийн хувийн апп нь өөрийг нь дагаж явдаг, аль ч байгууллага
  түүнийг харах, удирдах эрхгүй.

**Хувь хүний өөрийн route (`nexus.PersonApp`).** Compiled app
`RegisterPersonRoutes(r, personGate)`-ийг хэрэгжүүлбэл платформ `RegisterRoutes`-ийн
хажууд түүнийг mount хийнэ (`server/app/routes.go`). `personGate`
(`appinstall.PersonGateMiddleware`) нь: session-гүй бол 401; app-ийн kill switch
асаалттай бол 503; оператор тухайн хүний өмнөөс орсон (impersonation) бол зөвхөн
GET/HEAD; хүн аппыг өөртөө суулгаагүй бол 403. Нэвтрүүлэхдээ хүсэлтийг тухайн хүнд л
хамааруулна: session байгууллагатай байсан ч workspace, `AllowedWorkspaceIDs`,
`IsAdmin` хасагдаж `nexus.IsPersonScoped` үнэн болно — dbguard tenant ролийг
tenant-гүйгээр холбоно. Тиймээс түгээх компанийн ажилтан өөрийн тоолуурыг компани
биш, иргэн байдлаар л харна. `nexus.PersonOf(ctx)` нь e-ID-ийн илгээсэн регистрийг
(`registry.own_eid_identity`, том үсгээр) буцаана; e-ID-ээр батлагдаагүй данс бол
`nexus.ErrNoEID`.

Distribution өөрийн person app-ийг хүн бүрт анхдагчаар суулгахыг
`host.Options.DefaultPersonApps`-аар заана (`CoreApps`-ийн хажууд). Хүний цэс эсвэл store-ийг анх уншихад суугдана. Хүн устгавал мөр нь
`enabled = FALSE`-ээр үлдэх тул буцаж суугдахгүй.

**Цэсний харагдац RBAC-аар шийдэгддэг, суулгацаар биш.** Апп хоёр (эсвэл
гурван) гадаргуутай байж, зөвхөн нэг талд нь цэсэндээ гарч болно — үүнийг
шийддэг зүйл нь `nexus.AccessPolicy.MenuPermission()` ба `HandleMenus`-ийн
дараах шүүлтүүр (`appReadPermission`): байгууллагын дуудагчийн хувьд цэсний
мөр бүрийг холбогдох `MenuPermission`-той харьцуулж, тухайн гишүүн эрхгүй бол
мөрийг хасдаг. Хувийн (`tenantID == ""`) дуудагчийн хувьд буцаагаар: ямар ч
байгууллагын гишүүнчлэлгүй тул `MenuPermission` зарласан app-ийг
`menu.GetTenantMenus` бүхэлд нь алгасдаг — зөвхөн ямар ч байгууллагын эрх
шаарддаггүй, `person` гадаргуутай, идэвхжсэн апп л хувь хүний цэсэнд гарна.
Гадаад (`external`) апп үл хамаарна: хувийн цэсэнд байгаа нь хүн өөрөө
суулгасных, manifest-ийн `.read` нь байгууллагын эрх тул хувийн дуудагчид
шүүлт болохгүй (2026-10-01 хүртэл ийм аппууд суулгасан хүнээсээ нуугддаг байв).

### Хэн ашиглах вэ: апп бүрийн эрх (console)

Локал App Store дахь апп бүрт console-ийн админ **«Эрх»** өгнө (`/cp/apps` → Локал →
«Эрх»): **Бүгд** (анхдагч) эсвэл **Зөвхөн сонгосон** байгууллага, хувь хүн
(`registry.app_audience`, migration 00174; `GET/PUT /api/platform/v1/catalog/audience/{id}`).
Жагсаалтад ороогүй байгууллага, хүнд апп Store-д харагдахгүй, суулгах/асаах татгалзана
(403), gate хаагдана, цэсэнд гарахгүй. Суусан мөр, өгөгдөл хэвээр тул буцаан нээхэд
урьдын адил сэргэнэ. Байгууллагын өөрийн зөвшөөрсөн аппын жагсаалттай
(`registry.tenant_app_access`) зэрэгцэн ажиллана: хоёулаа зөвшөөрсөн байх ёстой.
Хэрэгжилт: `internal/workspace/appinstall/audience.go`.

## Аппын дэлгэц цөмийн бүрхүүлд

Бүрхүүл бол бүх distribution-ий нэг образ (`web`), тиймээс distribution-ий аппын
дэлгэц ч энд, `frontends/modern/src/app/(apps)/apps/<slug>/` дор амьдарна — `kiosk`, `kiosk-directory`
шиг. Статик сегмент нь `apps/[slug]/[[...path]]` (багц аппын дэлгэц, `shared/package-screen`)-ээс
давуу тул өөрийн дэлгэцгүй апп тэр замаар зурагдана. Gerege Wallet (`bank`) ба Mini апп
консол (`miniapp`)-ын дэлгэц 2026-10-30-нд цөмөөс гарав: Wallet нь App Store-оос
суудаг бие даасан mini app болно ([Mini app](MINI_APPS.md)). Бүх зам `frontends/modern/src/`-ээс:

| Файл | Юу |
| --- | --- |
| `app/(apps)/apps/<slug>/layout.tsx` | Аппын толийг (`shared/i18n/apps/<slug>.ts`) import хийж бүртгэнэ — тэр route-ийн chunk-д л орно (`shared/i18n/apps/index.ts`) |
| `app/(apps)/apps/<slug>/page.tsx`, `…/<feature>/page.tsx` | App-ийн `Menus()`-ийн `Path` бүрт нэг ажлын мужийн дэлгэц |
| `shared/i18n/apps/<slug>.ts` | mn ба en эх ([Орчуулга](TRANSLATION.md)) |
| `shared/person-screens.ts` | `holds(apps, slug)` — хүнд тэр апп суусан, идэвхтэй эсэх (`GET /person/apps`) |

**Хүн аппдаа хаанаас хүрэх вэ.** Гэрийн цэс `MenuPermission` зарласан app-ийг
бүхэлд нь алгасдаг (дээрх хэсэг), арын албатай апп түүнийг арын албандаа зарладаг.
Цөмийн хүний самбарт «Миний аппууд» хэсэг байхгүй: хүний аппын орох хаалгыг distribution
өөрийн `/account` дээр зурна (хүний портал distribution-ийх).
Хүнд суулгаагүй бол person gate 403 буцаана; дэлгэц нь тэр үед
`POST /person/apps/<slug>/install`-ыг санал болгож болно, гэхдээ ердийн зам нь
distribution-ий `host.Options.DefaultPersonApps`.

**Хүний гэр.** `/account/dashboard` нь санхүүгийн тоймын бүтэцтэй (`src/portals/me/home`):
бүртгэлийн картууд, сүүлийн үйлдэл, мэдэгдэл. Апп гэрт карт нэмэх
бол эхлээд `holds(apps, slug)` (`shared/person-screens.ts`, `GET /person/apps`), дараа нь `next/dynamic`-аар
аппын chunk — барихгүй хүнд тэр аппын route руу ганц ч хүсэлтгүй. Нийтлэг картын хэлбэр (`IconChip`, `PillAction`, `StatCard`)
`shared/card-parts.tsx`-д.

**Өнгө.** `BrandAccent` (`shared/brand-accent.tsx`) нь `BRAND_THEME_COLOR`-ийг
accent токен болгодог; hover, soft, ring, текстийн өнгийг (`app/app-screens.css`)
түүнээс гаргана. Хүн эсвэл суулгац accent-ийг тодорхой сонгосон бол
(`data-accent`) тэр нь давамгайлна.

**Хөдөлгөөн.** `shared/motion` — пүршний муруйг native клиентийн
параметрээс (response / damping) CSS `linear()` болгон түүвэрлэсэн:
`appear(i)` (дараалсан гарч ирэлт), `PageTransition`, `motion-press` класс. `prefers-reduced-motion` үед сан
хөдөлгөөнийг тасалдаг, CSS үлдэх байрлалын шилжилтийг хасдаг.

## App-ийн өөрийн schema

App өөрийн migration-ыг embed хийж, конструктораасаа өгнө:

```go
//go:embed migrations/*.sql
var migrations embed.FS
```

Яагаад ийм болсныг мэдэх нь чухал: өмнө нь хүснэгт үүсгэх цорын ганц газар нь
платформын migration хавтас байсан. Үр дүнд нь суулгац бүр энд хэзээ нэгэн цагт
бичигдсэн **бүх** аппын schema-г авч явдаг байв — худалдаа, POS, төрийн
үйлчилгээний урсгал зэрэг энэ репод байхаа больсон аппуудынх ч дотроо.

**App-ийн migration нь суулгах үед л ажилладаг.** Апп «суулгагдсан» атлаа
хүснэгтгүй байх боломжтой — тэр нь суулгалт нь migration-аас өмнө бичигдсэн
гэсэн үг.

**Tenant role-ийн GRANT-ыг өөрөө бич.** Migration 00209-өөс хойш `workspace`, `public`-д
шинээр үүссэн хүснэгт `gerege_nexus_tenant`-д ямар ч эрх автоматаар өгөхгүй: GRANT-гүй
хүснэгтэд request «permission denied» (42501) авна. Кодын хэрэглэдэг эрхээ яг нэрлэ
(доорх жишээ шиг); `gerege_nexus_api`-ийнх default privileges-ээр хэвээр ирнэ.

### Хүнд хамаарах хүснэгт (person path)

`nexus.PersonApp`-ийн route дээр dbguard tenant ролийг байгууллагагүйгээр
холбож, `app.current_user`-д дуудагчийн id-г тавьдаг. Тиймээс хүний өөрийн
мөрийг `user_id`-аар тусгаарлана — 00102-ийн `person_isolation` хэлбэр, FORCE
RLS ба 00115-ийн `platform_path`-тай (session-гүй зам, sweep):

```sql
-- +goose Up
CREATE TABLE myapp.my_meters (
    id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES registry.users (id),
    label   text NOT NULL
);
ALTER TABLE myapp.my_meters ENABLE ROW LEVEL SECURITY;
ALTER TABLE myapp.my_meters FORCE ROW LEVEL SECURITY;
CREATE POLICY person_isolation ON myapp.my_meters TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON myapp.my_meters TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON myapp.my_meters TO gerege_nexus_tenant, gerege_nexus_api;
-- +goose Down
DROP TABLE myapp.my_meters;
```

`NULLIF(…, '')` нь нэвтрээгүй холболтыг (хоосон утга) NULL болгож юу ч
таалгүй болгоно. Байгууллагын route дээр ч `app.current_user` тавигддаг тул
энэ бодлого тэнд ч зөвхөн тухайн хүний мөрийг харуулна. `nexustest.AsPerson`-оор
шалгана.

### Нэвтрээгүй нийтийн route (`nexus.PublicRead`)

Session-гүй route (`/verify/{ref}`, гэрчилгээ шалгах, нийтийн бүртгэл) dbguard-аар
platform path буюу login role-оор ажилладаг — тэр нь `platform_path`-аар бүх
байгууллагын мөрийг уншдаг. Нэг мартсан `WHERE` бүх хүснэгтийг ил гаргахаас
сэргийлж, нийтэд гаргах зүйлээ view болгоод зөвхөн түүнийг `gerege_nexus_public`
(migration 00151 — одоо `00169_baseline`-д) роль руу нээнэ:

```sql
CREATE VIEW myapp.public_certificates AS
    SELECT ref, holder_name, issued_on FROM myapp.certificates WHERE revoked_at IS NULL;
GRANT USAGE ON SCHEMA myapp TO gerege_nexus_public;
GRANT SELECT ON myapp.public_certificates TO gerege_nexus_public;
```

```go
r.With(nexus.Public()).Get("/api/v1/myapp/verify/{ref}", func(w http.ResponseWriter, r *http.Request) {
    var holder string
    err := nexus.PublicRead(r.Context(), m.db, func(q nexus.PublicQuerier) error {
        return q.QueryRow(r.Context(), `SELECT holder_name FROM myapp.public_certificates WHERE ref = $1`,
            chi.URLParam(r, "ref")).Scan(&holder)
    })
    // …
})
```

`PublicRead` нь READ ONLY транзакц нээж `gerege_nexus_public` руу `SET LOCAL ROLE`
хийнэ, `app.*` холболтыг хоосолно. Роль нь ямар ч хүснэгт, схемийн эрхгүй тул
GRANT хийгээгүй хүснэгт «permission denied» өгнө; бичих нь роль ба read-only
транзакц хоёр давхаргаар хаалттай (андуурч INSERT олгосон ч бичихгүй). View нь
эзэмшигчийнхээ эрхээр уншдаг тул view-ийн `WHERE` нь нийтэд юу гарахыг шийднэ.
Энэ нь app-ийн өөрийн кодын эсрэг хамгаалалт биш, алдааны эсрэг давхарга:
`fn` дотор `RESET ROLE` хийсэн SQL login role руу буцна (read-only хэвээр).

## Платформоос юу авах вэ

```go
type Platform interface {
    DB() DB
    Permissions() PermissionStore
}
```

`DB` нь байгууллагад уясан холбоо: `dbguard` нь холболт бүрийг дуудагчийн
байгууллагад уядаг тул app-ийн query нь өөр байгууллагын мөр харах
боломжгүй ([Архитектур](ARCHITECTURE.md)).

`BeginTx` нь `pgx.ReadOnly`-г дэмждэг: «энэ бичихгүй» гэдгээ компиляторт
төдийгүй өгөгдлийн санд хэлж чаддаг байх ёстой.

## Цаг хуваарьт ажил (`nexus.JobRunner`)

App үечилсэн ажлаа зарлавал платформ ажиллуулна — олон replica-тай ч
**нэг үед нэг л удаа**:

```go
func (m *Module) Jobs() []nexus.Job {
    return []nexus.Job{{
        Name:    "release-holds",       // түлхүүр нь "<app id>/release-holds"
        Every:   15 * time.Minute,      // хамгийн багадаа 1 минут
        Timeout: 2 * time.Minute,       // анхдагч 1 минут, Every-ийн 9/10-оос хэтрэхгүй
        Run: func(ctx context.Context) error {
            // ctx нь platform path (tenant-гүй): байгууллага бүрийг өөрөө давтаж,
            // nexus.WithWorkspaceID(ctx, id)-аар хамрах хүрээгээ тогтооно.
            return m.releaseExpiredHolds(ctx)
        },
    }}
}
```

- Tick бүрд: pinned холболт дээр `pg_try_advisory_lock` (зэрэг ажиллахгүй),
  дотор нь `operator.module_jobs`-д энэ үеийн claim (өөр мөчид tick хийсэн
  replica дахин ажиллуулахгүй). Lock-гүй replica юу ч хийхгүй.
- `module.<app id>.disabled` (app бүхэлдээ) эсвэл `job.<app id>.<name>.disabled`
  (энэ ажил л) flag асаалттай бол алгасна.
- Timeout-оор ctx цуцлагдана, panic барина, алдааг slog-оор бичнэ; дараагийн
  үед дахин ажиллана. Метрик: `module_job_runs_total{job,result}`,
  `module_job_duration_seconds{job}`. Сүүлийн төлөв `/cp/ops/jobs`-д.
- Жагсаалт буруу (нэр давхардсан, `Every` < 1 минут, `Run` байхгүй) бол тухайн
  app-ийн ажил нэг нь ч эхлэхгүй, лог-д шалтгаан бичигдэнэ.
- `StartHousekeeping(ctx)` хэвээр ажиллана — гэхдээ тэр replica бүр дээр ажилладаг.
## App-ийг тестлэх (`pkg/nexustest`)

App-ийн хүснэгт, бодлого, handler-ийг бодит Postgres дээр, dbguard-ын
холбодог роль, `app.*` тохиргоотойгоор шалгах хэрэгсэл. Өмнө нь distribution
бүр (power-grid-mn-ийн `sessionAs`/`appFixture`) үүнийг гараар бичдэг байсан.

```go
func TestNotesAreIsolated(t *testing.T) {
    pool := nexustest.Open(t)                    // TEST_DATABASE_URL, байхгүй бол t.Skip
    nexustest.Migrate(t, map[string]fs.FS{       // цөм + app-ийн migration, процесст нэг удаа
        notes.ID: notes.Migrations(),
    })
    tx := nexustest.Tx(t, pool)                  // тест дуусахад rollback

    ws, alice := nexustest.NewWorkspace(t, tx), nexustest.NewUser(t, tx)
    nexustest.AddMember(t, tx, ws, alice, "notes.read") // membership + role + эрх, бодит хүснэгтээр

    m := notes.New(nexus.NewPlatform(nexustest.DB(tx), nexustest.Permissions(tx)))
    h := nexustest.Handler(t, tx, m, nexus.UserClaims{UserID: alice, WorkspaceID: ws})
    rec := httptest.NewRecorder()
    h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/notes", nil))
    // …эсвэл store-ийг шууд: nexustest.AsTenant(t, tx, ws, alice) дараа нь query.
}
```

| | |
| --- | --- |
| `Open(t)`, `Migrate(t, modules)`, `Tx(t, pool)` | Холболт, `pkg/migrate.Run`-аар migration, rollback хийгдэх транзакц |
| `DB(tx)` | Транзакцыг `nexus.DB` болгоно; app-ийн `Begin`/`BeginTx` savepoint болно |
| `AsTenant(t, tx, ws, user)`, `AsPerson(t, tx, user)`, `AsPlatform(t, tx)` | dbguard-ын гурван холболт (`SET LOCAL`): tenant роль+байгууллага, tenant роль байгууллагагүй, login роль (`platform_path`) |
| `NewUser`, `NewWorkspace`, `NewHome`, `AddMember` | `registry.users`, `registry.tenants` (`NewHome` — хүний гэр, `kind = 'personal'`), `workspace.memberships`/`roles`/`role_permissions`; одоогийн холболтыг өөрчлөхгүй |
| `Permissions(tx)` | Платформын эрхийн хайлт (cache-гүй) |
| `Handler(t, tx, m, claims)` | `RegisterRoutes`-ийг workspace gate-тэй (401, `RoutePermissionPrefix`, `AsTenant`), `PersonApp`-ийг person gate-тэй (workspace хасна, `AsPerson`) mount хийнэ; gate-гүй route `AsPlatform` |
| `RequireDeclaredRoutes(t, m)` | Хэн дуудаж болохоо хэлээгүй route бүрд тестийг унагана ([дүрэм](#route-бүр-хэн-дуудаж-болохоо-хэлнэ)); DB шаардахгүй |
| `Signer`, `EID`, `People`, `FreshSignIn`, `EmailVerifier`, `Provide[T](t, impl)` | Хуурамч `nexus.Signer`, `nexus.EIDSigner`, `nexus.PersonIdentities`, `nexus.FreshSignInChecker`, `nexus.EmailVerifier`; `Provide` тест дуусахад өмнөхийг сэргээнэ |

Тестийн холболт роль руу `SET ROLE` хийж чадах (CI-д superuser) байх ёстой.
Суулгацын шалгалт, kill switch, session, CSRF-ийг `Handler` давтахгүй — app-ийн
тест бол аппыг суулгасан байгууллагын тест. Жишээ бүтэн app:
`backend/pkg/nexustest/nexustest_test.go` (tenant A нь B-ийн мөрийг RLS-ээр
харахгүйг HTTP-ээр батална).

## Илүү өргөн боломжууд

Платформын өгдөг бусад зүйлс — бүгд `pkg/nexus`-д:

| | |
| --- | --- |
| `nexus.Audit` | Audit мөр бичих. App `internal/workspace/audit`-ыг import хийж чадахгүй тул энэ зам байдаг |
| `nexus.RegisterReport` | Тайлан зарлах; тайлангийн хөдөлгүүр түүнийг ажиллуулна |
| `nexus.RequirePermission` | Эрхийн middleware |
| `nexus.PublicRead` | Нэвтрээгүй route-ийн зөвхөн уншдаг холболт (`gerege_nexus_public`) |
| `nexus.RateLimit`, `nexus.QuotaGate` | Хязгаарлалт |
| `nexus.RecordSigned` | Гарын үсгийн хэмжүүр (`nexus.Documents` 2026-11-20-нд хасагдсан — баримтын сан distribution-д, [SIGNING](SIGNING.md)) |
| `nexus.Signer`, `nexus.OrganisationSigner` | e-ID гарын үсэг — хувь хүний, байгууллагын нэрийн өмнөөс ([SIGNING](SIGNING.md)) |
| `nexus.Files` | Файл, нотолгоо хадгалах (доор) |
| `nexus.EID` | e-ID гарын үсгийн рэйл (`EIDSigner`) |
| `nexus.People` (`Directory`) | Хүн, лавлах |
| `nexus.Members` | Нэг хүн байгууллагын идэвхтэй гишүүн эсэх, таазгүй (доор) |
| `nexus.Orgs`, `nexus.OrgGroup` | Жагсаалтад буй байгууллага хайх; дээд ба харьяа байгууллагын холбоос (доор) |
| `nexus.Provide` / `nexus.Capability` | Чадварыг өгөх, авах |
| `nexus.Secrets` | Нууц утга |
| `nexus.Notify` | Хүнд мэдэгдэл (хонх + и-мэйл) — доор |
| `nexus.PersonFeed` / `PersonItem` | Хүнд илгээсэн хүсэлтийн хуулбар, төлөв ([REQUESTS.md](REQUESTS.md)) |
| `nexus.RequireFreshSignIn`, `nexus.FreshSignIn` | Саяхан (хугацаанд) хүчтэй аргаар нэвтэрсэн байхыг шаардах step-up |
| `nexus.Reports` | Тайлангийн хөдөлгүүрийг дуудах (`ReportEngine`) — [REPORTS.md](REPORTS.md) |
| `nexus.EmailVerifications` | И-мэйл хаягийг кодоор баталгаажуулах |
| `nexus.AuditHistory` | Аудитын мөрийг унших (`AuditReader`) |
| `nexus.SignIns` | Distribution-ий өөрийн нэвтрэх товчны урсгалыг дуусгах (`host.Options.SignInButtons`) |
| `nexus.ProvideAssistant` | AI туслахад аппын хэрэгсэл өгөх |
| `nexus.Now`, `nexus.Today`, `nexus.Location` | Платформын цагийн бүс |

### Хүнд мэдэгдэл: `nexus.Notify`

App хүнд «гэрээ гарын үсэг хүлээж байна», «УБЕГ хариу өглөө» гэж хэлэх нэг
зам. Мэдэгдэл нь ажлын мужийн толгой дээрх хонхонд гарна; суулгац Gerege API Gateway-ийн
и-мэйлтэй (`gerege.api_key`, `gerege.email_sender_id` — тайлангийнхтай нэг) бөгөөд хүн
баталгаажсан хаягтай, энэ `Kind`-ийг дуугүй болгоогүй бол нэг удаа мэйлээр ч
очно.

```go
err := nexus.Notify(ctx, nexus.Notification{
    UserID: applicantAccountID,
    App:    "io.gerege.property",          // app-ийн id
    Key:    "lease-42-expires-2026-11",    // үйл явдлын нэр: давтан дуудалт no-op
    Kind:   "lease.expiring",              // хүн мэйлийг үүгээр хаана
    Title:  map[string]string{"mn": "Түрээс дуусах гэж байна", "en": "Your lease is ending"},
    Body:   map[string]string{"mn": "42 дугаар гэрээ 11-р сард дуусна."},
    Link:   "/apps/property/leases/42",    // зөвхөн энэ сайт доторх зам
})
```

- **Идемпотент:** `(UserID, App, Key)` нэг мессеж. Ижил гурвалаар хоёр дахь
  дуудалт `nil` буцааж юу ч хийхгүй — шинэчлэхгүй, дахин мэйл явуулахгүй.
  Түлхүүрийг үйл явдлаар нэрлэ, санамсаргүй id биш.
- **Хэнд:** байгууллагад уясан хүсэлтээс хэнд ч (илгээгч байгууллага нь
  session-оос бичигдэнэ); байгууллагагүй person замаас зөвхөн өөртөө.
- **Шалгалт:** `Title`/`Body`-д `"mn"` заавал, бусад нь `nexus.SupportedLocales`;
  `Link` нь `/`-ээр эхэлсэн зам (`//host`, `/\host`, `https://…` татгалзана).
  `Notify` эдгээрийг хадгалахаас өмнө шалгаж `ErrNotificationInvalid` буцаана.
- **Байгууллагын дэлгэц рүү заах:** хүн мэдэгдлийг гэрийнхээ «Ирсэн»-ээс нээдэг. `Link` нь
  байгууллагын дэлгэц (`/apps/…`) бол `?ws=<байгууллагын id>`-ийг нэмнэ. Хаяг дангаараа байгууллага
  солихгүй: shell тэр байгууллагыг нэрлэсэн баталгаажуулах цонх нээж, хүн зөвшөөрсөн үед л шилжээд
  `?ws`-гүй хаягийг нээнэ. Татгалзвал одоогийн байгууллагадаа үлдэнэ; хүний гишүүнчлэлд байхгүй id-г
  огт асуухгүй орхино. Аль ч тохиолдолд `?ws` хаягаас арилна
  (`frontends/modern/src/shell/workspace-from-link.tsx`).
- **Хүний API:** `GET /api/v1/me/notifications` (шинэ нь эхэнд, `?before=<id>`),
  `GET …/unread-count`, `POST …/{id}/read`, `POST …/read-all`, `GET …/email-kinds`,
  `GET …/email-mutes`, `PUT|DELETE …/email-mutes/{kind}` (төрлөөр мэйл хаах / нээх).
- **Push:** iOS төхөөрөмж рүү APNs-ээр, хөтөч рүү Web Push-ээр илгээнэ
  (`internal/workspace/pushtokens`); FCM token бүртгэгддэг ч одоогоор түүн рүү юу ч илгээдэггүй. Push нь эдгээр мөрийг
  л уншина — app-ийн дуудалт өөрчлөгдөхгүй. Дэлгэрэнгүй: [Мэйл ба push](systems/NOTIFY.md).

Байгууллагын нэрийн өмнөөс гарын үсэг — платформ эрх, регистр, e-ID-ийн
төлөөллийг өөрөө шалгаж, audit мөр бичээд ceremony эхлүүлнэ:

```go
signer, err := nexus.Capability[nexus.OrganisationSigner]()
if err != nil { /* суулгацад байхгүй */ }
ws, _ := nexus.WorkspaceID(r.Context())
session, err := signer.SignForOrganisation(r.Context(), nexus.OrgSignatureRequest{
    WorkspaceID:  ws,
    Permission:   "property.sign", // app-ийн зарласан эрх
    DigestHex:    hex.EncodeToString(sum[:]), // эсвэл PDF: pdfBytes
    DisplayText:  "Гэрээ №42 батлах",
    DocumentName: "geree-42",
})
switch {
case errors.Is(err, nexus.ErrForbidden), errors.Is(err, nexus.ErrNotRepresentative):
    nexus.Error(w, http.StatusForbidden, err.Error()); return
case err != nil:
    // ErrNoOrganisationRegister, ErrNoSignerIdentity, ErrSigningUnavailable …
}
// дараа нь Signer.PollSignature(ctx, session.SignerRegNumber, session.SessionID),
// дууссаны дараа signer.OrganisationSignature(...) — регистр, нэр, зурсан хүн, цаг, гэрчилгээ.
```

### Файл, нотолгоо: `nexus.Files()`

Гэрчилгээ, зөвшөөрөл, гэрээний PDF, явцын зураг, албан хариу — app дахин
харуулах ёстой файлаа `workspace.files`-д (migration 00148 — одоо `00169_baseline`-д) хадгална:

- **Байгууллагаар тусгаарлагдсан.** `workspaceID` нь context-ийн байгууллага байх
  ёстой (өөр бол `ErrForbidden`, байгууллагагүй бол `ErrWorkspaceMissing`); өөр
  байгууллагын файл `ErrFileNotFound`. RLS (FORCE) ч мөн адил.
- **App-аар тусгаарлагдсан.** App gate-ийн ард ирсэн хүсэлт (`nexus.AppID`) `Open` / `Stat`-аар
  зөвхөн тэр app-ын хадгалсан файлыг уншина; нэг байгууллагын өөр app-ын файл `ErrFileNotFound`.
  App gate-ийн гадна (арын ажил, платформ) хадгалсан файл `app_id`-гүй бөгөөд байгууллагын app
  бүрд уншигдана; gate-ийн гаднах дуудагч байгууллагын бүх файлыг уншина.
- **Зөвхөн нэмэгдэнэ.** Delete, overwrite байхгүй; өгөгдлийн сан UPDATE, DELETE-ийг
  trigger-ээр татгалзана. Байгууллага устахад л хамт устана.
- **Хэмжээ:** `FILES_MAX_MB` (анхдагч 25, дээд тал нь 100). Уншихдаа хязгаараас
  цааш уншихгүй — `ErrFileTooLarge` (413).
- **Төрөл:** байтаас нь таньна (`http.DetectContentType`): PDF, PNG, JPEG, WebP,
  энгийн текст. Хэлсэн төрөлтэйгээ таарахгүй эсвэл өөр бол `ErrFileType` (415).
  Нэр нь аюулгүй нэр болж цэвэрлэгдэнэ.
- **Шалгах hook:** distribution `nexus.Provide[nexus.FileScanner](av)` өгвөл файл
  commit хийгдэхээс өмнө `Scan`-д орж, татгалзвал юу ч хадгалагдахгүй.
- `Put` нь `files.put` audit мөрийг файлтай нэг transaction-д бичнэ; `app_id`
  (аль app) нь app gate-ээс, `created_by` нь session-оос.
- Байгууллагын хадгалалтын quota-д (`storage_mb`) тооцогдоно.

Платформын хүсэлтийн биеийн хязгаар 1 MB тул upload route-той app
`nexus.UploadRoutes`-ийг хэрэгжүүлнэ: тэр prefix-ийн доорх POST нь файлын
хязгаар + 1 MB авна. 40 MB-аас их `FILES_MAX_MB` нь nginx-ийн
`client_max_body_size`-ийг ч өсгөхийг шаардана (`.env.example`-д ~39 MB-аас дээш).

```go
func (m *Module) UploadPrefix() string { return "/api/v1/property/files" }

func (m *Module) upload(w http.ResponseWriter, r *http.Request) {
    workspaceID, ok := nexus.RequireWorkspace(w, r)
    if !ok {
        return
    }
    file, header, err := r.FormFile("file") // ParseMultipartForm-оор 32 MB хүртэл санах ойд
    if err != nil {
        nexus.Error(w, http.StatusBadRequest, "a file is required in 'file'")
        return
    }
    defer file.Close()
    store, err := nexus.Files()
    if err != nil {
        nexus.Error(w, http.StatusServiceUnavailable, err.Error())
        return
    }
    ref, err := store.Put(r.Context(), workspaceID, header.Filename,
        header.Header.Get("Content-Type"), file)
    switch {
    case errors.Is(err, nexus.ErrFileTooLarge):
        nexus.Error(w, http.StatusRequestEntityTooLarge, err.Error())
    case errors.Is(err, nexus.ErrFileType):
        nexus.Error(w, http.StatusUnsupportedMediaType, err.Error())
    case err != nil:
        nexus.Error(w, http.StatusUnprocessableEntity, err.Error())
    default:
        nexus.JSON(w, http.StatusCreated, ref) // ref.ID-г өөрийн мөрдөө хадгал
    }
}
```

Буцааж өгөхдөө `Open`-ийн `ref.ContentType`-ийг тавьж, `X-Content-Type-Options:
nosniff` болон `Content-Disposition: attachment`-ийг заавал нэм.

BYTEA бол тааз: файл бүр санах ойд бүтнээрээ уншигдана. Том эзлэхүүнд S3/MinIO
хадгалалт яг энэ `nexus.FileStore`-ийн ард орно — app өөрчлөгдөхгүй.

### Дээд ба харьяа байгууллага: `nexus.OrgGroup()`

Групп байгууллага ба түүнд харьяалагдах байгууллагуудын холбоос. Холбоос нь байгууллага бүрийн
өөрийн профайлын мөрд (`workspace.tenant_profiles`) байдаг тул app өөрөө уншиж чадахгүй: дээд
байгууллагын session-оос «намайг нэрлэсэн» мөр `tenant_isolation`-аар харагдахгүй (алдаа биш, хоосон),
харьяа байгууллагаас дээд байгууллагын мөр бусдынх. Хоёр асуултад платформ хариулна:

```go
group, err := nexus.OrgGroup()
if err != nil { /* суулгацад байхгүй */ }
ws, _ := nexus.WorkspaceID(r.Context())

parent, ok, err := group.Parent(r.Context(), ws) // ok == false: дээд байгууллагагүй
children, err := group.Children(r.Context(), ws) // зөвхөн шууд харьяа байгууллагууд
if errors.Is(err, nexus.ErrForbidden) {
    nexus.Error(w, http.StatusForbidden, "forbidden")
    return
}
```

- **Хоёр талтай (migration 00208).** Харьяа байгууллагын админ профайлдаа дээд байгууллагаа нэрлэнэ —
  энэ нь **мэдүүлэг**. Дээд байгууллагын админ батална, татгалзана, эсвэл дараа нь хасна
  («Байгууллагын тохиргоо» › «Байгууллагын мэдээлэл» › «Харьяа байгууллага»). `Parent`, `Children`
  хоёулаа **зөвхөн баталгаажсан** холбоосыг буцаана; харьяа байгууллага дээд байгууллагаа солих,
  арилгахад баталгаа арилж, дахин мэдүүлэг болно.
- **Хэн асууж болох.** Дамжуулсан id нь context-ийн идэвхтэй байгууллага байх ёстой — өөр бол
  `ErrForbidden`, байгууллагагүй бол `ErrWorkspaceMissing`. `Children` нь мөн дуудагчийг тэр
  байгууллагын идэвхтэй гишүүн байхыг шаардана (гишүүнчлэлийг нэг асуулгад шалгана; session-гүй ажил,
  API түлхүүр — `ErrForbidden`). Хориглолт нь хоосон жагсаалт биш, алдаа.
- **Юу буцаах.** `Parent` — дээд байгууллагын id ба харагдах нэр. `Children` — id, харагдах нэр, төрөл
  (`kind`); нэрээр, дараа нь id-аар эрэмбэлсэн, хамгийн ихдээ `nexus.OrganisationChildrenLimit` (500).
  Профайлын өөр талбар (хуулийн нэр, регистр…) хэзээ ч биш.
- **Түдгэлзсэн, устгахаар товлогдсон байгууллага.** Ийм харьяа байгууллага `Children`-д орохгүй; ийм
  дээд байгууллага `Parent`-д «байхгүй» гэж буцна (аль нь болохыг хэлэхгүй). Иргэдэд хаалттай
  (`join_policy = closed`) байгууллага бол ажиллаж буй байгууллага — жагсаалтад орно.
- **Эрх мэдлийн дүрэм.** Байгууллагын админ зөвхөн (1) өөрийн байгууллага, (2) түүний **шууд** харьяа
  байгууллагын холбоосыг удирдана — дээд байгууллагаа, зэрэгцээ харьяа байгууллагыг, харьяагийн харьяаг,
  хамааралгүй байгууллагыг хэзээ ч биш. SDK ч мөн адил: байгууллага өөрийн дээд байгууллага ба өөрийн
  шууд харьяа байгууллагуудыг л мэднэ.
- **Холбоос нь эрх биш.** Баталгаажсан холбоос дээд байгууллагын админд харьяа байгууллагын **дотор**
  гишүүнчлэл, үүрэг, эрх, өгөгдлийн хандалт өгөхгүй. Группийн нэгдсэн харагдац хэрэгтэй app харьяа
  байгууллагаас өөрөөс нь (тайлангийн зөвшөөрөл, түншлэл г.м.) авна.

### Идэвхтэй гишүүн эсэх: `nexus.Members()`

`Directory.People` хамгийн ихдээ `nexus.DirectoryPeopleLimit` (2000) мөр буцаадаг тул жагсаалтаас
хэн нэгнийг хайж «гишүүн мөн үү» гэж шийдэж болохгүй — таазаас цааших хүн олдохгүй. Нэг хүнийг шалгах
зам нь тусдаа чадвар:

```go
members, err := nexus.Members()
if err != nil { /* суулгацад байхгүй */ }
ws, _ := nexus.WorkspaceID(r.Context())
ok, err := members.IsActiveMember(r.Context(), ws, userID) // таазгүй, нэг индекстэй асуулга
```

- `false` (алдаа биш): гишүүнчлэлгүй, идэвхгүй болгосон гишүүнчлэл, uuid биш id, эсвэл session-ийн
  байгууллагаас өөр байгууллага (`tenant_isolation` бусдын гишүүнчлэлийг харуулахгүй).
- `Directory.Membership(ctx, ws, membershipID)` одоо `DirectoryMembership.Active`-ийг буцаана: идэвхгүй
  болгосон гишүүнчлэл ч олддог тул тухайн хүнд үйлдэл хийхийн өмнө `Active`-ийг шалга.
- `Directory`-д арга нэмээгүй (тусдаа `nexus.MemberCheck`): `Directory`-г өөрөө хэрэгжүүлсэн
  distribution компиляцлагдсаар байна. Тестэд `nexustest.Provide[nexus.MemberCheck](t, fake)`.

`TestTheSDKDoesNotDependOnInternal` нь SDK нь `internal/`-ээс хамаарахгүйг,
`TestTheExportedAPIIsTheOneOnRecord` нь экспортын гадаргуу санамсаргүй
өөрчлөгдөхгүйг шалгана. Хоёулаа нэг зорилготой: өөр репод бичигдсэн app
маргааш ч компиляцлагдах ёстой.

## Каталог

Апп хоёр замаар ирнэ ([APPS.md](APPS.md)): платформын өөрийн **локал** каталог ба App Store-ын
registry. Хоёулаа нийлнэ: registry тохируулсан ч локал апп алга болохгүй, ижил `id`-тай бол
registry-ийнх давуу.

Локал апп нь `catalog/apps.json`-оор ирнэ. 2026-08-25-наас 09-21 хүртэл энэ репод
тэр файл `[]` байв — платформ нэг ч бизнес аппгүйгээр ачаална, экосистемийн
стратегийн шалгуур яг тэр. 2026-09-21-нээс 10-25 хүртэл ганц бичлэгтэй байв
(**API гарц**, `internal/apps/apigateway`); тэр хасагдсанаас хойш дахин `[]`.
Цөм өөрөө app тээдэггүй болсноос хойш (`internal/apps` 2026-10-30-нд хасагдсан) цөмийн
`cmd/migrate` зөвхөн платформын migration-ыг ажиллуулна;
distribution өөрийн app-ийг `pkg/migrate`-ийн `Options.Modules`-оор өөрийн
`cmd/migrate`-д өгнө.

Каталогийн бичлэг нь платформын хувилбарыг нэрлэдэг (`"platform": ">=1.1.0"`)
ба суулгац өөрийн хувилбарыг `config.PlatformVersion`-оос хэлнэ. Тэр утга нь
release build дээр ldflags-аар тавигддаг.

## Хувилбарын амлалт

`pkg/nexus` нь нэг major хувилбарын дотор эвдэрдэггүй.

Build шалгаж чадахгүй амлалт бол хэн нэгэн яарсан үдээс хойш хүртэл сахидаг
амлалт. Энэ нь хэн нэгэн эвдэхээр шийдсэнээс болж эвдрэхгүй — refactor хийх
явцад параметрийн нэр солигдож, эсвэл distribution-ы төрөл хэрэгжүүлдэг
interface-д метод нэмэгдэж эвдэрнэ. Хоёулаа энэ репод нэг ч тестийг унагахгүй.
Оронд нь distribution бүрийн build хэдэн өдрийн дараа унана.

Тиймээс экспортын гадаргуу нь golden файл:

```sh
go test ./pkg/nexus -update    # санаатай API өөрчлөлтийн дараа
```

Үүнийг өөрчлөх нь зөвшөөрөгдсөн, ихэвчлэн зөв ч байдаг — энэ бол хөлдөөлт
биш. Гэхдээ санамсаргүй болох боломжгүй, мөн review дэх diff нь экосистемийн
гэрээ юу авсан, юу алдсаныг яг хэлнэ.

**Эвдэх өөрчлөлт гэж юу вэ:** экспортолсон interface-д метод нэмэх нь эвдэх
өөрчлөлт. Тэр interface-ийг өөр репод хэн нэгэн хэрэгжүүлсэн байдаг.

v2-т орох гэж тэмдэглэгдсэн зүйлс кодод `Deprecated:` гэж бичигдэнэ. Жишээ
нь эрхийн дагаврын дүрэм (`.read` бүгдэд, `.manage` менежерүүдэд): нэрлэх
конвенц нь гэрээ байх ёсгүй — «үйлчилгээнд өргөдөл гаргах»-ыг илэрхийлж
чадахгүй, шалгагдаж чадахгүй, түүнийг сонсоогүй app болгоны хувьд хэн юу
хийж болохыг чимээгүй шийддэг.
