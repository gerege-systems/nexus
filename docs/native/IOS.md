# iOS / iPadOS апп

`NexusMobile` — «Nexus» апп: вэбийн Work (`/work`), бүтэн дэлгэцээр (2026-11-03-аас;
утасны шугам `GeregeShell/mobile` хасагдсан). Кодоос
уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн байдал. Эх сурвалж:
[`native-apps/mobile/ios`](../../native-apps/mobile/ios/project.yml). Дөрвөн
клиентийн нийтлэг зарчим, нэр, брэндийн тойм нь
[native клиентүүд](../../native-apps/README.md)-д; энд зөвхөн iOS-ийн өөрийн хэсэг.

[Баримтын төв](../README.md) · [Бүрхүүлийн гэрээ](../SHELL_CONTRACT.md) ·
[Android апп](ANDROID.md) · [GeregeShellKit ба bridge](SHELL_KIT.md)

---

## Товчоор

| | Утга | Хаана |
|---|---|---|
| Target / scheme | `NexusMobile` | `project.yml` |
| Нэр (Home screen) / файл | «Nexus» / `Nexus.app` | `BRAND_DISPLAY_NAME`, `PRODUCT_NAME` |
| Хамгийн бага iOS | 16.0 | `options.deploymentTarget` |
| Swift | 5.10 | `SWIFT_VERSION` |
| Төхөөрөмж | iPhone + iPad (`TARGETED_DEVICE_FAMILY: "1,2"`), Mac Catalyst үгүй | `project.yml` |
| Bundle ID | `$(BRAND_BUNDLE_ID)`, анхдагч `mn.gerege.nexus.ios` | `Brand.xcconfig` |
| Хувилбар | `1.0.0` (build `3`) | `project.yml` → `MARKETING_VERSION`, `CURRENT_PROJECT_VERSION` — ганц эх; `info.properties` хоёуланг `$(…)`-ээр plist-д өгнө. 2026-11-12 хүртэл plist-д түлхүүр байгаагүй тул xcodegen-ий анхдагч `1.0` (`1`) build бүрд ордог байв |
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
- **Info.plist.** Target өөрийн `NexusMobile-Info.plist`-тэй тул
  `INFOPLIST_KEY_*` тохиргоо үйлчлэхгүй; түлхүүрүүд `info.properties`-д л байна.
  Хувилбарын хоёр түлхүүр ч мөн: `info.properties`-д байхгүй бол `MARKETING_VERSION`
  plist-д хүрэхгүй, xcodegen `1.0` / `1` гэж бичнэ.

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
| `Presentation/` | `LocalizationService` — 2 хэл (mn, en) |
| `Features/Login/EIDLoginWidget.swift` | e-ID нэвтрэх widget (`EIDLoginSheet`) — `#if os(iOS)` хэсэг нь app-to-app ба арын горимын poll |
| `Features/Login/PasswordLoginSheet.swift` | «И-мэйлээр нэвтрэх» sheet |
| `Infrastructure/Security/Pinning/` | `PinnedSessionDelegate`, `SPKIHash` |
| `Infrastructure/Security/Integrity/Obfuscated.swift` | XOR-оор далдалсан SPKI pin |

**Орохгүй** (ширээний-онцлог): MenuBar, login item, `SecurityGuard.swift`.

## Дэлгэцүүд

`RootView` хоёр л төлөвтэй: `.login` → `MobileLoginView`, `.shell` → `MobileShellView`.

