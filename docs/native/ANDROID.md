# Android апп

`NexusMobile` — «Nexus» Android апп (iOS-тэй ижил: native нэвтрэлт, дараа нь вэбийн Work `/work` бүтэн дэлгэцээр),
Jetpack Compose дээр. Кодоос уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн
байдал. Эх сурвалж: [`native-apps/mobile/android`](../../native-apps/mobile/android/app/build.gradle.kts).
Нийтлэг зарчим, нэр, брэндийн тойм нь [native клиентүүд](../../native-apps/README.md)-д.

[Баримтын төв](../README.md) · [Бүрхүүлийн гэрээ](../SHELL_CONTRACT.md) ·
[iOS апп](IOS.md) · [GeregeShellKit ба bridge](SHELL_KIT.md)

---

## Товчоор

| | Утга | Хаана |
|---|---|---|
| Gradle project | `rootProject.name = "NexusMobile"`, ганц модуль `:app` | `settings.gradle.kts` |
| AGP / Kotlin | 8.9.1 / 2.1.20 (Compose plugin) | `build.gradle.kts` |
| SDK | `minSdk 26`, `targetSdk 35`, `compileSdk 36`, Java 17 | `app/build.gradle.kts` |
| Kotlin namespace | `mn.gerege.nexus` — брэндээр солигдохгүй | `android.namespace` |
| `applicationId` | анхдагч `mn.gerege.nexus` (брэндээр) | `defaultConfig` |
| Гол сангууд | OkHttp 4.12, `androidx.webkit` 1.12.1, `androidx.biometric` 1.1.0, ML Kit document scanner 16.0.0, zxing core 3.5.3 (таблетын QR), Compose BOM 2026.06.00, Material 3 | `dependencies` |

`androidx.webkit` нь `addWebMessageListener` ба document-start скриптэд хэрэгтэй:
`addJavascriptInterface` объектыг бүх frame, бүх origin-д өгдөг тул гүүрт
тохирохгүй (гэрээний §8).

## Багцууд

| Багц (`app/src/main/kotlin/mn/gerege/nexus/…`) | Агуулга |
|---|---|
| `.` | `MainActivity` (ганц Activity), `AppState` (ViewModel), `AppConfig`, `IdentityStore`, `Biometric`, `DocumentTools` |
| `net/` | `ApiClient` (OkHttp + `org.json`), `Models`, `TlsPinning`, `WorkAreaSession` |
| `shell/` | `ShellBridge`, `WorkAreaPolicy` (+ `ShellManifest.ANDROID`, `ShellScript`, `ShellRequest`), `WorkAreaLink`, `Generated.kt` |
| `ui/` | `LoginScreen` (түгжээ ч мөн), `EidLoginWidget` (`EidLoginSheet`), `ShellScreen` (Work + Тохиргоо таб), `SettingsScreen`, `PlatformScreen`, `OfflineScreen` |
| `ui/theme/` | `Gw.kt` (утасны токен, гараар), `Theme.kt` |
| `ui/components/` | `Components.kt` — `EidScreen`, `EidCard`, `BrandInputCard` г.м. |

`shell/` нь `GeregeShellKit`-ийн Kotlin порт: ижил дүрэм, ижил тохиолдлын тест.
Swift-ээс хуулж болохгүй тул `Generated.kt`-ээс бусад нь гараар бичигдсэн.

## Дэлгэцүүд

`AppState.Screen` гурван төлөвтэй:

| Төлөв | Хэзээ | Дэлгэц |
|---|---|---|
| `LOGIN` | Keystore-д snapshot алга (эсвэл задрахгүй) | `LoginScreen` |
| `LOCKED` | Snapshot бий + төхөөрөмж түгжээтэй; мөн аппаас гараад буцахад | `LoginScreen(onUnlock)` нь `ShellScreen`-ийн ДЭЭР (webview амьд үлдэнэ): нэвтрэх дэлгэц өөрөө («22 · Утас — нэвтрэх»): нэр, «Биометрээр нэвтрэх», e-ID, «Өөр бүртгэлээр нэвтрэх» — нээгдмэгц `BiometricPrompt` асууна; цуцалбал товчоор |
| `SHELL` | Snapshot бий + эзний хаалга унтраалттай эсвэл төхөөрөмж огт түгжээгүй (`noDeviceLock`); эсвэл түгжээ тайлсны дараа | `ShellScreen` |

Цонх үргэлж `FLAG_SECURE` (апп солих зураг, дэлгэцийн зураг харуулахгүй). Backup хаалттай
(`allowBackup="false"`, `data_extraction_rules.xml`). Гарахад сервер дээрх session-ийг
`POST /api/v1/auth/logout` (Bearer)-оор дуусгана.

