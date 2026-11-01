# macOS апп

`native-apps/desktop/macos` — ширээний шугамын (`GeregeShell/desktop`) SwiftUI клиент
**NexusGeregeDesktop**. Кодоос уншиж бичсэн (2026-10-28) — зорилго биш, одоогийн байдал.
Гурван клиентийн нийтлэг зарчим, нэр, брэнд, route тохиргоо нь
[Native клиентүүд](../../native-apps/README.md)-д; энд зөвхөн macOS-д онцгой зүйл.

[Native клиентүүд](../../native-apps/README.md) · [Бүрхүүлийн гэрээ](../SHELL_CONTRACT.md) ·
[Windows апп](WINDOWS.md) · [Gerege Token Kit](TOKEN_KIT.md) · [GeregeShellKit](SHELL_KIT.md)

---

## Товчхон

| | Утга | Хаана |
|---|---|---|
| Bundle ID | `mn.gerege.nexus.desktop` | `project.yml` |
| Хувилбар | `1.0.9` (build `10`) | `project.yml` → `MARKETING_VERSION`, `CURRENT_PROJECT_VERSION` |
| Шаардлага | macOS 14+, Swift 5.10, Xcode 16+, `xcodegen` | `project.yml`, `build.sh` |
| Багцууд | `GeregeTokenKit` (`../gerege-token-kit`), `GeregeShellKit` (`../../shared/GeregeShellKit`), Sparkle `from: 2.6.0`, `SecurityInterface.framework` | `project.yml` |
| URL scheme | `gerege-nexus` | `Info.plist` → `CFBundleURLTypes` |

Апп нь **нимгэн бүрхүүл**: native нэвтрэлт → ажлын муж (webview). `CLAUDE.md`-ийн дүрэм:
шинэ native хуудас бүү нэм — вэб дээр хий, гүүрт чадвар хэрэгтэй бол
`window.GeregeShell` method нэм. 2026-10-15-нд native ID, лог, байгууллага, хүүхэд,
гарын үсэг, Токенууд зэрэг хуудсууд хасагдаж ажлын мужид шилжсэн.

## Бүтэц ба iOS-тэй хуваалцдаг давхаргууд

```
App/             GeregeApp (Sparkle, MenuBarExtra), AppDelegate, AppState, ContentView
Core/Network/    AppConfig, Endpoints, APIClient (actor), WorkAreaSession
Core/Keychain/   KeychainManager
Core/Token/      TokenManager — USB токен (GeregeTokenKit)
Infrastructure/  Security/Pinning, Security/Integrity, System (login item)
Presentation/    Localization (L10nCatalog — үүсгэгддэг, LocalizationService)
Features/        Login, Main (ShellView, DashboardPage), Platform, Settings, MenuBar
Design/          Colors, Typography, Styles
```

iOS target (`native-apps/mobile/ios/project.yml`) эдгээрийг хуулахгүй, **эх файлаар нь**
компайл хийнэ — endpoint, орчуулга, өнгө хоёр апп дээр салбарлах боломжгүй:

