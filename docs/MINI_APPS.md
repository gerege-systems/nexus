# Mini App

Nexus хоёр чиглэлд mini app-тай ажиллана:

- **Host** — бусдын вэб аппыг бүртгэж, бүрхүүл дотроо frame-ээр ажиллуулна
  (`/apps/ext/<slug>`).
- **Guest** — Nexus өөрөө бусдын платформ (Telegram bot, банкны апп, өөр Nexus)
  дотор `embed.<домэйн>` хаягаар mini app болж нээгдэнэ.

Хоёр тал **нэг протокол** ярьдаг тул нэг Nexus нөгөөг mini app болгон
ажиллуулж чадна. 2026-11-19-нд кодоос уншиж бичсэн.

[Баримтын төв](README.md) · [App бичих](MODULES.md) · [Танилт](IDENTITY.md) ·
[Bridge гэрээ](SHELL_CONTRACT.md)

---

## A. Host — Nexus дотор mini app ажиллуулах

### Бүртгэх

Mini app бол шинэ төрөл биш: `type: "external"` апп, manifest-даа
`external.embed: "iframe"` гэж зарласан. Каталог, App Store, суулгалт,
эрх — бүгд external аппынхтай ижил ([App бичих](MODULES.md)).

```json
{
  "id": "mn.example.loyalty",
  "type": "external",
  "name": "Loyalty",
  "version": "1.0.0",
  "platform": ">=1.20.0",
  "surfaces": ["workspace", "person"],
  "external": {
    "launch_url": "https://loyalty.example.mn/nexus",
    "sso_client_id": "app_loyalty",
    "scopes": ["openid", "profile"],
    "embed": "iframe"
  },
  "permissions": [{ "code": "loyalty.read", "name": "Open Loyalty" }],
  "menus": [{ "id": "loyalty_home", "label": "Loyalty", "external_url": "https://loyalty.example.mn/nexus", "icon": "gift" }]
}
```

- `launch_url` — заавал `https`. Frame энэ хаягийг ачаална.
- `sso_client_id` — энд бүртгэгдсэн OAuth2 client. Байхгүй бол апп хэн
  нээснийг мэдэхгүйгээр нээгдэнэ.
- `redirect_uris` (ба `post_logout_redirect_uris`) — зарлавал client-ийг
  **каталог өөрөө бүртгэнэ**: каталог sync бүр (startup, цагийн timer, консолын
  «Каталог sync») `sso_client_id`-г эдгээр хаягтай public (PKCE) client болгон
  үүсгэж/шинэчилж, апп каталогоос гарахад устгана. Хаяг бүр `https`, `launch_url`-
  тай ижил host дээр байх ёстой. Ийм client ямар ч байгууллагынх биш
  (`tenant_id` NULL, `app_id`), developer порталд харагдахгүй; ижил id-тай гараар
  бүртгэсэн client-д хүрэхгүй. Бүртгэгдсэн нь нэвтрэлт биш — authorize дээр install
  gate суулгаагүй байгууллагыг хаасаар.
- `scopes` — client-д бүртгэгдсэн scope-уудаас л. `openid` автоматаар нэмэгдэнэ.
- Цэсний `external_url`-тай мөр бүр `embed: "iframe"` үед `/apps/ext/<slug>`
  руу заана (`internal/workspace/menu`); `new_tab` апп өмнөх шигээ шинэ таб.

### Нээх урсгал

```text
цэс → /apps/ext/<slug>
        POST /api/v1/miniapps/<slug>/launch {"approve": false}
          ├─ 404            суугаагүй / mini app биш
          ├─ 403 consent_required {client_name, scopes}  → зөвшөөрлийн карт
          │     → POST … {"approve": true}  (oauth2_consents-д бичигдэнэ)
          └─ 200 {app_id, name, launch_url, origin, isolation, token?}
        <iframe src="launch_url#nexus_launch=<token>&nexus_host=<энэ origin>">
```