Тиймээс апп сүлжээгүй ч нээгдэнэ — зөвхөн шинэ өгөгдөл татагдахгүй.

`ShellScreen`: доод хоёр таб — «Work» (ажлын муж) ба «Тохиргоо», iOS-тэй ижил (өмнөх
«Нүүр · Баримт · Скан · Апп» самбар, QR скан, хадгалсан хуудсууд кодод байхгүй болсон). WebView
таб солиход ч композицод үлдэнэ (§1a). Системийн «буцах» нь ажлын мужийн түүхийг буцаана.
Ажлын муж өөрийн гарал дээрх вэбийн `/login` дээр буувал (session дууссан; `/` биш) апп
гарч нэвтрэх дэлгэц рүү буцна (`isSignedOutPage`, iOS-тэй ижил).

| Дэлгэц | Юу |
|---|---|
| `PlatformScreen` | WebView (дээд мөргүй — web дэлгэц гарчгаа өөрөө зурна) |
| `OfflineScreen` | Сүлжээгүй үед: snapshot-ын нэр, нуугдмал ИҮ/РД, «Дахин» |
| `SettingsScreen` | Нэвтэрсэн хүн, эзний хаалганы унтраалга, хэл (системийн аппын-хэлний тохиргоо руу), тухай (хувилбар, сервер, тусламж/нөхцөл/нууцлал), гарах |

iOS-оос ялгаа: хэлийг **систем** шийднэ (`res/values-*`; Тохиргоо системийн хуудсыг л нээнэ),
аппад төрх сонгох хэсэг алга; төрх `isSystemInDarkTheme()`-ийг дагана.

## Нэвтрэлт

Урсгал iOS-ийнхтэй ижил: `LoginScreen` дээрх e-ID товч → `EidLoginSheet`
(`ui/EidLoginWidget.kt` — вэбийн `eid-login.js` ба Apple-ийн `EIDLoginWidget.swift`-ийн
Compose хувилбар; харагдац, урсгалыг өөрчилбөл гуравууланг нь дагуулна). Sheet
нээгдмэгц session-ийг e-ID апп руу шилжүүлнэ; апп байхгүй бол РД-ийн форм. Mock
rail дээр (`mock: true`) «Dev нэвтрэх». Таблет (smallest width ≥ 600dp) нь вэб шиг хоёр дахь
дэлгэц — QR авна (zxing core-оор зурна, `qr_refresh` үед секунд тутам `POST …/qr`).
Тоолуур start-ийн `expires_at` хүртэл (ирээгүй бол 180 с). И-мэйл/нууц үгээр нэвтрэх
Android-д байхгүй (Apple клиентэд л).

```
POST /api/v1/auth/eid/start     {"callbackUrl": BuildConfig.APP_TO_APP_CALLBACK}
POST /api/v1/auth/eid/start-id  {"national_id", "callbackUrl"}        ← РД push
POST /api/v1/auth/eid/poll      {"session_id", "flow_token"}          ← RUNNING биш болтол, ≤ 300 с
```

- **e-ID апп нээх:** `device_link` ирсэн бөгөөд API 30+ бол
  `FLAG_ACTIVITY_REQUIRE_NON_BROWSER`-оор эхэлж нээнэ (апп байхгүй бол хөтөч
  нээгдэхгүй). Эс бөгөөс `geregesmartid`, `eidmongolia` схемийн
  `approve?sessionId=…`-г `resolveActivity`-аар шалгана.
- **`<queries>`** (`AndroidManifest.xml`) — тэр хоёр схем. Android 11+ дээр
  энэ блокгүй бол `resolveActivity` e-ID аппыг олохгүй. `CallbackContractTest`
  түүнийг тулгана.
- **Буцах хаяг** `https://<appLinksHost>/auth/eid/callback?to=app` (App Link,
  `assetlinks.json`). Хөтөч нээвэл callback хуудас `<callbackScheme>://auth`
  руу дамжуулна. Аль ч замаар ирсэн буцалт Activity-г (`singleTop`) нүүр рүү л
  авчирна — `MainActivity.openLink` `/auth/eid/callback`-ийг үл тооно, ажиллаж
  байгаа poll нэвтрэлтийг дуусгана (widget `ON_RESUME` дээр poll-оо сэргээнэ). `singleTop` заавал: standard горимд шинэ
  Activity үүсч poll алга болно.
- **Төгсгөл:** COMPLETE + `verified_status` бол snapshot хадгалж `SHELL` руу;
  EXPIRED / REFUSED / бусад нь `R.string.Widget_*`.

iOS-оос ялгаа: Android-ын poll түр алдаа (5xx, сүлжээ)-нд **давтдаггүй** —
алдааны мессеж гаргана. Апп нүүр рүү ирэхэд poll-ыг сэргээх нь iOS-тэй ижил
(`ON_RESUME`, хүлээх төлөвт ба QR-ийн хугацаа дуусаагүй үед). OkHttp `callTimeout` ба
`readTimeout` 90 с.

