# Windows app — backend интеграцийн төлөв (e-ID Mongolia)

> **Түүхэн тэмдэглэл — одоогийн байдал биш.** Доорх endpoint хүснэгт (`/api/start`,
> `/api/login-notify`, `/api/status` …) нь апп e-ID Mongolia-гийн вэб аппын route-уудыг дууддаг
> байсан үеийнх. Одоо клиент зөвхөн платформын `POST /api/v1/auth/eid/{start,start-id,poll,qr}`-ийг
> дууддаг ба poll-ын хариуны `session_token` cookie-г webview-д суулгана. Одоогийн байдал:
> [docs/native/WINDOWS.md](../../../docs/native/WINDOWS.md).

Энэ апп нь `gerege-systems/eid-gerege-mn-v1/desktop-app/windows-app`-аас
**e-ID Mongolia** болгон rebrand хийгдэж (`EidGerege*` → `NexusDesktop*`,
`mn.gerege-nexus.desktop` → `mn.eidmongol.desktop`, `e-ID Gerege` → `e-ID Mongolia`,
`gerege-nexus.mn` → `eidmongolia.mn`) энэ repo-д орж ирсэн.

## Trust model — юу өөрчлөгдсөн

Эх (gerege) апп нь backend-руу **шууд** `/web2app/v1/*` + `/rp/v1/*` замаар,
**HMAC device secret** (`X-Device-Id`/`X-Signature`) болон **Bearer token**-той
холбогддог RP-эрхтэй клиент байсан.

Энэ platform (`eid-platform-mn`)-ийн desktop trust model нь **эсрэг** (CLAUDE.md §desktop):
desktop нь iOS апп шиг **first-party клиент** — RP secret, device HMAC secret,
удаан насладаг bearer token **аль нь ч байхгүй**. Бүх дуудлага **web** backend-ийн
нийтийн `/api/*` route-уудаар (browser-тэй яг ижил) явна; RP secret зөвхөн web
серверт үлдэнэ.

Иймд дараах бүтцийн өөрчлөлтийг **аль хэдийн хийсэн**:

| Хийсэн | Файл |
|---|---|
| HMAC + Bearer handler-уудыг хассан (2026-11: кодоос ч устгасан) | `NexusDesktop.Infrastructure/DependencyInjection.cs` |
| `BaseUrl` → web origin (`https://eidmongolia.mn`, dev `http://localhost:3000`) | `appsettings.json`, `appsettings.Development.json` |
| SPKI pin утгуудыг цэвэрлэсэн, RP client тохиргоог хассан | `appsettings*.json` |

## Endpoint map — үлдсэн rewire

`web/src/app/api/*` (Next.js) нь desktop-д зориулсан нийтийн гэрээ. Гэрээ:

| Route | Method | Body / Query | Хариу |
|---|---|---|---|
| `/api/start` | POST | — | `{sessionId, qr, deviceLinkBase, vc, pollToken}` |
| `/api/login-notify` | POST | `{register, callbackUrl?}` | `{sessionId, vc, pollToken}` |
| `/api/status` | GET | `?sessionId=&pollToken=` | `{status, name?, idNumber?, …}` |
| `/api/sign-pdf-start` | POST | `{etsi, digestB64, fileName, callbackUrl}` | `{sessionId, vc, pollToken}` |
| `/api/sign-pdf-download` | GET | `?…` | PDF |
| `/api/health` | GET | — | `{status}` |
| `/api/dashboard` | POST | `{sessionId, pollToken}` | person summary (cert/activity/device/rep тоолол + нэр) |
| `/api/certificates` | POST | `{sessionId, pollToken}` | `{personEtsi, counts, certificates[]}` |
| `/api/devices` | POST | `{sessionId, pollToken}` | `{devices[], activeCount, total}` |
| `/api/activity` | POST | `{sessionId, pollToken, limit?}` | `{counts, sessions[], total}` (RP-scoped) |
| `/api/representations` | POST | `{personId}` | `{representations[]}` (төлөөлж чадах ACTIVE org) |

> ⚠️ **BREAKING (session-bound хамгаалалт, 2026-07):** `dashboard`·`certificates`·
> `devices`·`activity` route-ууд `{personId}`-г БАТАЛГААГҮЙ хүлээж авдаггүй
> (аудит: broken access control — civil_id нь нууц биш тул хэн ч дурын хүний
> төхөөрөмж/гэрчилгээг татаж авах эрсдэлтэй байсан). Эдгээр нь login flow-оос гарсан
> **`sessionId` + `pollToken`**-ыг шаардаж, буцаах identity-г дуусаж баталгаажсан
> session-ий гэрчилгээнээс гаргана. (2026-11: эдгээр route-ыг дууддаг Windows
> service-үүд хуудсуудтайгаа хамт устсан — апп одоо зөвхөн «Nexus Work» `/work`.) `/api/representations` нь **өөрчлөгдөөгүй** (RP-ийн нээлттэй lookup,
> `loadSignOrgs` дахь оператор-бичсэн civil_id урсгалыг дэмжсээр).

