# Gerege Nexus — native клиентүүд

Дөрвөн клиент, нэг бүтээгдэхүүн: **macOS** (`desktop/macos`), **Windows**
(`desktop/windows`), **iOS/iPadOS** (`mobile/ios`), **Android** (`mobile/android`).
Дөрвүүлээ **нимгэн бүрхүүл**: нэвтрэлт ба Тохиргоо нь native, нэвтэрсний дараах бүх
дэлгэц нь webview дотор ачаалагдах вэбийн Work (`/work`). Бүрхүүл ба вэбийн хоорондох
гэрээ: [SHELL_CONTRACT.md](../docs/SHELL_CONTRACT.md); клиент бүрийн баримт:
[macOS](../docs/native/MACOS.md), [Windows](../docs/native/WINDOWS.md),
[iOS](../docs/native/IOS.md), [Android](../docs/native/ANDROID.md),
[хуваалцсан хэсэг](../docs/native/SHELL_KIT.md). Доорх бүлгүүдийн ихэнх нь Apple ба
Android клиентийг тайлбарлана; Windows-ийн онцлог өөрийн баримтад.

## Нэр нь шугамаа дагана

Аппын нэр нь ПЛАТФОРМЫГ биш, ТӨХӨӨРӨМЖИЙН ШУГАМЫГ нэрлэнэ
(`shared/device_lines.json`). Бүх клиент хөтөчтэй НЭГ гарал (`nexus.gerege.net`)
дээр ажиллана; шугамыг webview-ийн User-Agent дахь тэмдэгт хэлнэ
(`frontends/classic/src/shell/device-line.ts`, `docs/SHELL_CONTRACT.md` §1b):

| Шугам | UA тэмдэгт | Аппын нэр | Юу нь энэ нэрийг барих вэ |
|---|---|---|---|
| — (шугам биш) | — | **NexusDesktop** | Xcode target/scheme, .NET solution ба namespace — ширээний апп нь «Nexus Work» (`/work`) |
| — (шугам биш) | — | **NexusMobile** | Xcode target/scheme, Gradle `rootProject.name` — iOS, Android апп нь «Nexus» — native нэвтрэлт, дараа нь вэбийн Work (`/work`) |
| — (шугам биш) | — | **NexusMessenger** | Xcode target/scheme macOS ба iOS-д — «Nexus Messenger», ижил код, эхлэх хуудас нь `/account/messages` ([MESSENGER.md](../docs/native/MESSENGER.md)) |
| kiosk | `GeregeShell/kiosk` | **NexusKiosk** | ЗАХИАЛГАТАЙ — клиент хараахан байхгүй |

Ширээний macOS ба Windows хоёр НЭГ нэртэй байгаа нь алдаа биш: хүн тэр
хоёртой ижил байдлаар харьцдаг тул тэд нэг шугам, нэг апп. Иргэний харах нэр
нь эдгээрийн аль нь ч биш: ширээн дээр **Nexus Work** (macOS `PRODUCT_NAME`,
`CFBundleDisplayName`; Windows `Package.appxmanifest` `DisplayName`), утсан дээр **Nexus**
(iOS `BRAND_DISPLAY_NAME`, Android `appName` — брэндээр солигдоно).

## Гурван зарчим (клиент бүрд ижил)

**1. Клиентэд secret байхгүй.** Бүх дуудлага өөрийн web backend-ийн нийтийн
`/api/…` route-уудаар явна — хөтөчтэй яг ижил зам. RP-ийн нууцыг зөвхөн web
сервер барина. Тиймээс аппыг задалж үзсэн хүнд авах юм алга.

**2. Хамгаалагдсан санд identity snapshot байна — session тэнд БИШ.**
Нэвтрэлтийн үр дүнгээс хоёр зүйл үлдэнэ, тэр хоёр өөр газар амьдарна:

