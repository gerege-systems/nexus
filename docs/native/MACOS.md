# macOS апп

`native-apps/desktop/macos` — ширээний SwiftUI клиент — «Nexus Work» (`/work`)
**NexusDesktop**. Кодоос уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн байдал.
Дөрвөн клиентийн нийтлэг зарчим, нэр, брэнд, route тохиргоо нь
[Native клиентүүд](../../native-apps/README.md)-д; энд зөвхөн macOS-д онцгой зүйл.

[Native клиентүүд](../../native-apps/README.md) · [Бүрхүүлийн гэрээ](../SHELL_CONTRACT.md) ·
[Windows апп](WINDOWS.md) · [GeregeShellKit](SHELL_KIT.md)

---

## Товчхон

| | Утга | Хаана |
|---|---|---|
| Bundle ID | `mn.gerege.nexus.desktop` | `project.yml` |
| Нэр / файл | «Nexus Work» / `Nexus Work.app` (target, scheme нь `NexusDesktop`) | `PRODUCT_NAME`, `CFBundleDisplayName` |
| Хувилбар | `1.1.0` (build `13`) | `project.yml` → `MARKETING_VERSION`, `CURRENT_PROJECT_VERSION` — ганц эх; `Info.plist` хоёуланг `$(…)`-ээр авна (2026-11-12 хүртэл plist өөрийн тоотой, build 11 ба 13 гэж зөрсөн байв) |
| Шаардлага | macOS 14+, Swift 5.10, Xcode 16+, `xcodegen` | `project.yml`, `build.sh` |
| Багцууд | `GeregeShellKit` (`../../shared/GeregeShellKit`) | `project.yml` |

Апп нь **нимгэн бүрхүүл**: native нэвтрэлт → ажлын муж (webview). `CLAUDE.md`-ийн дүрэм:
шинэ native хуудас бүү нэм — вэб дээр хий, гүүрт чадвар хэрэгтэй бол
`window.GeregeShell` method нэм. 2026-10-15-нд native ID, лог, байгууллага, хүүхэд,
гарын үсэг, Токенууд зэрэг хуудсууд хасагдаж ажлын мужид шилжсэн.

## Бүтэц ба iOS-тэй хуваалцдаг давхаргууд

```
App/             GeregeApp (MenuBarExtra), AppDelegate, AppState, ContentView
Core/Network/    AppConfig, Endpoints, APIClient (actor), WorkAreaSession
Core/Keychain/   KeychainManager
Infrastructure/  Security/Pinning, Security/Integrity, System (login item)
Presentation/    Localization (LocalizationService)
Features/        Login (LoginView, EIDLoginWidget, PasswordLoginSheet), Main (ShellView),
                 Platform, Settings, MenuBar
Design/          Colors, Typography
```

iOS target (`native-apps/mobile/ios/project.yml`) эдгээрийг хуулахгүй, **эх файлаар нь**
компайл хийнэ — endpoint, орчуулга, өнгө хоёр апп дээр салбарлах боломжгүй:

| Хуваалцдаг (iOS-д орно) | Зөвхөн macOS |
|---|---|
| `App/AppState.swift` | `Features/MenuBar`, login item |
| `Core/Network/*`, `Core/Keychain/*` | |
| `Design/*`, `Presentation/*` | `Infrastructure/Security/Integrity/SecurityGuard.swift` |
| `Infrastructure/Security/Pinning/*` | |
| `Features/Login/EIDLoginWidget.swift`, `PasswordLoginSheet.swift` | `LoginView`, `Features/Main`, `Features/Platform`, `Features/Settings` |
| `Infrastructure/Security/Integrity/Obfuscated.swift` (pin-үүд) | |

Хуваалцсан файл доторх платформын ялгааг `#if os(macOS)` / `#if os(iOS)` барина
(жишээ нь `AppState.logout()` iOS дээр хадгалсан хуудсуудыг цэвэрлэнэ). Тиймээс CI-ийн `macos` job ширээний build-ийн дараа iOS-ийг ч
барина — ширээний нэг файл эвдэрвэл утас ч улаан болно.

## Дэлгэцүүд

Нэг цонх (`WindowGroup(id: "main")`, анхдагч 1450×800, хамгийн бага 560×520) дотор
`AppScreen` хоёр төлөвтэй: `.login` (`LoginView`) ба `.shell` (`ShellView`).

