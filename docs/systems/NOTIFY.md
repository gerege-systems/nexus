# Мэйл ба push мэдэгдэл

Платформ хүнд гурван замаар хүрдэг: баталгаажуулах код мэйлээр (гадны үйлчилгээгээр),
тайлан ба мэдэгдэл SMTP relay-ээр, мэдэгдэл iPhone руу APNs-ээр. Кодоос уншиж бичсэн
(2026-10-28) — зорилго биш, одоогийн байдал. Эх сурвалж:
[`backend/internal/platform/mailrail`](../../backend/internal/platform/mailrail/mailrail.go),
[`backend/internal/workspace/emailverify`](../../backend/internal/workspace/emailverify/emailverify.go),
[`backend/internal/workspace/reporting`](../../backend/internal/workspace/reporting/delivery.go),
[`backend/internal/workspace/pushtokens`](../../backend/internal/workspace/pushtokens/deliver.go).

[Баримтын төв](../README.md) · [App бичих](../MODULES.md) · [Тайлан](../REPORTS.md) ·
[Ажиллагаа](../OPERATIONS.md)

---

## Гурван зам

| Зам | Юу илгээдэг | Хаашаа | Тохиргоогүй бол |
| --- | --- | --- | --- |
| Мэйлийн рэйл (`emailverify`) | 6 оронтой баталгаажуулах код; урилга, нууц үг сэргээх | `verify.gecloud.mn` | Юу ч илгээгдэхгүй, `503` |
| SMTP (`reporting`) | Товлосон тайлан (хавсралттай), хонхны мэдэгдлийн мэйл | Таны relay | Тайлан бэлтгэгдэнэ, илгээгдэхгүй |
| Push (`pushtokens`) | Хонхны мэдэгдэл | APNs | Мэдэгдэл хонхонд л үлдэнэ |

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
Нэвтэрсэн хэрэглэгчид `POST /verify/send`, `POST /verify/check`. Илгээсэн бүртгэл
(ledger) консолд — `internal/operator/verifications`. Консол шинэ байгууллагын анхны
админыг урихдаа ч мөн энэ рэйлийг ашиглана; хоёр урсгал бие биеэ import хийж болохгүй тул
хүсэлт/хариуны хэлбэр, тохиргоо `kernel/mailrail`-д.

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
`PUBLIC_ORIGIN`-оос (төгсгөлийн `/` хасна, хоосон бол `http://localhost:8080`), хэзээ ч
ирж буй хүсэлтээс биш. Буцах хаяг өөр хэн нэгний үйлчилгээнд очиж хүсэлтээс урт наслана;
хүсэлтийн host-ийг авбал хуурамч `Host` толгой бүх буцах хаягийг өөр сервер рүү заах
байсан. Production-д `PUBLIC_ORIGIN` заавал, абсолют HTTPS, замгүй байна
(`kernel/config/production.go`) — эс бөгөөс процесс асахгүй.

## SMTP: товлосон тайлан ба мэдэгдлийн мэйл

Тайлан `emailverify`-ээр явж чадахгүй: тэр API хаяг ба буцах хаяг л авна, гарчиг, бие,
хавсралтын endpoint байхгүй. Тиймээс тайланд өөрийн тээвэр хэрэгтэй, SMTP бол суулгац бүрд
хариулт байдаг нь. Хонхны мэдэгдэл (`nexus.Notify`) мөн энэ relay-ээр, хүн баталгаажсан
хаягтай бөгөөд тэр `Kind`-ийг дуугүй болгоогүй бол нэг удаа мэйлээр очно —
[App бичих](../MODULES.md).

```
smtp://user:password@relay.example.mn:587
```

- Зөвхөн `smtp://` схем, порт хоосон бол `587`, анхдагчаар STARTTLS (TLS 1.2+),
  userinfo байвал PLAIN auth. `smtps://` (465-ийн implicit TLS) **дэмжигдэхгүй** —
  алдаа өгнө. (Консолын итгэмжлэлийн тайлбар `smtps://…` гэж бичсэн ч код
  татгалзана.)
- Таван хувьсагч биш нэг URL: таван зүйлийг тус тусад нь буруу бичих боломж, харин энэ
  нь мэйл үйлчилгээ үзүүлэгчийн хуудаснаас хуулдаг нэг мөр.
- Бүх яриа 30 секундийн deadline-тэй — холбогдоод уншихаа больсон relay scheduler-ийг
  гацаахгүй.
- Гарчиг Q-encoding-оор кодлогдоно (Монгол гарчиг), бие base64 76 тэмдэгтийн мөрөөр.

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `REPORT_SMTP_URL` | `credentials` `reports.smtp_url` | хоосон | Relay. Консолоос тавьж болно (нууц үг userinfo-д байгаа тул итгэмжлэл) |
| `REPORT_MAIL_FROM` | `reporting.smtpConfigFromStore` | — | `REPORT_SMTP_URL`-тэй хамт **заавал** |
| `REPORT_SMTP_STARTTLS` | `reporting.smtpConfigFromStore` | STARTTLS асаалттай | `false` бол унтарна (нэг хост дээрх TLS-гүй relay) |