| | macOS / iOS | Android | Windows |
|---|---|---|---|
| **Identity snapshot** (нэр, иргэний дугаар, РД) — зөвхөн «хэн нэвтэрсэн байсан»-ыг харуулах | Keychain, `WhenUnlockedThisDeviceOnly` | AndroidKeyStore-ийн AES-GCM түлхүүрээр шифрлэсэн `SharedPreferences` | DPAPI (CurrentUser) vault файл |
| **Session** — серверийн `session_token` cookie; ажлын мужийн цорын ганц нэвтрэлт, жинхэнэ итгэмжлэл | WebKit-ийн cookie сан (`WKWebsiteDataStore.default()`), аппын container дотор | WebView-ийн `CookieManager`, аппын хувийн хавтас | WebView2-ийн профайл **ба** `Set-Cookie` толгой нь DPAPI vault-д (апп дахин эхлэхэд webview-д дахин суулгахын тулд) |

`session_token` нь bearer-тэй дүйнэ: сервер түүний утгыг `Authorization: Bearer`-ээр ч
хүлээж авдаг (клиент гарахдаа яг тэгж илгээдэг). Тиймээс «клиентэд token байхгүй» гэж
хэлж болохгүй — байгаа, зөвхөн Keychain/Keystore-д биш webview-ийн cookie санд. Cookie нь
`HttpOnly` тул хуудасны JavaScript уншихгүй; төхөөрөмж дээр тухайн хэрэглэгчийн эрхээр
ажиллах процесс (macOS, Windows), эсвэл root (утас) уншиж чадна.

**Биометр/эзний хаалга юуг хамгаалдаг, юуг хамгаалдаггүй вэ.** Хаалга (Touch ID / Face ID /
төхөөрөмжийн код) нь аппын ДЭЛГЭЦИЙГ түгжинэ: тайлагдтал ажлын муж харагдахгүй. Энэ нь UI-ийн
шийдвэр — Keychain-ийн бичлэг `SecAccessControl`-гүй, Android-ын түлхүүр
`setUserAuthenticationRequired`-гүй, cookie нь хаалганаас огт хамаарахгүй. Өөрөөр хэлбэл
хаалга нээлттэй үлдсэн төхөөрөмжийг хажуугийн хүнээс хамгаална; файлын системд хүрсэн
халдагчаас session-ийг хамгаалахгүй. macOS зөвхөн апп нээгдэхэд асууна (унтаад сэрэхэд
биш), iOS ба Android нээгдэхэд ба арын горимоос буцахад, Windows-д хаалга **байхгүй** —
оронд нь 15 минут сул зогсвол гаргана (`Security:IdleTimeoutSeconds`). Cookie-г
Keychain/Keystore руу зөөх нь тусдаа дахин загварчлал (webview өөрийн сангаас л cookie
уншдаг) — хийгдээгүй.

**Session-ийг тойрсон хатуужилт (одоо байгаа нь).** Гарахад сервер дээрх session
дуусгагдаж (`POST /api/v1/auth/logout`), webview-ийн cookie устгагдана — дөрвөн клиентэд.
Webview-ийн сан бүгд аппын хувийн (sandbox container / аппын data хавтас / хэрэглэгчийн
профайл). Нөөцлөлт: Android — `allowBackup="false"` + `data_extraction_rules.xml` (үүл ба
төхөөрөмж хооронд юу ч гарахгүй); iOS — `Library/Cookies`, `Library/WebKit` нөөцлөлтөөс
хасагдсан (`WorkAreaSession.excludeFromBackup`, 2026-11-12); macOS — хасаагүй (Time Machine
нь хэрэглэгчийн өөрийн диск, sandbox-гүй build-д тэр хавтсууд бусад апптай дундын);
Windows — хасаагүй. Webview-ийн санг түр зуурын (non-persistent) болгоогүй: тэгвэл апп
нээх бүрд e-ID-ээр дахин нэвтрэх болно.

Апп сүлжээгүй ч нээгдэнэ — snapshot-оор; ажлын мужид шинэ өгөгдөл татагдахгүй.

**3. Нэр МОНГОЛООР.** Гэрчилгээний subject дэх нэр нь латин галиг
(«ERDENEBAT TSENDDORJ») тул дэлгэцэнд харагдах нэрийг poll-ын хариуны `identity`
(`last_name`, `first_name` — платформын бүртгэлээс, монголоор) -ээс авна; нэмэлт дуудлага
байхгүй. Клиент бүр энэ дүрмийг нэвтрэлтийн урсгал дотроо хэрэгжүүлдэг — эхний кадраасаа зөв нэр.