| Дэлгэц | Файл | Юу хийдэг |
|---|---|---|
| Нэвтрэх | `Features/Login/MobileLoginView.swift` | e-ID товч → `EIDLoginSheet` (ширээнийхтэй НЭГ файл, `desktop/macos/Features/Login/EIDLoginWidget.swift` — вэбийн `eid-login.js`-ийн native хувилбар): утсанд app-to-app, апп байхгүй бол РД; iPad-д QR; mock rail дээр «Dev нэвтрэх»; апп идэвхжихэд poll-оо сэргээнэ. Доор нь «И-мэйлээр нэвтрэх» → `PasswordLoginSheet` (`POST /api/v1/auth/login`, store-ийн шалгагчийн бүртгэлд) |
| Түгжээ | `Features/Login/MobileLoginView.swift` (`locked`) | Нэвтрэх дэлгэц өөрөө («22 · Утас — нэвтрэх»): нэр, «Face ID-аар нэвтрэх», e-ID, «Өөр бүртгэлээр нэвтрэх»; нээгдмэгц асууна, snapshot-ыг сэргээнэ |
| Бүрхүүл | `Features/Main/MobileShellView.swift` | Доод хоёр таб: «Work» (ажлын муж, webview таб солиход ч амьд) ба «Тохиргоо» |
| Тохиргоо | `Features/Settings/MobileSettingsView.swift` | Нэвтэрсэн хүн, «Нээхэд Face ID асуух» (`auth.biometricGateEnabled`), хэл, хувилбар, сервер, тусламж/нөхцөл/нууцлал, гарах |
| Ажлын муж | `Features/Platform/MobilePlatformPage.swift` | `WKWebView`, `/work`-аас эхэлнэ, дээд мөргүй (Work гарчгаа өөрөө зурна) |
| Сүлжээгүй | `Features/Offline/MobileOfflineView.swift` | Snapshot-ын нэр, нуугдмал ИҮ/РД, «Дахин» |

Webview модноос хэзээ ч хасагдахгүй (гэрээний §1a); сүлжээгүй дэлгэц л дээр нь
давхарлана. Ажлын муж өөрийн гарал дээрх вэбийн
`/login` дээр буувал (session дууссан; `/` биш — аппын доторх холбоос тийш хөтөлдөг) апп өөрийн нэвтрэх дэлгэц рүү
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

- **e-ID апп нээх дараалал** (`openApp`): цөм `device_link` өгвөл түүнийг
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
  учир нь e-ID апп бусдын схемийг нээдэггүй; associated domain тэр холбоосыг
  Safari биш энэ апп руу өгнө. Хост нь backend-ийн `PUBLIC_ORIGIN`-ийнх байх
  ёстой. Буцалт ирэхэд `App/NexusApp.swift`-ийн `open` түүнийг `AuthCallback.parse`-аар таниад юу ч
  хийхгүй (ажлын мужид нээхгүй); poll-ыг доорх scenePhase сэргээнэ, үр дүн үргэлж
  серверийн poll-оос.
- **Апп руу буцах** (scenePhase `.active`, буцах холбоосоор ч гараар ч) — widget
  `.waiting` төлөвт байвал poll сэргэнэ. Poll-ын үеэр
  `beginBackgroundTask("mn.gerege.nexus.eid_poll")` барина.
- **`flow_token`** нь зөвхөн энэ апп эхлүүлсэн session-д; буцах холбоос дахь
  `sessionId`-г poll ашигладаггүй.
- **Хугацаа:** тоолуур start-ийн `expires_at` хүртэл (ирээгүй бол 180 с).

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
| `civilID`, `nationalID` | `civil_id`, `reg_number` (эсвэл бичсэн РД) |

Keychain-д зөвхөн энэ snapshot байна. Ажлын мужийн session — жинхэнэ итгэмжлэл —
тэнд биш: `WorkAreaSession.capture` нь poll-ын хариуны `session_token` cookie-г
`WKWebsiteDataStore.default()` руу суулгана (гэрээний §1b). Тэр сан аппын container
доторх `Library/Cookies`, `Library/WebKit`; хоёуланг `WorkAreaSession.excludeFromBackup`
апп эхлэх бүрд iCloud ба компьютерын нөөцлөлтөөс хасна (2026-11-12). Face ID-ийн хаалга
дэлгэцийг л түгжинэ, cookie-г биш — дөрвөн клиентийн харьцуулалт
[native клиентүүд](../../native-apps/README.md)-ийн 2-р зарчимд.

`logout()` нь snapshot, өмнөх хувилбарын хадгалсан хуудсууд (`KeychainKey.saved`),
webview дахь `session_token` гурвыг устгана.

