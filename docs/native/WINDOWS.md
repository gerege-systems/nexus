# Windows апп

`native-apps/desktop/windows` — ширээний C# / WinUI 3 — «Nexus Work» (`/work`)
клиент **NexusDesktop**, macOS аппын ихэр. Кодоос уншиж бичсэн (2026-10-28) —
зорилго биш, одоогийн байдал. Нийтлэг зарчим, нэр, брэнд:
[Native клиентүүд](../../native-apps/README.md).

[Native клиентүүд](../../native-apps/README.md) · [Бүрхүүлийн гэрээ](../SHELL_CONTRACT.md) ·
[macOS апп](MACOS.md)

---

> **Гарал.** Апп нь RP эрхтэй, шууд backend руу (HMAC device secret + Bearer,
> `/web2app/v1`, `/rp/v1`) ярьдаг өөр клиентээс порт хийгдсэн. Аппын `README.md` 2026-11-12-нд
> одоогийн байдлаар дахин бичигдсэн; `BACKEND-INTEGRATION.md` нь шилжилтийн үеийн түүхэн
> тэмдэглэл (endpoint хүснэгт нь e-ID Mongolia-гийн вэб аппын `/api/start`,
> `/api/login-notify` — одоогийн код тэднийг дууддаггүй). Доорх нь кодоос.

## Стек

| | Утга | Хаана |
|---|---|---|
| Runtime | .NET 8, C# `latest`, `TreatWarningsAsErrors` | `Directory.Build.props` |
| UI | WinUI 3, Windows App SDK `2.0.1`, MVVM (CommunityToolkit.Mvvm `8.4.2`) | `Directory.Packages.props` |
| Host | `Microsoft.Extensions.Hosting` — DI, Configuration, Options | `Client/Hosting/AppHost.cs` |
| HTTP | `HttpClient` + `Http.Resilience`, `SocketsHttpHandler` (TLS 1.2 + 1.3, pinning-тэй; Windows 10-д TLS 1.3 дутмаг тул 1.2-г зөвшөөрч, түүнээс доошийг татгалзана; cookie унтраалттай) | `Infrastructure/DependencyInjection.cs` |
| Токен | `Pkcs11Interop 5.2.0` + Windows CNG | `Infrastructure/Tokens` |
| Лог | Serilog → Console, Debug, `%LOCALAPPDATA%/NexusGeregeDesktop/logs/client-.log` (14 хоног) | `appsettings.json` |
| TFM | Client `net8.0-windows10.0.26100.0` (min `10.0.17763.0`), Infrastructure/тест `net8.0-windows10.0.19041.0`, Domain/Application/Presentation `net8.0` | `*.csproj` |

Багцын хувилбаруудыг төвлөрсөн байдлаар `Directory.Packages.props` барина.

## Solution-ийн бүтэц

```
NexusDesktop.sln
src/
  NexusDesktop.Domain/          Entity, value object, Result/ApiError — гадаад хамааралгүй
  NexusDesktop.Application/     Abstractions (I*Service), Options, DI
  NexusDesktop.Infrastructure/  HTTP, Auth, Tokens, Security, Audit
  NexusDesktop.Presentation/    ViewModel, навигаци, Shell (WorkAreaPolicy, GeneratedShell)
  NexusDesktop.Client/          WinUI: App.xaml, MainWindow, Views/Pages, Styles, Strings
tests/
  NexusDesktop.UnitTests/       xUnit
tools/                                MSIX, гэрчилгээ, .appinstaller
```

Хамаарал: `Client → Presentation, Infrastructure, Application, Domain`;
`Presentation → Application, Domain`; `Infrastructure → Application, Domain`;
`Application → Domain`. `Presentation/Shell/GeneratedShell.cs` нь
`native-apps/shared/gen-shell.mjs`-ийн үүсгэсэн файл (гүүрийн скрипт, allowlist, pin) —
гараар засвал CI улаан болно.

## Дэлгэц ба навигаци