## Нэвтрэлт — платформ бүрт өөр, session нь ижил

| Клиент | Хэрхэн | Яагаад |
|---|---|---|
| macOS, Windows | QR + РД push | Зөвшөөрөгч нь ХӨРШ утас |
| iOS / Android | app-to-app: цөмийн `device_link` (апп байхгүй бол хөтөч нээхгүй), эс бөгөөс `eidmongolia://` / `geregesmartid://approve?sessionId=…`; fallback РД push. iPad, Android таблет QR-ийг ч харуулна | Зөвшөөрөгч нь ӨӨРӨӨ тэр утас — QR-аа өөрөө скан хийж чадахгүй |
| macOS, iOS | Нэмэлтээр «И-мэйлээр нэвтрэх» — `POST /api/v1/auth/login` `{email, password}` (`PasswordLoginSheet.swift`) | Нууц үгтэй бүртгэл, ялангуяа store-ийн шалгагчийн бүртгэл (e-ID байхгүй). Deployment `auth.username_login`-ийг унтраавал 403 |

Mock e-ID rail дээр (start-ийн хариу `mock: true`; прод хэзээ ч биш) дөрвөн клиент
«Dev нэвтрэх» товч гаргана: `POST /api/v1/auth/eid/mock-approve`.

e-ID зам бүгд ижил `POST /api/v1/auth/eid/start` → `POST /api/v1/auth/eid/poll` дээр суудаг: session
нь хэн зөвшөөрснөөс үл хамааран ижил тул app-to-app-д НЭГ Ч шинэ backend
endpoint нэмээгүй. e-ID Mongolia апп суугаагүй бол РД push зам үлдэнэ (утас
дээрх схемийг асуухын тулд iOS `LSApplicationQueriesSchemes`, Android
`<queries>` блокт бүртгэсэн байх ЁСТОЙ — эс бөгөөс OS «суугаагүй» гэж худал
хэлнэ).

## Код хуваалцах — хуулбар биш

```
desktop/macos/            macOS апп + ХУВААЛЦСАН давхаргууд
  Core/Network            AppConfig, Endpoints, APIClient
  Core/Keychain           identity snapshot
  App/AppState.swift      төлөв, нэвтрэх/гарах, биометрийн хаалга
  Features/Login/         e-ID widget (EIDLoginWidget.swift), И-мэйлээр нэвтрэх sheet
  Design/                 ШИРЭЭНИЙ өнгө, фонт, дүрсүүд (Windows-той нийцтэй)
  Presentation/           локализаци (2 хэл: mn, en)
mobile/ios/               iOS апп — дээрхийг `project.yml`-ээр ШУУД эх файлаар нь оруулна
  Design/                 ← УТАСНЫ дизайны токенууд + дүрсүүд (доор үзнэ үү)
mobile/android/           Android апп — Kotlin порт; мөр, өнгө нь өөрийнх (гараар)
  ui/theme/Gw.kt          ← УТАСНЫ дизайны токенууд
```

iOS нь ширээний файлуудыг хуулдаггүй, ШУУД эх файлаар нь компайл хийдэг тул
endpoint, орчуулга хоёр дээр салбарлах боломжгүй. Android өөр хэл дээр тул тэр замыг
явж чадахгүй: гүүрийн скрипт, allowlist, pin-ийг `shared/gen-shell.mjs` үүсгэнэ
(`shell/Generated.kt`), бусад нь гараар бичсэн порт. Дэлгэцийн мөрийг клиент бүр өөрөө
барина — Swift-д `loc.pick("mn", "en")` ба `LocalizationService`-ийн жижиг хүснэгт, Android-д
`res/values*/app_strings.xml`, Windows-д `Strings/<culture>/Resources.resw`. Тэднийг
хооронд нь үүсгэдэг скрипт байхгүй (2026-11-12 хүртэл `gen_l10n.py`, `gen_from_swift.py`
байсан ч гаралт нь хоосон байв).

