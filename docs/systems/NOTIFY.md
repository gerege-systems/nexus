# Мэйл ба push мэдэгдэл

Платформ хүнд гурван замаар хүрдэг: баталгаажуулах код мэйлээр (гадны үйлчилгээгээр),
тайлан ба мэдэгдэл Gerege API Gateway-ээр, мэдэгдэл iPhone руу APNs-ээр. Кодоос уншиж бичсэн
(2026-11-19) — зорилго биш, одоогийн байдал. Эх сурвалж:
[`backend/internal/platform/mailrail`](../../backend/internal/platform/mailrail/mailrail.go),
[`backend/internal/workspace/emailverify`](../../backend/internal/workspace/emailverify/emailverify.go),
[`backend/internal/workspace/reporting`](../../backend/internal/workspace/reporting/delivery.go),
[`backend/internal/platform/geregecore`](../../backend/internal/platform/geregecore/email.go),
[`backend/internal/workspace/pushtokens`](../../backend/internal/workspace/pushtokens/deliver.go).

[Баримтын төв](../README.md) · [App бичих](../MODULES.md) · [Тайлан](../REPORTS.md) ·
[Ажиллагаа](../OPERATIONS.md)

---

## Гурван зам

| Зам | Юу илгээдэг | Хаашаа | Тохиргоогүй бол |
| --- | --- | --- | --- |
| Мэйлийн рэйл (`emailverify`) | 6 оронтой баталгаажуулах код; урилга, нууц үг сэргээх | `verify.gecloud.mn` | Юу ч илгээгдэхгүй, `503` |
| Gateway (`reporting` → `geregecore`) | Товлосон тайлан (хавсралттай), хонхны мэдэгдлийн мэйл, и-мэйл солих код | `api.gerege.mn/email/send` | Тайлан бэлтгэгдэнэ, илгээгдэхгүй |
| Push (`pushtokens`) | Хонхны мэдэгдэл | APNs, хөтчийн Web Push | Мэдэгдэл хонхонд л үлдэнэ |

## Мэйлийн рэйл: verify.gecloud.mn

`emailverify` нь «энэ хүн энэ хаягийг эзэмшдэг» гэдгийг бүх app-д нэг замаар нотолно
(Contacts, Documents, Gov Services тус бүр хүсдэг — нэг чадвар тул платформд).

**Мэйлийг өөрөө илгээдэггүй нь зориуд.** Хүрэх мэйл илгээх нь SMTP нууц үг барих асуудал
биш: SPF, DKIM, DMARC, reverse DNS, илгээгчийн нэр хүнд — тасралтгүй арчилгаа.
`verify.gecloud.mn` үүнийг хийдэг тул энэ платформ шуудангийн итгэмжлэл барихгүй, мессеж
бичихгүй, илгээгч хаяг эзэмшихгүй. Код мэйлээр явуулахыг хүсэж, хүний буцааж бичсэн кодыг
шалгана.

```
POST {EMAIL_VERIFY_BASE_URL}/send   {"to": "<хаяг>", "channel": "email"}   → request_id, expires_at
POST {EMAIL_VERIFY_BASE_URL}/check  {"request_id", "code"}                 → status: approved
GET  {EMAIL_VERIFY_BASE_URL}/health
X-API-Key: <email.verify_api_key>
```

App-ууд HTTP-ээр биш, процесс дотор `*emailverify.Service`-ийн `Send`/`Check`-ийг дуудна.
Нэвтэрсэн хэрэглэгчид `POST /verify/send`, `POST /verify/check`. Консол шинэ байгууллагын анхны
админыг урих, нууц үг тохируулах код илгээхдээ ч мөн энэ рэйлийг ашиглана (`internal/console/support`,
`Source: "control-plane"`, 20 с timeout); хоёр урсгал бие биеэ import хийж болохгүй тул
хүсэлт/хариуны хэлбэр, тохиргоо `platform/mailrail`-д.

