### Security — Native клиентийн Release build ажиллах үеийн дарж бичилтийг хүлээж авахаа больсон (2026-11-12)

- **Юу:** гаргасан (Release) build-ийг эхлүүлж байгаа хүн орчны хувьсагч эсвэл хэрэглэгчийн
  тохиргоогоор аппын серверийг сольж, TLS pinning-ийг унтрааж чаддаг байв. Одоо эдгээр нь зөвхөн
  Debug build-д.
  - **macOS, iOS:** `API_BASE_URL` орчны хувьсагчийг `AppConfig.baseURL` зөвхөн `#if DEBUG` дотор
    уншина — нэвтрэлт, ажлын муж, гүүрийн итгэдэг origin гурвуулаа тэр хаягийг дагадаг. Release-д
    хаяг нь Info.plist `BrandHost`. `UserDefaults["security.tlsPinning"] = false` унтраалга
    `PinnedSessionDelegate`-ээс хасагдсан: Release-д pinning үргэлж асаалттай.
  - **Android:** `SharedPreferences["security.tlsPinning"]` унтраалга хасагдсан
    (`TlsPinning.enabled()` = Release build эсэх). Түүнийг бичдэг дэлгэц аппад байгаагүй; серверийн
    хаяг аль хэдийн build-ийн тогтмол.
  - **Windows:** Release build зөвхөн `appsettings.json`-ийг уншина — `DOTNET_ENVIRONMENT` /
    `EIDMNG_ENVIRONMENT`-оор орчин сонгохгүй (үргэлж `Production`), `EIDMNG_…` ба бусад орчны
    хувьсагч, `appsettings.{ENV}.json`, user secrets тохиргооны эх биш; `appsettings.Development.json`
    (`http://localhost:3000`, pinning унтраалттай) Release-ийн гаралтад хуулагдахгүй.
- **Яагаад:** тухайн төхөөрөмж дээр аппыг эхлүүлж чадах (shortcut, launch agent, `defaults write`)
  хэн ч гарын үсэгтэй жинхэнэ аппыг өөрийн сервер рүү зааж, иргэнийг тэнд e-ID-ээр нэвтрүүлж чадна.
- **Хаана:** `native-apps/desktop/macos/Core/Network/AppConfig.swift`, `APIClient.swift` (тайлбар),
  `Infrastructure/Security/Pinning/PinnedSessionDelegate.swift`;
  `native-apps/mobile/android/…/net/TlsPinning.kt`;
  `native-apps/desktop/windows/src/NexusDesktop.Client/Hosting/AppHost.cs`, `NexusDesktop.Client.csproj`;
  [SHELL_CONTRACT §8a](../docs/SHELL_CONTRACT.md), [MACOS.md](../docs/native/MACOS.md),
  [IOS.md](../docs/native/IOS.md), [WINDOWS.md](../docs/native/WINDOWS.md),
  [SHELL_KIT.md](../docs/native/SHELL_KIT.md), `desktop/macos/SECURITY-HARDENING.md`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. PR-ийн CI: Windows-ийг Release-ээр барьдаг тул
  `AppHost.cs`-ийн Release салаа (`Sources.Clear()` + ганц `appsettings.json`) компайл хийгдэнэ,
  Debug салаа (хуучин мөрүүд, өөрчлөгдөөгүй) хийгдэхгүй. Apple-ийг Debug-ээр барьдаг тул
  `AppConfig`-ийн `#if DEBUG` салаа компайл хийгдэнэ; `PinnedSessionDelegate`-ийн Release салаанаас
  хассан найман мөрийг (`#else` доторх `guard`) **ямар ч PR job компайл хийхгүй** — зөвхөн
  `native-release.yml`. Android-ийг Debug-ээр барина (Kotlin-д нөхцөлт компайл байхгүй тул
  өөрчлөлт бүхэлдээ компайл хийгдэнэ). Ажиллах үеийн зан төлөвийг төхөөрөмж дээр шалгаагүй.
- **Үлдсэн:** TLS шалгадаг proxy-ийн ард ажилладаг хэрэглэгчид native нэвтрэлт хийж чадахгүй
  (өмнөх унтраалга нь UI-гүй, `defaults write`-аар л байсан). Windows-ийн unpackaged exe-ийн
  хажуудах `appsettings.json`-ийг хэрэглэгч засаж чадна — MSIX багцад файл зөвхөн уншигдана.
  `AppConfig.kt`-ийн `prefs()` дуудагчгүй үлдсэн. `BRAND_NAME` орчны хувьсагч (macOS-ийн menu bar
  дахь нэр) хэвээр — харагдах шошго л. Apple-ийн Debug build pin шалгахгүйгээс гадна серверийн
  гэрчилгээг огт үнэлэлгүй хүлээж авдаг (`PinnedSessionDelegate`-ийн `#if DEBUG`) — тайлбар нь
  «системийн trust хэвээр» гэдэг; энэ өөрчлөлтөд хөндөөгүй.
