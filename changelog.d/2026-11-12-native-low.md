### Fixed — Native клиентүүд ба тэдний хэрэгслийн долоон жижиг засвар (2026-11-12)

- **MSIX-ийн нууц үг (Windows).** `tools/pack-msix.ps1` PFX-ийн нууц үгийг `signtool /p <нууц үг>`
  гэж процессын аргументаар дамжуулдаг байв — тэр хэрэглэгчийн бусад процесс уншиж чадна. Одоо
  PFX-ийг SecureString-ээр `Cert:\CurrentUser\My`-д түр импортлож, `signtool /sha1 <thumbprint>`-ээр
  зураад, импортолсноо (хувийн түлхүүртэй нь) устгана. Нууц үг: `-PfxPassword`, эс бөгөөс
  `CODESIGN_PFX_PASSWORD` орчны хувьсагч, эс бөгөөс асууна. Дуудагч workflow байгаагүй.
- **`print.system` (macOS).** Гүүр `window.print()`-ийг ажиллуулаад JS алдаа гараагүй л бол
  «амжилттай» гэж хариулдаг байв; WKWebView дотор тэр дуудлага юу ч нээдэггүй, sandbox-д хэвлэх
  entitlement ч алга. `ShellManifest.macOS` method, capability хоёрыг зарлахаа больсон, switch-ийн
  салаа хасагдсан — вэб тал reject аваад бусад клиент дээрхтэй адил fallback-аа ажиллуулна. Гэрээ
  (`shell.ts`, хувилбар 1.6) өөрчлөгдөөгүй; [SHELL_CONTRACT §9](../docs/SHELL_CONTRACT.md)-ийн
  хүснэгт зарлалыг дагасан. Вэб талд дуудагч байгаагүй.
- **Нэр нь амласнаас их байсан (Windows).** `RaspService` → `StartupProbe` (`IStartupProbe`,
  `StartupSnapshot`, namespace `Security.Startup`, үйл явдал `startup.debugger`): эхлэхэд exe-ийн
  hash ба debugger төлөвийг бичээд л үргэлжилдэг, ажиллах үед юуг ч хамгаалдаггүй. Зан төлөв
  өөрчлөгдөөгүй. `FileAuditLog`-ийн тайлбар «append-only», «90 хоног хадгална», «гарын үсэг
  нэмэгдэнэ» гэдэг байсан — файл нь хэрэглэгчийн профайл дахь гарын үсэггүй энгийн JSON-lines,
  хуучныг нь юу ч устгадаггүй; тайлбар ба [WINDOWS.md](../docs/native/WINDOWS.md) одоо тэгж хэлнэ.
- **`SecurityGuard` (macOS).** Injection шалгалт `frida`, `reveal`, `substitute` зэрэг үгийг
  ачаалагдсан image бүрийн (аппын өөрийн executable орно) БҮТЭН замаас хайж, таарвал чимээгүй
  гардаг байв — ийм нэртэй home хавтас, диск аппыг эхлэхэд нь унтраана. Одоо зөвхөн image-ийн
  файлын нэрийг тулгаж, аль image (эсвэл `DYLD_INSERT_LIBRARIES`) шалтгаан болсныг `os.Logger`-т
  бичиж, гарч буйгаа хэлээд гарна. Гарын үсгийн шаардлага хөндөгдөөгүй. Баримт «session устгана»
  гэдэг байсан нь кодод байгаагүй — зассан ([MACOS.md](../docs/native/MACOS.md),
  `SECURITY-HARDENING.md`).
- **Уншигчгүй тохиргоо, буруу нэр, хуучирсан тайлбар.** `native-apps/shared/app_config.json`
  (уншигчгүй) устсан. `native-apps/generated-i18n/` (2 хэл × 369 түлхүүр)-ийг ямар ч клиент
  уншдаггүй байсан тул хавтас, `native-apps/sync-i18n.sh`, CI-ийн шалгах алхам, түүнд зориулсан
  path trigger-үүд хасагдсан (дөрвөн клиентэд уншуулахаас бага өөрчлөлт). Windows-ийн CI матриц
  `-p:FormFactor`-ийг ямар ч төсөл уншдаггүй тул `Desktop`/`Kiosk` нь нэг build-ийг хоёр удаа
  хийдэг байв — нэг job болсон (нэр нь `windows`). `SecurityPins.intermediatePins` → `rootPins`
  (ISRG үндсүүдийг барьдаг). `ApiClient.kt`-ийн тайлбар байхгүй `/api/status` route ба «~1 секунд»
  гэдэг байсан — `/api/v1/auth/eid/poll`, 25 секунд хүртэл.
