# Хуваалцсан бүрхүүл: GeregeShellKit ба bridge

Дөрвөн native клиент (macOS, iOS, Android, Windows) нэг гүүрийн скрипт, нэг
navigation дүрэм, нэг pin багцыг хуваалцдаг. Энэ хуудас тэдгээр хаана
амьдардаг, яаж үүсгэгдэж суудаг, CI юуг тулгадгийг тайлбарлана. Кодоос уншиж
бичсэн (2026-10-28) — зорилго биш, одоогийн байдал. Гэрээ өөрөө (method,
capability, аюулгүй байдлын дүрэм) [SHELL_CONTRACT.md](../SHELL_CONTRACT.md)-д.

[Баримтын төв](../README.md) · [Native клиентүүд](../../native-apps/README.md) ·
[iOS апп](IOS.md) · [Android апп](ANDROID.md)

---

## `native-apps/shared/` дотор юу байна

| Файл | Үүрэг | Хэн уншина |
|---|---|---|
| `gerege-shell-bridge.js` | `window.GeregeShell`-ийг тодорхойлох ГАНЦ скрипт | `gen-shell.mjs` → гурван хэл |
| `device_lines.json` | Төхөөрөмжийн шугамууд + ажлын мужийн `workArea.authOrigins` | `gen-shell.mjs`; web хуулбар `frontend/src/shell/device-line.ts` |
| `tls_pins.json` | Native HTTP клиентийн SPKI-SHA256 pin | `gen-shell.mjs`, `check-shell-contract.mjs` |
| `gen-shell.mjs` | Дээрх гурвыг Swift/Kotlin/C# тогтмол болгоно | CI `guard` job |
| `GeregeShellKit/` | macOS ба iOS-ийн WebKit-гүй, тестлэгдэх хэсэг (SPM) | `desktop/macos`, `mobile/ios` |
| `IPC_CONTRACT.md` | Гэрээ рүү заасан богино тэмдэглэл | хүн |
| `app_config.json` | Цонхны хэмжээ, платформын тодорхойлолт | `native-apps`, `scripts`, CI дотор уншигч алга |

`IPC_CONTRACT.md`-ийн «зөв origin нь тухайн төхөөрөмжийн domain шугам» гэсэн
хэллэг нь 2026-10-15-аас өмнөх загвар: одоо бүх клиент нэг гарал дээр,
шугамыг UA хэлнэ (`device_lines.json`-ийн тайлбар). Эх сурвалж нь гэрээ.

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
| `desktop/windows/src/NexusGeregeDesktop.Presentation/Shell/GeneratedShell.cs` → `BridgeScript`, `AuthOrigins`, `TlsPins` | Windows |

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
| `RouteConfig` | `/.well-known/gerege-shell-routes.json`: `version: 1`, ≤ 100 дүрэм, `web` / `external` / `native:<a-z>`; хамгийн урт prefix; нэг ч муу дүрэм бол файлыг бүхэлд нь хаяна |
| `SavedItem` | `saved.put`-ийн хязгаар: ≤ 200 мөр, гарчиг ≤ 200, дэд ≤ 300, ≤ 6 мөр × 100 тэмдэгт |

Android-д ижил дүрмүүд `shell/*.kt`-д (Android-ын `ShellManifest.ANDROID` нь
`WorkAreaPolicy.kt`-д), Windows-д `WorkAreaPolicy.cs`-д. Тестүүд ижил
тохиолдлуудыг гурван хэл дээр шалгана: `swift test`
(`GeregeShellKitTests.swift`), `./gradlew test`, `dotnet test`.

## Төхөөрөмжийн шугам — `device_lines.json`

Native талын цорын ганц эх; web хуулбар нь `frontend/src/shell/device-line.ts` —
шугам нэмэхэд хоёуланг засна. Шугам нь form factor-ыг нэрлэнэ (Mac ба Windows
нэг `desktop`). Бүрэн хүснэгт: [native клиентүүд](../../native-apps/README.md).

| Шугам | `app` | `platforms` | `userAgent` | `home` |
|---|---|---|---|---|
| `desktop` | NexusGeregeDesktop | macos, windows | `GeregeShell/desktop` | `/edge/desktop` |
| `mobile` | NexusGeregeMobile | ios, android | `GeregeShell/mobile` | `/edge/mobile` |
| `kiosk` | NexusGeregeKiosk | windows, android | `GeregeShell/kiosk` | `/edge/kiosk` — клиент алга |

