# Хуваалцсан бүрхүүл: GeregeShellKit ба bridge

Дөрвөн native клиент (macOS, iOS, Android, Windows) нэг гүүрийн скрипт, нэг
navigation дүрэм, нэг pin багцыг хуваалцдаг. Энэ хуудас тэдгээр хаана
амьдардаг, яаж үүсгэгдэж суудаг, CI юуг тулгадгийг тайлбарлана. Кодоос уншиж
бичсэн (2026-11-19) — зорилго биш, одоогийн байдал. Гэрээ өөрөө (method,
capability, аюулгүй байдлын дүрэм) [SHELL_CONTRACT.md](../SHELL_CONTRACT.md)-д.

[Баримтын төв](../README.md) · [Native клиентүүд](../../native-apps/README.md) ·
[iOS апп](IOS.md) · [Android апп](ANDROID.md)

---

## `native-apps/shared/` дотор юу байна

| Файл | Үүрэг | Хэн уншина |
|---|---|---|
| `gerege-shell-bridge.js` | `window.GeregeShell`-ийг тодорхойлох ГАНЦ скрипт | `gen-shell.mjs` → гурван хэл |
| `device_lines.json` | Төхөөрөмжийн шугамууд + ажлын мужийн `workArea.authOrigins` | `gen-shell.mjs`; web хуулбар `frontends/classic/src/shell/device-line.ts` |
| `tls_pins.json` | Native HTTP клиентийн SPKI-SHA256 pin | `gen-shell.mjs`, `check-shell-contract.mjs` |
| `gen-shell.mjs` | Дээрх гурвыг Swift/Kotlin/C# тогтмол болгоно | CI `guard` job |
| `platform-matrix.json` | Клиент бүр гүүрээр юу зарладаг, аюулгүй байдлын ямар шинжтэй — зөрүүг хөтлөх хүснэгт (доор) | хүн; `check-shell-contract.mjs` |
| `GeregeShellKit/` | macOS ба iOS-ийн WebKit-гүй, тестлэгдэх хэсэг (SPM) | `desktop/macos`, `mobile/ios` |
| `IPC_CONTRACT.md` | Гэрээ рүү заасан богино тэмдэглэл | хүн |

Бүх клиент нэг гарал дээр, шугамыг UA хэлнэ (`device_lines.json`-ийн тайлбар);
`IPC_CONTRACT.md` 2026-11-12-нд тэгж засагдсан. Эх сурвалж нь гэрээ.

## Гүүрийн скрипт — нэг эх, гурван хуулбар

Гараар хуулсан гүүр салбарладаг: macOS бүрхүүл жилийн турш message handler
бүртгэсэн байхад ямар ч клиент `window.GeregeShell`-ийг тодорхойлдоггүй байсан,
юу ч улаан болоогүй (`gen-shell.mjs`-ийн тайлбар). Тиймээс хуулбарыг үүсгэнэ:

```bash
node native-apps/shared/gen-shell.mjs
```

| Гаралт | Клиент |
|---|---|
| `shared/GeregeShellKit/Sources/GeregeShellKit/Generated.swift` → `GeneratedShell.bridgeScript`, `.authOrigins`, `.tlsPins` | macOS, iOS |
| `mobile/android/.../shell/Generated.kt` → `GeneratedShell.BRIDGE_SCRIPT`, `AUTH_ORIGINS`, `TLS_PINS` | Android |
| `desktop/windows/src/NexusDesktop.Presentation/Shell/GeneratedShell.cs` → `BridgeScript`, `AuthOrigins`, `TlsPins` | Windows |

Скрипт raw string literal-д шууд ордог тул генератор дараахыг шаардаж,
зөрвөл алдаа өгнө (escape хийхгүй): зөвхөн хэвлэгдэх ASCII, `$` байхгүй
(Kotlin), гурван давхар хашилт байхгүй, `/*__GEREGE_SHELL_CONFIG__*/ null`
тэмдэг хэвээр. `authOrigins` бүр зам, `/`-гүй цэвэр `https` origin; pin бүр
base64 SHA-256.

**Тохиргоо.** Native тал тэмдгийг JSON объектоор солино (мөр залгахгүй, §8.3):