Сэргээлт: snapshot байвал `RootView` хүйтэн эхлэлтэд ба арын горимоос буцахад түгжээг
(`MobileLoginView(locked:)`) бүрхүүлийн дээр тавина; түгжээ `AppState.restoreSessionFromKeychain()`-ийг
дуудаж Face ID / Touch ID, эс бөгөөс төхөөрөмжийн кодыг асууна. «Нээхэд Face ID асуух» унтраалттай бол
арын горимоос буцахад түгжихгүй. Апп нүүрнээс гарах агшинд бүрхүүлийг бараан давхаргаар
халхалдаг тул апп сэлгэгчийн зурагт Work харагдахгүй; түгжээтэй үед ард нь байгаа дэлгэц
VoiceOver-оос ч нуугдана (`RootView`).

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
- Холбоос (Universal Link) — `onOpenURL` ба `NSUserActivityTypeBrowsingWeb`
  хоёулаа; нэвтрэхээс өмнө ирвэл `pendingPath`-д хүлээж, нэвтэрсний дараа
  ажлын мужид нээгдэнэ.

Гүүр, allowlist-ийн дэлгэрэнгүй: [SHELL_KIT.md](SHELL_KIT.md).

## Push мэдэгдэл

Хэрэгжээгүй: `aps-environment` entitlement, `registerForRemoteNotifications` алга;
`UNUserNotificationCenter` нь зөвхөн `badge.set`-ийн дүрсний тоолуурт. «РД push» гэдэг нь
e-ID апп руу илгээгдэх нэвтрэлтийн хүсэлт — энэ аппын мэдэгдэл биш.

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
`EID_APP_CALLBACKS` ба e-ID RP-ийн `callback_hosts`-д бүртгэгдэх ёстой —
эс бөгөөс буцалт чимээгүй унтарна.

Суурь хаягийн дараалал (`AppConfig.baseURL`): Debug build-д env `API_BASE_URL` →
`https://<BrandHost>`; Release build-д зөвхөн `https://<BrandHost>` (2026-11-12-оос env
уншигдахгүй). `WorkAreaPolicy` зөвхөн `https` эсвэл loopback `http`
хүлээн авна; өөр хаяг өгвөл ажлын муж «Серверийн хаяг буруу байна» гэж
харуулна, унахгүй.

## Дизайны токенууд

`Design/Theme.swift` — Gerege Wallet-ийн токен багцаас (Android талынх).
Ширээний `Design/`-оос тусдаа байгаа нь санаатай: утасны харагдацын өөрчлөлт ширээ
(macOS, Windows) рүү давлагаа явуулах ёсгүй. Android-ын `ui/theme/Gw.kt` нь 1:1 хос.

- **Neutral:** `bg`, `surface1`, `surface3`, `fg1..4` — гэрэл/харанхуй хоёр утгатай.
- **Brand:** `primary`, `deep`, `ring`, `onBrand`, `gradient`.
- **Semantic:** `credit`, `debit` + `*Soft`, `accent` (`FE6401`), `warn*`, `tint*`.
- **Зай** 2–24 (4pt суурь), **радиус** 12.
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
`API_BASE_URL=http://nexus.localhost:3000` (`localhost` биш: байгууллагыг хостоор
таньдаг тул ажлын муж 401 өгнө). iOS нь `https://nexus.gerege.net/auth/eid/callback?to=app`
callback илгээдэг тул локал API-г
`EID_APP_CALLBACKS='https://nexus.gerege.net/auth/eid/callback?to=app' scripts/dev-packages.sh`-ээр
асаана, эс бөгөөс `start` нь «invalid e-ID callback URL» (400) буцаана.

CI: `native-clients.yml`-ийн `macos` job `./build.sh`-ээр Simulator-д барина;
`native-release.yml` (`native-v*` tag) Release-ийг төхөөрөмжид барина (артефакт
байршуулдаггүй).

## Тест

Аппын өөрийн XCTest target байхгүй (шалтгаан нь `scripts/check-native-tests.mjs`-ийн
`clientsWithoutTests`-д). Шийдвэр гаргадаг логик `GeregeShellKit`-д байх ба
`swift test`-ээр CI-ийн `macos` job дээр гүйнэ — [SHELL_KIT.md](SHELL_KIT.md).
