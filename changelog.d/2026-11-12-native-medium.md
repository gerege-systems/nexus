### Fixed — Native клиентүүдийн дунд зэргийн олдворууд: баримт үнэнээ хэлдэг болсон, хатуужилт, CI (2026-11-12)

- **Session хаана амьдардгийг баримт үнэнээр хэлдэг болсон; iOS-д нөөцлөлтөөс хассан.**
  `native-apps/README.md` «Identity нь snapshot, session биш. Bearer token байхгүй» гэдэг байв.
  Бодит байдал: Keychain / Keystore / DPAPI-д зөвхөн identity snapshot (нэр, дугаар) байна; жинхэнэ
  итгэмжлэл болох `session_token` cookie нь webview-ийн cookie санд (Windows-д нэмээд DPAPI vault-д),
  сервер түүнийг Bearer-ээр ч хүлээж авдаг. Биометр/эзний хаалга дэлгэцийг л түгжинэ — cookie-г
  шифрлэхгүй; macOS зөвхөн нээгдэхэд асууна, Windows-д хаалга байхгүй. README-ийн 2-р зарчим одоо
  платформ бүрээр яг тэгж бичсэн ([README](../native-apps/README.md), [IOS.md](../docs/native/IOS.md),
  [WINDOWS.md](../docs/native/WINDOWS.md), `NexusApp.swift`, `AppState.swift`, `WorkAreaSession.swift`-ийн
  тайлбар). Хямд хатуужилт: **iOS** — `Library/Cookies`, `Library/WebKit` хоёр хавтсыг апп эхлэх бүрд
  нөөцлөлтөөс хасна (`WorkAreaSession.excludeFromBackup`, `isExcludedFromBackup`) — шинэ. Аль хэдийн
  байсан нь: гарахад cookie устаж сервер дээрх session дуусдаг (дөрвөн клиент); webview-ийн сан
  аппын хувийн; Android `allowBackup="false"` + `data_extraction_rules.xml`. Хийгээгүй нь: cookie-г
  Keychain/Keystore руу зөөх (дахин загварчлал); webview-ийн санг non-persistent болгох (апп нээх бүрд
  e-ID нэвтрэлт шаардана); macOS-ийн Time Machine-ээс хасах (sandbox-гүй build-д `~/Library/Cookies`
  бусад апптай дундын тул хавтсаар нь хасч болохгүй); Windows-ийн давхар хадгалалт ба эзний хаалга.
  **Шалгасан:** локалд юу ч ажиллуулаагүй; Swift өөрчлөлтийг PR-ийн `macos` job (macOS + iOS Debug
  build) компайл хийнэ. Нөөцлөлтөөс хасагдсан эсэхийг төхөөрөмж дээр шалгаагүй.
- **Платформын матриц: клиент бүрийн зөрүүг хөтлөх нэг файл, CI-д тулгагддаг.** Дөрвөн клиент
  гүүрээр өөр зүйл зарлаж, аюулгүй байдлын өөр шинжтэй (Windows-д эзний хаалга байхгүй, Android,
  Windows-д нууц үгээр нэвтрэлт байхгүй г.м.) атал түүнийг нэг дор харуулах зүйл байгаагүй. Шинэ
  `native-apps/shared/platform-matrix.json`: клиент бүрийн `bridge` (method, event, capability) ба
  арван шинж (pinning, эзний хаалга, snapshot-ийн хадгалалт, session хаана, нөөцлөлт, нууц үгээр
  нэвтрэх, файл оруулах, хадгалах, дэлгэцийн хамгаалалт, anti-tamper); хүснэгт нь
  [SHELL_KIT.md](../docs/native/SHELL_KIT.md)-д гараар. `scripts/check-shell-contract.mjs` (`guard`
  job) хоёр зүйлийг тулгана: `bridge` нь клиентийн `shell-manifest` зарлалтай яг таарах, баримтын
  мөр бүр JSON-ий мөртэй үг үсгээр таарах. Шинжийн утга үнэн эсэхийг скрипт шалгаж чадахгүй — гараар.
  **Шалгасан:** локалд юу ч ажиллуулаагүй (node ч); скриптийг уншиж мөрдсөн, хүснэгтийн арван мөрийг
  JSON-ий утгатай `diff`-ээр тулгасан; `guard` job PR дээр гүйнэ. **Үлдсэн:** Windows-ийн файл
  оруулах/хадгалах мөр нь WebView2-ийн анхдагч зан төлөвийн тухай таамаг — төхөөрөмж дээр шалгаагүй.