## Identity snapshot — Android Keystore

`IdentityStore`: `AndroidKeyStore` дахь AES-GCM түлхүүр (`mn.gerege.nexus.identity`),
шифр нь `SharedPreferences("eid.identity")`-д base64(`IV(12) + ciphertext`).
Түлхүүр төхөөрөмжөөс гардаггүй тул нөөцлөлт хуулсан ч задрахгүй; задрахгүй
бол `load()` null буцааж апп нэвтрэх дэлгэцээс эхэлнэ. Талбарууд iOS-тэй ижил:
`fullName`, `civilId`, `nationalId`. Session энд биш — `session_token` cookie WebView-ийн
санд, энэ түлхүүр түүнийг хамгаалдаггүй ([native клиентүүд](../../native-apps/README.md), 2-р зарчим).

`logout()` — snapshot ба түлхүүрээ, WebView дахь `session_token`-ыг устгаж, сервер дээрх
session-ийг дуусгана. Нэг cookie-г нэрээр устгах API байхгүй тул
`Max-Age=0`-оор дарна (бүх cookie арилгавал ажлын мужийн хэл, харагдац алга).

Ажлын мужийн session: `ApiClient.call` хариу бүрийн `Set-Cookie`-г
`WorkAreaSession.capture`-д өгнө; зөвхөн `session_token=`-ээр эхэлсэн толгойг
`CookieManager`-т түүхийгээр нь суулгана.

## Ажлын муж

- UA: WebView-ийн анхдагч — шугамын токен илгээхгүй (утасны шугам 2026-11-03-нд хасагдсан).
- Гүүр зөвхөн WebView `WEB_MESSAGE_LISTENER` ба `DOCUMENT_START_SCRIPT`-ийг
  дэмжвэл суурилна; эс бөгөөс `window.GeregeShell` байхгүй, web тал fallback.
- `formFactor`: `smallestScreenWidthDp >= 600` бол `tablet`.
- Loopback-д `10.0.2.2` (эмулятороос хост машин) нэмэгдсэн.
- `document.scan` — ML Kit (`SCANNER_MODE_FULL`, галерей хаалттай, PDF,
  ≤ 20 хуудас, ≤ 15 MB); Play services-гүй бол алдаа. Камерын зөвшөөрөл аппад хэрэггүй.
- Файл татах: WebView-д `DownloadListener` байхгүй — вэбийн `saveBlob` гүүрийн
  `fs.saveAs`-ийг дуудна (`CreateDocument`, ≤ 15 MB; цонхыг хаавал `Cancelled`).
- Файл оруулах (`<input type="file">`): `WorkAreaChromeClient.onShowFileChooser` →
  `DocumentTools.pickFiles` (`OpenDocument` / `OpenMultipleDocuments`, хадгалалтын
  зөвшөөрөл хэрэггүй). Гол frame-д өөрийн origin байх үед л нээгдэнэ (§8.9);
  `accept`-ийн MIME төрөл ба өргөтгөлийг сонгогчийн шүүлтүүр болгоно, танихгүй
  утга байвал бүх файл. Камераар авах (`capture`) дэмжигдээгүй — аппад камерын
  зөвшөөрөл алга.
- App Link → `MainActivity.openLink` → `WorkAreaLink.path` → `AppState.pendingLink`;
  `PlatformScreen` түүнийг ачаална (нэвтрээгүй бол нэвтэрсний дараа).

## Өнгө ба орчуулга — гараар

Мөрүүд `res/values/app_strings.xml` (mn) ба `res/values-en/app_strings.xml` (en)-д, гараар;
өнгө `ui/theme/Gw.kt`-д. Үүсгэгддэг ганц файл нь `shell/Generated.kt`
(`native-apps/shared/gen-shell.mjs`: гүүрийн скрипт, allowlist, pin) — түүнийг CI-ийн `guard`
job дахин үүсгэж тулгана.

2026-11-12 хүртэл `scripts/gen_from_swift.py` ширээний Swift-ийн каталогоос
`res/values*/eid_strings.xml`-ийг үүсгэж, `android` job түүнийг дахин ажиллуулаад
`git diff`-ээр тулгадаг байв. Android-ын ашигладаг хуваалцсан түлхүүр үлдээгүй тул скрипт юу
ч бичдэггүй, шалгалт юуг ч барьдаггүй байсан — скрипт, алхам хоёулаа хасагдсан. Өнгийг
`Colors.swift`-ээс `EidColors.kt` болгодог хэсэг түүнээс өмнө хасагдсан; тэр файл кодод алга.