Апп хоёрхон дэлгэцтэй: нэвтрээгүй бол `LoginPage`, нэвтэрсэн бол `PlatformPage` (`/work`).
`NavigationService` эдгээр хоёр route-ыг (`Login`, `Platform`) л бүртгэнэ; `ShellViewModel`
session-ий төлөвөөр аль нэгийг сонгоно. Цонх нь вэбийн Work (macOS-тэй ижил): native rail,
толгой, төлөвийн мөр, тохиргооны хуудас байхгүй — хажуу цэс, ажлууд, хэрэглэгчийн цэс бүгд
вэбийнх.

Windows-ийн caption товч баруун дээд буланд тул macOS-ийн 38px drag strip хэрэггүй — цонх
нимгэн `TitleBar`-аа хадгална.

**Гаралт.** Ажлын муж өөрийн гарал дээрх `/login` дээр очвол (session дууссан; `/` биш)
апп өөрийн нэвтрэх дэлгэц рүү буцна. Вэбийн router pushState-ээр шилжих тул
`CoreWebView2.SourceChanged`/`HistoryChanged`-ээр харна (`NavigationStarting` үүнийг
харахгүй). `auth.reLogin`-тэй ижил зам; webview-ийн `session_token` cookie-г мөн устгана.

**Ажлын мужийн session.** Poll амжилттай болоход серверийн `Set-Cookie: session_token=…`
толгойг (`WebAuthSessionStatus.WorkAreaCookie` → `WebSession.WorkAreaCookie`) `PlatformPage`
webview-ийн cookie сан руу нэг удаа суулгана (`CookieManager.CreateCookie`; HttpOnly,
Secure, хугацаа, SameSite хэвээр) — macOS `WorkAreaSession.swift`-тэй ижил.

**Нэвтрэх дэлгэц** macOS-тэй ижил: зүүн талд мэндчилгээ ба e-ID товч, баруун талд бараан
брэнд самбар (820px-ээс өргөн цонхонд). Товч нь e-ID Mongolia-гийн нэвтрэх widget-ийг нээнэ —
вэбийн `frontend/public/eid-login.js`-ийн XAML хувилбар (macOS/iOS `EIDLoginWidget.swift`,
Android `EidLoginWidget.kt`-тэй ижил; харагдац, урсгалыг өөрчилбөл бүгдийг нь дагуулна):
QR + баталгаажуулах код + хугацааны мөр, хугацаа дуусвал «Шинэ QR»; доод хэсэгт регистрийн
дугаар ба зөвхөн Windows-д байдаг USB токен. Мөрүүд нь `Resources.resw`-ээс
`{services:Loc Key=…}`-ээр (`Services/Loc.cs`) — түлхүүрүүд `.Text` дагаваргүй тул `x:Uid` ажиллахгүй.

**Dev нэвтрэлт.** Start-ийн хариу `mock: true` бол (сервер mock e-ID горимд; прод хэзээ ч
биш) widget-ийн доод хэсэгт «Dev нэвтрэх» гарна: `POST /api/v1/auth/eid/mock-approve
{session_id}` — ажиллаж буй poll нэвтрэлтийг дуусгана.

`PlatformPage` нь WebView2 ажлын муж (ViewModel-гүй). `window.GeregeShell` скриптийг
эхний навигациас өмнө суулгахын тулд `Source`-ийг `EnsureCoreWebView2Async`-ийн дараа
тавина. Зөвхөн https эсвэл loopback http ачаална; `NavigationStarting`,
`FrameNavigationStarting`, `NewWindowRequested`-ээр allowlist (§8.5); хоёр дахь webview
хэзээ ч үүсэхгүй (§1a). Хэрэгжсэн method: `auth.reLogin`, `external.open`,
`menu.changed`, `device.identity`
(`{platform: "windows", form_factor: "desktop", app}`). `biometric.*`,
`auth.lock` зарлагдаагүй. `gerege-nexus://` протокол санаатайгаар бүртгэгдээгүй — ширээн дээр
зөвшөөрөгч нь өөр төхөөрөмж. Бүрэн хүснэгт: [SHELL_CONTRACT §9](../SHELL_CONTRACT.md).