- **Кодын хажуудах хуучирсан, зөрчилтэй баримтууд.** Мөр бүрийг кодтой тулгаж зассан; зан үйл
  өөрчлөгдөөгүй.
  - `desktop/macos/README.md`: «e-ID Mongolia macOS Desktop» гарчиг, байхгүй `../../server`,
    `../../web` хавтсаар локал туршилт — богино, одоогийн байдлаар дахин бичсэн.
  - `desktop/windows/README.md`: өмнөх бүтээгдэхүүнийг (RP header, HMAC, `PasswordVault`, Windows
    Hello, FCM, `EIDMNG__` угтвар) тайлбарладаг байв — дахин бичсэн; `BACKEND-INTEGRATION.md`-д
    «түүхэн тэмдэглэл» гэсэн толгой.
  - `desktop/macos/SECURITY-HARDENING.md`: «App Sandbox ❌» (асаалттай), «Keychain (bearer +
    device_secret) + HMAC ✅» (тийм зүйл байхгүй — snapshot л), pin багц «LE E7 + E8 завсрын»
    (ISRG Root X1, X2, YE — үндэс л), `enforce()` «dashboard, token sign»-ээс дуудагддаг гэсэн
    (хоёр цэг: эхлэл, `ShellView`).
  - [MACOS.md](../docs/native/MACOS.md): pinning «асаасан үед л» (анхдагчаар асаалттай), «App
    Sandbox байхгүй», байхгүй `DashboardPage.swift`, зүүн цэс ба `AppStatusFooter`, snapshot-ийн
    байхгүй талбарууд (`documentNumber`, `certificateLevel`, `loginAt`).
  - [IOS.md](../docs/native/IOS.md): «iOS эхлэх бүрд нэвтрэх дэлгэцээс эхэлнэ» (түгжээ
    `restoreSessionFromKeychain`-ийг дууддаг); [ANDROID.md](../docs/native/ANDROID.md): дөрвөн
    табтай самбар, `ScannerScreen`, `SavedStore` (кодод алга — хоёр таб: Work, Тохиргоо);
    [WINDOWS.md](../docs/native/WINDOWS.md)-ийн толгой; `shared/IPC_CONTRACT.md`-ийн «origin нь
    шугамын domain» (бүх клиент нэг гарал).
  - [native-apps/README.md](../native-apps/README.md): «вэб бүрхүүл БИШ» (нимгэн бүрхүүл), «гурван
    клиент» (Windows-тэй дөрөв), «7 хэл» (2), нэрийг `POST /api/dashboard`-аас (poll-ын `identity`-ээс),
    «ширээн дээр PDF гарын үсэг, токен бий» (2026-10-15-нд хасагдсан).
  - Кодын тайлбар: `Endpoints.swift` («Dev нэвтрэх»-ийг зөвхөн Debug санал болгодог гэсэн —
    серверийн `mock` туг шийддэг), `IdentityStore.kt` («Bearer session байхгүй»).
  **Шалгасан:** мөр бүрийг эх файлаас уншиж; холбоосыг PR-ийн `check-doc-links.mjs` шалгана.
  **Үлдсэн:** `native-apps/desktop/macos/CLAUDE.md` (энэ ажлаар хөндөөгүй файл) `L10nCatalog`
  генератор ба `security.tlsPinning` унтраалгыг дурдсан хэвээр — доорх хоёр өөрчлөлтийн дараа
  хуучирсан, хүн засна.
