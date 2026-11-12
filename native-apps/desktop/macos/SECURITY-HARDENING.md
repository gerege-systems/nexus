# NexusDesktop (macOS) — Security Hardening

Энэ баримт нь macOS desktop клиентийн аюулгүй байдлын audit болон hardening-ийн
төлөвлөгөө, хэрэгжүүлэлтийг тэмдэглэнэ. (iOS клиенттэй parity, defense-in-depth.)

> **Гарал үүсэл.** Энэ файл ба доорх SEC-1/2/3 хэрэгжилтүүд нь e-ID Mongolia-гийн
> клиентээс порт хийгдсэн. 2026-09-05-нд Nexus-ын бодит байдалд тааруулж
> залруулсан: хост нэрс, pinning-ийн opt-in гарц, гарын үсгийн мөр гурав нь
> порт хийгдсэн хэвээрээ үлдэж, байхгүй зүйлийг «✅» гэж бичсэн байв.

> ⚠️ **Гол зарчим:** client-side hardening нь бинартай суусан тэвчээртэй
> халдагчийг **зогсоохгүй — зөвхөн зардлыг өсгөнө.** Эцсийн эх сурвалж нь
> **server-side** (HMAC, session/token validation, ирээдүйд device attestation).

## Baseline (audit олдвор)

| Хэсэг | Төлөв |
|---|---|
| TLS cert pinning | ✅ SEC-1 — Release-д үргэлж асаалттай (ажиллах үеийн унтраалга 2026-11-12-нд хасагдсан); Debug-д алгасна |
| Hardened Runtime | ✅ On — library validation идэвхтэй (DYLD injection ихэвчлэн блок) |
| Code signature / notarize | ❌ **Байхгүй.** `build.sh` нь `CODE_SIGNING_ALLOWED=NO`, `native-release.yml`-ийн артефакт нь `macos-arm64-unsigned`. Gatekeeper-ийн зам хараахан шийдэгдээгүй |
| App Sandbox | ✅ Асаалттай (`NexusDesktop.entitlements`: `app-sandbox`, `network.client`, `files.user-selected.read-write`, `files.downloads.read-write`). Гарын үсэггүй build-д entitlement үйлчлэхгүй — доорх мөр |
| Хадгалалт | Keychain-д зөвхөн identity snapshot (нэр, иргэний дугаар, РД), `WhenUnlockedThisDeviceOnly`. Bearer, device secret, HMAC түлхүүр **байхгүй** — клиент нууц барьдаггүй. Жинхэнэ session (`session_token` cookie) Keychain-д биш, WebKit-ийн cookie санд ([native клиентүүд](../../README.md), 2-р зарчим) |
| Anti-debug / runtime integrity | ✅ Нэмэгдсэн (SEC-2) |
| Root / SIP signal | ✅ Нэмэгдсэн (SEC-3) |
| String obfuscation | ✅ Pin/requirement/dylib нэр XOR (SEC-3) |

## SEC-1 — TLS certificate pinning (P0)

- `Infrastructure/Security/Pinning/SPKIHash.swift` — cert-ийн SubjectPublicKeyInfo
  SHA-256 (base64). EC P-256/P-384 + RSA-2048/4096 ASN.1 prefix. (iOS-оос порт.)
- `Infrastructure/Security/Pinning/PinnedSessionDelegate.swift` — `URLSessionDelegate`,
  chain-walk, гинжний **дурын** pin (leaf эсвэл issuer) таарвал зөвшөөрнө.
  **DEBUG-д bypass** (dev loop).
- **Release-д үргэлж асаалттай** (2026-11-03-аас анхдагч, Windows-тэй ижил). Pin-үүд нь
  ISRG-ийн үндсүүд; nexus.gerege.net-ийн гинжтэй тулгаж шалгасан. 2026-11-12 хүртэл
  `UserDefaults["security.tlsPinning"] = false` унтрааж system trust-аар явуулдаг байв —
  Release build-д тэр унтраалга байхгүй болсон (`defaults write` хийж чадах хэн ч pin-ийг
  унтраадаг байв). TLS шалгадаг proxy-ийн ард native нэвтрэлт ажиллахгүй.
- Pin багц (`Obfuscated.pins`): **ISRG Root X1, X2, YE** — гурвуулаа үндэс, завсрын
  гэрчилгээ байхгүй (`native-apps/shared/tls_pins.json`). Эхэндээ Let's Encrypt-ийн
  E7 + E8 завсрынх байсан бөгөөд `nexus.gerege.net` YE2-оор гарын үсэг зурагдахад
  таарахаа больж, Release build нэвтрэх дэлгэц дээр «A TLS error caused the secure
  connection to fail» өгч байв — завсрынхыг хасаж үндсээр сольсон шалтгаан нь тэр.
  Windows (`appsettings.json` → `CertificateSpkiPins`), Android (`Generated.kt`) ижил
  багцтай; гурвын таарлыг CI шалгана (`scripts/check-shell-contract.mjs`).
