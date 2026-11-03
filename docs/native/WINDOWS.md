# Windows апп

`native-apps/desktop/windows` — ширээний C# / WinUI 3 — «Nexus Work» (`/work`)
клиент **NexusGeregeDesktop**, macOS аппын ихэр. Кодоос уншиж бичсэн (2026-10-28) —
зорилго биш, одоогийн байдал. Нийтлэг зарчим, нэр, брэнд:
[Native клиентүүд](../../native-apps/README.md).

[Native клиентүүд](../../native-apps/README.md) · [Бүрхүүлийн гэрээ](../SHELL_CONTRACT.md) ·
[macOS апп](MACOS.md) · [Gerege Token Kit](TOKEN_KIT.md)

---

> **Баримтууд хэсэгчлэн хуучирсан.** Апп нь RP эрхтэй, шууд backend руу (HMAC device
> secret + Bearer, `/web2app/v1`, `/rp/v1`) ярьдаг өөр клиентээс порт хийгдсэн.
> `README.md`-ийн «Backend connection», «Security defaults» хэсэг тэр загварыг, харин
> `BACKEND-INTEGRATION.md`-ийн endpoint хүснэгт e-ID Mongolia-гийн вэб аппын `/api/start`,
> `/api/login-notify` route-уудыг тайлбарладаг. Одоогийн код хоёулангаас нь өөр —
> доорх нь кодоос.

## Стек

| | Утга | Хаана |
|---|---|---|
| Runtime | .NET 8, C# `latest`, `TreatWarningsAsErrors` | `Directory.Build.props` |
| UI | WinUI 3, Windows App SDK `2.0.1`, MVVM (CommunityToolkit.Mvvm `8.4.2`) | `Directory.Packages.props` |
| Host | `Microsoft.Extensions.Hosting` — DI, Configuration, Options | `Client/Hosting/AppHost.cs` |
| HTTP | `HttpClient` + `Http.Resilience`, `SocketsHttpHandler` (TLS 1.3, cookie унтраалттай) | `Infrastructure/DependencyInjection.cs` |
| Токен | `Pkcs11Interop 5.2.0` + Windows CNG | `Infrastructure/Tokens` |
| Лог | Serilog → Console, Debug, `%LOCALAPPDATA%/NexusGeregeDesktop/logs/client-.log` (14 хоног) | `appsettings.json` |
| TFM | Client `net8.0-windows10.0.26100.0` (min `10.0.17763.0`), Infrastructure/тест `net8.0-windows10.0.19041.0`, Domain/Application/Presentation `net8.0` | `*.csproj` |

Багцын хувилбаруудыг төвлөрсөн байдлаар `Directory.Packages.props` барина.

## Solution-ийн бүтэц

```
NexusGeregeDesktop.sln
src/
  NexusGeregeDesktop.Domain/          Entity, value object, Result/ApiError — гадаад хамааралгүй
  NexusGeregeDesktop.Application/     Abstractions (I*Service), Options, DI
  NexusGeregeDesktop.Infrastructure/  HTTP, Auth, Tokens, Security, Audit, Health
  NexusGeregeDesktop.Presentation/    ViewModel, навигаци, Shell (WorkAreaPolicy, GeneratedShell)
  NexusGeregeDesktop.Client/          WinUI: App.xaml, MainWindow, Views/Pages, Styles, Strings
tests/
  NexusGeregeDesktop.UnitTests/       xUnit
tools/                                MSIX, гэрчилгээ, .appinstaller
```

Хамаарал: `Client → Presentation, Infrastructure, Application, Domain`;
`Presentation → Application, Domain`; `Infrastructure → Application, Domain`;
`Application → Domain`. `Presentation/Shell/GeneratedShell.cs` нь
`native-apps/shared/gen-shell.mjs`-ийн үүсгэсэн файл (гүүрийн скрипт, allowlist, pin) —
гараар засвал CI улаан болно. Үндсэн хавтасны `ShellLog.cs` аль ч төсөлд ороогүй.

## Дэлгэц ба навигаци