Суусан эсэхийг OIDC-ийн install gate-ийн дүрмээр шалгана: байгууллага суулгасан
**эсвэл** `person` гадаргуутай аппыг хүн өөрөө `/account/apps`-аас суулгасан.
Impersonation дор, мөн client байхгүй/идэвхгүй эсвэл client-д бүртгэгдээгүй scope асуувал 403
(`this application cannot be opened`). Хариу `Cache-Control: no-store`.

### Launch токен

`token` нь энэ платформын OIDC түлхүүрээр гарын үсэг зурсан **id_token**:
`aud` = аппын `sso_client_id`, `sub` = хэрэглэгч, `tenant_id`/`tenant_slug`,
scope-оор `name`/`email`/`ge_id`/`roles`, санамсаргүй `nonce`, **5 минут**
хүчинтэй. Апп үүнийг `<issuer>/.well-known/jwks.json`-оор (RS256, `kid`)
шалгаж, `iss`, `aud`, `exp`-ийг тулгаад өөрийн session нээнэ. Токен URL
fragment-аар ирдэг — сервер рүү, access log руу явахгүй.

### Frame

`sandbox="allow-scripts allow-same-origin allow-forms allow-popups
allow-popups-to-escape-sandbox allow-downloads"`, `allow=""` (камер, байршил,
төлбөр — үгүй), `referrerPolicy="no-referrer"`. CSP нь `frame-src 'self' https:`
(шалтгааныг `frontends/modern/src/proxy.ts`).

`allow-scripts` + `allow-same-origin` хоёр платформын өөрийн origin дээр хуудсанд
sandbox-оо өөрөө авах боломж өгдөг тул **платформын өөрийн site дээрх
`launch_url`-ийг frame хийхгүй** — `apps.isolation = enforce` үед: launch endpoint
(`catalog.ValidateEmbedOrigin`) public suffix list-ээр `PUBLIC_ORIGIN`, `SSO_ISSUER`,
`ALLOWED_ORIGINS`, `CONTROL_PLANE_HOST`, `MCP_HOST`, `DEVELOPER_CONSOLE_ORIGIN`-той
ижил site (жишээ нь `loyalty.<домэйн>` нь `nexus.<домэйн>`-ий хажууд) бол 403
буцаана; frame ч (`ownSite`) ижил host, түүний дээд/доод host, хөрш host-ыг нээхгүй.
Ийм апп-ыг тусдаа домэйнд байрлуулна, эсвэл `embed: "new_tab"` болгоно.

