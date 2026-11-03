# iOS / iPadOS апп

`NexusGeregeMobile` — «Nexus» апп: вэбийн Work (`/work`), бүтэн дэлгэцээр (2026-11-03-аас;
утасны шугам `GeregeShell/mobile` хасагдсан). Кодоос
уншиж бичсэн (2026-10-28) — зорилго биш, одоогийн байдал. Эх сурвалж:
[`native-apps/mobile/ios`](../../native-apps/mobile/ios/project.yml). Гурван
клиентийн нийтлэг зарчим, нэр, брэндийн тойм нь
[native клиентүүд](../../native-apps/README.md)-д; энд зөвхөн iOS-ийн өөрийн хэсэг.

[Баримтын төв](../README.md) · [Бүрхүүлийн гэрээ](../SHELL_CONTRACT.md) ·
[Android апп](ANDROID.md) · [GeregeShellKit ба bridge](SHELL_KIT.md)

---

## Товчоор

| | Утга | Хаана |
|---|---|---|
| Target / scheme | `NexusGeregeMobile` | `project.yml` |
| Нэр (Home screen) / файл | «Nexus» / `Nexus.app` | `BRAND_DISPLAY_NAME`, `PRODUCT_NAME` |
| Хамгийн бага iOS | 16.0 | `options.deploymentTarget` |
| Swift | 5.10 | `SWIFT_VERSION` |
| Төхөөрөмж | iPhone + iPad (`TARGETED_DEVICE_FAMILY: "1,2"`), Mac Catalyst үгүй | `project.yml` |
| Bundle ID | `$(BRAND_BUNDLE_ID)`, анхдагч `mn.gerege.nexus.ios` | `Brand.xcconfig` |
| Хуваалцсан багц | `GeregeShellKit` (SPM, `../../shared/GeregeShellKit`) | `packages:` |

## Төсөл — xcodegen

`project.yml` нь эх сурвалж, `.xcodeproj` нь артефакт. `build.sh` барих бүртээ
`xcodegen generate` ажиллуулдаг тул шинэ файл нэмэхэд төслийг гараар засахгүй.

Хоёр мэдэгдэж буй хавх `project.yml`-ийн тайлбарт бичигдсэн:

- **Фонт.** xcodegen-д target-ийн `resources:` түлхүүр байхгүй — чимээгүй
  алгасдаг. Тиймээс `Resources` хавтас `sources:` жагсаалтад орсон; эх код бус
  файлыг xcodegen өөрөө Resources фазад хийнэ. `UIAppFonts` дээр зөвхөн файлын
  нэр (`Montserrat-Regular.ttf` …), учир нь xcodegen хавтасны бүтцийг багцын
  үндэс рүү хавтгайлдаг.
- **`DEBUG`.** `SWIFT_ACTIVE_COMPILATION_CONDITIONS`-ийг Debug-д `"DEBUG $(inherited)"`
  гэж тусад нь өгсөн. Өмнө нь ганцхан `$(inherited)` байсан тул `#if DEBUG`
  (`EID_DEBUG_SHELL`) iOS дээр хэзээ ч ажиллаагүй.
- **Info.plist.** Target өөрийн `NexusGeregeMobile-Info.plist`-тэй тул
  `INFOPLIST_KEY_*` тохиргоо үйлчлэхгүй; түлхүүрүүд `info.properties`-д л байна.

## Ширээнээс шууд компайлддаг файлууд

iOS нь macOS аппын файлуудыг хуулдаггүй — `project.yml` тэднийг эх замаар нь
target-д оруулна. Тиймээс endpoint, орчуулга, Keychain хоёр апп дээр салбарлах
боломжгүй. SPM багц болгоогүй шалтгаан: бүх төрлийг `public` болгох ~3k мөрийн
засвар шаардана (тайлбар дахь `ponytail`).