- **TLS pin таарахгүй бол чимээгүй биш, тодорхой; эргүүлэх журам бичигдсэн.** Pinning хэвээр
  (гурван ISRG үндэс, зөвхөн native HTTP дуудлага). Гурван засвар: **macOS/iOS** — pin-ийн
  татгалзал `URLError.cancelled` болж ирдэг, нэвтрэх widget түүнийг цуцлалт гэж үл тоодог байсан
  тул хэрэглэгчид **юу ч гардаггүй** байв; `APIClient` одоо хэн ч цуцлаагүй цуцлалтыг
  `APIError.untrustedServer` («Серверийн гэрчилгээг баталгаажуулж чадсангүй…») болгоно. **Android** —
  OkHttp-ийн англи, гэрчилгээний гинжтэй мессежийн оронд мөн өгүүлбэр (`UntrustedServerException`,
  `Widget_Untrusted`, mn + en). **Windows** — `RequireCertificatePinning=true` атал pin жагсаалт
  хоосон бол чимээгүй системийн trust руу шилждэг байсан (fail open); одоо бүх дуудлагыг
  татгалзаж логт бичнэ, pin таараагүй холболт бүр логт. [SHELL_CONTRACT §8a](../docs/SHELL_CONTRACT.md):
  pinning юунаас хамгаалдаг/үгүй, pin амьдардаг зургаан файл, хэзээ эргүүлэх, дөрвөн алхамт дараалал,
  яаралтай тохиолдол. Нөөц pin нэмээгүй: багц аль хэдийн гурван үндэстэй; LE-ээс гадуурх нөөц CA нь
  эзний шийдвэр. **Хаана:** `desktop/macos/Core/Network/APIClient.swift`;
  `mobile/android/…/net/ApiClient.kt`, `ui/EidLoginWidget.kt`, `res/values*/app_strings.xml`;
  `desktop/windows/src/NexusDesktop.Infrastructure/DependencyInjection.cs`. **Шалгасан:** локалд юу
  ч ажиллуулаагүй; гурвуулаа PR-ийн CI-д компайл хийгдэнэ (Swift нь `#if`-ийн гадна, Windows нь
  Release салаа). Pin таарахгүй нөхцлийг аль ч клиент дээр бодитоор үүсгэж шалгаагүй — Debug build
  pin шалгадаггүй. **Үлдсэн:** Windows хэрэглэгчид «сүлжээний алдаа» л харна (шалтгаан логт).
- **Хэн ч хэрэглэдэггүй гаралт хөтөлдөг орчуулгын үлдсэн хоёр генератор хасагдсан.** Өглөөний
  өөрчлөлт (`generated-i18n/`, `sync-i18n.sh`, frontend-ийн экспортлогч) гурван механизмын нэгийг
  хассан; үлдсэн хоёр нь хоосон гаралттай байв: `desktop/macos/scripts/gen_l10n.py` Windows-ийн
  `.resw`-ээс `L10nCatalog.swift` үүсгэдэг — хоёр толь хоёулаа `[:]`; `mobile/android/scripts/gen_from_swift.py`
  тэр каталогоос `eid_strings.xml` үүсгэдэг — файл үүсдэггүй, гэхдээ CI-ийн `android` job скриптийг
  ажиллуулаад `git diff` хийсээр байв. Хоёр скрипт, `L10nCatalog.swift`, CI-ийн хоёр алхам хасагдсан;
  `LocalizationService` каталогоос хайхаа больсон (өөрийн хүснэгт → монгол → түлхүүр — үр дүн ижил,
  каталог хоосон байсан). Баримт, тайлбарт үлдсэн `EidColors.kt`, `eid_strings.xml`, `gen_*`-ийн
  дурдлага зассан ([README](../native-apps/README.md), [MACOS.md](../docs/native/MACOS.md),
  [IOS.md](../docs/native/IOS.md), [ANDROID.md](../docs/native/ANDROID.md), `Loc.cs`, `Theme.swift`,
  `themes.xml`, workflow-ийн толгой). Path trigger-т үлдэгдэл байгаагүй. **Шалгасан:** `git grep`-ээр
  `L10nCatalog`, `gen_l10n`, `gen_from_swift`, `generated-i18n`, `sync-i18n` — код, workflow, баримтад
  үлдээгүй (түүхийг хэлсэн мөр ба `desktop/macos/CLAUDE.md`-аас бусад); Swift өөрчлөлтийг `macos` job
  компайл хийнэ. **Үлдсэн:** мөрүүд гурван клиентэд гараар гурав хуулбартай хэвээр, хооронд нь
  тулгах шалгалт байхгүй.