| Дэлгэц | Файл | Юу харуулдаг |
|---|---|---|
| Нэвтрэх | `Features/Login/LoginView.swift` | Зүүн цагаан тал (мэндчилгээ, 3 алхам, «e-ID-аар нэвтрэх» → e-ID widget, «И-мэйлээр нэвтрэх» → `PasswordLoginSheet`), баруун бараан брэнд самбар (цонх 820pt-ээс өргөн үед) |
| Ажлын муж | `Features/Platform/PlatformView.swift` | `WKWebView` ажлын муж, `AppConfig.baseURL` дээр |
| Таб мөр | `Features/Main/ShellView.swift` (`ShellTopBar`) | Хулгана цонхны дээд ирмэгт хүрэхэд буух тунгалаг мөр (ард нь дэлгэц харагдана): «Work» ба «Тохиргоо»; хоёр таб дээр ижил буугаад нуугдана |
| Тохиргоо (⌘,) | `Features/Settings/SettingsScreen.swift` | Цонх доторх том дэлгэц, зүүн цэстэй: Бүртгэл (+ гарах), Аюулгүй байдал («Нээхэд Touch ID асуух»), Эхлүүлэлт, Хэл, Тухай. Webview ард нь амьд |
| Menu bar | `Features/MenuBar/MenuBarContent.swift` | Цонх нээх, гарах (нэвтэрсэн бол), login item, menu-bar горим, «Тохиргоо…», аппыг хаах |

`ShellView`: ажлын муж цонхыг дүүргэнэ — native хажуу цэс, толгой, төлөвийн мөр байхгүй
(native самбар 2026-10-15-нд хасагдсан; цэс, ажлууд бүгд вэбийнх). Дээд ирмэгийн 38pt
зурвас нь цонхыг чирэх бариул. Webview нь Тохиргоо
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
`.deviceOwnerAuthentication`), `external.open`, `menu.changed`,
`device.identity`
(`{platform: "macos", form_factor: "desktop", app}`), `fs.saveAs` (`NSSavePanel`, ≤ 15 MB;
цонхыг хаавал `Cancelled`). Зөвхөн гол frame ба өөрийн origin
хүлээн авна (§8.1–8.2). Бүрэн хүснэгт: [SHELL_CONTRACT §9](../SHELL_CONTRACT.md).
`print.system` зарлагдаагүй (2026-11-12): WKWebView дотор `window.print()` юу ч хийдэггүй,
sandbox-д хэвлэх entitlement алга — өмнө нь гүүр юу ч хэвлээгүй атлаа амжилттай гэж хариулдаг байв.

Файл татах, оруулах хоёр энд native талаар явна: WKWebView `blob:` холбоосын
шилжилтийг хаядаг тул вэбийн `saveBlob` `fs.saveAs`-ийг дуудна, `<input type="file">`
нь `WKUIDelegate`-ийн `runOpenPanelWith` → `NSOpenPanel` (гол frame-д өөрийн origin
байх үед л, §8.9). Хоёр цонх хоёулаа sandbox-ийн
`files.user-selected.read-write` эрхээр ажиллана.

## Нэвтрэлт — QR ба РД push

Цөмийн `/api/v1/auth/eid/*` (`Core/Network/Endpoints.swift`). Вэбийн `EIDLogin`-тэй НЭГ
route, нэг RP. Хуучин `/api/start`, `/api/login-notify` нь e-ID Mongolia-гийн өөрийн вэб
аппын route байсан тул иргэн утсан дээрээ өөр RP-ийн нэр уншдаг байв.

| Алхам | Дуудлага | Тайлбар |
|---|---|---|
| QR эхлэх | `POST /api/v1/auth/eid/start` `{callbackUrl}` | `{session_id, device_link_url, verification_code, flow_token, qr_refresh, expires_at, mock}` |
| QR кадр | `POST /api/v1/auth/eid/qr` `{session_id, flow_token}` | `qr_refresh` үед секунд тутам; алдаа/404 бол байгаа кодоо үлдээнэ |
| РД push | `POST /api/v1/auth/eid/start-id` `{national_id, callbackUrl}` | Баталгаажуулах кодыг харуулна |
| Poll | `POST /api/v1/auth/eid/poll` `{session_id, flow_token}` | Сервер 25с барина; COMPLETE/RUNNING/EXPIRED/REFUSED |
| Dev нэвтрэх | `POST /api/v1/auth/eid/mock-approve` `{session_id}` | Start-ийн хариу `mock: true` үед л товч гарна (Release-д ч — сервер шийднэ; прод mock rail дээр хэзээ ч биш) |
| И-мэйлээр | `POST /api/v1/auth/login` `{email, password}` | Нууц үгтэй бүртгэл (App Store-ийн шалгагчийн бүртгэл). `auth.username_login` унтраалттай бол 403. Session нь бусадтай адил `Set-Cookie`-гээр |