| Тогтмол | Утга | Яагаад |
| --- | --- | --- |
| `CodeTTL` | 10 мин | Үйлчилгээ хугацаа хэлээгүй үед; эрх мэдэл үйлчилгээнийх |
| `MaxCodeAttempts` | 5 | Нийтийн хуудсанд 6 орон = сая оролдлого; бүрийг нэг `UPDATE`-ээр зарцуулна |
| `TenantHourlyLimit` | 500 / цаг / байгууллага | Бүх платформ нэг түлхүүрээр илгээдэг — нэг app-ийн давталт бусдын хуваалцдаг хязгаарыг идэхгүй |
| `ResendInterval` | 60 с / хаяг | Үйлчилгээ нэг хаяг руу цагт 5 зөвшөөрдөг; секундын дараа дахин асуух нь mail-bomb |
| `Retention` | 90 хоног | Хэнээс юу нотлохыг хүссэн аудит, мэйлийн жагсаалт биш |
| `upstreamTimeout` | 10 с | Хүн хүлээж байгаа хүсэлт |

Мөрийг үйлчилгээг дуудахаас **өмнө** бичнэ (квот явж буй илгээлтийг тоолохын тулд);
үйлчилгээ татгалзвал мөрийг буцааж устгана. 15 минут тутам housekeeping дуусаагүй
кодыг `EXPIRED` болгож, 90 хоногоос хуучныг устгана.

**Алдаа → HTTP** (`handlers.go`):

| Алдаа | Статус | Утга |
| --- | --- | --- |
| `InvalidError` (буруу хаяг, үйлчилгээний `400`/`422`) | `400` | Хүсэлт гаргагчийнх |
| `RateLimitedError` (дотоод квот, үйлчилгээний `429`) | `429` + `Retry-After` | Дараа ажиллана |
| `ErrNotConfigured`, `ErrUnauthorizedKey` (`401`/`403`) | `503` | Операторын тохиргоо |
| `ErrUpstream` (хүрэхгүй, бусад код) | `502` | Дараа ажиллана |
| `ErrWrongCode` | `400` | Оролдлого зарцуулагдсан |
| `ErrCodeSpent` (баталгаажсан, хугацаа дууссан, оролдлого дууссан, байхгүй) | `410` | Дөрвөн шалтгаанд нэг хариу — таагч юу ч сурахгүй |

### PUBLIC_ORIGIN дүрэм

Хүлээн авагчийн хөтөч буцаж ирэх хаяг `mailrail.PublicOrigin()` — **зөвхөн**
`config.WebOrigin()`-оос (`PUBLIC_ORIGIN`; хоосон бол `ALLOWED_ORIGINS`-ийн эхнийх, эсвэл `http://localhost:3000`), хэзээ ч
ирж буй хүсэлтээс биш. Буцах хаяг өөр хэн нэгний үйлчилгээнд очиж хүсэлтээс урт наслана;
хүсэлтийн host-ийг авбал хуурамч `Host` толгой бүх буцах хаягийг өөр сервер рүү заах
байсан. Production-д `PUBLIC_ORIGIN` заавал, абсолют HTTPS, замгүй байна
(`platform/config/production.go`) — эс бөгөөс процесс асахгүй.

## Gerege API Gateway: товлосон тайлан ба мэдэгдлийн мэйл

Платформ өөрийн SMTP-гүй (2026-11-04-нд хасагдсан). Товлосон тайлан, хонхны мэдэгдлийн мэйл
(`nexus.Notify`), профайлын и-мэйл солих код бүгд `reporting.NewDeliverer` → 
`geregecore.SendEmail` → `POST https://api.gerege.mn/email/send`:

```json
{"sender_id": 12, "to": ["a@example.mn"], "subject": "…", "body": "…",
 "files": [{"name": "report.xlsx", "data": "<base64>"}]}
```

`body` нь HTML: энгийн бичвэрийг escape хийж мөр шилжилтийг `<br>` болгоно; и-мэйл солих кодын
захидал аль хэдийн HTML. `files` нь зөвхөн хавсралттай үед. Gateway `2xx` биш эсвэл
`status: "error"` гэж хариулбал илгээгдээгүй гэж тооцно.

