# Android апп

`NexusMobile` — «Nexus» Android апп (iOS-тэй ижил: native нэвтрэлт, дараа нь вэбийн Work `/work` бүтэн дэлгэцээр),
Jetpack Compose дээр. Кодоос уншиж бичсэн (2026-10-28) — зорилго биш, одоогийн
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
| Гол сангууд | OkHttp 4.12, `androidx.webkit` 1.12.1, `androidx.biometric` 1.1.0, ML Kit document scanner 16.0.0, Compose BOM, Material 3 | `dependencies` |

`androidx.webkit` нь `addWebMessageListener` ба document-start скриптэд хэрэгтэй:
`addJavascriptInterface` объектыг бүх frame, бүх origin-д өгдөг тул гүүрт
тохирохгүй (гэрээний §8).

## Багцууд

| Багц (`app/src/main/kotlin/mn/gerege/nexus/…`) | Агуулга |
|---|---|
| `.` | `MainActivity` (ганц Activity), `AppState` (ViewModel), `AppConfig`, `IdentityStore`, `SavedStore`, `Biometric`, `DocumentTools` |
| `net/` | `ApiClient` (OkHttp + `org.json`), `Models`, `TlsPinning`, `WorkAreaSession` |
| `shell/` | `ShellBridge`, `WorkAreaPolicy` (+ `ShellManifest.ANDROID`, `ShellScript`, `ShellRequest`), `WorkAreaLink`, `Generated.kt` |
| `ui/` | `LoginScreen` (түгжээ ч мөн), `ShellScreen` (Work + Тохиргоо таб), `SettingsScreen`, `PlatformScreen`, `OfflineScreen` |
| `ui/theme/` | `Gw.kt` (утасны токен, гараар), `EidColors.kt` (үүсгэгдсэн), `Theme.kt` |
| `ui/components/` | `Components.kt` — `EidScreen`, `EidCard`, `BrandInputCard` г.м. |

`shell/` нь `GeregeShellKit`-ийн Kotlin порт: ижил дүрэм, ижил тохиолдлын тест.
Swift-ээс хуулж болохгүй тул `Generated.kt`-ээс бусад нь гараар бичигдсэн.

## Дэлгэцүүд

`AppState.Screen` гурван төлөвтэй:

| Төлөв | Хэзээ | Дэлгэц |
|---|---|---|
| `LOGIN` | Keystore-д snapshot алга (эсвэл задрахгүй) | `LoginScreen` |
| `LOCKED` | Snapshot бий + төхөөрөмж түгжээтэй; мөн аппаас гараад буцахад | `LoginScreen(onUnlock)` нь `ShellScreen`-ийн ДЭЭР (webview амьд үлдэнэ): нэвтрэх дэлгэц өөрөө («22 · Утас — нэвтрэх»): нэр, «Биометрээр нэвтрэх», e-ID, «Өөр бүртгэлээр нэвтрэх» — нээгдмэгц `BiometricPrompt` асууна; цуцалбал товчоор |
| `SHELL` | Snapshot бий + төхөөрөмж огт түгжээгүй (`noDeviceLock`); эсвэл түгжээ тайлсны дараа | `ShellScreen` |

Цонх үргэлж `FLAG_SECURE` (апп солих зураг, дэлгэцийн зураг харуулахгүй). Backup хаалттай
(`allowBackup="false"`, `data_extraction_rules.xml`). Гарахад сервер дээрх session-ийг
`POST /api/v1/auth/logout` (Bearer)-оор дуусгана.

Тиймээс апп сүлжээгүй ч нээгдэнэ — зөвхөн шинэ өгөгдөл татагдахгүй.