- `callbackUrl` ширээн дээр **хоосон** (`AppConfig.appToAppCallback`): зөвшөөрөгч нь
  хөрш утас тул буцах хаяг өгвөл e-ID апп тэр утсан дээр байхгүй аппыг нээхийг оролдоно.
- `flow_token` нь QR-д ил `session_id`-г дангаар нь нэвтрэлт дуусгах эрхгүй болгоно.
- Poll хүсэлт бүр 60с timeout, нийт 300с; сүлжээ түр тасарвал уналгүй дахин оролдоно
  (`APIClient.waitForPlatformAuth`). Дэлгэцийн тоолуур start-ийн `expires_at` хүртэл
  (ирээгүй бол 180с); дуусвал QR горимд «шинэ QR» санал болгоно.
- COMPLETE ба `verified_status != false` үед нэр нь `identity`-гээс **монголоор**
  («Эцгийн нэр Нэр»).
- macOS URL scheme бүртгэдэггүй (`Info.plist`-д `CFBundleURLTypes` алга): буцах хаяг
  хоосон тул e-ID апп буцааж нээх юмгүй, үр дүн зөвхөн poll-оос ирнэ.

**Ажлын мужид session дамжуулах.** `APIClient` cookie хүлээж авдаггүй
(`httpCookieAcceptPolicy = .never`). Харин poll-ын хариуны `Set-Cookie: session_token`-г
`WorkAreaSession.capture` нь `HTTPCookie`-оор задалж (HttpOnly, Secure, SameSite хэвээр)
`WKWebsiteDataStore`-д суулгана — ширээний шугамд вэбийн `/login` хаалттай тул ажлын
муж өөрөө нэвтэрч чадахгүй. Гарахад тэр cookie-г устгана.

## Keychain snapshot

`Core/Keychain/KeychainManager.swift`: service `mn.gerege.nexus.desktop`,
`kSecAttrAccessibleWhenUnlockedThisDeviceOnly` (Keychain sync-ээр өөр машин руу явахгүй).
Нэвтрэлтийн үр дүн `StoredIdentity` JSON болж `.identity` түлхүүрт хадгалагдана:
`fullName`, `civilID`, `nationalID` — өөр талбар байхгүй (`App/AppState.swift`). И-мэйлээр
нэвтэрсэн бол `fullName` нь хариуны `user.name` (эсвэл имэйл), бусад хоёр хоосон. Session
энд биш: `session_token` cookie webview-ийн санд (дээрх «Ажлын мужид session дамжуулах»).

Апп нээгдэхэд `restoreSessionFromKeychain()` snapshot-ийг уншиж, `auth.biometricGateEnabled`
(анхдагч `true`) асаалттай бол Touch ID, эсвэл Mac-ийн нууц үг асууна
(`.deviceOwnerAuthentication`). Түгжээгүйгээр нэвтрүүлэх цорын ганц тохиолдол нь нууц үг
огт тохируулаагүй төхөөрөмж (`passcodeNotSet`); lockout, цуцлалт бүгд түгжээтэй үлдэнэ.
Цонх дахин нээгдэхэд зөвхөн нэвтрэх дэлгэц дээр байвал асууна. Гарахад сервер дээрх
session-ийг `POST /api/v1/auth/logout` (Bearer)-оор дуусгана. Гарахад Keychain, webview-ийн session cookie, хуучин
`activity.sessions` бүгд цэвэрлэгдэнэ. DEBUG build дээр `EID_DEBUG_SHELL` орчны
хувьсагч нэвтрэлтгүйгээр бүрхүүлийг нээнэ; Release-д тэр код байхгүй.

## Тохиргоо

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
|---|---|---|---|
| `API_BASE_URL` (env) | `AppConfig.baseURL` | — | **Зөвхөн Debug build** (2026-11-12): Release-д уншигдахгүй — нэвтрэлт, ажлын муж, гүүрийн origin гурвуулаа энэ хаягийг дагадаг. Локал: `http://nexus.localhost:3000` (байгууллагыг хостоор таньдаг; `localhost` дээр ажлын муж 401) |
| `BrandHost` (Info.plist) | `AppConfig.baseURL` | `nexus.gerege.net` | macOS-ийн `Info.plist`-д энэ түлхүүр алга — анхдагч хаяг; DEBUG ба Release ижил `https://…` |
| `BRAND_NAME` (env) → `BrandName` | `AppConfig.brandName` | `Nexus Work` | Menu bar, локал шошго |
| `auth.biometricGateEnabled` | `AppState.passBiometricGate` | `true` | Сэргээхэд Touch ID |
| `ui.backgroundMode` | `AppDelegate`, `AppActivation` | `false` | Menu bar горим |