```json
{"version":"1.6","platform":"ios","formFactor":"mobile","origin":"https://nexus.gerege.net",
 "methods":[…],"events":[],"capabilities":[…]}
```

Swift `ShellScript.source(manifest:formFactor:origin:)`, Kotlin
`ShellScript.source(...)` (`WorkAreaPolicy.kt`), C# `ShellScript.Source(...)`
(`WorkAreaPolicy.cs`). `methods`/`capabilities` нь клиентийн `ShellManifest`-ээс.

**Скрипт өөрөө** юу ч хийхгүй буцна, хэрэв: тохиргоо алга, `window.top !== window`,
`location.origin !== config.origin`, `GeregeShell` аль хэдийн бий, эсвэл
тээвэр олдсонгүй. Тээврийг document start дээр нэг удаа илрүүлж лавлагааг
барина — хуудас дараа нь сольж чадахгүй. Зарлаагүй method native руу
илгээгдэлгүй reject; `__geregeShellResolve` id бүрийг нэг л удаа шийднэ;
`__geregeShellEmit` зөвхөн зарласан event. Объект `Object.freeze`, гурван
глобал бичигдэхгүй.

## Платформ бүрт хэрхэн суудаг

| Клиент | Inject | Web → native | Мессеж хүлээн авах шалгалт |
|---|---|---|---|
| macOS (`PlatformView.swift`), iOS (`MobilePlatformPage.swift`) | `WKUserScript(.atDocumentStart, forMainFrameOnly: true)` | `webkit.messageHandlers.geregeShell` (`ShellContract.messageHandlerName`) | `frameInfo.isMainFrame` + `securityOrigin` → `WorkAreaPolicy.acceptsBridgeMessage`, `ShellRequest.parse` |
| Android (`shell/ShellBridge.kt`) | `WebViewCompat.addDocumentStartJavaScript(…, rules = {ownOrigin})` | `geregeShellNative.postMessage(JSON string)` (`addWebMessageListener`) | origin rule + `isMainFrame` + `sourceOrigin`, `ShellRequest.isValidId/isValidMethod` |
| Windows (`PlatformPage.xaml.cs`) | `AddScriptToExecuteOnDocumentCreatedAsync` | `chrome.webview.postMessage` | гэрээний §9 |

Скриптийг анхны навигациас ӨМНӨ суулгана. Android дээр WebView
`WEB_MESSAGE_LISTENER` эсвэл `DOCUMENT_START_SCRIPT`-ийг дэмжихгүй бол гүүр
огт суухгүй — web тал fallback-аа ажиллуулна. Native хариу нь
`ShellScript.resolveCall(id, ok, value)` — аргумент бүр JSON; кодлогдохгүй утга
reject болно.

## GeregeShellKit (macOS + iOS)

Цэвэр Foundation: WebKit төрлүүд аппад үлдэж, `WKNavigationAction` /
`WKScriptMessage`-ийг энэ багцын утга руу хөрвүүлнэ — тиймээс цонхгүй тестлэгдэнэ.