## Backend интеграц — одоогийн байдал

Клиент **first-party**: RP secret, HMAC device secret, Bearer байхгүй. Backend-тэй ярих
цорын ганц service нь `CitizenAuthService` — `POST /api/v1/auth/eid/start`, `…/start-id`,
`…/poll`, `…/qr` (macOS-тэй ижил; `callbackUrl` хоосон, QR нь `device_link_url`,
`qr_refresh` үед секунд тутам) ба USB токены web-login. Бусад бүх зүйл (самбар, гэрчилгээ,
байгууллага, PDF гарын үсэг) вэбийн `/work`-д.

Poll-ын хариуд bearer, `user_id` ирдэггүй: `CitizenAuthService.PollAsync` нь identity-г
`ISessionIdentityCache`-д хадгалж синтетик session үүсгэнэ, `UserProfileService` тэндээс
уншина. Session нь DPAPI vault-ийн `web_session` түлхүүрт (`WebSessionStore`) — identity-ийн
хамт серверийн `Set-Cookie: session_token` толгой ч тэнд хадгалагдана (апп дахин эхлэхэд
webview-д дахин суулгахын тулд), тэгэхээр жинхэнэ session хоёр газарт байна: vault ба WebView2-ийн
профайл. Гарахад хоёулаа устаж, сервер дээрх session `POST /api/v1/auth/logout` (Bearer)-оор
дуусна. Windows-д эзний хаалга (Windows Hello) **байхгүй**; орлох нь сул зогсолтын гаралт
(доор). Дөрвөн клиентийн харьцуулалт: [native клиентүүд](../../native-apps/README.md), 2-р зарчим.

Түүх ба session-bound (`sessionId` + `pollToken`) хамгаалалтын шалтгаан:
[BACKEND-INTEGRATION.md](../../native-apps/desktop/windows/BACKEND-INTEGRATION.md).

## Тохиргоо

**Release build** зөвхөн `Client/appsettings.json`-ийг уншина (2026-11-12): орчны хувьсагч,
`appsettings.{ENV}.json`, user secrets аль нь ч биш, орчин нь үргэлж `Production`
(`Hosting/AppHost.cs`, `#if DEBUG`); `appsettings.Development.json` Release-ийн гаралтад
хуулагдахгүй (`Client.csproj`). Өмнө нь `DOTNET_ENVIRONMENT=Development` эсвэл
`EIDMNG_NexusDesktop__Backend__BaseUrl` тавьж аппыг эхлүүлсэн хэн ч гаргасан build-ийг өөр
сервер рүү зааж, pinning-ийг унтрааж чаддаг байв. Distribution өөрийн хаягийг барихаасаа өмнө
`appsettings.json`-д бичнэ.

**Debug build** хуучин дарааллаар: `appsettings.json` → `appsettings.{ENV}.json` → орчны
хувьсагч (угтвар `EIDMNG_`, хэсэг хоорондоо `__`). Орчин: `DOTNET_ENVIRONMENT`, эс бөгөөс
`EIDMNG_ENVIRONMENT`. Бүх утга `NexusDesktopOptions`-д DataAnnotations-оор шалгагдана.