`NavigationService` 12 route бүртгэдэг (`Home`, `Verify`, `Sign`, `Login`, `Dashboard`,
`Organizations`, `Children`, `Certificates`, `Settings`, `Tokens`, `TokenDetail`,
`Platform`), гэвч цонх нь вэбийн Work (macOS-тэй ижил): native rail, толгой, төлөвийн мөр
байхгүй. Нэвтрээгүй бол `LoginPage`, нэвтэрсэн бол зөвхөн `PlatformPage` (`/work`). Хажуу
цэс, ажлууд, хэрэглэгчийн цэс бүгд вэбийнх. `Settings`-ийг ажлын муж
`shell.openPane settings`-ээр нээнэ; title bar-ын буцах товч `Platform` руу буцаана. Бусад
хуудсууд төсөлд үлдсэн ч хүрэх замгүй.

Windows-ийн caption товч баруун дээд буланд тул macOS-ийн 38px drag strip хэрэггүй — цонх
нимгэн `TitleBar`-аа хадгална.

**Гаралт.** Ажлын муж вэбийн нүүр (`/`) эсвэл `/login` дээр очвол (гарсан, session дууссан)
апп өөрийн нэвтрэх дэлгэц рүү буцна. Вэбийн router pushState-ээр шилжих тул
`CoreWebView2.SourceChanged`/`HistoryChanged`-ээр харна (`NavigationStarting` үүнийг
харахгүй). `auth.reLogin`-тэй ижил зам; webview-ийн `session_token` cookie-г мөн устгана.

**Ажлын мужийн session.** Poll амжилттай болоход серверийн `Set-Cookie: session_token=…`
толгойг (`WebAuthSessionStatus.WorkAreaCookie` → `WebSession.WorkAreaCookie`) `PlatformPage`
webview-ийн cookie сан руу нэг удаа суулгана (`CreateCookieWithSystemNetCookie`; HttpOnly,
Secure, хугацаа, SameSite хэвээр) — macOS `WorkAreaSession.swift`-тэй ижил.

**Dev нэвтрэлт (Debug л).** Нэвтрэх дэлгэцийн «Dev нэвтрэх · AA90010111»: `POST
/api/v1/auth/eid/start` → `…/mock-approve {session_id}` → `…/poll`. Сервер mock eID горимд
байх ёстой (бусад үед 404).

`PlatformPage` нь WebView2 ажлын муж (ViewModel-гүй). `window.GeregeShell` скриптийг
эхний навигациас өмнө суулгахын тулд `Source`-ийг `EnsureCoreWebView2Async`-ийн дараа
тавина. Зөвхөн https эсвэл loopback http ачаална; `NavigationStarting`,
`FrameNavigationStarting`, `NewWindowRequested`-ээр allowlist (§8.5); хоёр дахь webview
хэзээ ч үүсэхгүй (§1a). Хэрэгжсэн method: `auth.reLogin`, `external.open`,
`menu.changed`, `shell.openPane` (`settings`/`work`), `device.identity`
(`{platform: "windows", form_factor: "desktop", app}`). `biometric.*`, `auth.lock`
зарлагдаагүй. `gerege-nexus://` протокол санаатайгаар бүртгэгдээгүй — ширээн дээр
зөвшөөрөгч нь өөр төхөөрөмж. Бүрэн хүснэгт: [SHELL_CONTRACT §9](../SHELL_CONTRACT.md).

## Backend интеграц — одоогийн байдал

Клиент **first-party**: RP secret, HMAC device secret, Bearer байхгүй.
`HmacSigningHandler`, `BearerAuthHandler`, `DeviceIdentityProvider` код дотор үлдсэн ч
HTTP pipeline-д холбогдоогүй (лавлагаа).

| Service | Дуудлага | Төлөв |
|---|---|---|
| `CitizenAuthService` | `POST /api/v1/auth/eid/start`, `…/start-id`, `…/poll`, `…/qr` | Цөмийн нэвтрэлт; macOS-тэй ижил. `callbackUrl` хоосон, QR нь `device_link_url`, `qr_refresh` үед секунд тутам |
| `BackendApiClient.GetHealthAsync` | `GET /api/health` | `HealthMonitor` апп эхлэхэд асна |
| `RpAuthService` | `POST /api/sign-pdf-start`, `GET /api/status`, `POST /api/sign-pdf-download` | PDF гарын үсэг (`SignPage`, цэсэнд байхгүй) |
| `DashboardService`, `CitizenCertificateService`, `OrgService`, `GuardianService` | `/api/dashboard`, `/api/certificates`, `/api/representations`, `/api/children`, `/api/child/*` | Хуудсууд нь цэсээс гарсан |
| Token web-login, cert enroll, org-write | — | Stub: `ApiError.Internal("…not_available_on_first_party_backend")` |