| Төрөл | Үүрэг |
|---|---|
| `ShellManifest` (`.macOS`, `.iOS`) | Клиентийн зарлах method/event/capability — `shell-manifest:begin/end` тэмдэгтэй |
| `ShellContract` | `version = "1.6"`, handler нэр `geregeShell` |
| `ShellRequest` | Дугтуй: `id` `[A-Za-z0-9_-]{1,128}`, `method` (+`.`) ≤ 64, `params` объект/байхгүй; бусдыг хариугүй хаяна |
| `ShellScript` | Тохиргоотой скрипт, `resolveCall` |
| `WebOrigin`, `WorkAreaPolicy` | Scheme+host+порт; `https` эсвэл loopback `http`; гол frame / дэд frame / шинэ цонхны шийдвэр (§8.5) |
| `AuthCallback` | `<scheme>://auth[?sessionId=…]` ба `https://<BrandAppLinksHost>/auth/eid/callback` — хатуу хэлбэр |
| `WorkAreaLink` | https холбоос → зөвхөн зам+query (≤ 2048), `//` ба `\` хаана |

Android-д ижил дүрмүүд `shell/*.kt`-д (Android-ын `ShellManifest.ANDROID` нь
`WorkAreaPolicy.kt`-д), Windows-д `WorkAreaPolicy.cs`-д. Тестүүд ижил
тохиолдлуудыг гурван хэл дээр шалгана: `swift test`
(`GeregeShellKitTests.swift`), `./gradlew test`, `dotnet test`.

## Төхөөрөмжийн шугам — `device_lines.json`

Native талын цорын ганц эх; web хуулбар нь `frontends/classic/src/shell/device-line.ts` —
шугам нэмэхэд хоёуланг засна. Шугам нь form factor-ыг нэрлэнэ. Ширээний апп
(macOS, Windows) ба гар утасны апп (iOS; Android дараа нь) 2026-11-03-аас шугам
биш — «Nexus Work» (`/work`). Бүрэн хүснэгт: [native клиентүүд](../../native-apps/README.md).

| Шугам | `app` | `platforms` | `userAgent` | `home` |
|---|---|---|---|---|
| `kiosk` | NexusKiosk | windows, android | `GeregeShell/kiosk` | `/` — клиент алга |

**`workArea.authOrigins`** — гол frame үлдэж болох ГАДААД origin-ууд (өөрийн
суурь хаяг үргэлж зөвшөөрөгдөнө). Одоо **хоосон** нь санаатай: e-ID нь push/QR
poll бөгөөд redirect хийдэггүй, шугам дээр web-ийн `/login` хаалттай, Google
embedded webview-г өөрөө татгалздаг. Нэмсэн origin гүүрт хэзээ ч хүрэхгүй.
Нэмсний дараа `gen-shell.mjs` ажиллуулна.

## TLS pinning — `tls_pins.json`

Зөвхөн native HTTP клиент; ажлын муж (webview) pin хийгдэхгүй (§8a).
Pin нь **үндэс** — ISRG Root X1, X2, YE — учир нь leaf 60–90 хоногт, LE-ийн
завсрын гэрчилгээ жилд эргэдэг; завсрыг pin хийснээр клиент нэг удаа түгжигдсэн.
Гинжний дурын гэрчилгээ таарвал хүчинтэй.

| Клиент | Pin хаанаас | Идэвхжүүлэх |
|---|---|---|
| macOS, iOS | `Obfuscated.swift` (XOR) → `PinnedSessionDelegate` | Release-д үргэлж ON; DEBUG-д алгасна |
| Android | `Generated.kt` `TLS_PINS` → OkHttp `CertificatePinner` | Release-д үргэлж ON (`TlsPinning.enabled`); Debug-д алгасна |
| Windows | `appsettings.json` `CertificateSpkiPins` | `Security.RequireCertificatePinning`, анхдагч ON; Release build зөвхөн `appsettings.json`-оос уншина |

Ажиллах үеийн унтраалга байхгүй (2026-11-12 хүртэл Apple ба Android клиентэд
`security.tlsPinning = false` байв). Android-ын Debug build системийн trust-аар явна.
Эргүүлэх журам (нэмэх → гаргах → хүлээх → серверийн гинж солих → хуучныг хасах), pin
таарахгүй үед клиент бүр юу харуулдаг, pin тооцох `openssl` тушаал —
[SHELL_CONTRACT §8a](../SHELL_CONTRACT.md)-д; товчлол нь `tls_pins.json`-ийн тайлбарт.
`Obfuscated.swift` ба `appsettings.json`-ийг гараар шинэчилнэ; гурвын таарлыг CI шалгана.

## Орчуулга — клиент бүр өөрийн мөрөө барина

Нэвтрэх дэлгэцийн мөрүүд клиент бүрт гараар бичигдсэн: Swift-д `loc.pick("mn", "en")`
ба `LocalizationService`, Android-д `res/values*/app_strings.xml`, Windows-д
`Strings/<culture>/Resources.resw`. Вэбийн толиос үүсгэгддэг хуулбар байхгүй.

Экспортын алхам байхгүй. 2026-11-12 хүртэл синкийн скрипт frontend-ийн экспортлогчийг
ажиллуулж үүсгэсэн JSON-ийг шинэчилдэг, CI түүний шинэ эсэхийг шалгадаг байв. Тэр файлуудыг
ямар ч клиент уншдаггүй байсан тул экспортлогч, гаралтын хавтас, скрипт, CI-ийн алхам бүгд
хасагдсан.

## Платформын матриц — клиент бүр юугаараа ялгаатай

Дөрвөн клиент зориуд ижил биш: гүүрээр өөр зүйл зарлана, аюулгүй байдлын шинж нь өөр.
Зөрүүг хөтлөх ганц газар нь [`platform-matrix.json`](../../native-apps/shared/platform-matrix.json)
— клиентийн зан төлөвийг өөрчлөхдөө тэнд мөрийг нь засаж, доорх хүснэгтийг дагуулна.
Гүүрийн хэсэг (method, event, capability) нь [SHELL_CONTRACT §9](../SHELL_CONTRACT.md)-ийн
хүснэгттэй ижил эхээс — клиентийн `shell-manifest` зарлалаас; JSON дахь `bridge` хуулбарыг
CI зарлалтай тулгана. Доорх нь `features`:

<!-- platform-matrix:begin -->
| Түлхүүр | Шинж | macOS | iOS | Android | Windows |
| --- | --- | --- | --- | --- | --- |
| `tlsPinning` | TLS pinning (зөвхөн native HTTP дуудлага) | Release-д үргэлж | Release-д үргэлж | Release-д үргэлж | appsettings.json-оор, анхдагч асаалттай |
| `ownerGate` | Эзний хаалга (биометр эсвэл төхөөрөмжийн код) — дэлгэцийг түгжинэ, session-ийг биш | апп нээгдэхэд л | нээгдэхэд ба арын горимоос буцахад | нээгдэхэд ба арын горимоос буцахад | байхгүй; 15 минут сул зогсвол гаргана |
| `identityStore` | Identity snapshot-ийн хадгалалт | Keychain, ThisDeviceOnly | Keychain, ThisDeviceOnly | Keystore-ийн AES-GCM түлхүүрээр шифрлэсэн prefs | DPAPI vault |
| `sessionStore` | Session cookie хаана амьдардаг | WebKit-ийн cookie сан | WebKit-ийн cookie сан | WebView-ийн CookieManager | WebView2-ийн профайл ба DPAPI vault |
| `sessionBackup` | Session төхөөрөмжийн нөөцлөлтөөс хасагдсан | үгүй | тийм | тийм | үгүй |
| `passwordSignIn` | Имэйл ба нууц үгээр нэвтрэх (store-ийн шалгалтын бүртгэл) | тийм | тийм | үгүй | үгүй |
| `fileUpload` | Файл оруулах (вэбийн file input) | бүрхүүл NSOpenPanel нээнэ | WKWebView-ийн өөрийнх | бүрхүүл системийн сонгогч нээнэ | WebView2-ийн өөрийнх |
| `fileSave` | Файл хадгалах | гүүрийн fs.saveAs | гүүрийн fs.saveAs | гүүрийн fs.saveAs | гүүрээр биш; WebView2-ийн татах цонх |
| `screenProtection` | Дэлгэцийн агшин, апп сэлгэгчээс халхлах | үгүй | апп сэлгэгчид халхална | FLAG_SECURE | үгүй |
| `antiTamper` | Debugger, injection, гарын үсгийн шалгалт | Release-д: илэрвэл гарна | үгүй | үгүй | эхлэхэд бүртгэнэ, зогсоохгүй |
<!-- platform-matrix:end -->

`check-shell-contract.mjs` хүснэгтийн мөр бүрийг JSON-ий мөртэй үг үсгээр тулгана (`guard` job).
Тулгаж **чадахгүй** зүйл нь утга өөрөө үнэн эсэх — тэр нь кодыг өөрчилсөн хүний хариуцлага.
Windows-ийн файл оруулах, хадгалах хоёр нь бүрхүүлийн код биш, WebView2-ийн анхдагч зан төлөв —
төхөөрөмж дээр шалгаагүй. Session ба хаалганы дэлгэрэнгүй: [native клиентүүд](../../native-apps/README.md),
2-р зарчим; pinning: [SHELL_CONTRACT §8a](../SHELL_CONTRACT.md).

## CI шалгалтууд

`main`-ийн branch protection `native-clients.yml`-ийн дөрвөн job-ыг шаарддаг: `guard`
(нэр нь «Every client with tests runs them»), `macos`, `windows`, `android` — нэрийг нь бүү
соль. `guard` PR бүрд бүтнээр ажиллана. Гурван build job нь native зам (`native-apps/**`,
workflow өөрөө, хоёр шалгагч скрипт, `shell.ts`, `SHELL_CONTRACT.md`) хөндөгдсөн PR-д л
ажиллана: `changes` job (ubuntu) нэг удаа шийдэж, бусад PR-д гурвуулаа **job-ын** `if:`-ээр
алгасагдана — runner асахгүй, GitHub «skipped» гэж мэдээлэх нь шаардлагатай шалгалтыг хангана.
`changes` өөрөө унавал build-үүд алгасагдахгүй, ажиллана (2026-11-12 хүртэл macOS ба Windows
runner PR бүрд асаж, алхам бүрээ алгасдаг байв).

`guard` job (ubuntu):

```bash
node scripts/check-native-tests.mjs
node scripts/check-shell-contract.mjs
node native-apps/shared/gen-shell.mjs  && git diff --exit-code -- native-apps
node scripts/check-teams-package.mjs
```

Сүүлийнх нь Microsoft Teams-ийн аппын багцыг (`native-apps/teams`) барьж, manifest-ийн
талбар ба архив дахь хоёр дүрсийг шалгана.

**`check-shell-contract.mjs`** — `frontends/classic/src/shell/shell.ts` (`SHELL_METHODS`,
`SHELL_EVENTS`, `SHELL_CAPABILITIES`) эрх мэдэлтэй, бусад нь түүнтэй таарна:

1. Capability бүр `CAPABILITY_METHODS`-д, method бүр аль нэг capability-д эсвэл
   `CAPABILITY_FREE` (`auth.reLogin`, `auth.lock`, `menu.changed`)-д.
2. `SHELL_CONTRACT.md` §4–§6-ийн хүснэгт `shell.ts`-тэй яг таарна.
3. Клиент бүрийн `shell-manifest` блок: нэр бүр `shell.ts`-д, зарласан method
   бүр handler файлд `"method"` мөрөөр, capability нь method нь баригдсан үед л.
   §9-ийн хүснэгт эндээс үүснэ — `--write`-аар дахин зурна.
4. Pin: `tls_pins.json` = Windows `appsettings.json` = `Obfuscated.swift` (XOR задалж).
5. Гүүрийн скриптийг `node:vm`-д ажиллуулж: гадаад origin, дэд frame, тээвэргүй
   үед объект алга; freeze; давхар inject; зарлаагүй method илгээгдэхгүй;
   нэг удаа шийдэх; зарласан event л; WebView2 ба Android тээвэр.

**`check-native-tests.mjs`** — Windows-ийн таван тест 2026-09-05 хүртэл нэг ч
удаа гүйгээгүйн хариу. Хоёр дүрэм: (1) тест файлтай клиент workflow-д тестийн
алхамтай байх (`swift test`, `dotnet test`, `gradlew … test`, `xcodebuild … test`
+ тэр алхмын `working-directory`); (2) тестгүй клиент `clientsWithoutTests`-д
шалтгаантайгаа нэрлэгдэх. Одоо тэнд `desktop/macos`, `mobile/ios` хоёр;
тест нэмэгдмэгц жагсаалтаас хасахыг скрипт шаардана.

## Шинэ bridge method нэмэх

Дээрх шалгалтуудаас гарах дараалал:

1. `frontends/classic/src/shell/shell.ts`-д method (ба шаардлагатай бол capability) нэмнэ.
2. `SHELL_CONTRACT.md` §4/§5-д мөр нэмж, хувилбарын дүрмийн (§7) дагуу
   гэрээний хувилбарыг гурван газарт шинэчилнэ: Swift `ShellContract.version`,
   Kotlin `CONTRACT_VERSION`, C# `ContractVersion`.
3. Шинэ capability бол `check-shell-contract.mjs`-ийн `CAPABILITY_METHODS`-д.
4. Клиентийн `ShellManifest`-д нэрийг нэмж, handler-ийн `switch`/`when`-д
   хэрэгжүүлнэ.
5. `node scripts/check-shell-contract.mjs --write` — §9-ийн хүснэгт.