- `Core/Network/APIClient`-ийн `URLSession`-д delegate залгасан.

**Хамрах хүрээ.** Pinning нь `URLSession`-ий дуудлагад л үйлчилнэ. Ажлын мужийг
үзүүлдэг `WKWebView` нь өөрийн сүлжээний стектэй бөгөөд системийн trust store-оор
явна — өөрөөр хэлбэл дэлгэцийн ихэнх агуулга pin-ий гадна байна.

Pin шинэчлэх (CA ротац): эх нь `native-apps/shared/tls_pins.json` — тэнд нэмээд
`Obfuscated.pins` (XOR) ба Windows-ийн `appsettings.json`-ийг дагуулна; iOS энэ
файлыг шууд хуваалцдаг. Дараалал ба `openssl` тушаал: `docs/SHELL_CONTRACT.md` §8a.

## SEC-2 — Anti-debug + runtime integrity (P1)

`Infrastructure/Security/Integrity/SecurityGuard.swift`:
- **Debugger detect** — `sysctl(KERN_PROC, P_TRACED)`.
- **Debugger attach хориглох** — `ptrace(PT_DENY_ATTACH)` эрт `main`-д.
- **Өөрийн гарын үсэг batalgaa** — `SecCodeCopySelf` + `SecStaticCodeCheckValidity`,
  requirement: Apple anchor + team OU `CQTHTD6YJQ`.
- **DYLD injection** — `DYLD_INSERT_LIBRARIES` env + ачаалагдсан image-ийн **файлын нэр**
  сэжигтэй эсэх. Хавтасны замыг тулгахгүй (2026-11-12): needle-үүд нь энгийн үг
  (`frida` бол хүний нэр, `reveal`, `substitute` бол хавтасны нэр), image 0 нь аппын өөрийн
  executable тул бүтэн замаар тулгахад `frida` нэртэй хэрэглэгчийн home доторх апп, эсвэл
  «Reveal» нэртэй дискэн дээрх апп «injected» болж эхлэхдээ гардаг байв.
- **Enforce:** зөвхөн Release (`#if !DEBUG`). Илрэхэд → аль шалгалт унасныг (injection бол
  image-ийн файлын нэрийг) `os.Logger`-т (subsystem `mn.gerege.nexus.desktop`, category
  `SecurityGuard`) бичиж, гарч буйгаа `NSLog`-оор хэлээд `exit`. Keychain, session-д
  хүрэхгүй (өмнө энд «session устгах» гэж бичсэн байсан нь кодод байгаагүй). Хэрэглэгчид
  харагдах мессеж байхгүй — шалтгааныг Console.app-аас харна.

## SEC-3 — Env integrity + obfuscation (P2)

- **Root** — `getuid()==0` → татгалзах signal.
- **SIP** — best-effort (`csr_get_active_config` SPI) → degrade signal.
- **String obfuscation** — pin hash, requirement string, dylib нэрсийг XOR-оор
  далдалж runtime-д угсарна (`strings`-д plaintext харагдахгүй).
- **Хоёр цэг** — `SecurityGuard.enforce()` апп эхлэхэд (`GeregeApp.init`) ба бүрхүүл
  гарч ирэхэд (`ShellView.onAppear`) дуудагдана. Самбар, токеноор гарын үсэг зурах
  хуудсууд 2026-10-15-нд хасагдсан тул тэнд дуудлага байхгүй.

## Хязгаарлалт ба анхаарах зүйл

- Бүх шалгалт Release-д хүчтэй, **DEBUG-д унтраалттай** (Xcode debug, dev loop эвдэхгүй).
- Notarization, crash reporter-т саад болохгүй (ptrace/SecCode зөвшөөрөгдсөн).
- Anti-tamper нь **deterrent** — server-side enforcement үргэлж нэн тэргүүн.
- Pin ротац: багц нь зөвхөн үндэс тул LE-ийн leaf ба завсрын гэрчилгээний ротац
  клиентийг унагахгүй; ISRG үндэс солигдох, эсвэл сервер өөр CA руу шилжих үед л
  заавал шинэчилнэ — дараалал нь `docs/SHELL_CONTRACT.md` §8a-д.
- **SEC-2-ийн гарын үсгийн шалгалт өнөөдөр ажиллах боломжгүй**: `SecCodeCopySelf`
  requirement нь team OU `CQTHTD6YJQ`-г шаарддаг ч бүтээгдсэн бинарь гарын үсэггүй.
  Nexus өөрийн Developer ID авах хүртэл энэ шалгалт Release-д бүтэлгүйтэх эсвэл
  утгагүй байна — гарын үсгийн ажилтай хамт дахин үзэх зүйл.