**`workArea.authOrigins`** — гол frame үлдэж болох ГАДААД origin-ууд (өөрийн
суурь хаяг үргэлж зөвшөөрөгдөнө). Одоо **хоосон** нь санаатай: eID нь push/QR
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
| macOS, iOS | `Obfuscated.swift` (XOR) → `PinnedSessionDelegate` | `UserDefaults["security.tlsPinning"]`, анхдагч OFF; DEBUG-д алгасна (системийн trust хэвээр) |
| Android | `Generated.kt` `TLS_PINS` → OkHttp `CertificatePinner` | `SharedPreferences["security.tlsPinning"]` (`eid.settings`), анхдагч OFF; Debug-д алгасна |
| Windows | `appsettings.json` `CertificateSpkiPins` | `Security.RequireCertificatePinning`, анхдагч ON |

Pinning OFF үед ч системийн гинжийн баталгаажуулалт хэвээр (`SecTrustEvaluateWithError`).
Эргүүлэх дараалал (нэмэх → гаргах → серверийн гинж солих → хуучныг хасах)
болон pin тооцох `openssl` тушаал `tls_pins.json`-ийн тайлбар ба §8a-д.
`Obfuscated.swift` ба `appsettings.json`-ийг гараар шинэчилнэ; гурвын таарлыг CI шалгана.

## Орчуулгын синк — `sync-i18n.sh`

Нэвтрэх дэлгэцийн орчуулга нь цөмийн frontend-ийн толь бичгээс
(`frontend/scripts/export-native-auth-i18n.mjs`) экспортлогдоно. `{brand}`,
`{eid}` тэмдэг экспортын мөчид задрах тул `BRAND_NAME`, `EID_PROVIDER` нь
серверийнхтэй ижил байх ёстой.

```bash
native-apps/sync-i18n.sh                    # цөм нь энэ репо
BRAND_NAME="<брэнд>" native-apps/sync-i18n.sh <цөмийн checkout>
```

- Анхдагч `BRAND_NAME="Gerege Nexus"`, `EID_PROVIDER` хоосон.
- Экспортлогчийг түр хавтаст ажиллуулна — цөмийн ажлын мод хөндөгдөхгүй.
- Зөвхөн энэ репод аль хэдийн байгаа файлыг дарж бичнэ; бусдыг «алгасав» гэж
  хэвлэнэ (Windows-ийн хуучин `Login*.resx` г.м. — хэвийн).
- Төгсгөлд `generated-i18n/`-д `{brand}`/`{eid}` үлдвэл exit 1.

`native-apps/generated-i18n/<хэл>.json` — 7 хэл (mn, en, ru, zh, fr, es, ar),
`auth.*` түлхүүрүүд. Гараар бүү зас.

## CI шалгалтууд

`.github/workflows/native-clients.yml`-ийн `guard` job (ubuntu):

```bash
node scripts/check-native-tests.mjs
node scripts/check-shell-contract.mjs
node native-apps/shared/gen-shell.mjs  && git diff --exit-code -- native-apps
bash native-apps/sync-i18n.sh          && git diff --exit-code -- native-apps/generated-i18n
```

**`check-shell-contract.mjs`** — `frontend/src/shell/shell.ts` (`SHELL_METHODS`,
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

1. `frontend/src/shell/shell.ts`-д method (ба шаардлагатай бол capability) нэмнэ.
2. `SHELL_CONTRACT.md` §4/§5-д мөр нэмж, хувилбарын дүрмийн (§7) дагуу
   гэрээний хувилбарыг гурван газарт шинэчилнэ: Swift `ShellContract.version`,
   Kotlin `CONTRACT_VERSION`, C# `ContractVersion`.
3. Шинэ capability бол `check-shell-contract.mjs`-ийн `CAPABILITY_METHODS`-д.
4. Клиентийн `ShellManifest`-д нэрийг нэмж, handler-ийн `switch`/`when`-д
   хэрэгжүүлнэ.
5. `node scripts/check-shell-contract.mjs --write` — §9-ийн хүснэгт.