```powershell
# Debug build л
$env:EIDMNG_NexusDesktop__Backend__BaseUrl = "http://localhost:3000"
```

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
|---|---|---|---|
| `Backend:BaseUrl` | `BackendOptions` | `https://nexus.gerege.net`; Development (Debug build л) `http://localhost:3000` | Заавал |
| `Backend:RequestTimeoutSeconds` | `BackendOptions` | `60` | 1–600 |
| `Backend:LongPollTimeoutMs` | `BackendOptions` | `25000` | 1000–60000 |
| `Backend:CertificateSpkiPins` | `SpkiPinValidator` | ISRG Root X2, X1, YE | `native-apps/shared/tls_pins.json`-тэй CI тулгана |
| `Security:RequireCertificatePinning` | `BuildPrimaryHandler` | `true`; Development (Debug build л) `false` | `true` атал pin жагсаалт хоосон бол бүх дуудлага татгалзагдана, логт бичигдэнэ (2026-11-12 хүртэл чимээгүй system trust руу шилждэг байв) |
| `Security:IdleTimeoutSeconds` | `IdleLockService` | `900` | Сул зогсолтод Login руу |
| `Localization:SupportedCultures` | `LocalizationOptions` | `appsettings.json` ба кодын анхдагч: 2 хэл (mn-MN, en-US) | `Strings/*/Resources.resw` 2 хэлтэй |
| `Tokens:Pkcs11ModulePath` | `TokenOptions` | — | Заасан бол зөвхөн энэ DLL |

## Аюулгүй байдал

- **TLS pinning** (`Security/Tls/SpkiPinValidator`): гинжний дурын гэрчилгээний SPKI
  SHA-256 таарвал болно — үндсийг pin хийдэг тул LE-ийн leaf/завсрын ротац апп унагахгүй.
  Буруу pin бүх backend дуудлагыг хаана. Эргүүлэх дараалал: [SHELL_CONTRACT §8a](../SHELL_CONTRACT.md).
- **Secret** (`Vault/DataProtectionSecretVault`): DPAPI (CurrentUser) шифрлэсэн JSON,
  `%LOCALAPPDATA%/NexusGeregeDesktop/secrets.bin`. WinRT `PasswordVault` unpackaged
  горимд найдваргүй тул орлуулсан. Өгөгдлийн хавтас ба DPAPI entropy
  (`NexusGeregeDesktop.SecretVault.v1`) хуучин нэрээрээ — солибол хадгалсан нэвтрэлт алдагдана.
- **Локал үйл явдлын файл** (`FileAuditLog`): `%LOCALAPPDATA%/NexusGeregeDesktop/audit/`,
  JSON-lines, өдөр бүр нэг файл (`audit-yyyyMMdd.log`). Гурван үйл явдал бичигдэнэ: апп эхэлсэн,
  сул зогсолтоор түгжигдсэн, эхлэхэд debugger байсан. Хэрэглэгчийн өөрийн профайл дахь энгийн
  файл — гарын үсэггүй, гинжлэгдээгүй, сервер рүү илгээгддэггүй тул өөрчлөгдсөнийг илрүүлэх
  боломжгүй, дангаараа нотолгоо биш. Хуучин файлыг юу ч устгадаггүй (өмнө «90 хоног» гэж
  бичсэн байсан нь кодод хэзээ ч байгаагүй).
- **Эхлэлийн тэмдэглэл** (`StartupProbe`, 2026-11-12 хүртэл `RaspService`): эхлэхэд exe-ийн
  SHA-256, хэмжээ, debugger төлөвийг дээрх файл ба логт бичнэ. Зөвхөн бүртгэнэ: аппыг
  зогсоохгүй, debugger-ийг хаахгүй, hash-ийг юутай ч тулгахгүй, эхэлсний дараа юу ч шалгахгүй —
  ажиллах үеийн хамгаалалт (RASP) биш.
- **Idle lock**: `GetLastInputInfo`-оор системийн сул зогсолтыг хэмжиж session-ийг цэвэрлэнэ.

## USB токен

### Токен provider-ууд

| Provider | Юу | Тэмдэглэл |
|---|---|---|
| `WindowsCngTokenProvider` | `CurrentUser\My` дахь смарт карт гэрчилгээ, CNG-ээр гарын үсэг | PIN-ийг Windows өөрөө асууна |
| `Pkcs11TokenProvider` | `Pkcs11ModuleCandidates`: OpenSC, HyperPKI `HyperPKICsp11_2003.dll`, Feitian `eps2003csp11(v2).dll` | Ачаалагдсан модуль тутамд нэг provider |