Poll-ын хариуд bearer, `user_id` ирдэггүй: `CitizenAuthService.PollAsync` нь identity-г
`ISessionIdentityCache`-д хадгалж синтетик session үүсгэнэ, `UserProfileService` тэндээс
уншина. Session нь DPAPI vault-ийн `web_session` түлхүүрт (`WebSessionStore`).
macOS-оос ялгаатай нь `session_token` cookie-г WebView2 руу дамжуулах код олдсонгүй
(`SocketsHttpHandler.UseCookies = false`).

Түүх ба session-bound (`sessionId` + `pollToken`) хамгаалалтын шалтгаан:
[BACKEND-INTEGRATION.md](../../native-apps/desktop/windows/BACKEND-INTEGRATION.md).

## Тохиргоо

`Client/appsettings.json` → `appsettings.{ENV}.json` → орчны хувьсагч (угтвар `EIDMNG_`,
хэсэг хоорондоо `__`). Орчин: `DOTNET_ENVIRONMENT`, эс бөгөөс `EIDMNG_ENVIRONMENT`.
Бүх утга `NexusGeregeDesktopOptions`-д DataAnnotations-оор шалгагдана.

```powershell
$env:EIDMNG_NexusGeregeDesktop__Backend__BaseUrl = "http://localhost:3000"
```

`README.md`-ийн `EIDMNG__…` (давхар доогуур зураас) жишээ `AddEnvironmentVariables(prefix: "EIDMNG_")`-тэй таарахгүй.

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
|---|---|---|---|
| `Backend:BaseUrl` | `BackendOptions` | `https://nexus.gerege.net`; Development `http://localhost:3000` | Заавал |
| `Backend:RequestTimeoutSeconds` | `BackendOptions` | `60` | 1–600 |
| `Backend:LongPollTimeoutMs` | `BackendOptions` | `25000` | 1000–60000 |
| `Backend:CertificateSpkiPins` | `SpkiPinValidator` | ISRG Root X2, X1, YE | `native-apps/shared/tls_pins.json`-тэй CI тулгана |
| `Security:RequireCertificatePinning` | `BuildPrimaryHandler` | `true`; Development `false` | Pin байхгүй бол system trust |
| `Security:RequireWindowsHello` | `SensitiveActionGuard` | `true`; Development `false` | Гарын үсэг бүрийн өмнө |
| `Security:IdleTimeoutSeconds` | `IdleLockService` | `900` | Сул зогсолтод Login руу |
| `Security:ClipboardClearSeconds` | `ClipboardService` | `30` | Мэдрэмтгий хуулбарыг арчина |
| `Localization:SupportedCultures` | `LocalizationOptions` | `appsettings.json` ба кодын анхдагч: 2 хэл (mn-MN, en-US) | `Strings/*/Resources.resw` 2 хэлтэй |
| `Tokens:Pkcs11ModulePath` | `TokenOptions` | — | Заасан бол зөвхөн энэ DLL |

## Аюулгүй байдал

- **TLS pinning** (`Security/Tls/SpkiPinValidator`): гинжний дурын гэрчилгээний SPKI
  SHA-256 таарвал болно — үндсийг pin хийдэг тул LE-ийн leaf/завсрын ротац апп унагахгүй.
  Буруу pin бүх backend дуудлагыг хаана. Эргүүлэх дараалал: [SHELL_CONTRACT §8a](../SHELL_CONTRACT.md).
- **Windows Hello** (`SensitiveActionGuard`): PDF гарын үсгийн
  өмнө. Hello тохируулаагүй машин дээр үргэлжилнэ; Hello бий ч цуцалсан бол зогсоно.
  Хоёр тохиолдол audit-д бичигдэнэ.
- **Secret** (`Vault/DataProtectionSecretVault`): DPAPI (CurrentUser) шифрлэсэн JSON,
  `%LOCALAPPDATA%/NexusGeregeDesktop/secrets.bin`. WinRT `PasswordVault` unpackaged
  горимд найдваргүй тул орлуулсан.
- **Audit** (`FileAuditLog`): `%LOCALAPPDATA%/NexusGeregeDesktop/audit/`, JSON-lines,
  өдөр бүр, 90 хоног; гарын үсэггүй.
- **RASP** (`RaspService`): эхлэхэд exe-ийн SHA-256, хэмжээ, debugger төлөвийг audit-д
  бичнэ — зөвхөн бүртгэнэ, аппыг зогсоохгүй.