## Харагдац — ширээ, утас хоёр ӨӨР

Ширээний `Design/` нь Windows аппын `Colors.xaml`/`Typography.xaml`-ийн порт:
тэр хоёр клиент нэг л зүйл харагдах ёстой. Утас нь **Gerege Wallet-ийн
дизайны системээс** гаралтай — иргэн Gerege-гийн хоёр аппыг зэрэг барьдаг тул
гар дээрх хоёр нь нэг гэр бүл байх ёстой.

| | Токен | Дүрсүүд | Фонт |
|---|---|---|---|
| macOS, Windows | `desktop/macos/Design/Colors.swift` | — | системийн |
| iOS | `mobile/ios/Design/Theme.swift` | `mobile/ios/Design/BrandComponents.swift` | Montserrat |
| Android | `mobile/android/.../ui/theme/Gw.kt` | `.../ui/components/Components.kt` | Montserrat |

Утасны хоёр файл нэг палитраас (Gerege Wallet-ийн Android багц) гаралтай: `bg`,
`surface1`/`surface3`, `fg1..4`, `credit`/`debit`, брэндийн хоёр өнгө, радиус 12 хоёуланд
ижил. Бүрэн 1:1 биш: Android-д `surface2`, `brandSoft`, `gold`, iOS-д `accent` нэмэлт;
зарим нь өөр нэртэй (iOS `warn*` ↔ Android `GwOffline*`). Нэг талд утга солиход нөгөөд нь гараар дагуулна.

Ширээний `Design/` нь iOS target-д ОРСООР байна; гар дээрх дэлгэцүүд түүнийг
уншихаа больсон. Android-д ширээний өнгөнөөс үүсгэсэн файл байхгүй — `Gw.kt` л.

Montserrat нь `mobile/ios/Resources/Fonts/` (Info.plist `UIAppFonts`) ба
`mobile/android/app/src/main/res/font/`-д — ЯГ ижил дөрвөн .ttf. Тоо (регистр,
баримтын дугаар, баталгаажуулах код) нь monospace хэвээр: Montserrat-д tabular
figure байхгүй тул баганаар эгнэхгүй.

## Барих

```bash
# macOS (Xcode 16+, xcodegen)
cd desktop/macos && ./build.sh

# iOS/iPadOS
cd mobile/ios && ./build.sh
DESTINATION='generic/platform=iOS' ./build.sh     # төхөөрөмжид

# Android (ANDROID_HOME эсвэл local.properties шаардлагатай)
cd mobile/android && ./gradlew assembleDebug
```

`.xcodeproj` нь артефакт (`.gitignore`) — `project.yml`-ийг засаж `build.sh`
ажиллуулна. Windows: [docs/native/WINDOWS.md](../docs/native/WINDOWS.md). CI:
`.github/workflows/native-clients.yml` дөрвүүлэнг компайл хийж тестийг гүйлгэнэ.

## Хувилбар — клиент бүрд нэг эх

Клиент бүр өөрийн store-д тусдаа гардаг тул дугаарууд нь ижил байх албагүй; харин клиент
дотроо хувилбар НЭГ газар бичигдэнэ. Хувилбар ахиулахдаа зөвхөн «Эх» баганыг засна.

| Клиент | Одоо | Эх | Түүнээс уншдаг |
|---|---|---|---|
| macOS | 1.1.0 (13) | `desktop/macos/project.yml` → `MARKETING_VERSION`, `CURRENT_PROJECT_VERSION` | `Info.plist` (`$(MARKETING_VERSION)`, `$(CURRENT_PROJECT_VERSION)`) → Тохиргооны «Тухай» |
| iOS | 1.0.0 (3) | `mobile/ios/project.yml` → мөн хоёр тохиргоо | `NexusMobile-Info.plist` (мөн хоёр хувьсагч) → Тохиргоо |
| Android | 1.0.1 (2) | `mobile/android/app/build.gradle.kts` → `versionName`, `versionCode` | `BuildConfig.VERSION_NAME` → Тохиргоо |
| Windows | 0.1.0.0 | `desktop/windows/src/NexusDesktop.Client/Package.appxmanifest` → `Identity Version` (MSIX) | `tools/pack-msix.ps1 -Version` өгвөл багц ба assembly хоёуланг дарна |