`Tokens:EnableWindowsCng`, `Tokens:EnablePkcs11` хоёулаа анхдагчаар `true`. Апп токеныг
зөвхөн нэвтрэхэд хэрэглэнэ (жагсаах, гэрчилгээ унших, гарын үсэг зурах); токен эхлүүлэх,
PIN солих, түлхүүр үүсгэх зэрэг удирдлага вендорын хэрэгслээр.

## Барих ба багцлах

```powershell
cd native-apps/desktop/windows
dotnet restore
dotnet build NexusDesktop.sln -c Debug /p:Platform=x64
dotnet test
```

Visual Studio 2022 17.10+ (*Windows application development*), startup төсөл
`NexusDesktop.Client`. macOS дээр WinUI/MSIX барих боломжгүй.

**Хоёр горим** (`Client.csproj`): `EidMsix=true` бол packaged MSIX, эс бөгөөс unpackaged
exe (`WindowsPackageType=None`, `dotnet run`). Trimming унтраалттай (WinUI + reflection DI).

**MSIX** (`tools/`, дэлгэрэнгүй [tools/README.md](../../native-apps/desktop/windows/tools/README.md)):

| Файл | Үүрэг |
|---|---|
| `dev-cert/New-DevCert.ps1` | Нэг удаа, админаар: self-signed гэрчилгээ, `LocalMachine\TrustedPeople`-д |
| `pack-msix.ps1` | `dotnet publish -p:EidMsix=true` → PFX-ийг `Cert:\CurrentUser\My`-д түр импортлоно → `signtool sign /fd SHA256 /sha1 <thumbprint> /tr …` → импортолсноо устгана → `artifacts/` |
| `NexusDesktop.appinstaller.template.xml` | Auto-update manifest-ийн загвар |
| `publish-appinstaller.ps1` | Загварыг `artifacts/NexusDesktop.appinstaller` болгоно |

PFX-ийн нууц үг процессын аргумент болохгүй (`signtool /p` хэрэглэхгүй): `-PfxPassword`
(SecureString), эс бөгөөс `CODESIGN_PFX_PASSWORD` орчны хувьсагч, эс бөгөөс асууна.
`signtool` олдохгүй бол `pack-msix.ps1` анхааруулаад **гарын үсэггүй** MSIX гаргана.
`Package.appxmanifest`: `Identity Name="mn.gerege.nexus.desktop"`,
`Publisher="CN=Gerege Systems LLC, O=Gerege Systems LLC, C=MN"`, `Version="0.1.0.0"`,
capability `runFullTrust` + `internetClient`. Прод гэрчилгээний subject DN нь `Publisher`-тэй
ЯГ таарах ёстой; PFX-ийг хэзээ ч commit хийхгүй (`.gitignore`). Auto-update нь
сервер дээрх хувилбар хатуу их үед л ажиллана.

**CI:** `.github/workflows/native-clients.yml`-ийн `windows` job `dotnet build` +
`dotnet test`-ийг нэг удаа гүйлгэнэ. 2026-11-12 хүртэл `Desktop`, `Kiosk` матрицтай байсан ч
`-p:FormFactor=…`-ийг ямар ч төсөл уншдаггүй тул хоёр мөр ижил build хийдэг байв — матриц,
property хоёулаа хасагдсан. `native-v*` tag дээр `native-release.yml` гарын үсэггүй
self-contained single-file `win-x64` exe гаргана — MSIX биш.

## Тест

`tests/NexusDesktop.UnitTests` — xUnit + FluentAssertions. CI-д
`dotnet test` 2026-09-05-нд нэмэгдсэн; түүнээс өмнө тестүүд компайл хийгддэг ч хэзээ ч
гүйгээгүй.

| Файл | Юу шалгадаг | Тест |
|---|---|---|
| `Shell/WorkAreaPolicyTests.cs` | Allowlist, popup, дэд frame, loopback http, гүүрийн origin ба мессеж, хуваалцсан pin багц | 11 |
| `Security/SpkiPinValidatorTests.cs` | Pin таарах/татгалзах | 5 |