## Брэнд — `-PbrandFile`

Distribution `./gradlew -PbrandFile=/path/brand.properties …`-оор өгнө
([жишээ](../../native-apps/mobile/android/brand.example.properties)).
Түлхүүр бүр заавал биш.

| Түлхүүр | Анхдагч | Хүрэх газар |
|---|---|---|
| `applicationId` | `mn.gerege.nexus` | store-ийн ID |
| `appName` | `Nexus` | `resValue App_Name` → launcher нэр |
| `brandName` | `Nexus` | `BuildConfig.BRAND_NAME` |
| `baseUrl` | `https://nexus.gerege.net` | `BuildConfig.BASE_URL` → `AppConfig.baseUrl` |
| `callbackScheme` | `gerege-nexus` | manifest-ийн `<scheme>://auth` intent-filter |
| `appLinksHost` | `nexus.gerege.net` | App Link host, `APP_TO_APP_CALLBACK` |
| `appLinksPathPrefix` | `/auth/eid/callback` | App Link-ийн замын угтвар |
| `brandColor` / `brandDeepColor` | `0E9AA7` / `0B7F89` | `GwBrand` / `GwBrandDeep` |

Gradle барихаас өмнө шалгана (`require`): өнгө `RRGGBB`, scheme
`[a-z][a-z0-9+.-]*`, утгад `"` эсвэл `\` байхгүй, `baseUrl` нь `https://`.
Анхдагч `appLinksPathPrefix`-ээр зөвхөн e-ID-ийн буцалт аппад ирнэ; ажлын мужийн
хуудсыг холбоосоор нээх бол угтварыг өргөтгөнө (жишээнд `/units/`). Шинэ scheme
нь backend-ийн `EID_APP_CALLBACKS` ба e-ID RP-ийн `callback_hosts`-д бүртгэгдэнэ.

Суурь хаяг нь зөвхөн `BuildConfig.BASE_URL` (брэндийн `baseUrl`, https заавал) — апп дотор
серверийн тохиргоо байхгүй. `WorkAreaPolicy` хүлээж
авахгүй хаяг бол Платформ таб серверийн хаягийг л харуулна.

## Барих

```bash
cd native-apps/mobile/android        # ANDROID_HOME эсвэл local.properties
./gradlew assembleDebug
./gradlew test
./gradlew -PbrandFile=$PWD/brand.example.properties assembleDebug
# Debug build-д нэвтрэлтгүй дэлгэц шалгах:
adb shell am start -n <applicationId>/mn.gerege.nexus.MainActivity --ez EID_DEBUG_SHELL true
```

`EID_DEBUG_SHELL` нь `BuildConfig.DEBUG` үед л үйлчилнэ.

CI `android` job: `./gradlew test assembleDebug` → брэнд
overlay build → `aapt2 dump badging`-аар багцын нэр `mn.example.app` болсныг
шалгана. `native-release.yml` (`native-v*` tag) `:app:assembleRelease`-ийн
гарын үсэггүй APK-г артефакт болгоно.

## Тест

`app/src/test/kotlin` — JUnit 4, JVM unit тест (`org.json` нь жинхэнэ сан,
android.jar-ийн stub биш).

| Тест | Юуг барина |
|---|---|
| `shell/WorkAreaPolicyTest` | Allowlist, scheme/host/порт, дэд frame, шинэ цонх, loopback, гүүрийн мессеж, JSON хариу, manifest ↔ switch |
| `shell/WorkAreaLinkTest` | Холбооноос зөвхөн өөрийн host-ын зам+query |
| `CallbackContractTest` | Буцах хаяг, App Link ба scheme intent-filter, `<queries>` — manifest ба `build.gradle.kts`-ийг файлаар уншина |
| `WorkAreaSessionContractTest` | Cookie нэр `csrf.go`, Swift, Kotlin гурвуланд ижил; WebView `AppConfig.baseUrl`-ийг ачаалдаг |
| `RelockTest` | Арын горимоос буцахад зөвхөн нэвтэрсэн `SHELL`-ийг, түгжээтэй төхөөрөмж дээр түгжинэ (`shouldRelock`) |
| `ui/SignedOutPageTest` | Өөрийн гарал дээрх `/login` л «гарсан» гэж тооцогдоно |
| `ui/AcceptedMimeTypesTest` | `<input accept>` → файл сонгогчийн MIME шүүлтүүр |
| `ui/MaskTest` | ИҮ/РД-ийн дундыг нуух, нэрийн эхний үсэг |

Гэрээний тестүүд manifest-ийг файлаар уншдаг тул `tasks.withType<Test>` түүнийг
оролт гэж зарласан — эс бөгөөс манифест өөрчлөгдөхөд тест «up-to-date» болж алгасагдана.
