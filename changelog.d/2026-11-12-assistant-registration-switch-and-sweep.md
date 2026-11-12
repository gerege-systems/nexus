### Security — AI туслахын өөрөө бүртгүүлэлт: унтраалга, хэрэглэгдээгүй бүртгэлийн цэвэрлэгээ, зөвшөөрлийн дэлгэцийн тэмдэг (2026-11-12)

- **Юу:** `POST /oauth2/register` (RFC 7591, MCP-ийн баримтжуулсан нээлттэй урсгал) дээр migration-гүй
  хийж болох гурван зүйл:
  - **Унтраалга.** Шинэ тохиргоо `ai.assistant_registration` (bool, анхдагч `true`; env
    `AI_ASSISTANT_REGISTRATION`; консол → Тохиргоо → AI). Унтраалттай үед endpoint биеийг ч, санг ч
    уншилгүй `403 {"error":"access_denied","error_description":…}` буцаана (RFC 7591-д «бүртгэл
    авдаггүй» гэсэн алдааны код байхгүй тул RFC 6749-ийнх), `/.well-known/openid-configuration`
    `registration_endpoint`-ийг зарлахгүй (RFC 8414-д заавал биш талбар). Өмнө бүртгүүлсэн туслахууд
    ажилласаар.
  - **Цэвэрлэгээ.** OAuth-ийн janitor (`async.Every`, 15 минут) одоо `ConnectorUnusedRetention`-оос
    (30 хоног) хуучин, нэг ч удаа хэрэглэгдээгүй `mcp_` client-ийг устгана
    (`Store.DeleteUnusedConnectors`). «Хэрэглэгдээгүй»-г байгаа баганаас, таамаглалгүй тогтооно —
    бүгд зэрэг үнэн байх ёстой: `last_used_at IS NULL` (token солилцох бүрд бичигддэг), түүний нэр
    дээр `oauth2_tokens`, `oauth2_consents`, `oauth2_authorization_codes`-д мөр байхгүй, мөн
    `created_by IS NULL`, `app_id IS NULL` (өөрөө бүртгүүлсэн client-ийн хэлбэр). Хүн зөвшөөрсөн боловч
    холболтоо дуусгаагүй бүртгэл үлдэнэ.
  - **Зөвшөөрлийн дэлгэц.** `GET /api/v1/oauth2/consent`-ийн хариунд нэмэлт талбар
    **`dynamically_registered`** (boolean, үргэлж байна): client өөрөө бүртгүүлсэн бол `true`.
    Дэлгэц дээрх «шалгагдаагүй client» тэмдэг нь frontend-ийн ажил — энэ өөрчлөлтөд ороогүй.
- **Яагаад:** endpoint нээлттэй, дуудлага бүр мөр бичдэг; өмнө нь зөвхөн хурдыг нь хязгаарласан.
  Оператор хаах арга, бичигдсэн мөрийг буцааж авах зүйл, хүнд «энэ нэрийг хэн ч шалгаагүй» гэж хэлэх
  мэдээлэл гурав дутуу байв.
- **Зан төлөв:** шинэчлэхэд юу ч өөрчлөгдөхгүй (унтраалга асаалттай). Ялгаа нь: 30 хоногоос хуучин,
  огт хэрэглэгдээгүй бүртгэлүүд эхний janitor-ийн гүйлтээр устана — тийм туслах дахин холбогдохдоо
  өөрөө дахин бүртгүүлнэ. Лог: `oauth2 janitor removed assistant registrations nobody used`.
- **Хаана:** [`ssoprovider/connector.go`](../backend/internal/workspace/ssoprovider/connector.go)
  (`registrationOpen`, `dynamicallyRegistered`, `ConnectorUnusedRetention`),
  [`connector_sweep.go`](../backend/internal/workspace/ssoprovider/connector_sweep.go),
  [`ssoprovider.go`](../backend/internal/workspace/ssoprovider/ssoprovider.go) (`StartJanitor`),
  [`discovery.go`](../backend/internal/workspace/ssoprovider/discovery.go),
  [`consent.go`](../backend/internal/workspace/ssoprovider/consent.go),
  [`settings/keys.go`](../backend/internal/platform/settings/keys.go),
  [`.env.example`](../.env.example), [AI туслахууд — Аюулгүй байдал](../docs/systems/AI_CONNECTORS.md#аюулгүй-байдал).
  Migration, шинэ хамаарал байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр: unit `TestDynamicRegistrationCanBeTurnedOff`
  (403 `access_denied`, discovery-оос хасагдана, анхдагчаар зарлагдана),
  `TestOnlyAnAssistantsOwnRegistrationIsDynamic`; DB-тэй `TestTheJanitorRemovesOnlyRegistrationsNobodyUsed`
  — эхлээд `gerege_nexus_api` role-оор (janitor-ийн прод дахь role; RLS-д token/consent харагдахгүй бол
  бүх бүртгэл «хэрэглэгдээгүй» болох байсан), дараа нь store-оор: хаягдсан нь устана; шинэ, хэрэглэгдсэн,
  зөвшөөрөгдсөн, token-той, мөн өөрөө бүртгүүлээгүй хоёр client үлдэнэ. Бүртгэлүүд endpoint-оор өөрөөр
  нь үүсгэгдсэн (root байгууллагад, прод дээрхтэй ижил). `TestTheConsentPromptSaysWhenAClientRegisteredItself`.
- **Үлдсэн:** зөвшөөрлийн дэлгэцийн тэмдэг (frontend), консолын тохиргооны нэр
  (`cp.setting.ai.assistant_registration` — одоогоор түлхүүрээрээ харагдана). Бүртгэлийг баталгаажуулах
  (software statement, зөвшөөрөгдсөн туслахын жагсаалт) нь загварын шийдвэр, энд ороогүй.
  `docs/systems/AI_CONNECTORS.md` ба тохиргооны жагсаалт өөрчлөгдсөн тул мэдлэгийн багц (`pack.json`)
  хуучирсан — CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.