| Зам (`native-apps/desktop/macos/…`) | Юу |
|---|---|
| `App/AppState.swift` | Дэлгэцийн төлөв, `StoredIdentity`, `didLogin` / `logout` |
| `Core/Network/` | `AppConfig`, `Endpoint`, `APIClient`, `WorkAreaSession` |
| `Core/Keychain/` | `KeychainManager` |
| `Design/` | Ширээний өнгө, хэв маяг (iOS target-д орсоор, утасны дэлгэц уншдаггүй) |
| `Presentation/` | `LocalizationService`, `L10nCatalog` — 2 хэл (mn, en) |
| `Infrastructure/Security/Pinning/` | `PinnedSessionDelegate`, `SPKIHash` |
| `Infrastructure/Security/Integrity/Obfuscated.swift` | XOR-оор далдалсан SPKI pin |

**Орохгүй** (ширээний-онцлог): `Core/Token` (PKCS#11), MenuBar, Sparkle, login item,
`SecurityGuard.swift`.

## Дэлгэцүүд

`RootView` хоёр л төлөвтэй: `.login` → `MobileLoginView`, `.shell` → `MobileShellView`.

| Дэлгэц | Файл | Юу хийдэг |
|---|---|---|
| Нэвтрэх | `Features/Login/MobileLoginView.swift` | app-to-app, РД push, баталгаажуулах код; Debug-д «Dev нэвтрэх · AA90010111» (QR start + `mock-approve` + poll) |
| Түгжээ | `Features/Lock/MobileLockView.swift` | Face ID-аар snapshot-ыг сэргээнэ; «eID-аар дахин нэвтрэх» |
| Бүрхүүл | `Features/Main/MobileShellView.swift` | Ажлын муж бүтэн дэлгэцээр — доод таб алга; давхаргууд нь зөвхөн гүүрээр |
| Ажлын муж | `Features/Platform/MobilePlatformPage.swift` | `WKWebView`, `/work`-аас эхэлнэ, дээд мөргүй (Work гарчгаа өөрөө зурна) |
| QR скан | `Features/Scanner/MobileScannerView.swift` | AVFoundation, зургаас сонгох, гэрэл — `shell.openPane {pane: "scan"}` / `native:scan` |
| Сүлжээгүй | `Features/Offline/MobileOfflineView.swift` | Snapshot-ын нэр, нуугдмал ИҮ/РД, «Дахин» |
| Хадгалсан | `Features/Saved/SavedStore.swift` | `saved.*` жагсаалт; мөрийг дарахад ажлын муж тэр замыг нээнэ |
| Тохиргоо | `Features/Settings/MobileSettingsPage.swift` | Төрх (system/light/dark), хэл, сервер, тухай, гарах |

Webview модноос хэзээ ч хасагдахгүй (гэрээний §1a). Тохиргоо, хадгалсан нь
ажлын мужийн дээр давхарлаж нээгдэнэ (`ShellPane`) — `shell.openPane` эсвэл
route дүрмийн `native:settings` / `native:saved`-аар. Ажлын муж вэбийн `/` эсвэл
`/login` дээр буувал (гарсан, session дууссан) апп өөрийн нэвтрэх дэлгэц рүү
буцна — `url`-ийн KVO, `auth.reLogin`-тэй ижил зам (macOS-тэй ижил). Гарчгийг системийн `navigationTitle`
биш `MobilePage` өөрөө зурдаг — UIKit navigation bar Montserrat авдаггүй, Android-ын
`EidScreen`-тэй ижил болгох зорилготой.

## Нэвтрэлт

Зөвшөөрөгч нь ӨӨРӨӨ энэ утас тул QR биш app-to-app. Session нь платформын
өөрийн RP-ээр, хөтөчтэй ижил route-аар үүснэ:

```
POST /api/v1/auth/eid/start     {"callbackUrl": "<appToAppCallback>"}
  → {session_id, verification_code, flow_token, device_link?}
open device_link (universalLinksOnly)  эсвэл  eidmongolia|geregesmartid://approve?sessionId=<sid>
POST /api/v1/auth/eid/poll      {"session_id", "flow_token"}   ← COMPLETE/EXPIRED/REFUSED хүртэл
```

- **eID апп нээх дараалал** (`openEidApp`): цөм `device_link` өгвөл түүнийг
  `.universalLinksOnly`-оор эхэлж нээнэ (апп байхгүй бол Safari нээгдэхгүй);
  эс бөгөөс `eidmongolia`, `geregesmartid` схемийг `canOpenURL`-ээр шалгана.
  Хоёул олдохгүй бол РД талбар гарч, алдааны мессеж «өөр төхөөрөмж дээрээ
  зөвшөөрнө үү» гэнэ.
- **`LSApplicationQueriesSchemes`** — `eidmongolia`, `geregesmartid`. Бүртгээгүй
  бол `canOpenURL` үргэлж `false` буцааж апп «суугаагүй» гэж худал хэлнэ;
  тэр үед ч РД push зам нээлттэй тул гацахгүй.
- **РД push** (`POST /api/v1/auth/eid/start-id` `{national_id, callbackUrl}`) —
  регистр 8+ тэмдэгт болмогц товч идэвхжинэ; зөвшөөрөл өөр төхөөрөмж дээр.
- **Буцах хаяг** (`AppConfig.appToAppCallback`) нь iOS дээр
  `https://<BrandAppLinksHost>/auth/eid/callback?to=app` — custom scheme биш,
  учир нь eID апп бусдын схемийг нээдэггүй; associated domain тэр холбоосыг
  Safari биш энэ апп руу өгнө. Хост нь backend-ийн `PUBLIC_ORIGIN`-ийнх байх
  ёстой. Буцалт ирэхэд `AuthCallback.parse` хэлбэрийг хатуу шалгаад poll-ыг
  сэргээнэ; үр дүн үргэлж серверийн poll-оос.
- **Апп руу гараар буцах** (scenePhase `.active`) — `.waiting` эсвэл `.error`
  төлөвтэй, session байвал poll сэргэнэ. Poll-ын үеэр
  `beginBackgroundTask("mn.gerege.nexus.eid_poll")` барина.
- **`flow_token`** нь зөвхөн энэ апп эхлүүлсэн session-д; өөр `sessionId`-тай
  deep link ирвэл хоосон токен илгээгдэж сервер татгалзана.

`APIClient.waitForPlatformAuth` (хуваалцсан): нийт 300 с, poll хүсэлт бүр 60 с
timeout (сервер 25 с хүртэл барина), 502/503/504 ба түр сүлжээний алдаанд 1 с
хүлээгээд давтана. Бусад алдаа, EXPIRED/REFUSED нь дэлгэцэнд монголоор гарна.

## Identity snapshot ба Keychain

Нэвтрэлт амжилттай болоход `StoredIdentity` JSON болж Keychain-д бичигдэнэ
(`KeychainKey.identity`, service `mn.gerege.nexus.desktop`,
`kSecAttrAccessibleWhenUnlockedThisDeviceOnly` — Keychain sync-ээр өөр төхөөрөмж
рүү явахгүй). Талбарууд poll-ын `identity`-ээс:

| Талбар | Эх |
|---|---|
| `fullName` | `last_name + first_name` — Монголоор, нэмэлт дуудлагагүй |
| `documentNumber` | `certificate_serial` (платформ eID-ийн documentNumber-ыг гаргадаггүй) |
| `civilID`, `nationalID` | `civil_id`, `reg_number` (эсвэл бичсэн РД) |
| `certificateLevel` | Тогтмол `"ADVANCED"` — нэвтрэлтийн доод хязгаар |

Bearer token байхгүй. Ажлын мужийн session нь Keychain-д биш:
`WorkAreaSession.capture` нь poll-ын хариуны `session_token` cookie-г
`WKWebsiteDataStore.default()` руу суулгана (гэрээний §1b).

`logout()` нь snapshot, хадгалсан хуудсууд (`SavedStore.clear()`), webview дахь
`session_token` гурвыг устгана.

Анхаар: `restoreSessionFromKeychain()` (Face ID-ийн хаалгатай сэргээлт)-ийг
зөвхөн macOS-ийн `GeregeApp.swift` дууддаг; iOS target-д түүнийг дуудах газар
алга. Тиймээс iOS апп эхлэх бүрд нэвтрэх дэлгэцээс эхэлнэ.

## Ажлын муж

`MobilePlatformPage` нь `AppConfig.baseURL` дээрх `/work`-ийг ачаална — native дуудлагатай
ЯГ ижил гарал, эс бөгөөс host-only cookie явахгүй. Гэрээнээс гадна iOS-ийн
онцлог:

- UA: системийн утга хэвээр — шугамын тэмдэгт нэмэхгүй (апп нь шугам биш).
- `formFactor`: iPad дээр `tablet`, бусад `mobile`. Вэб үүгээр аппыг таньж бүх
  хуудсыг Work-ийн хүрээнд зурна.
- WebContent процесс үхвэл (санах ойн дарамт) дахин ачаална — дараалсан 3
  удаагаас хойш зогсоно; амжилттай ачаалал тоолуурыг тэглэнэ.
- `document.scan` — VisionKit, хуудас 1–20 (анхдагч 20), A4-д 200 dpi
  (1654 px), JPEG 0.7, PDF ≤ 15 MB. `fs.saveAs` — ≤ 15 MB, түр файл
  (`completeFileProtection`) → `UIDocumentPickerViewController` export.
- `saved.*` — Keychain-д нэг JSON (`KeychainKey.saved`), дээд тал 200 мөр.
- Холбоос (Universal Link) — `onOpenURL` ба `NSUserActivityTypeBrowsingWeb`
  хоёулаа; нэвтрэхээс өмнө ирвэл `pendingPath`-д хүлээж, нэвтэрсний дараа
  ажлын мужид нээгдэнэ. Route дүрэм (`RouteRules`) кэшээс шууд, шинэ нь
  апп эхлэх бүрд.

Гүүр, allowlist, route дүрмийн дэлгэрэнгүй: [SHELL_KIT.md](SHELL_KIT.md).

## Push мэдэгдэл

Хэрэгжээгүй. Entitlements-д `aps-environment = development` байгаа ч
`registerForRemoteNotifications`, `UNUserNotificationCenter` дуудах код алга;
гэрээний `notify.show`, `badge.set`-ийг iOS зарладаггүй. «РД push» гэдэг нь
eID апп руу илгээгдэх нэвтрэлтийн хүсэлт — энэ аппын мэдэгдэл биш.

## Брэнд — `Brand.xcconfig`

Distribution бүр `Brand.local.xcconfig`-д (git-д орохгүй, `#include?`) дарж
бичнэ. xcconfig-д `//` тайлбар эхлүүлдэг тул URL биш host бичнэ.

| Хувьсагч | Анхдагч | Хэрэглэгч |
|---|---|---|
| `BRAND_NAME` | `Nexus` | `AppConfig.brandName`, Face ID тайлбар |
| `BRAND_DISPLAY_NAME` | `Nexus` | `CFBundleDisplayName` |
| `BRAND_BUNDLE_ID` | `mn.gerege.nexus.ios` | `PRODUCT_BUNDLE_IDENTIFIER`, URL type |
| `BRAND_URL_SCHEME` | `gerege-nexus` | `CFBundleURLSchemes`, `AuthCallback.scheme` |
| `BRAND_HOST` | `nexus.gerege.net` | `AppConfig.baseURL` |
| `BRAND_APPLINKS_HOST` | `nexus.gerege.net` | `applinks:` entitlement, буцах хаяг, `linkHosts` |
| `BRAND_COLOR` / `BRAND_DEEP_COLOR` | `0E9AA7` / `0B7F89` | `Theme.Brand.primary` / `.deep` |
| `DEVELOPMENT_TEAM` | `CQTHTD6YJQ` | гарын үсэг |

Runtime-д эдгээрийг Info.plist-ийн `BrandName`, `BrandHost`, `BrandURLScheme`,
`BrandAppLinksHost`, `BrandColor`, `BrandDeepColor` түлхүүрээс уншина. Өнгө
`RRGGBB` биш бол анхдагч руу буцна. Шинэ scheme нь backend-ийн
`EID_APP_CALLBACKS` ба eID RP-ийн `callback_hosts`-д бүртгэгдэх ёстой —
эс бөгөөс буцалт чимээгүй унтарна.

Суурь хаягийн дараалал (`AppConfig.baseURL`): Тохиргооны «Сервер» талбар
(`UserDefaults["API_BASE_URL_OVERRIDE"]`) → env `API_BASE_URL` →
`https://<BrandHost>`. `WorkAreaPolicy` зөвхөн `https` эсвэл loopback `http`
хүлээн авна; өөр хаяг өгвөл ажлын муж «Серверийн хаяг буруу байна» гэж
харуулна, унахгүй.

## Дизайны токенууд

`Design/Theme.swift` — Gerege Wallet-ийн токен багцаас (Android талынх).
Ширээний `Design/`-оос тусдаа байгаа нь санаатай: тэр файлаас Android-ын
`EidColors.kt` үүсдэг тул утасны харагдацын өөрчлөлт ширээ рүү давлагаа явуулах
ёсгүй. Android-ын `ui/theme/Gw.kt` нь 1:1 хос.

- **Neutral:** `bg`, `surface1..3`, `fg1..4`, `border`, `borderStrong`, `divider` — гэрэл/харанхуй хоёр утгатай.
- **Brand:** `primary`, `deep`, `soft`, `line`, `glow`, `onBrand`, `gradient`.
- **Semantic:** `credit` (`119D52`), `debit`, `accent` (`FE6401`), `gold` + `*Soft`.
- **Зай** 2–48 (4pt суурь), **радиус** 8–24, **өндөрлөг** `elevation(1…3)`.
- **Фонт** `Theme.TypeScale` — Montserrat (PostScript нэрээр). Тоо, код нь
  системийн monospaced: Montserrat-д tabular figure байхгүй.

## Барих ба ажиллуулах

```bash
cd native-apps/mobile/ios
./build.sh                                        # Simulator, Debug
DESTINATION='generic/platform=iOS' ./build.sh     # төхөөрөмж
CONFIGURATION=Release DESTINATION='generic/platform=iOS' ./build.sh
```

Шаардлага: Xcode 16+, `brew install xcodegen`. `build.sh` нь
`CODE_SIGNING_ALLOWED=NO`-оор барина — гарын үсэгтэй build-ийг Xcode-оос.
Нэвтрэлтгүй дэлгэц шалгах: Debug build-д `EID_DEBUG_SHELL` орчны хувьсагч
(`AppState`-ийн `#if DEBUG`); Release-д энэ зам кодод байхгүй. Локал backend:
Тохиргоо → Сервер, эсвэл `API_BASE_URL=http://localhost:3000`.

CI: `native-clients.yml`-ийн `macos` job `./build.sh`-ээр Simulator-д барина;
`native-release.yml` (`native-v*` tag) Release-ийг төхөөрөмжид барина (артефакт
байршуулдаггүй).

## Тест

Аппын өөрийн XCTest target байхгүй (шалтгаан нь `scripts/check-native-tests.mjs`-ийн
`clientsWithoutTests`-д). Шийдвэр гаргадаг логик `GeregeShellKit`-д байх ба
`swift test`-ээр CI-ийн `macos` job дээр гүйнэ — [SHELL_KIT.md](SHELL_KIT.md).