| Хуваалцдаг (iOS-д орно) | Зөвхөн macOS |
|---|---|
| `App/AppState.swift` | `Core/Token` (PKCS#11/APDU) |
| `Core/Network/*`, `Core/Keychain/*` | `Features/MenuBar`, Sparkle, login item |
| `Design/*`, `Presentation/*` | `Infrastructure/Security/Integrity/SecurityGuard.swift` |
| `Infrastructure/Security/Pinning/*` | |
| `Infrastructure/Security/Integrity/Obfuscated.swift` (pin-үүд) | |

Хуваалцсан файл доторх платформын ялгааг `#if os(macOS)` / `#if os(iOS)` барина
(жишээ нь `AppState.logout()` iOS дээр хадгалсан хуудсуудыг цэвэрлэнэ). Тиймээс CI-ийн `macos` job ширээний build-ийн дараа iOS-ийг ч
барина — ширээний нэг файл эвдэрвэл утас ч улаан болно.

## Дэлгэцүүд

Нэг цонх (`WindowGroup(id: "main")`, анхдагч 1450×800, хамгийн бага 560×520) дотор
`AppScreen` хоёр төлөвтэй: `.login` (`LoginView`) ба `.shell` (`ShellView`).

| Дэлгэц | Файл | Юу харуулдаг |
|---|---|---|
| Нэвтрэх | `Features/Login/LoginView.swift` | Зүүн брэнд самбар + баруун карт; «РД» ба «QR» таб |
| Самбар | `Features/Main/DashboardPage.swift` | Зөвхөн Keychain snapshot (нэр, РД, иргэний дугаар, түвшин) — сүлжээгүй |
| Платформ | `Features/Platform/PlatformView.swift` | `WKWebView` ажлын муж, `AppConfig.baseURL` дээр |
| Тохиргоо (sheet) | `Features/Settings/SettingsSheetView.swift` | Загвар, хэл, эхлүүлэлт, серверийн хаяг, тухай |
| Тохиргоо (систем) | `Features/Settings/SettingsView.swift` | Эхлүүлэлт, Touch ID gate, сервер |
| Menu bar | `Features/MenuBar/MenuBarContent.swift` | Цонх нээх, гарах, login item, menu-bar горим, гарах |
| Шинэчлэлтийн түүх | `Features/Settings/WhatsNewView.swift` | Шинэ хувилбарын эхний нээлтэд |

`ShellView`: зүүн цэс (220pt) — «Самбар» ба «Платформ», толгой (52pt), ёроолд
`AppStatusFooter` (хувилбар, шинэчлэлт, аль сервертэй ярьж байгаа). Webview нь самбар
нээлттэй үед ч модноос хасагдахгүй — хүний байсан хуудас, маягт хэвээр
([SHELL_CONTRACT §1a](../SHELL_CONTRACT.md)). WebKit-ийн контент процесс үхвэл дараалан
3 удаа хүртэл дахин ачаална; амжилттай ачаалалт тоолуурыг тэглэнэ.

Menu bar горим (`ui.backgroundMode`) асаалттай бол апп `.accessory` policy-оор Dock-гүй
эхэлж цонхоо хаана; `MenuBarExtra` процессыг амьд барина. Login item нь
`SMAppService.mainApp` (`Infrastructure/System/SystemIntegration.swift`).

### Гүүр

`PlatformView.swift`-ийн `ShellBridge` нь `window.GeregeShell`-ийн native тал. Скрипт,
allowlist, мессеж задлагч нь `GeregeShellKit`-ээс; зарласан жагсаалт нь
`ShellManifest.macOS` ба switch-тэй ЯГ таарах ёстой. Хэрэгжүүлсэн method-ууд:
`auth.reLogin`, `auth.lock`, `biometric.authenticate` (`LAContext`,
`.deviceOwnerAuthentication`), `external.open`, `print.system`, `menu.changed`,
`shell.openPane` (`settings` → sheet нээнэ, `work` → хаана), `device.identity`
(`{platform: "macos", form_factor: "desktop", app}`). Зөвхөн гол frame ба өөрийн origin
хүлээн авна (§8.1–8.2). Бүрэн хүснэгт: [SHELL_CONTRACT §9](../SHELL_CONTRACT.md).

## Нэвтрэлт — QR ба РД push

Цөмийн `/api/v1/auth/eid/*` (`Core/Network/Endpoints.swift`). Вэбийн `EIDLogin`-тэй НЭГ
route, нэг RP. Хуучин `/api/start`, `/api/login-notify` нь e-ID Mongolia-гийн өөрийн вэб
аппын route байсан тул иргэн утсан дээрээ өөр RP-ийн нэр уншдаг байв —
`README.md` дахь хүснэгт тэр үеийнх.

| Алхам | Дуудлага | Тайлбар |
|---|---|---|
| QR эхлэх | `POST /api/v1/auth/eid/start` `{callbackUrl}` | `{session_id, device_link_url, verification_code, flow_token, qr_refresh}` |
| QR кадр | `POST /api/v1/auth/eid/qr` `{session_id, flow_token}` | `qr_refresh` үед секунд тутам; алдаа/404 бол байгаа кодоо үлдээнэ |
| РД push | `POST /api/v1/auth/eid/start-id` `{national_id, callbackUrl}` | Баталгаажуулах кодыг харуулна |
| Poll | `POST /api/v1/auth/eid/poll` `{session_id, flow_token}` | Сервер 25с барина; COMPLETE/RUNNING/EXPIRED/REFUSED |

- `callbackUrl` ширээн дээр **хоосон** (`AppConfig.appToAppCallback`): зөвшөөрөгч нь
  хөрш утас тул буцах хаяг өгвөл eID апп тэр утсан дээр байхгүй аппыг нээхийг оролдоно.
- `flow_token` нь QR-д ил `session_id`-г дангаар нь нэвтрэлт дуусгах эрхгүй болгоно.
- Poll хүсэлт бүр 60с timeout, нийт 300с; сүлжээ түр тасарвал уналгүй дахин оролдоно
  (`APIClient.waitForPlatformAuth`). Дэлгэцийн тоолуур 300с.
- COMPLETE ба `verified_status != false` үед нэр нь `identity`-гээс **монголоор**
  («Эцгийн нэр Нэр»), түвшин тогтмол `ADVANCED`, `documentNumber` = `certificate_serial`.
- `gerege-nexus://auth` холбоосыг `AppDelegate.application(_:open:)` барина (SwiftUI
  `onOpenURL` биш — хоёр дахь цонх нээдэг). Холбоос зөвхөн «одоо шалга» дохио; үр дүн
  poll-оос ирнэ.

**Ажлын мужид session дамжуулах.** `APIClient` cookie хүлээж авдаггүй
(`httpCookieAcceptPolicy = .never`). Харин poll-ын хариуны `Set-Cookie: session_token`-г
`WorkAreaSession.capture` нь `HTTPCookie`-оор задалж (HttpOnly, Secure, SameSite хэвээр)
`WKWebsiteDataStore`-д суулгана — ширээний шугамд вэбийн `/login` хаалттай тул ажлын
муж өөрөө нэвтэрч чадахгүй. Гарахад тэр cookie-г устгана.

## Keychain snapshot

`Core/Keychain/KeychainManager.swift`: service `mn.gerege.nexus.desktop`,
`kSecAttrAccessibleWhenUnlockedThisDeviceOnly` (Keychain sync-ээр өөр машин руу явахгүй).
Нэвтрэлтийн үр дүн `StoredIdentity` JSON болж `.identity` түлхүүрт хадгалагдана:
`documentNumber`, `fullName`, `civilID`, `nationalID`, `certificateLevel`, `loginAt`.

Апп нээгдэхэд `restoreSessionFromKeychain()` snapshot-ийг уншиж, `auth.biometricGateEnabled`
(анхдагч `true`) асаалттай, биометр тохируулсан бол Touch ID асууна; биометргүй машин
дээр шууд нэвтрүүлнэ. Гарахад Keychain, webview-ийн session cookie, хуучин
`activity.sessions` бүгд цэвэрлэгдэнэ. DEBUG build дээр `EID_DEBUG_SHELL` орчны
хувьсагч нэвтрэлтгүйгээр бүрхүүлийг нээнэ; Release-д тэр код байхгүй.

## Тохиргоо

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
|---|---|---|---|
| `API_BASE_URL_OVERRIDE` (UserDefaults) | `AppConfig.baseURL` | — | Тохиргоо → Сервер; эхэлж ялна |
| `API_BASE_URL` (env) | `AppConfig.baseURL` | — | Локал: `http://localhost:3000` |
| `BrandHost` (Info.plist) | `AppConfig.baseURL` | `nexus.gerege.net` | DEBUG ба Release ижил `https://…` |
| `BRAND_NAME` (env) → `BrandName` | `AppConfig.brandName` | `Nexus Template` | Menu bar, локал шошго |
| `security.tlsPinning` | `PinnedSessionDelegate` | унтраалттай | SPKI pinning opt-in (доор) |
| `auth.biometricGateEnabled` | `AppState.passBiometricGate` | `true` | Сэргээхэд Touch ID |
| `ui.backgroundMode` | `AppDelegate`, `AppActivation` | `false` | Menu bar горим |

Локал туршилт: `backend` + `frontend` (`:3000`) асаагаад клиентийг Тохиргоо → Сервер
эсвэл `API_BASE_URL`-аар тийш заана — анхдагчаар прод руу заадаг.

## Аюулгүй байдлын хатуужилт

Дэлгэрэнгүй: [SECURITY-HARDENING.md](../../native-apps/desktop/macos/SECURITY-HARDENING.md).
Зарчим: клиент талын хатуужилт халдагчийн зардлыг л өсгөнө, эцсийн шалгалт сервер дээр.

| | Юу | Төлөв |
|---|---|---|
| SEC-1 | SPKI pinning (`SPKIHash`, `PinnedSessionDelegate`): гинжний дурын cert таарвал болно; LE E7/E8 + ISRG X1/X2 | DEBUG-д bypass, Release-д `security.tlsPinning` асаасан үед л. Зөвхөн `URLSession`; `WKWebView` системийн trust-аар |
| SEC-2 | `SecurityGuard`: `PT_DENY_ATTACH`, `P_TRACED`, DYLD injection, өөрийн гарын үсэг (team `CQTHTD6YJQ`) | Release-д л; илэрвэл session устгаад гарна. Бинарь гарын үсэггүй тул гарын үсгийн шалгалт өнөөдөр утгагүй |
| SEC-3 | root, SIP (best-effort), XOR-оор далдалсан pin/мөр (`Obfuscated.swift`); `enforce()` launch (`GeregeApp.init`) ба `ShellView.onAppear`-д | Release-д л |
| Runtime | Hardened Runtime асаалттай; `cs.disable-library-validation` — FEITIAN `libcastle`-г dlopen хийхэд | `NexusGeregeDesktop.entitlements` |
| Entitlement | `network.client`, `smartcard`; App Sandbox байхгүй | |

Release build: `-Owholemodule`, symbol strip, `-disable-reflection-names` (`project.yml`).

## Шинэчлэлт (Sparkle)

`SUFeedURL = https://nexus.gerege.net/appcast.xml`, гэвч `SUEnableAutomaticChecks: false`:
тэр хаяг өнөөдөр appcast биш вэбийн 404 HTML буцаадаг тул Sparkle фоноор унадаг байв.
«Шинэчлэлт шалгах...» цэс гараар ажиллана. `SUPublicEDKey` нь эх төслийн түлхүүр —
өөрийн feed нийтлэхээс өмнө солих ёстой; хүртэл нь гарын үсэггүй шинэчлэлт татгалзагдана.
`scripts/gen_appcast.sh` нь DMG-ээс appcast үүсгэдэг ч хаяг нь хуучин `e-id.mn` хэвээр.

## Барих

```bash
cd native-apps/desktop/macos
./build.sh                         # xcodegen generate + xcodebuild, CODE_SIGNING_ALLOWED=NO
CONFIGURATION=Release ./build.sh
```

`.xcodeproj` нь артефакт (`.gitignore`) — `project.yml`-ийг засна. `-scheme` (`-target` биш)
нь local SPM resolve-д хэрэгтэй. CI: `.github/workflows/native-clients.yml`-ийн `macos`
job; `native-v*` tag дээр `native-release.yml` гарын үсэггүй `.app`-г
`macos-arm64-unsigned` артефакт болгоно. `ExportOptions.plist` (`developer-id`, team
`CQTHTD6YJQ`) ба `scripts/obfuscate_build.sh` (класс нэрийг богиносгож Developer ID-гаар
archive хийдэг) бий ч сүүлийнх нь хуучин `Gerege.xcodeproj`/`Gerege` scheme-ийг заадаг.

Локализаци: 7 хэл (`mn`, `en`, `ru`, `zh`, `fr`, `es`, `ar`; араб дээр RTL).
`L10nCatalog.swift`-ийг гараар бүү зас — `python3 scripts/gen_l10n.py` нь Windows-ийн
`Resources.resw`-ээс үүсгэж түлхүүрийн нийцлийг барина.

## Тест

Аппын өөрийн XCTest target `project.yml`-д **байхгүй**; шалтгааныг
`scripts/check-native-tests.mjs` бичүүлдэг: тестлэгдэх логик багцуудад байна.

| Юу | Хаана | Ажиллуулах |
|---|---|---|
| Allowlist, гүүрийн мессеж, `gerege-nexus://auth` parser | `native-apps/shared/GeregeShellKit` | `swift test` (CI) |
| APDU, CSR, PSO HASH, PKCS#11 lifetime | `gerege-token-kit` | `swift test` (CI) |

Дараагийн тест нэр дэвшигч нь `SPKIHash` (Windows-д `SpkiPinValidatorTests` бий).