- **Teams-ийн багц CI-д.** `scripts/teams-package.mjs`-ийг зөвхөн хүн гараар ажиллуулдаг байв. Шинэ
  `scripts/check-teams-package.mjs` багцыг барьж manifest-ийн талбар, уртын хязгаар, орлуулаагүй
  тэмдэг, архив дахь manifest ба хоёр дүрс (192×192, 32×32)-ийг шалгана — `native-clients.yml`-ийн
  `guard` job-ын алхам, action ба нууцгүй. Manifest-ийн `privacyUrl`/`termsOfUseUrl` сайтын үндэс
  рүү заадаг байсныг `/privacy`, `/terms` болгосон.
- **`scripts/parity.sh` хэвээр үлдсэн.** Репо шилжүүлэх үеийн нэг удаагийн хэрэгсэл (хуучин репотой
  тулгадаг), толгойдоо «хуучин репо архивлагдмагц устга» гэдэг; хуучин репо архивлагдаагүй байгаа
  тул устгаагүй. Дуудагч (makefile, workflow, баримт) алга; нэр нь native-ийн нийцлийг шалгадаг мэт
  уншигддаг ч тэр биш.
- **Хаана:** `native-apps/desktop/windows/tools/pack-msix.ps1`, `tools/README.md`;
  `native-apps/shared/GeregeShellKit` (`ShellManifest.macOS`, тест), `desktop/macos/Features/Platform/PlatformView.swift`;
  `desktop/windows/src/NexusDesktop.Infrastructure/Security/Startup/StartupProbe.cs`, `Audit/FileAuditLog.cs`,
  `DependencyInjection.cs`, `Client/App.xaml.cs`, `Application/Abstractions/IAuditLog.cs`;
  `desktop/macos/Infrastructure/Security/Integrity/SecurityGuard.swift`, `Pinning/PinnedSessionDelegate.swift`;
  `mobile/android/…/net/ApiClient.kt`; `native-apps/teams/manifest.template.json`;
  `.github/workflows/native-clients.yml`; `scripts/check-teams-package.mjs`;
  [SHELL_KIT.md](../docs/native/SHELL_KIT.md), [TRANSLATION.md](../docs/TRANSLATION.md),
  [DISTRIBUTION.md](../docs/DISTRIBUTION.md).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — зөвхөн CI (`native-clients.yml`: `guard`, `macos`,
  `windows`, `android`). `pack-msix.ps1`-ийг ямар ч workflow ажиллуулдаггүй тул Windows машин дээр
  гараар туршаагүй хэвээр. `SecurityGuard`-ийн Release-д л компайл хийгддэг мөрүүд
  (`#if !DEBUG`) PR-ийн CI-д (Debug build) компайл хийгдэхгүй — `native-release.yml` л барина.
- **Үлдсэн:** frontend-ийн экспортлогч (`frontend/scripts/export-native-auth-i18n.mjs`,
  `npm run i18n:export-native`) уншигчгүй үлдсэн. `pack-msix.ps1` `signtool` олдохгүй бол гарын
  үсэггүй MSIX гаргадаг, тогтмол нэр нь `eid-mongolia-setup.msix` хэвээр. macOS-д жинхэнэ хэвлэлт
  (`WKWebView.printOperation` + хэвлэх entitlement) хийгдээгүй — дуудагч гарвал тусдаа ажил.
  Windows-ийн үйл явдлын файлыг гарын үсэгтэй/гинжтэй болгоогүй, хуучин файлыг цэвэрлэдэггүй.
  Windows-ийн job-ын нэр `windows (Desktop)`/`windows (Kiosk)`-оос `windows` болсон: branch
  protection-д required check болгохдоо шинэ нэрийг заана.
