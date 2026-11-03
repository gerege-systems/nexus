# Gerege Nexus — native клиентүүд

Гурван клиент, нэг бүтээгдэхүүн: **macOS** (`desktop/macos`), **iOS/iPadOS**
(`mobile/ios`), **Android** (`mobile/android`). Гурвуулаа Gerege Nexus
байрлуулалтын иргэн рүү харсан клиент — вэб бүрхүүл БИШ, native апп.

## Нэр нь шугамаа дагана

Аппын нэр нь ПЛАТФОРМЫГ биш, ТӨХӨӨРӨМЖИЙН ШУГАМЫГ нэрлэнэ
(`shared/device_lines.json`). Бүх клиент хөтөчтэй НЭГ гарал (`nexus.gerege.net`)
дээр ажиллана; шугамыг webview-ийн User-Agent дахь тэмдэгт хэлнэ
(`frontend/src/shell/device-line.ts`, `docs/SHELL_CONTRACT.md` §1b):

| Шугам | UA тэмдэгт | Аппын нэр | Юу нь энэ нэрийг барих вэ |
|---|---|---|---|
| — (шугам биш) | — | **NexusGeregeDesktop** | Xcode target/scheme, .NET solution ба namespace — ширээний апп нь «Nexus Work» (`/work`) |
| — (шугам биш) | — | **NexusGeregeMobile** | Xcode target/scheme, Gradle `rootProject.name` — iOS апп нь «Nexus Work» (`/work`); Android одоохондоо `GeregeShell/mobile` илгээсээр, вэб үүнийг шугам гэж танихгүй |
| kiosk | `GeregeShell/kiosk` | **NexusGeregeKiosk** | ЗАХИАЛГАТАЙ — клиент хараахан байхгүй |

Ширээний macOS ба Windows хоёр НЭГ нэртэй байгаа нь алдаа биш: хүн тэр
хоёртой ижил байдлаар харьцдаг тул тэд нэг шугам, нэг апп. Иргэний харах нэр
нь эдгээрийн аль нь ч биш — **Gerege Nexus** (`PRODUCT_NAME`, `DisplayName`).

## Гурван зарчим (гурвуулан дээр ижил)

**1. Клиентэд secret байхгүй.** Бүх дуудлага өөрийн web backend-ийн нийтийн
`/api/…` route-уудаар явна — хөтөчтэй яг ижил зам. RP-ийн нууцыг зөвхөн web
сервер барина. Тиймээс аппыг задалж үзсэн хүнд авах юм алга.

**2. Identity нь snapshot, session биш.** Bearer token байхгүй: нэвтрэлтийн
үр дүн (`documentNumber`, нэр, иргэний дугаар) нь дараагийн үйлдлийн бариул
бөгөөд Keychain (Apple) / Android Keystore-оор шифрлэгдэж хадгалагдана. Апп
сүлжээгүй ч нээгдэнэ — зөвхөн шинэ өгөгдөл татагдахгүй.

**3. Нэр МОНГОЛООР.** Гэрчилгээний subject дэх нэр нь латин галиг
(«ERDENEBAT TSENDDORJ») тул дэлгэцэнд харагдах нэрийг `POST /api/dashboard`
(платформын хураангуй) -аас авна. Гурван клиент энэ дүрмийг нэвтрэлтийн урсгал
дотроо хэрэгжүүлдэг — эхний кадраасаа зөв нэр.

## Нэвтрэлт — платформ бүрт өөр, session нь ижил

| Клиент | Хэрхэн | Яагаад |
|---|---|---|
| macOS | QR + РД push | Зөвшөөрөгч нь ХӨРШ утас |
| iOS / Android | app-to-app (`geregesmartid://approve?sessionId=…`), fallback РД push | Зөвшөөрөгч нь ӨӨРӨӨ тэр утас — QR-аа өөрөө скан хийж чадахгүй |