| Хувьсагч | Итгэмжлэл | Тайлбар |
| --- | --- | --- |
| `GEREGE_API_KEY` | `gerege.api_key` | `X-API-Key` толгой; байгууллагын бүртгэлтэй нэг түлхүүр |
| `GEREGE_EMAIL_SENDER_ID` | `gerege.email_sender_id` | Gateway-ийн илгээгчийн дугаар (бүхэл тоо, заавал) |

Deliverer-ийг ажил бүрд дахин асууна (`NewDeliverer`): консолоос тавьсан түлхүүр,
илгээгч restart-гүйгээр ажиллана. **Хавсралт:** тайлангийн экспорт `files`-ээр (base64)
хавсарч явна.

**Тохиргоогүй үед** тайлан ажиллаж, бэлтгэгдэж, үр дүн нь бүртгэгдэнэ —
`workspace.report_schedules.last_status = 'FAILED'`, `last_error = "no mail transport
is configured for scheduled reports"`. «Бэлтгэсэн, илгээх газаргүй» нь «ажиллаагүй»-аас
өөр, илүү хэрэгтэй төлөв. Gateway татгалзвал `last_error`
нь `the report could not be delivered`; gateway-ийн хариу зөвхөн логт. Сар бүтэлгүйтсэн
хуваарь бол хэн ч анзаардаггүй зүйл — тайлан зүгээр л ирэхээ болино. Дэлгэрэнгүй:
[Тайлан](../REPORTS.md).

## Push: APNs

`registry.notifications`-ийн мөр бүр `push_state = 'pending'`-ээр бичигдэнэ (миграц
`00169_baseline`). App `nexus.Notify`-г л дуудна; APNs (iPhone), FCM (Android), WNS (Windows),
Web Push (хөтөч)-ийн аль нэгийг тохируулсан суулгац бүх төрлийн push-ийг нэг дор авна. FCM, WNS-ийг
доор «FCM (Android)», «WNS (Windows)» хэсэгт.

```
POST https://api.push.apple.com/3/device/<token>          # эхлээд production
POST https://api.sandbox.push.apple.com/3/device/<token>  # BadDeviceToken бол нэг удаа
authorization: bearer <ES256 JWT>   apns-topic: <app_id>   apns-push-type: alert
apns-priority: 10   apns-expiration: +1 цаг   apns-collapse-id: <мэдэгдлийн id>
```

- `.p8` token түлхүүр: жил бүр сунгах сертификат байхгүй. JWT-г 40 минут дахин ашиглана
  (Apple нэг цагаас хуучныг татгалзаж, 20 минутаас ойр шинэчилбэл throttle хийдэг).
- Xcode-оос суулгасан build sandbox, TestFlight/App Store production token
  бүртгэдэг; token аль нь болохоо хэлдэггүй тул хоёуланг оролдоно.
- Sweep 10 секунд тутам, 50 хүртэл мөр `FOR UPDATE SKIP LOCKED`-оор барьж авна. Нэг
  цагаас хуучин pending push явахгүй — хонхонд байгаа мэдээ, утас асах нь чимээ.
- Хүний бүх APNs token руу (аль байгууллагын сессээс бүртгэсэн ч): мэдэгдэл хүнд, нэг
  байгууллагад нь биш. Аль нэг нь авбал `sent`, token байхгүй бол `none`, бусад үед
  `failed`. Устгагдах гэж буй данс — `none`.
- `410`, `Unregistered`, `DeviceTokenNotForTopic`, хоёр хост дээр `BadDeviceToken` —
  token-ийг устгана.
- Payload 4 KB-аас их бол биеийг тайрна (бүтэн текст хонхонд). `kind`, `link`-ээр утас
  чиглүүлнэ (`native-apps` `PushRouting.swift`).