Локал туршилт: `backend` + `frontend` (`:3000`) асаагаад **Debug** клиентийг
`API_BASE_URL=http://nexus.localhost:3000`-аар тийш заана — анхдагчаар прод руу заадаг.
Апп дотор серверийн хаягийн тохиргоо байхгүй (2026-11-04). Release build-ийн хаяг нь
Info.plist `BrandHost` (үргэлж `https`) — ажиллах үед солих зам байхгүй; SPKI pinning ч
Release-д унтраалгагүй (өмнө `UserDefaults["security.tlsPinning"] = false` унтраадаг байв).

## Аюулгүй байдлын хатуужилт

Дэлгэрэнгүй: [SECURITY-HARDENING.md](../../native-apps/desktop/macos/SECURITY-HARDENING.md).
Зарчим: клиент талын хатуужилт халдагчийн зардлыг л өсгөнө, эцсийн шалгалт сервер дээр.

| | Юу | Төлөв |
|---|---|---|
| SEC-1 | SPKI pinning (`SPKIHash`, `PinnedSessionDelegate`): гинжний дурын cert таарвал болно; ISRG Root X1, X2, YE (үндэс л) | DEBUG-д bypass; Release-д **үргэлж асаалттай** (унтраалга 2026-11-12-нд хасагдсан). Зөвхөн `URLSession`; `WKWebView` системийн trust-аар |
| SEC-2 | `SecurityGuard`: `PT_DENY_ATTACH`, `P_TRACED`, DYLD injection, өөрийн гарын үсэг (team `CQTHTD6YJQ`) | Release-д л; илэрвэл аль шалгалт унасныг логт (`os.Logger`, category `SecurityGuard`) бичээд гарна — session, Keychain-д хүрэхгүй, хэрэглэгчид мессеж гарахгүй. Injection шалгалт image-ийн файлын нэрийг л тулгана (замыг биш). Гарын үсгийн requirement нь team OU-г шаарддаг тул гарын үсэггүй Release build (`CODE_SIGNING_ALLOWED=NO`, CI-ийн `macos-arm64-unsigned`) энэ шалгалтад унаж, эхлэхдээ гарна |
| SEC-3 | root (илэрвэл гарна), SIP унтарсан эсэх (best-effort, логт л бичнэ), XOR-оор далдалсан pin/мөр (`Obfuscated.swift`); `enforce()` launch (`GeregeApp.init`) ба `ShellView.onAppear`-д | Release-д л |
| Runtime | Hardened Runtime асаалттай (library validation-тай) | `NexusDesktop.entitlements` |
| Entitlement | App Sandbox **асаалттай**: `app-sandbox`, `network.client`, `files.user-selected.read-write`, `files.downloads.read-write` | `NexusDesktop.entitlements`; гарын үсэггүй build-д (`CODE_SIGNING_ALLOWED=NO`) үйлчлэхгүй |

Release build: `-Owholemodule`, symbol strip, `-disable-reflection-names` (`project.yml`).

## Шинэчлэлт

Апп өөрөө шинэчлэгддэггүй: Sparkle 2026-11-04-нд хасагдсан — feed (`appcast.xml`) хэзээ ч
нийтлэгдээгүй, `SUPublicEDKey` нь эх төслийн түлхүүр байсан. Өөрийн feed, түлхүүртэй
болохоор буцааж нэмнэ.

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
`CQTHTD6YJQ`) бий.

Локализаци: 2 хэл (`mn`, `en`). Мөрүүд гараар: ихэнх нь `loc.pick("mn", "en")`, түлхүүртэй
цөөн хэд нь `LocalizationService`-ийн хүснэгтэд. Windows-ийн `Resources.resw`-ээс
`L10nCatalog.swift` үүсгэдэг `scripts/gen_l10n.py` 2026-11-12-нд каталогтойгоо хасагдсан —
хуваалцсан түлхүүр үлдээгүй тул каталог хоосон байв.

## Тест

Аппын өөрийн XCTest target `project.yml`-д **байхгүй**; шалтгааныг
`scripts/check-native-tests.mjs` бичүүлдэг: тестлэгдэх логик багцуудад байна.

| Юу | Хаана | Ажиллуулах |
|---|---|---|
| Allowlist, гүүрийн мессеж, `gerege-nexus://auth` parser | `native-apps/shared/GeregeShellKit` | `swift test` (CI) |

Дараагийн тест нэр дэвшигч нь `SPKIHash` (Windows-д `SpkiPinValidatorTests` бий).