Гурвуулан ижил `POST /api/start` → `GET /api/status` poll дээр суудаг: session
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
  App/AppState.swift      төлөв, локал лог
  Design/                 ШИРЭЭНИЙ өнгө, фонт, дүрсүүд (Windows-той нийцтэй)
  Presentation/           локализаци (7 хэл)
  Core/Token              ← ЗӨВХӨН ширээний (PKCS#11)
mobile/ios/               iOS апп — дээрхийг `project.yml`-ээр ШУУД эх файлаар нь оруулна
  Design/                 ← УТАСНЫ дизайны токенууд + дүрсүүд (доор үзнэ үү)
mobile/android/           Android апп — өнгө, орчуулгыг ҮҮСГЭНЭ (scripts/gen_from_swift.py)
  ui/theme/Gw.kt          ← УТАСНЫ дизайны токенууд (үүсгэгддэггүй)
```

iOS нь ширээний файлуудыг хуулдаггүй, ШУУД эх файлаар нь компайл хийдэг тул
endpoint, орчуулга хоёр дээр салбарлах боломжгүй. Android өөр хэл дээр
тул тэр замыг явж чадахгүй — оронд нь `scripts/gen_from_swift.py` нь
`Design/Colors.swift` → `EidColors.kt`, локализацийн каталог →
`res/values*/eid_strings.xml` болгож үүсгэнэ. CI нь скриптийг дахин ажиллуулж
ялгаа гарвал улаан болно.

## Харагдац — ширээ, утас хоёр ӨӨР

Ширээний `Design/` нь Windows аппын `Colors.xaml`/`Typography.xaml`-ийн порт:
тэр хоёр клиент нэг л зүйл харагдах ёстой. Утас нь **Gerege Wallet-ийн
дизайны системээс** гаралтай — иргэн Gerege-гийн хоёр аппыг зэрэг барьдаг тул
гар дээрх хоёр нь нэг гэр бүл байх ёстой.

| | Токен | Дүрсүүд | Фонт |
|---|---|---|---|
| macOS, Windows | `desktop/macos/Design/Colors.swift` | `Design/Styles.swift` | системийн |
| iOS | `mobile/ios/Design/Theme.swift` | `mobile/ios/Design/BrandComponents.swift` | Montserrat |
| Android | `mobile/android/.../ui/theme/Gw.kt` | `.../ui/components/Components.kt` | Montserrat |

Утасны хоёр файл нь ХАРИЛЦАН ПОРТ: токены нэр (`bg`, `surface1..3`, `fg1..4`,
`brand`/`brandSoft`/`brandLine`, `credit`/`debit`/`accent`/`gold`), геометр
(52 оролтын мөр, 56 CTA, 14 радиус), фонтын хэмжээс гурвуулан 1:1. Нэг талд
утга солиход нөгөөд нь механик — орчуулга биш, хуулбар.

Ширээний `Design/` нь iOS target-д ОРСООР байна (`AppCard`, `StatusPill`,
`VerificationCodeRow` … нь macOS-ынх); гар дээрх дэлгэцүүд түүнийг уншихаа
больсон. Android талд `EidColors.kt` ба `gen_from_swift.py` гинж ХЭВЭЭР —
ширээ↔Android нийцлийн CI шалгалт утасны харагдацаас хамаарахгүй.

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
python3 scripts/gen_from_swift.py                 # өнгө/орчуулгыг дахин үүсгэх
```

`.xcodeproj` нь артефакт (`.gitignore`) — `project.yml`-ийг засаж `build.sh`
ажиллуулна. CI: `.github/workflows/native-clients.yml` гурвууланг компайл хийнэ.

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
`EID_APP_CALLBACKS` ба eID RP-ийн `callback_hosts`-д бүртгэгдэх ёстой. Хост нь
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

## Серверийн route тохиргоо

Апп эхлэх бүрд `<суурь хаяг>/.well-known/gerege-shell-routes.json`-ийг өөрийн
(pinned) HTTP клиентээр татаж кэшлэнэ. Өөрийн гарлын зам бүрт хамгийн урт
prefix-ийн дүрэм үйлчилнэ: `web` (ажлын муж, анхдагч), `external` (системийн
хөтөч), `native:<дэлгэц>` (`settings`, `saved`; ширээн дээр `settings`).
Холбоос (Universal/App Link), хадгалсан мөр, ажлын мужийн гол frame-ийн
шилжилт гурвуулаа дүрмээр явна. Файл эвдэрсэн эсвэл ирээгүй бол өмнөх кэш
хэвээр; огт байхгүй бол бүгд `web`. Гарлын allowlist-ийг (§8.5) өөрчилдөггүй.

```json
{"version": 1, "rules": [{"prefix": "/saved", "open": "native:saved"}]}
```

## Хараахан хийгээгүй (утсан дээр)

Гарын үсэг (PDF), гэрчилгээ шалгах, платформын webview таб, биометр түгжээ,
push мэдэгдэл. Ширээн дээр эдгээр бий; гар дээр суурь урсгал (нэвтрэлт,
самбар, ID, лог, тохиргоо) эхэлж ирлээ.