**Token бүртгэл** (`POST|DELETE /push-tokens`, хуурамч нэвтрэлтэд хаалттай):
байгууллагагүй сесс `409`; token 16 тэмдэгтээс богино эсвэл provider `APNS`/`FCM`/`WNS` биш
бол `400`. `WNS`-ийн token нь channel URI: `https`, хост нь `*.notify.windows.com`, порт ба
userinfo-гүй, 2048 тэмдэгтээс ихгүй — үгүй бол `400` (sweep тэр хаяг руу access token-оо илгээдэг
тул өөр хост нэрлүүлэхгүй; миграц `00243` provider-ийн CHECK-д `WNS` нэмсэн). Token нь XChaCha20-Poly1305-аар `PUSH_TOKEN_ENCRYPTION_KEY`-ээр шифрлэгдэж,
хайлтад hash-аар хадгалагдана. Гарахад устгах нь өгөгдлийн сангийн алдаагүй бол үргэлж `204` (өөрийнх биш, байхгүй token ч).

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `APNS_KEY_PATH` | `pushtokens.apnsFromEnv` | хоосон | `.p8` (PKCS#8 EC PEM) файлын зам |
| `APNS_KEY_ID` | `pushtokens.apnsFromEnv` | хоосон | Түлхүүрийн Key ID (JWT `kid`) |
| `APNS_TEAM_ID` | `pushtokens.apnsFromEnv` | хоосон | Apple Team ID (JWT `iss`) |
| `PUSH_TOKEN_ENCRYPTION_KEY` | `pushtokens` (бүртгэх, илгээх) | хоосон | base64, 32 байт |

Эдгээр нь консолын итгэмжлэл **биш** — зөвхөн env, `APNS_*`-ийг процесс эхлэхэд уншина.

**FCM (Android)** — `pushtokens/fcm.go`. Ижил sweep хүний `provider = 'FCM'` token бүр рүү Firebase
Cloud Messaging-ийн HTTP v1 API-аар илгээнэ. Утас, Android, хөтчийн аль нэг нь авбал `sent`.

```
POST https://oauth2.googleapis.com/token                          # RS256 JWT → access token
POST https://fcm.googleapis.com/v1/projects/<project_id>/messages:send
authorization: Bearer <access token>
{"message":{"token":…,"notification":{"title","body"},
            "data":{"notification_id","kind","title","body","link"},
            "android":{"priority":"HIGH","ttl":"3600s","notification":{"channel_id":"notices"}}}}
```

- Service account-ийн JWT (`scope` = `firebase.messaging`) token endpoint дээр access token
  болж солигдоно; access token-ийг дуусахаас 5 минутын өмнө хүртэл дахин ашиглана. `token_uri` нь
  `https://oauth2.googleapis.com/token`-оос өөр бол файлыг хүлээж авахгүй.
- `data`-ийн бүх утга string: `notification_id` (мэдэгдлийн id), `kind`, `title`, `body`, `link`
  (хоосон бол түлхүүр байхгүй). Апп `kind`, `link`-ээр чиглүүлнэ; мэдэгдлийг `notices` channel-д харуулна.
- Мессеж 4000 байтаас их бол биеийг тайрна (бүтэн текст хонхонд).
- `UNREGISTERED`, эсвэл token-ийг нэрлэсэн `400 INVALID_ARGUMENT` — token-ийг устгана. Мессежийн
  өөр талбарт хамаатай `400`, token-гүй `404`, `429`, `5xx` — тэр удаа `failed`, token үлдэнэ (давтан
  илгээхгүй: APNs-тэй адил).
- `401` бол шинэ access token аваад нэг удаа дахин оролдоно. Дахин `401`, `403` (`SENDER_ID_MISMATCH`
  орно) эсвэл token endpoint-ийн `400`/`401`/`403` — service account буруу: token устгахгүй, тэр хүний
  бусад Android token-ийг оролдохгүй, `slog.Error` нэг удаа (дараагийн амжилттай илгээлт хүртэл).
- Token endpoint-ийн амжилтгүй солилцоог (татгалзсан ч, хариугүй ч) 30 секунд санаж, тэр хооронд
  дахин асуухгүй.
- Хэмжүүр: `external_request_duration_seconds{system="fcm"}`, `operation` = `token`, `push`.

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `FCM_SERVICE_ACCOUNT_PATH` | `pushtokens.fcmFromEnv` | хоосон | Firebase service account JSON (`project_id`, `client_email`, `private_key`, `token_uri`) файлын зам |

Хоосон бол FCM унтраалттай — FCM token бүртгэгдсэн хэвээр, `none`. Файл уншигдахгүй эсвэл буруу бол
`slog.Error`, Android руу илгээхгүй (APNs, Web Push хэвээр). Процесс эхлэхэд уншина.

**WNS (Windows)** — `pushtokens/wns.go`. Ижил sweep хүний `provider = 'WNS'` token (Windows апп WNS-ээс
авсан channel URI, `app_id` нь package family name) бүр рүү Windows toast илгээнэ. Апп хаалттай ч
toast гарна; дарахад апп мэдэгдлийн `link` руу нээгдэнэ. Аль нэг төхөөрөмж авбал `sent`.

```
POST https://login.live.com/accesstoken.srf      # grant_type=client_credentials, client_id=<Package SID>,
                                                 # client_secret=<secret>, scope=notify.windows.com
POST <channel URI>
authorization: Bearer <access token>   x-wns-type: wns/toast   content-type: text/xml   x-wns-ttl: 3600
<toast launch="action=open;id=<id>;link=<link>"><visual><binding template="ToastGeneric">
  <text>гарчиг</text><text>бие</text></binding></visual></toast>
```

- `launch` нь Windows аппын өөрийн мэдэгдлийн (`NoticeToasts`) аргумент: `id`, `link` нь .NET-ийн
  `Uri.EscapeDataString`-ээр (A–Z a–z 0–9 `-._~`-аас бусад нь `%XX` UTF-8) кодлогдож, бүтэн XML-escape
  хийгдэнэ. Гарчиг, бие нь APNs/FCM-ийнхтэй ижил (хүний хэлээр).
- Toast 5000 байтаас их бол эхлээд биеийг, дараа нь гарчгийг тайрна, тэгээд ч багтахгүй бол `link`-ийг
  хасна (бүтэн текст хонхонд).
- Access token-ийг (24 цаг) дуусахаас 5 минутын өмнө хүртэл дахин ашиглана; амжилтгүй солилцоог 30
  секунд санана.
- `200` — `sent`. `404`, `410` (channel хүчингүй, 30 хоногт дуусдаг) — token-ийг устгана. `401` бол шинэ
  access token аваад нэг удаа дахин оролдоно; дахин `401` эсвэл token endpoint-ийн `400`/`401`/`403` —
  Package SID эсвэл secret буруу: token устгахгүй, тэр хүний бусад Windows token-ийг оролдохгүй,
  `slog.Error` нэг удаа (дараагийн амжилттай илгээлт хүртэл). `403` — channel өөр багцынх (sideload,
  debug build): зөвхөн тэр нь `failed`, token үлдэнэ, access token хэвээр (FCM-ийн `SENDER_ID_MISMATCH`
  шиг). `406` (throttle), `413`, `5xx` — тэр удаа `failed`, token үлдэнэ.
- Хадгалсан channel `*.notify.windows.com`-оос өөр хост руу заавал (бүртгэлийн шалгалтаас өмнө гараар
  бичсэн) түүн рүү илгээхгүй, устгана. Redirect дагахгүй.
- Secret, access token, channel URI логт, алдааны текстэд орохгүй.
- Хэмжүүр: `external_request_duration_seconds{system="wns"}`, `operation` = `token`, `push`.

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `WNS_PACKAGE_SID` | `pushtokens.wnsFromEnv` | хоосон | Аппын Package SID (`ms-app://s-1-15-2-…`) |
| `WNS_SECRET_PATH` | `pushtokens.wnsFromEnv` | хоосон | Аппын client secret-ийг агуулсан файлын зам |

Хоёулаа хоосон бол WNS унтраалттай — WNS token бүртгэгдсэн хэвээр, `none`. Нэг нь л, `ms-app://`-гүй SID,
уншигдахгүй эсвэл хоосон secret файл бол `slog.Error`, Windows руу илгээхгүй (бусад нь хэвээр). Процесс
эхлэхэд уншина. Хаанаас авах, хэрхэн шалгах: [Ажиллагаа — Windows push (WNS)](../OPERATIONS.md#windows-push-wns).

**Web Push (хөтөч)** — `pushtokens/webpush.go`, migration `00224`. Ижил sweep хүний хөтчийн subscription бүр
рүү (`registry.web_push_subscriptions`) илгээнэ: мессеж нь хөтчийн түлхүүрээр шифрлэгдэнэ (RFC 8291 aes128gcm),
push үйлчилгээнд deployment-ийн VAPID түлхүүрээр гарын үсэг зурна (RFC 8292). Утас эсвэл хөтөч аль нэг нь
авбал `sent`. Push үйлчилгээ `404`/`410` бол subscription устна.

- `GET /web-push/key` — нийтийн VAPID түлхүүр (тохируулаагүй бол `404`).
- `POST /web-push` — `PushSubscription.toJSON()`; endpoint зөвхөн хөтчийн push үйлчилгээ (FCM, Mozilla, Apple,
  Microsoft), өөр хост `400` (SSRF-ээс хамгаална). Нэг хөтчийн endpoint хамгийн сүүлд бүртгэсэн хүнийх болно.
- `DELETE /web-push` — өөрийн тэр endpoint-ийг устгана, үргэлж `204`.
- Хөтөчид: `public/sw.js` (`push`, `notificationclick`), `shared/web-push.ts`; board-ийн «Мэдэгдэл» дээр
  «Хөтөч дээр мэдэгдэл авах».

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `WEB_PUSH_VAPID_PRIVATE_KEY` | `pushtokens.webPushFromEnv` | хоосон | P-256 хувийн түлхүүр, 32 байт, base64url |
| `WEB_PUSH_SUBJECT` | `pushtokens.webPushFromEnv` | хоосон | `mailto:` эсвэл `https:` холбоо барих хаяг |

Хоёулаа хоосон бол Web Push унтраалттай; аль нэг нь буруу бол `slog.Error`, хөтөч рүү илгээхгүй (APNs хэвээр).

**Тохиргоогүй үед:**

| Нөхцөл | Үр дүн |
| --- | --- |
| Гурван `APNS_*` ба Web Push хоёулаа тохируулаагүй | `slog.Info "push: neither APNs nor Web Push is configured; notifications stay on the bell"`, sweep эхлэхгүй |
| `APNS_*`-ийн заримыг нь тавьсан, түлхүүр уншигдахгүй | `slog.Error "push: APNs is misconfigured…"`; Web Push тохируулсан бол sweep зөвхөн хөтөч рүү ажиллана |
| `PUSH_TOKEN_ENCRYPTION_KEY` алга/буруу | Бүртгэл `503 "push registration is not configured"`; илгээх үед token тайлагдахгүй — `failed` |

## Итгэмжлэл: консол эсвэл env

`platform/credentials`-д бүртгэлтэй хоёр нь консолоос тавигдана (утга AES-256-GCM-ээр
`operator.platform_credentials`-д, консолынх env-ээс давуу, дуудлага бүрд уншина):

| Хувьсагч | Итгэмжлэл | Байхгүй бол |
| --- | --- | --- |
| `EMAIL_VERIFY_API_KEY` | `email.verify_api_key` | Урилга, нууц үг сэргээх, баталгаажуулалт юу ч илгээгдэхгүй; консолын «эхлүүлэх» жагсаалт үүнийг шаардана |
| `GEREGE_API_KEY`, `GEREGE_EMAIL_SENDER_ID` | `gerege.api_key`, `gerege.email_sender_id` | Тайлан бэлтгэгдэнэ, илгээгдэхгүй; мэдэгдлийн мэйл, и-мэйл солих код ч явахгүй |

Үлдсэн нь зөвхөн env: `EMAIL_VERIFY_BASE_URL` (анхдагч `https://verify.gecloud.mn/v1/verify`),
`PUBLIC_ORIGIN`, `GEREGE_API_URL`, `APNS_*`,
`PUSH_TOKEN_ENCRYPTION_KEY`, `WEB_PUSH_*`.