Deliverer-ийг ажил бүрд дахин асууна (`NewSMTPDeliverer`): консолоос тавьсан relay
restart-гүйгээр ажиллана.

**Тохиргоогүй үед** тайлан ажиллаж, бэлтгэгдэж, үр дүн нь бүртгэгдэнэ —
`workspace.report_schedules.last_status = 'FAILED'`, `last_error = "no mail transport
is configured for scheduled reports"`. «Бэлтгэсэн, илгээх газаргүй» нь «ажиллаагүй»-аас
өөр, илүү хэрэгтэй төлөв. `REPORT_MAIL_FROM` дутуу эсвэл relay татгалзвал `last_error`
нь `the report could not be delivered`; relay-ийн хариу зөвхөн логт. Сар бүтэлгүйтсэн
хуваарь бол хэн ч анзаардаггүй зүйл — тайлан зүгээр л ирэхээ болино. Дэлгэрэнгүй:
[Тайлан](../REPORTS.md).

## Push: APNs

`registry.notifications`-ийн мөр бүр `push_state = 'pending'`-ээр бичигдэнэ (миграц
00159). App `nexus.Notify`-г л дуудна; APNs тохируулсан суулгац бүх төрлийн push-ийг
нэг дор авна.

**FCM байхгүй.** Утас `provider: "FCM"` token бүртгэж чадна, гэхдээ тэр нь `'none'`
хэвээр — Android хөгжүүлэлт 2026-10-23-нд зогссон, одоогоор хэн ч хүсээгүй.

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
байгууллагагүй сесс `409`; token 16 тэмдэгтээс богино эсвэл provider `APNS`/`FCM` биш
бол `400`. Token нь XChaCha20-Poly1305-аар `PUSH_TOKEN_ENCRYPTION_KEY`-ээр шифрлэгдэж,
хайлтад hash-аар хадгалагдана. Гарахад устгах нь өгөгдлийн сангийн алдаагүй бол үргэлж `204` (өөрийнх биш, байхгүй token ч).

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `APNS_KEY_PATH` | `pushtokens.apnsFromEnv` | хоосон | `.p8` (PKCS#8 EC PEM) файлын зам |
| `APNS_KEY_ID` | `pushtokens.apnsFromEnv` | хоосон | Түлхүүрийн Key ID (JWT `kid`) |
| `APNS_TEAM_ID` | `pushtokens.apnsFromEnv` | хоосон | Apple Team ID (JWT `iss`) |
| `PUSH_TOKEN_ENCRYPTION_KEY` | `pushtokens` (бүртгэх, илгээх) | хоосон | base64, 32 байт |

Эдгээр нь консолын итгэмжлэл **биш** — зөвхөн env, `APNS_*`-ийг процесс эхлэхэд уншина.

**Тохиргоогүй үед:**

| Нөхцөл | Үр дүн |
| --- | --- |
| Гурван `APNS_*` бүгд хоосон | `slog.Info "APNs is not configured; notifications stay on the bell"`, sweep эхлэхгүй |
| Заримыг нь тавьсан, түлхүүр уншигдахгүй | `slog.Error "APNs is misconfigured…"`, sweep эхлэхгүй |
| `PUSH_TOKEN_ENCRYPTION_KEY` алга/буруу | Бүртгэл `503 "push registration is not configured"`; илгээх үед token тайлагдахгүй — `failed` |

## Итгэмжлэл: консол эсвэл env

`kernel/credentials`-д бүртгэлтэй хоёр нь консолоос тавигдана (утга AES-256-GCM-ээр
`operator.platform_credentials`-д, консолынх env-ээс давуу, дуудлага бүрд уншина):

| Хувьсагч | Итгэмжлэл | Байхгүй бол |
| --- | --- | --- |
| `EMAIL_VERIFY_API_KEY` | `email.verify_api_key` | Урилга, нууц үг сэргээх, баталгаажуулалт юу ч илгээгдэхгүй; консолын «эхлүүлэх» жагсаалт үүнийг шаардана |
| `REPORT_SMTP_URL` | `reports.smtp_url` | Тайлан бэлтгэгдэнэ, илгээгдэхгүй |

Үлдсэн нь зөвхөн env: `EMAIL_VERIFY_BASE_URL` (анхдагч `https://verify.gecloud.mn/v1/verify`),
`PUBLIC_ORIGIN`, `REPORT_MAIL_FROM`, `REPORT_SMTP_STARTTLS`, `APNS_*`,
`PUSH_TOKEN_ENCRYPTION_KEY`.