`ShellScreen`: доод таб «Нүүр · Баримт · Скан · Апп» (2026-10-29-ний самбар; Хэтэвч 2026-10-30-нд хасагдсан;
холбоо нь [SHELL_CONTRACT §1b](../SHELL_CONTRACT.md#шугамын-нүүр-дэлгэц)). Скан-аас бусад таб
нэг `PlatformScreen` (WebView)-ийн `/?v=…` дэлгэцийг нээнэ; WebView үргэлж композицод (§1a),
идэвхтэй табыг `doUpdateVisitedHistory`-аас тодруулна. Тохиргоо, хадгалсан нь `Pane` болж
дээр нь нээгдэнэ. Системийн «буцах»: нээлттэй pane хаах → ажлын мужийн түүх.

| Дэлгэц | Юу |
|---|---|
| `PlatformScreen` | WebView (дээд мөргүй — web дэлгэц гарчгаа өөрөө зурна) |
| `ScannerScreen` | QR скан (CameraX + ML Kit), зургаас сонгох, гэрэл; өөрийн host-ын холбоос ажлын мужид |
| `OfflineScreen` | Сүлжээгүй үед: snapshot-ын нэр, нуугдмал ИҮ/РД, «Дахин» |
| `SettingsScreen` | Сервер, тухай (хувилбар, хост), гарах |

iOS-оос ялгаа: хэлийг **систем** шийднэ (`res/values-*`), аппад хэл ба төрх
сонгох хэсэг алга; төрх `isSystemInDarkTheme()`-ийг дагана.

## Нэвтрэлт

Урсгал iOS-ийнхтэй ижил: `LoginScreen` дээрх e-ID товч → `EidLoginSheet`
(`ui/EidLoginWidget.kt` — вэбийн `eid-login.js` ба Apple-ийн `EIDLoginWidget.swift`-ийн
Compose хувилбар; харагдац, урсгалыг өөрчилбөл гуравууланг нь дагуулна). Sheet
нээгдмэгц session-ийг e-ID апп руу шилжүүлнэ; апп байхгүй бол РД-ийн форм. Mock
rail дээр (`mock: true`) «Dev нэвтрэх». Таблет (smallest width ≥ 600dp) нь вэб шиг хоёр дахь
дэлгэц — QR авна (zxing core-оор зурна, `qr_refresh` үед секунд тутам `POST …/qr`).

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
  `assetlinks.json`). Сервер `/.well-known/assetlinks.json`-д гарын үсгийн түлхүүрийг зөвхөн
  `ANDROID_CERT_SHA256` (frontend-ийн орчны хувьсагч, таслалаар тусгаарласан SHA-256,
  `apksigner verify --print-certs`-ийн хэлбэрээр) тавигдсан үед нэрлэнэ; прод-д тавиагүй бол
  жагсаалт хоосон — App Link баталгаажихгүй, буцалт хөтчөөр дамжина (2026-11-12 хүртэл debug
  keystore-ийн хурууны хээ прод-д ч анхдагч байв). Хөгжүүлэлтийн серверт (`NODE_ENV` нь
  `production` биш) анхдагч нь debug keystore хэвээр. Хөтөч нээвэл callback хуудас `<callbackScheme>://auth`
  руу дамжуулна. Аль ч замаар ирсэн буцалт Activity-г (`singleTop`) нүүр рүү л
  авчирна — `MainActivity.openLink` `/auth/eid/callback`-ийг үл тооно, ажиллаж
  байгаа poll нэвтрэлтийг дуусгана (widget `ON_RESUME` дээр poll-оо сэргээнэ). `singleTop` заавал: standard горимд шинэ
  Activity үүсч poll алга болно.
- **Төгсгөл:** COMPLETE + `verified_status` бол snapshot хадгалж `SHELL` руу;
  EXPIRED / REFUSED / бусад нь `R.string.Widget_*`.

iOS-оос ялгаа: Android-ын poll түр алдаа (5xx, сүлжээ)-нд **давтдаггүй** —
алдааны мессеж гаргаад idle руу буцна; апп нүүр рүү ирэхэд poll-ыг сэргээх
(`scenePhase`-ийн дүйцэл) алга. OkHttp `callTimeout` ба `readTimeout` 90 с.

## Identity snapshot — Android Keystore

`IdentityStore`: `AndroidKeyStore` дахь AES-GCM түлхүүр (`mn.gerege.nexus.identity`),
шифр нь `SharedPreferences("eid.identity")`-д base64(`IV(12) + ciphertext`).
Түлхүүр төхөөрөмжөөс гардаггүй тул нөөцлөлт хуулсан ч задрахгүй; задрахгүй
бол `load()` null буцааж апп нэвтрэх дэлгэцээс эхэлнэ. Талбарууд iOS-тэй ижил
(`documentNumber` = `certificate_serial`, `certificateLevel` = `"ADVANCED"`).

`SavedStore` ижил загвартай (`mn.gerege.nexus.saved`, `eid.saved`).

`logout()` — snapshot ба түлхүүрээ, хадгалсан хуудсууд, WebView дахь
`session_token`-ыг устгана. Нэг cookie-г нэрээр устгах API байхгүй тул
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
- App Link → `WorkAreaLink.path` → `AppState.openPath` (route дүрмээр, эсвэл
  `pendingLink`, нэвтэрсний дараа нээгдэнэ).

## Үүсгэгдсэн өнгө ба орчуулга

`scripts/gen_from_swift.py` нь ширээний Swift-ээс хоёр зүйл үүсгэнэ:

| Эх (`desktop/macos/…`) | Гаралт |
|---|---|
| `Design/Colors.swift` (`Color(hex:)`, `Color.dynamic(light:dark:)`) | `ui/theme/EidColors.kt` |
| `Presentation/Localization/L10nCatalog.swift` + `LocalizationService.swift` (`mn`…, `extraMn`…) | `res/values*/eid_strings.xml` — `mn` нь `values/`, `en` нь `values-en/`; Android-ийн ашигладаг түлхүүр байхгүй бол үүсгэгдэхгүй (2026-11-04: байхгүй) |

Гаралт «ҮҮСГЭСЭН ФАЙЛ — гараар бүү зас» толгойтой. `res/values*/app_strings.xml`
нь гараар бичсэн, зөвхөн гар дээрх урсгалын мөрүүд — үүсгэгддэггүй. Утасны
харагдац `Gw.kt`-ээс; `EidColors.kt` гинж нь ширээ↔Android нийцлийн шалгалтын
төлөө үлдсэн.

**CI шалгалт** (`native-clients.yml`, `android` job): скриптийг дахин ажиллуулаад
`git diff --exit-code -- native-apps/mobile/android`. Ялгаа гарвал хэн нэгэн
гаралтыг гараар зассан, эсвэл ширээний токен өөрчлөгдөөд энд дагаагүй.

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
python3 scripts/gen_from_swift.py    # Colors.swift / каталог өөрчлөгдсөний дараа
# Debug build-д нэвтрэлтгүй дэлгэц шалгах:
adb shell am start -n <applicationId>/mn.gerege.nexus.MainActivity --ez EID_DEBUG_SHELL true
```

`EID_DEBUG_SHELL` нь `BuildConfig.DEBUG` үед л үйлчилнэ.

CI `android` job: генераторын diff → `./gradlew test assembleDebug` → брэнд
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

Гэрээний тестүүд manifest-ийг файлаар уншдаг тул `tasks.withType<Test>` түүнийг
оролт гэж зарласан — эс бөгөөс манифест өөрчлөгдөхөд тест «up-to-date» болж алгасагдана.