`sessionId`+`pollToken` = login-notify/start хариунд ирсэн session credential.
`personId` (representations) = иргэний civil_id/etsi. Эдгээр нь Go RP-API-ийн
`/v3/person/summary`·`/certificates`·`/devices`·`/rp/activity`·
`/organization/representations`-руу first-party RP Bearer-ээр proxy хийнэ
(first-party RP оператор тул PKI_READ чөлөөтэй). Rate limit 60с-д 10.

**Гол ялгаа (impedance mismatch):**
- `sessionId` нь **string** (gerege нь `Guid`). Windows апп бүх interface,
  `WebSessionStore`, ViewModel даяар `Guid`-аар дамжуулдаг тул rewire нь зөвхөн
  URL солих биш — **төрлийн** өөрчлөлт (Guid → string).
- `/api/status` нь **`session_token`/`user_id` буцаадаггүй** — амжилттай нэвтрэхэд
  cert subject-оос **`name` + `idNumber`** шууд ирдэг. Иймд login-ийн дараах
  identity model (`WebSession{ Token, UserId, FullName }`, `/me`, `/dashboard`)
  нь bearer-д тулгуурлахаа болих ёстой.

### Service бүрийн rewire — төлөв

Статус: ✅ хийгдсэн · 🔁 stub (эх нь local-д алга). 2026-11-д самбар, гэрчилгээ,
байгууллага, хүүхэд, PDF гарын үсэг, health, cert enroll-ын service-үүд хуудсуудтайгаа
хамт устсан (вэбийн `/work`-д байгаа); доорх нь үлдсэн нь.

| Service (`NexusDesktop.Infrastructure/…`) | Төлөв | `/api/*` буулгалт |
|---|---|---|
| `Auth/CitizenAuthService.InitiateAsync` | ✅ | `POST /api/login-notify {register}` |
| `Auth/CitizenAuthService.InitiateQrAsync` | ✅ | `POST /api/start` (`qr`→`DeviceLinkUrl`, `vc`→`ControlCode`) |
| `Auth/CitizenAuthService.PollAsync` | ✅ | `GET /api/status?sessionId=&pollToken=` (`state`/`endResult`; complete→`name`/`idNumber`) |
| `Auth/CitizenAuthService.LogoutAsync` | ✅ | Сервер logout байхгүй → зөвхөн local session + identity cache цэвэрлэнэ |
| `Auth/UserProfileService.GetMeAsync` | ✅ | `/me` байхгүй → **`ISessionIdentityCache`**-аас (login-complete дэх `name`/`idNumber`) |
| `Auth/CitizenAuthService.InitiateTokenChallenge/VerifyToken` | 🔁 | USB-token web-login local-д алга → `ApiError.Internal("token_login_not_available_on_first_party_backend")` |

**Identity bridge (impedance mismatch-ийн шийдэл):** `/api/status` нь bearer/`user_id`
буцаадаггүй, complete үед `name`+`idNumber`-ийг **шууд** өгдөг. Иймд
`CitizenAuthService.PollAsync` нь энэ identity-г `ISessionIdentityCache`-д хадгалж,
session бүрд синтетик `SessionToken`(=sessionId)+`UserId`(GUID) үүсгэнэ;
`UserProfileService.GetMeAsync` нь cache-аас уншина. Ингэснээр login ViewModel-ийн
`Confirmed → GetMeAsync` урсгал **өөрчлөлтгүй** ажиллана.

🔁 stub нь local backend-д эквивалент endpoint байхгүй тул `ApiError.Internal(
"not_available_on_first_party_backend")` буцаана (crash биш) — UI цэвэрхэн унана.

## Build / verify

`/api/*` rewire + config/pipeline адаптаци **дууссан**. Windows CI
(`.github/workflows/windows-app.yml` — 2026-08-06-нд устгасан, GitLab-д Windows runner алга) нь solution-ыг бүрэн build
хийж (**ногоон**), MSIX багцалдаг. macOS дээр WinUI/MSIX build хийх боломжгүй тул
локал шалгалтыг Windows дээр:

```powershell
dotnet restore
dotnet build NexusDesktop.sln -c Debug
dotnet test tests/NexusDesktop.UnitTests
# packaging: tools/pack-msix.ps1
```