- **Idle lock**: `GetLastInputInfo`-оор системийн сул зогсолтыг хэмжиж session-ийг цэвэрлэнэ.

## USB токен

### Токен provider-ууд

| Provider | Юу | Тэмдэглэл |
|---|---|---|
| `WindowsCngTokenProvider` | `CurrentUser\My` дахь смарт карт гэрчилгээ, CNG-ээр гарын үсэг | PIN-ийг Windows өөрөө асууна |
| `Pkcs11TokenProvider` | `Pkcs11ModuleCandidates`: OpenSC, HyperPKI `HyperPKICsp11_2003.dll`, Feitian `eps2003csp11(v2).dll` | Ачаалагдсан модуль тутамд нэг provider |

`Tokens:EnableWindowsCng`, `Tokens:EnablePkcs11` хоёулаа анхдагчаар `true`.

## Барих ба багцлах

```powershell
cd native-apps/desktop/windows
dotnet restore
dotnet build NexusGeregeDesktop.sln -c Debug /p:Platform=x64
dotnet test
```

Visual Studio 2022 17.10+ (*Windows application development*), startup төсөл
`NexusGeregeDesktop.Client`. macOS дээр WinUI/MSIX барих боломжгүй.

**Хоёр горим** (`Client.csproj`): `EidMsix=true` бол packaged MSIX, эс бөгөөс unpackaged
exe (`WindowsPackageType=None`, `dotnet run`). Trimming унтраалттай (WinUI + reflection DI).

**MSIX** (`tools/`, дэлгэрэнгүй [tools/README.md](../../native-apps/desktop/windows/tools/README.md)):

| Файл | Үүрэг |
|---|---|
| `dev-cert/New-DevCert.ps1` | Нэг удаа, админаар: self-signed гэрчилгээ, `LocalMachine\TrustedPeople`-д |
| `pack-msix.ps1` | `dotnet publish -p:EidMsix=true` → `signtool sign /fd SHA256 /tr …` → `artifacts/` |
| `NexusGeregeDesktop.appinstaller.template.xml` | Auto-update manifest-ийн загвар |
| `publish-appinstaller.ps1` | Загварыг `artifacts/NexusGeregeDesktop.appinstaller` болгоно |

`signtool` олдохгүй бол `pack-msix.ps1` анхааруулаад **гарын үсэггүй** MSIX гаргана.
`Package.appxmanifest`: `Identity Name="mn.gerege.nexus.desktop"`,
`Publisher="CN=Gerege Systems LLC, O=Gerege Systems LLC, C=MN"`, `Version="0.1.0.0"`,
capability `runFullTrust` + `internetClient`. Прод гэрчилгээний subject DN нь `Publisher`-тэй
ЯГ таарах ёстой; PFX-ийг хэзээ ч commit хийхгүй (`.gitignore`). Auto-update нь
сервер дээрх хувилбар хатуу их үед л ажиллана.

**CI:** `.github/workflows/native-clients.yml`-ийн `windows` job `Desktop`, `Kiosk`
матрицаар `dotnet build` + `dotnet test` гүйлгэнэ (`-p:FormFactor=…` — одоогоор ямар ч
төсөл энэ property-г уншдаггүй). `native-v*` tag дээр `native-release.yml` гарын үсэггүй
self-contained single-file `win-x64` exe гаргана — MSIX биш.

## Тест

`tests/NexusGeregeDesktop.UnitTests` — xUnit + FluentAssertions + NSubstitute. CI-д
`dotnet test` 2026-09-05-нд нэмэгдсэн; түүнээс өмнө тестүүд компайл хийгддэг ч хэзээ ч
гүйгээгүй.

| Файл | Юу шалгадаг | Тест |
|---|---|---|
| `Shell/WorkAreaPolicyTests.cs` | Allowlist, popup, дэд frame, loopback http, гүүрийн origin ба мессеж, хуваалцсан pin багц | 11 |
| `Security/HmacSignerTests.cs` | HMAC canonical string (холбогдоогүй handler) | 6 |
| `Security/SpkiPinValidatorTests.cs` | Pin таарах/татгалзах | 5 |
| `Security/SensitiveActionGuardTests.cs` | Windows Hello бодлого | 4 |
| `Certificates/CitizenCertificateServiceTests.cs` | `/api/certificates`: session credential, хоосон огноо, session-гүй үед дуудахгүй, алдааны буулгалт | 4 |
| `UnitTest1.cs` | Smoke тест | 1 |
