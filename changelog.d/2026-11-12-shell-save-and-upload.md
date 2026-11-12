### Fixed — Апп дотор файл хадгалах, оруулах ажилладаг болсон (2026-11-12)

- **Юу:** вэбийн `saveBlob` (гарын үсэгтэй PDF, гарын үсгийн лог ба тайлангийн CSV, Drive-ийн файл)
  бүрхүүл `fs.save` зарласан үед гүүрийн `fs.saveAs`-ээр — бүрхүүлийн өөрийн «хадгалах» цонхоор —
  явдаг болов; хөтөч дээр ба `fs.save` зарлаагүй бүрхүүлд (Windows) өмнөх `<a download>` хэвээр.
  macOS бүрхүүл `fs.saveAs`-ийг хэрэгжүүлж (`NSSavePanel`) зарладаг болсон. `<input type="file">`
  macOS (`WKUIDelegate`-ийн open panel) ба Android (`WebChromeClient.onShowFileChooser`) дээр
  системийн файл сонгогчийг нээдэг болсон.
- **Яагаад:** `saveBlob` нь `blob:` хаягтай холбоос дардаг байв. Apple-ийн бүрхүүлүүд тэр шилжилтийг
  навигацийн дүрмээр хаядаг, Android WebView-д таталт хүлээн авагч байхгүй — иргэн гарын үсэг зурсан
  баримтаа апп дотроос хадгалж чаддаггүй, алдаа ч гардаггүй байсан. `fs.saveAs` iOS, Android дээр
  хэрэгжсэн боловч вэб талд нэг ч дуудагчгүй байв. macOS ба Android-ийн webview өөрийн файл
  сонгогчгүй тул «Файл сонгох» дарахад юу ч болдоггүй байсан.
- **Зан төлөв:** хүн хадгалах цонхыг хаавал (`Cancelled`) алдаа биш. 15 MB-аас их файл (гүүрийн
  хязгаар; гарын үсгийн PDF 25 MB хүртэл байж болно), эсвэл бүрхүүл бичиж чадаагүй бол `saveBlob`
  reject хийж, дуудагч өөрийн алдааны төлөвөө үзүүлнэ — холбоос руу буцахгүй, учир нь тэр нь апп
  дотор чимээгүй хаягдана. Файл сонгогч зөвхөн гол frame-д өөрийн origin байх үед нээгдэнэ
  (`WorkAreaPolicy.acceptsFileChooser`, Swift ба Kotlin дээр ижил тесттэй); навигацийн allowlist
  өөрчлөгдөөгүй. Гэрээний хувилбар 1.6 хэвээр: шинэ method, capability алга — macOS байгаа
  method-ыг хэрэгжүүлсэн, §5-д 15 MB ба `Cancelled`-ийг бичсэн.
- **Хаана:** `frontend/src/shell/save-blob.ts` (`shared/`-аас зөөсөн: `shared` нь `shell`-ийг
  импортолж болохгүй), `frontend/src/features/integrations/drive-files-dialog.tsx` (өөрийн хуулбарыг
  хассан), дуудагчдын `await`; `native-apps/desktop/macos/Features/Platform/PlatformView.swift`,
  `native-apps/shared/GeregeShellKit` (`ShellManifest.macOS`, `WorkAreaPolicy`);
  `native-apps/mobile/android/…/ui/PlatformScreen.kt`, `DocumentTools.kt`, `shell/WorkAreaPolicy.kt`;
  [SHELL_CONTRACT §5, §8.9, §9](../docs/SHELL_CONTRACT.md), [MACOS.md](../docs/native/MACOS.md),
  [ANDROID.md](../docs/native/ANDROID.md).
- **Хэрхэн шалгасан:** `frontend/tests/save-blob.test.ts` (хөтөч, `fs.save`-гүй бүрхүүл, гүүрээр
  хадгалах, цуцлах, алдаа, 15 MB) — CI дээр гүйнэ. `swift test` (GeregeShellKit, 25 тест) ба macOS
  эх кодын төрөл шалгалт (`swiftc -typecheck`, SDK 15.2 ба 26) локалд ногоон.
  `node scripts/check-shell-contract.mjs`, `gen-shell.mjs` (үүсгэгдсэн файл өөрчлөгдөөгүй),
  `check-native-tests.mjs`, `check-doc-links.mjs` ногоон. Kotlin (`WorkAreaPolicyTest`,
  `AcceptedMimeTypesTest`) ба vitest зөвхөн CI дээр. Төхөөрөмж дээр гараар туршаагүй.
- **Үлдсэн:** микрофон (`/work`-ийн дуут даалгавар, `getUserMedia`) ба вэбийн камер (QR скан) апп
  дотор ажиллахгүй хэвээр — гурван платформд шинэ зөвшөөрөл, macOS-д sandbox entitlement, store-ийн
  нууцлалын мэдүүлэг шаардах тул тусдаа өөрчлөлт. 15 MB-аас том файлыг апп дотор хадгалах зам алга.
  Windows өөрчлөгдөөгүй (WebView2 өөрийн таталт, файл сонгогчтой). `document.scan`-ийг вэб талд
  дуудах функц одоогоор алга.