`apps.isolation` (env `APPS_ISOLATION`) анхдагчаар **`warn`**: ийм апп өмнөх шигээ
нээгдэж, launch-ийн хариу `"isolation": "warn"`-тэй ирэх тул shell ч татгалзахгүй;
харин `app_isolation_violations_total{rule="miniapp_same_site"}`-д тоологдож, процесс
бүрт апп бүрээр нэг WARN лог, консолын «Тохиргооны анхааруулга»-д апп id-тай мөр
гарна. Консол анхааруулгагүй болмогц `enforce` болгоно; дараагийн release-үүдийн
нэгд анхдагч `enforce` болно ([Апп тусгаарлалт](PACKAGES.md#апп-тусгаарлалт-appsisolation)).

### SDK ба протокол

Апп `https://<nexus host>/miniapp-sdk.js`-ийг ачаална:

```js
const app = window.NexusMiniApp;
app.launchToken;                 // fragment-аас уншаад хаягийн мөрөөс арилгасан
await app.ready();               // host өөрийн spinner-ээ нууна
await app.setTitle("Оноо");
await app.openLink("https://loyalty.example.mn/terms");
const { scheme } = await app.theme();
app.on("theme-changed", ({ scheme }) => …);
const token = await app.refreshToken();   // шинэ launch токен
await app.close();
```

Утас (`frontends/modern/src/shared/miniapp-protocol.ts`):

| Чиглэл | Мессеж |
| --- | --- |
| guest → host | `{nexus:"miniapp", v:1, id, method, params}` |
| host → guest (хариу) | `{nexus:"miniapp", v:1, id, ok, value}` — `ok:false` бол `value` нь алдааны текст |
| host → guest (event) | `{nexus:"miniapp", v:1, event, payload}` |

v1 method: `ready`, `close`, `setTitle {title}`, `openLink {url}`
(`http`/`https`/`mailto`/`tel` л; native бүрхүүлд `external.open`-оор),
`theme` → `{scheme}`, `getLaunchToken` → `{token}`. Event: `theme-changed`.

Host мессеж бүрт гурвыг шалгана: `event.source` нь яг тэр frame,
`event.origin` нь `launch_url`-ийн origin, дугтуй нь дээрх хэлбэр (`id`
`[A-Za-z0-9_-]{1,128}`, method жагсаалтад). Бусдыг хариугүй хаяна. Хариуг
зөвхөн тэр origin руу илгээнэ. Native бүрхүүлийн гүүр frame-д хэзээ ч шууд
хүрэхгүй ([SHELL_CONTRACT](SHELL_CONTRACT.md) §8.2) — host шийдэж relay хийнэ.

Шинэ method (жишээ нь `payments`, `notify`) нэмэх нь v1 дотор minor өөрчлөлт;
эрх шаарддаг method гарахад manifest-д зарлах талбар нэмнэ.

---

## B. Guest — Nexus бусдын платформ дотор

### Хаяг

`embed.<домэйн>` (жишээ нь `embed.docarys.mn`) — device line-ийн адил
эхний шошгоор танигдана (`isEmbedHost`), ижил frontends/modern/API upstream.

| | Юу өөр вэ |
| --- | --- |
| Frame | `frame-ancestors` = `EMBED_FRAME_ANCESTORS` (https origin-ууд). Хоосон бол `'none'` — зөвхөн top-level webview (утсан дээрх Telegram ба ихэнх super-app ингэж нээдэг). nginx `X-Frame-Options` тавихгүй. |
| Cookie | API бүх `Set-Cookie`-г `Secure; SameSite=None; Partitioned` (CHIPS) болгоно (`backend/internal/platform/security/embed.go`). Session нь хүрээлж буй сайтаар тусгаарлагдана. |
| `/`, `/login` | `/embed` руу — host-ийн launch-аар нэвтрэх дэлгэц. |
| Chrome | Тусдаа shell байхгүй (2026-11-09-нөөс): ердийн responsive layout — утсанд утасны, өргөн дэлгэцэнд ширээний харагдац. 401 үед `/embed` дахин нэвтрүүлнэ. |

### Host-ийг бүртгэх — `EMBED_HOSTS`

```json
[
  {"id":"telegram","kind":"telegram","name":"Telegram","bot_token":"123456:AA…"},
  {"id":"gerege","kind":"oidc","name":"Gerege Nexus","issuer":"https://nexus.gerege.net","audience":"app_embed"}
]
```

- `telegram` — bot-ын `initData`-г Telegram-ийн HMAC журмаар шалгана
  (`auth_date` ≤ 5 минут, цагийн зөрүүд 1 минут). Issuer нь `telegram:<bot id>`.
- `oidc` — RS256 id_token-ийг issuer-ийн discovery/JWKS-ээр шалгана (`iss`,
  `aud`, `exp`). **Өөр Nexus-ийн launch токен яг ийм**: тэр Nexus дээр энэ
  платформыг `embed: "iframe"` mini app болгон, `launch_url`
  `https://embed.<домэйн>/?host=<id>`, `sso_client_id` = `audience` гэж
  бүртгэнэ.

- `"same_person": true` (зөвхөн `oidc`) — host нь өөрөө Gerege-ийн платформ үед. Launch токен дахь `ge_id` (тэр
  платформ дээр хүнийг e-ID-ээр баталгаажуулсан дугаар) анхны холболтыг хийж буй e-ID-ийнхтэй тэнцүү байх ёстой;
  зөрвөл `403 SIGN_IN_REFUSED`, холбоос үүсэхгүй. Үгүй бол launch холбоосоо өөр хүнд илгээсэн хүний host-ийн данс
  e-ID-ээр зөвшөөрсөн хүний дансанд холбогдох байсан. Host дээр e-ID-ээр баталгаажаагүй хүн `403 HOST_EID_REQUIRED`
  авна. Host-ийн client `profile` scope-той байна (`ge_id` түүгээр ирдэг).

Буруу бичигдсэн бичлэг лог бичээд алгасагдана; бусад host ажилласаар.

**Өгөгдлийн сангаас.** Distribution жагсаалтаа өөрийн өгөгдлийн санд хадгалж, консолоос тохируулдаг бол
`host.Options.EmbedHosts`-д ижил JSON-ыг буцаах функц өгнө — `.env`-ийн `EMBED_HOSTS`-ийн оронд. Цөм түүнийг
embed нэвтрэлт бүрт асууж, хариу өөрчлөгдсөн үед л дахин уншина (host-ийн JWKS, Teams-ийн tenant-ын кэш
өөрчлөгдөөгүй host-д хадгалагдана): шинэ host дахин асаалтгүй шууд ажиллана. Функц өгөөгүй бол `EMBED_HOSTS`.

### Нэвтрэх урсгал

```text
host  →  https://embed.<домэйн>/?host=<id>#tgWebAppData=…      (Telegram)
                                         #nexus_launch=…&nexus_host=…  (Nexus/SDK)
/embed  POST /api/v1/auth/embed/exchange {host, payload}
          ├─ 401  гарын үсэг/хугацаа буруу, эсвэл launch токен өмнө нь солигдсон
          ├─ 403  HOST_EID_REQUIRED (same_person host, хүн тэнд e-ID-гүй)
          ├─ {"status":"signed_in"}  → /me/dashboard
          └─ {"status":"bind","bind_url":"/login/bind?b=…"}  → e-ID-ээр нэг удаа холбоно
```

Host нь «энэ аль данс вэ»-г хэлдэг, «энэ хэн бэ»-г биш — Google-тэй яг ижил.
Холбоос `registry.user_sso_identities (issuer, subject)`-д хадгалагдана; анх
удаа ирсэн identity-г одоо байгаа binding урсгал (consent → e-ID) холбоно.
`access_mode=private` хэвээр: host-ын үгээр данс үүсэхгүй. Энэ замыг
`RequireLocalLogin` хаадаг (federated суулгац дээр байхгүй).

`oidc` host-ийн launch токен **нэг л удаа** солигдоно: гарын үсэг зурсан хэсгийнх нь digest токены хугацаа дуустал
`registry.embed_launches`-д үлдэнэ (migration 00244). Дахин нээх бүрд host шинэ токен гаргана.

Payload-ыг tab-ын `sessionStorage`-д хадгална. Session дуусахад Nexus host-оос
`getLaunchToken`-оор шинийг авна. Telegram-ийн `initData` 5 минутаас хэтэрвэл
хүлээн авахгүй тул Telegram дотор session дуусвал mini app-ыг хааж дахин нээнэ.

### Host руу буцаж ярих

`frontends/modern/src/shared/miniapp-guest.ts`: Telegram-д `web_app_ready`/`web_app_expand`/
`web_app_close`/`web_app_open_link` (`TelegramWebviewProxy` эсвэл
`web.telegram.org` руу postMessage — тэдний скриптийг ачаалахгүй), Nexus
host-д дээрх протокол.

### Embed шугамыг асаах

Цөмийн суулгац (nexus.gerege.net) дээр embed шугам асаагаагүй — `embed.nexus.gerege.net`
vhost байхгүй (nexus.gerege.mn ба түүний `embed.` 2026-10-25-нд хаагдсан). Ажиллаж буй
жишээ нь distribution-ий `embed.docarys.mn` (Telegram Mini App; `embed.contract.mn` түүн рүү
301). Асаах дараалал доор; host тал нь
[proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net)-д — vhost ба гэрчилгээ
`stack/edge`, `.env` `stack/nexus`:

1. DNS (wildcard хангалттай).
2. `certbot --nginx -d embed.<домэйн>`.
3. Vhost-ыг reverse proxy-д, ижил frontends/modern/API upstream руу.
4. `.env`: `EMBED_HOSTS`, `EMBED_FRAME_ANCESTORS` (хоосон бол хэн ч
   нэвтрэхгүй, хэн ч frame хийхгүй).
5. Telegram: BotFather → Mini App URL `https://embed.<домэйн>/?host=telegram`.

### Microsoft Teams

Нэг байгууллагын (өөрийн tenant) Teams-д «Added by your org» апп болж гарна:
Teams-ийн хувийн tab нь `https://embed.<домэйн>/?host=teams&kind=teams`-ийг
нээж, Teams-ээс single sign-on токен асууна (`@microsoft/teams-js`,
`authentication.getAuthToken`). Токен нь Entra ID v2 access token —
`EMBED_HOSTS`-ийн `teams` төрөл түүнийг тухайн tenant-ын issuer, аппын client
id (`aud`), Teams-ийн хоёр клиент (`azp`)-аар шалгана. Анх удаа ирсэн Microsoft
бүртгэлийг бусад host-ын адил e-ID-ээр нэг удаа холбоно.

**Entra ID (Azure portal → App registrations → New registration)** — нэг tenant:

1. *Supported account types*: зөвхөн энэ байгууллагын бүртгэл. Redirect URI хэрэггүй.
2. *Expose an API* → Application ID URI = `api://embed.<домэйн>/<client id>`;
   scope `access_as_user` (Admins and users).
3. Мөн тэнд *Add a client application* — Teams-ийн хоёр клиент, `access_as_user`-тай:
   `1fec8e78-bce4-4aaf-ab1b-5451cc387264` (desktop, mobile),
   `5e3ce6c0-2b1f-4285-8d4b-75ee78787346` (web).
4. *Manifest* → `"requestedAccessTokenVersion": 2` (хуучин нэр нь
   `accessTokenAcceptedVersion`). Үгүй бол v1 токен ирж issuer таарахгүй.
5. *API permissions*-д `openid`, `profile` (Microsoft Graph, delegated) — анхдагчаар байдаг.

**Сервер (`.env`):**

```text
EMBED_HOSTS=[…,{"id":"teams","kind":"teams","name":"Microsoft Teams","tenant":"<tenant id>","audience":"<client id>"}]
EMBED_FRAME_ANCESTORS=… https://teams.microsoft.com https://*.teams.microsoft.com https://*.teams.cloud.microsoft https://*.cloud.microsoft https://*.office.com https://*.skype.com
```

**Аппын багц:** `node scripts/teams-package.mjs --client <client id> --domain embed.<домэйн>`
(`--domain` анхдагч нь `embed.nexus.gerege.net` — асаагаагүй host) →
`native-apps/teams/build/gerege-nexus-teams.zip` (manifest + хоёр дүрс). Teams
admin center → *Teams apps → Manage apps → Upload new app* — байгууллагын
бүх хүнд Teams → Apps → «Added by your org»-д гарна.

**Олон байгууллага (Teams Store / AppSource):** Entra апп-ыг *Supported account
types* = «Accounts in any organizational directory» (multitenant) болгоод
`"tenant":"organizations"` гэж тохируулна. Токен бүрийг өөрийнх нь tenant-ын
issuer-ээр (`tid` → `login.microsoftonline.com/<tid>/v2.0`) шалгаж, холбоосыг тэр
issuer-ийн дор хадгална — нэг tenant-аас `organizations` руу шилжихэд өмнө холбосон
бүртгэлүүд хэвээр. Ямар ч байгууллагын хүн e-ID-ээр холбосны дараа л нэвтэрнэ.

## Мэдэгдэж буй хязгаар

- Nexus guest launch токеныг нэг л удаа солино; гуравдагч талын mini app токены давталтыг (`nonce`) өөрөө
  шалгана. Хүлээн авагч нь зөвхөн тухайн `aud`-ын эзэн.
- `Partitioned` cookie-г дэмждэггүй хөтөч (хуучин Safari) iframe дотор session
  хадгалж чадахгүй; top-level webview хэвийн. Шаардлагатай бол Bearer fallback
  (`auth.TokenFromRequest` аль хэдийн уншдаг) нэмнэ.
- `frame-src` нь бүх `https:`; байгууллага бүрээр шүүх нь дараа.
- `payments`, `notify` гүүр, операторын консол дахь host удирдлага (одоогоор env).