- **Apple клиентийн хувилбар нэг газраас.** iOS-ийн `project.yml` `MARKETING_VERSION 1.0.0` /
  `CURRENT_PROJECT_VERSION 3` гэдэг ч `info.properties`-д хувилбарын түлхүүр байгаагүй тул xcodegen
  `NexusMobile-Info.plist`-д өөрийн анхдагч `1.0` / `1`-ийг бичдэг байв — репогоос барьсан build бүр
  build дугаар 1-тэй. macOS-д тохиргоо build `11`, plist `13` гэж зөрсөн байв. Одоо хоёр клиентэд
  `info.properties` → `CFBundleShortVersionString: $(MARKETING_VERSION)`, `CFBundleVersion:
  $(CURRENT_PROJECT_VERSION)`; хадгалагддаг хоёр plist мөн тэгж; macOS-ийн тохиргоо `13` болсон (plist-д
  явж байсан тоо — ахиулалт биш). Үр дүнд iOS апп `1.0.0 (3)`, macOS `1.1.0 (13)` гэж мэдээлнэ.
  Android (`build.gradle.kts`), Windows (`Package.appxmanifest`) аль хэдийн нэг эхтэй — хөндөөгүй.
  Дөрвөн клиентийн хувилбар хаана амьдардгийг [README](../native-apps/README.md) хүснэгтээр бичсэн;
  [MACOS.md](../docs/native/MACOS.md)-ийн «1.0.9 (10)» зассан. **Хаана:** `desktop/macos/project.yml`,
  `Info.plist`; `mobile/ios/project.yml`, `NexusMobile-Info.plist`. **Шалгасан:** локалд юу ч
  ажиллуулаагүй; `macos` job хоёр аппыг барина (plist-ийн хувьсагч буруу бол build унахгүй, хоосон мөр
  болно — барьсан аппын plist-ийг уншиж шалгаагүй). **Үлдсэн:** iOS-ийн store-д өмнө нь гараар ямар
  build дугаар илгээснийг мэдэхгүй — дараагийн илгээлтийн өмнө `CURRENT_PROJECT_VERSION`-ийг түүнээс
  дээш болгоно. Windows-ийн assembly-ийн хувилбар (`-Version` өгөөгүй үед `1.0.0`) manifest-ээс
  уншдаггүй хэвээр.
- **Native CI: macOS ба Windows runner зөвхөн native өөрчлөлттэй PR-д асна.** `macos`, `windows`,
  `android` job-ууд шаардлагатай шалгалт тул PR бүрд мэдээлэх ёстой; өмнө нь тэр нь «runner-ийг асаагаад
  алхам бүрийг `if:`-ээр алгасах» замаар хийгддэг байв — вэбийн PR бүр macOS, Windows машин асаадаг.
  Одоо нөхцөл **job-ын түвшинд**: `changes` (ubuntu) шийдэж, native зам хөндөгдөөгүй бол гурван job
  runner-гүйгээр алгасагдана. GitHub job-ын `if:`-ээр алгасагдсан job-ыг «skipped» гэж мэдээлдэг ба
  тэр нь шаардлагатай шалгалтыг хангана (workflow-ийг path-аар шүүхээс ялгаатай нь — тэр нь хэзээ ч
  мэдээлдэггүй, тиймээс workflow-д path шүүлт нэмээгүй). Job-ын нэр, түлхүүр өөрчлөгдөөгүй. Нөхцөл
  `!cancelled() && (needs.changes.result != 'success' || …native == 'true')`: `changes` унавал build-үүд
  алгасагдахгүй, ажиллана — эс бөгөөс эвдэрсэн шийдвэрийн алхам бүх native build-ийг юу ч бариагүй
  ногоон тэмдэг болгоно. Алхам тус бүрийн `if:` хасагдсан. `timeout-minutes`: `guard` 10,
  `native-release.yml`-ийн гурван job 45/30/30 (өмнө хязгааргүй — 6 цаг). **Хаана:**
  `.github/workflows/native-clients.yml`, `native-release.yml`, [SHELL_KIT.md](../docs/native/SHELL_KIT.md).
  **Шалгасан:** локалд юу ч ажиллуулаагүй; энэ PR өөрөө native зам хөнддөг тул гурван build бүтнээр
  ажиллана — алгасах салааг (native-гүй PR дээр «skipped» гарч merge нээгдэх) дараагийн вэбийн PR
  дээр л харна. **Үлдсэн (R14-ийн бусад):** runner ба хэрэгсэл хөвдөг (`macos-latest`,
  `windows-latest`, `brew install xcodegen`, `8.0.x`); NuGet-ийн lock файл CI-д хэрэгждэггүй
  (`-p:RestoreLockedMode=false`), `native-release.yml`-ийн Windows job тэр тугийг огт өгдөггүй —
  NU1004-өөр унаж магадгүй (шалгаагүй); Gradle wrapper-т `distributionSha256Sum` алга.