Хоёр `Info.plist` нь `xcodegen`-ий гаралт (репод хадгалагддаг): хувилбарын мөрийг тэнд гараар
бүү бич. Windows-д хоёр дахь тоо үлдсэн: `-Version` өгөөгүй build-ийн assembly-ийн хувилбар
(логт бичигддэг) нь .NET-ийн анхдагч `1.0.0` — manifest-ийн `0.1.0.0`-оос уншдаггүй. HTTP
`User-Agent` дахь `Gerege-Desktop/1.0`, `NexusDesktop-Windows/0.1` нь хувилбар биш, тогтмол шошго.

## Брэнд (white-label)

Утасны апп distribution бүрт өөрийн нэр, ID, хост, app2app scheme, брэндийн
хоёр өнгөтэй баригдана — fork хийхгүй. Тохиргоо өгөөгүй бол Gerege Nexus-ийн
анхдагч хэвээр.

| | Хаана | Юу |
|---|---|---|
| iOS | `mobile/ios/Brand.xcconfig` ← `Brand.local.xcconfig` (git-д орохгүй, `#include?`) | `BRAND_NAME`, `BRAND_DISPLAY_NAME`, `BRAND_BUNDLE_ID`, `BRAND_URL_SCHEME`, `BRAND_HOST`, `BRAND_APPLINKS_HOST`, `BRAND_COLOR`, `BRAND_DEEP_COLOR`, `DEVELOPMENT_TEAM` |
| Android | `./gradlew -PbrandFile=…/brand.properties` ([жишээ](mobile/android/brand.example.properties)) | `applicationId`, `appName`, `brandName`, `baseUrl`, `callbackScheme`, `appLinksHost`, `appLinksPathPrefix`, `brandColor`, `brandDeepColor` |

Икон нь файл: distribution build-ийн өмнө `AppIcon.appiconset/icon-1024.png`
ба `res/mipmap-*/ic_launcher.png`-ийг солино. Шинэ scheme нь backend-ийн
`EID_APP_CALLBACKS` ба e-ID RP-ийн `callback_hosts`-д бүртгэгдэх ёстой. Хост нь
distribution-ий нийтийн гарал (`PUBLIC_ORIGIN`) — тусдаа шугамын host хэрэггүй.

## Холбоос (Universal Links / App Links)

`https://<applinks host>/…` холбоос аппыг нээж, ажлын мужид тэр хуудсыг
ачаална; нэвтрээгүй бол нэвтэрсний дараа. Холбооснаас зөвхөн зам ба query
авна (`WorkAreaLink` — GeregeShellKit ба `shell/WorkAreaLink.kt`, ижил
тесттэй): хуудас үргэлж аппын өөрийн суурь хаяг дээр ачаалагдах тул холбоос
origin сонгож чадахгүй. Аль замууд апп руу ирэхийг тухайн host-ын
`/.well-known/apple-app-site-association` (iOS) ба `assetlinks.json`
(Android, release гэрчилгээний SHA-256) шийднэ. Debug build дээр Android-ыг
нэвтрэлтгүй шалгах: `adb shell am start -n <id>/mn.gerege.nexus.MainActivity --ez EID_DEBUG_SHELL true`.

## Native талд байхгүй зүйл

Гарын үсэг (PDF), гэрчилгээ, байгууллага, лог зэрэг дэлгэцүүд аль ч клиентэд native
биш — вэбийн Work-д байна (ширээний native хуудсууд 2026-10-15-нд хасагдсан). Push
мэдэгдэл аль ч клиентэд хэрэгжээгүй. Клиент бүр гүүрээр юу зарладаг, аюулгүй байдлын
ямар шинжтэй вэ — зөрүүг [`shared/platform-matrix.json`](shared/platform-matrix.json) хөтөлнө;
хүснэгт нь [SHELL_KIT.md — Платформын матриц](../docs/native/SHELL_KIT.md)-д.
