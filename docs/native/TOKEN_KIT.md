# Gerege Token Kit

`native-apps/desktop/gerege-token-kit` — USB смарт карт токентой (FEITIAN ePass2003 /
BioPass2003, ESPK байршуулалттай ҮГ-ийн токен) ярих Swift багц **GeregeTokenKit**.
Кодоос уншиж бичсэн (2026-10-28) — зорилго биш, одоогийн байдал.

[Native клиентүүд](../../native-apps/README.md) · [macOS апп](MACOS.md) ·
[Windows апп](WINDOWS.md)

---

## Юу вэ, хэн ашигладаг

Нэг library product, нэг test target (`Package.swift`, swift-tools 5.9). Платформ:
macOS 14, iOS 17. Гуравдагч багцгүй — `CryptoTokenKit`, `CryptoKit`, `CommonCrypto`, `dlopen`.

| Хэрэглэгч | Яаж | Юуг |
|---|---|---|
| macOS апп | `project.yml` → `packages.GeregeTokenKit.path: ../gerege-token-kit` | `TokenManager`, `BioPassDriver` (`Core/Token`) |
| iOS апп | — | Ашигладаггүй: iOS `project.yml` нь `Core/Token`-ийг хасдаг |
| Windows апп | — | Ашигладаггүй: өөрийн C# `Pkcs11Interop` + CNG (`Infrastructure/Tokens`) |

Багц хоёр замтай: **APDU** (`TKSmartCard`-аар картын командыг шууд, Secure Messaging-тэй)
ба **PKCS#11** (вендорын middleware-ийг `dlopen`). macOS апп өнөөдөр зөвхөн APDU замыг
дууддаг — PKCS#11-ийг ашигладаг «Токен уншигч» native дэлгэц 2026-10-15-нд хасагдсан
(`macos/CLAUDE.md`). Тэр зам багцад тесттэйгээ үлдсэн.

## API

### Илрүүлэлт ба session — `TokenManager.swift`

```swift
GeregeTokenKit.TokenManager.shared.getReaderNames()   // TKSmartCardSlotManager-ийн slot нэрс
GeregeTokenKit.TokenManager.shared.hasToken()         // уншигч >= 1
try await TokenManager.shared.withSession(readerIndex: 0) { card in … }  // beginSession/endSession
try await TokenManager.shared.getATR()
```

`hasToken()` нь **уншигч** байгаа эсэхийг л хэлнэ, карт таних эсэхийг биш. Уншигч алга бол
`TokenError.readerNotConnected`, slot/карт алга бол `.cardNotFound`.

### APDU — `APDUEngine.swift`, `SecureMessaging.swift`, `PCSCCardTransmitter.swift`

- `APDUCommand` (byte эсвэл hex-ээс), `APDUResponse` (`isSuccess`, `hexStatus`, `wipe()`),
  `APDUTransceiver.transmit`. `redactedDescription()` payload-ийг лог-д хэзээ ч гаргахгүй
  (PIN, түлхүүр байж болно).
- `SecureMessaging` — OpenSC `card-epass2003.c`-ийн порт: mutual auth (GET DATA → FIPS
  илрүүлэх → INITIALIZE UPDATE → EXTERNAL AUTH), APDU wrap/unwrap. Non-FIPS: 3DES-CBC +
  retail MAC, FIPS: AES-128-CBC + CBC-MAC.
- `CardTransmitter` protocol, `TKSmartCardTransmitter` adapter.
- Туслах: `hexToBytes`, `bytesToHex`, `constantTimeEquals`.

### Карт драйвер — `BioPassDriver.swift`

EnterSafe-FIPS applet (AID `entersafe-fips`), mutual auth-ийн дараа бүх APDU SM-ээр.

| Бүлэг | Method |
|---|---|
| Суурь | `selectApplet`, `getChallenge`, `establishSecureSession` (анхдагч transport key), `getTokenInfo` → `TokenInfo{atr, label, isFIPS, appletSelected}` |
| PIN | `verifyPIN`, `externalKeyAuth(pin:kid:)`, `externalKeyRetries` (PIN илгээхгүй, оролдлого зарцуулахгүй) |
| Гарын үсэг | `signECDSA(hash:)` (`00 2A 9E 9A`), `signRSA(data:)` (`00 2A 80 86`), `signPSO(digest:)`, `signMessage(_:)` |
| Гэрчилгээ | `readCertificate`, `readAllCertificates`, `readESPKCertificates(dfID: 0x2003, fileIDs: [0x2480, 0x24A0, 0x24C0, 0x24E0])` |
| Provision | `eraseCard`, `createPKCS15Filesystem`, `initializePIN(pin:puk:)`, `generateECKeyPair`, `generateRSAKeyPair(keySize: 2048)`, сертификат бичих |
| Оношилгоо | `debugESPKTrace`, `debugPINReferences`, `psoHashRaw`, `selectPublic` |

**ESPK токен** (Tridium/Gerege Signature зэрэг ҮГ-ийн олгосон карт) нь Гэрэгэ-гийн
өөрийн FIPS токеноос өөр байршилтай: `MF 3F00 → DF 2003 → EF 24C0/24E0…`.
`selectApplet()` тэнд `6A82` өгдөг тул `readESPKCertificates` applet сонгохгүй, FID-ээр
шууд орж EF-ийн толгойн дараах `30 82 LL LL`-ээс X.509 DER-ийг сугална. Энэ карт энгийн
`00 20` VERIFY-г хүлээж авдаггүй (`9403`) — PIN-ийг `externalKeyAuth` (GET CHALLENGE →
3DES, түлхүүр = `SHA1(PIN) ‖ BE32(pin.count)`) -аар баталгаажуулна. Эдгээрийг Windows
middleware-ийн PC/SC трэйсийг задлан тааруулсан (кодын тайлбарт).

### PSO HASH streaming — `EsignPSOHash.swift`

Гарын үсэг зурах бүтэн message (жишээ нь ~2.6 КБ) нэг APDU-д багтахгүй, карт SHA-256-г өөрөө finalize хийдэг.
`EsignPSOHash.hashTLV(for:)` Windows middleware-тэй ижил байтаар угсарна:

```
81 04 <бүтэн 64-байт блокийн тоо, BE32>
90 20 <тэр блокуудын дараах SHA-256 завсрын төлөв, 8×BE32>
80 <r> <сүүлийн 0<r≤64 байт>
```

Дараа нь `signMessage` = MSE:SET `00 22 41 B6` → PSO HASH `00 2A 90 A0` → PSO SIGN
`00 2A 9E 9A` → RSA-2048 PKCS#1 v1.5 (256 байт). Урт 64-д яг хуваагдвал сүүл нь бүтэн
блок, блокийн тоо нэгээр бага.

### PKCS#11 — `PKCS11Module.swift`

PKCS#11 v2.40-ийн жижиг wrapper (`C_*`-г `dlsym`-ээр).

```swift
let p11 = try PKCS11Module.open()          // эсвэл open(libraryPath:), openAll()
try p11.initialize()
let session = try p11.openSession(slotId: try p11.getSlotList()[0])
try p11.login(session: session, pin: pin)
let sig = try p11.signECDSA(session: session, keyLabel: "gerege", hash: hash)  // r||s
```

| Бүлэг | Method |
|---|---|
| Session | `initialize`, `finalize`, `getSlotList(tokenPresent:)`, `openSession`, `login`, `logout`, `closeSession` |
| Объект | `findObjects`, `findPrivateKey`, `findPublicKey`, `readECPoint`, `listObjects`, `destroyObject`, `deleteObject`, `importCertificate`, `writeCertificate` |
| Гарын үсэг | `signECDSA` (`CKM_ECDSA`, P-256) — session-тэй ба PIN-тэй хувилбар |
| Provision | `initToken` (⚠ бүгдийг устгана), `initPIN`, `setPIN`, `generateECKeyPair`, `generateSigningKey`, `fullProvision`, `generateCSR` |
| PIN | `changeUserPIN`, `changeSOPIN`, `unlockUserPIN(soPIN:newUserPIN:)` |

**Модуль хайх дараалал** (`candidateLibraryPaths`, эхний ачаалагдсан нь ялна):

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
|---|---|---|---|
| `token.pkcs11ModulePath` (UserDefaults) | `PKCS11Module.candidateLibraryPaths` | — | Тохиргооноос; хамгийн эхэнд |
| `GEREGE_PKCS11_MODULE` (env) | `PKCS11Module.candidateLibraryPaths` | — | Хоёрдугаарт |
| `defaultLibraryPaths` | код | OpenSC (Homebrew, `/usr/local`, `/Library/OpenSC`), SafeNet `libeToken.dylib`, FEITIAN `libcastle(.1.0.0).dylib` | OpenSC эхэнд — гуравдагч ҮГ-ийн токен (Tridium, MonPass) түүгээр нээгдэнэ |

Windows-оос ялгаатай нь macOS-д CSP/minidriver гэрчилгээг системийн санд нийтэлдэггүй:
карт CryptoTokenKit драйвергүй бол PKCS#11 модуль заавал суусан байх ёстой (хамгийн
хялбар нь `brew install opensc`). Аль ч зам ачаалагдахгүй бол
`P11Error.libraryNotFound(<үзсэн замууд>)`. `C_GetSlotList` хоосон буцаах нь алдаа биш —
модуль картыг танихгүй байна гэсэн үг.

**Модулийг хэзээ ч буулгахгүй** (`dlopenMode = RTLD_NOW | RTLD_NODELETE`, `dlclose` байхгүй):
middleware `C_Finalize` дотроо ажлаа `dispatch_async`-аар хойшлуулдаг тул санг буулгавал
хойшилсон блок `EXC_BAD_ACCESS`-ээр унадаг байв. `openAll()` симлинкээр давхардлыг
арилгана — нэг санг хоёр удаа `C_Initialize` хийхгүй.

macOS аппын entitlement-ийн `com.apple.security.cs.disable-library-validation` нь
Hardened Runtime дор өөр team-ийн гарын үсэгтэй `libcastle`-г dlopen хийхэд хэрэгтэй.

### CSR — `CSR.swift`

`CSR.buildP256(subject:publicKeyPoint:signer:)` — PKCS#10 (RFC 2986/5480/5758), EC P-256 +
ECDSA-SHA256. `signer` closure нь SHA-256(CRI)-г токен дээрх түлхүүрээр зурна
(PKCS#11 эсвэл `BioPassDriver.signECDSA`). Буцаах нь `(der, pem)`.
`encodeECDSASigDER(rs:)` нь `r||s`-ийг DER болгоно.

### Алдаа — `TokenError.swift`

`readerNotConnected`, `cardNotFound`, `sessionFailed`, `invalidAPDU`, `transmitFailed`,
`authFailed`, `pinVerifyFailed(retriesLeft:)`, `pinBlocked`, `keyGenFailed`, `signFailed`,
`certificateNotFound`, `certificateImportFailed`, `unsupportedAlgorithm`,
`secureMessagingFailed`, `unexpectedStatus(SW)` — бүгд монгол `errorDescription`-тэй.

## Тест

```bash
cd native-apps/desktop/gerege-token-kit && swift test
```

CI: `.github/workflows/native-clients.yml`-ийн `macos` job (GeregeShellKit-ийн өмнө).
Тестүүд картгүй ажиллана.

| Файл | Юу шалгадаг |
|---|---|
| `Tests/GeregeTokenKitTests.swift` | hex туслах, `constantTimeEquals`, APDU, transport key, applet AID, `TokenInfo` |
| `Tests/CSRAndAPDUTests.swift` | APDU buffer (Lc/Le, урт хэтрэх), hex parse алдаа, payload далдлах, response; DER/PEM, `buildP256`, ECDSA DER; EF-ээс X.509 сугалах; external auth түлхүүр (бодит трэйстэй тулгана) |
| `Tests/EsignPSOHashTests.swift` | Дотоод SHA-256 = CryptoKit, TLV бүтэц (2857 байт → 44 блок + 41), бүх байт хамрагдах, midstate-ийн байт дараалал, 64-д хуваагдах ирмэг |
| `Tests/PKCS11ModuleLifetimeTests.swift` | `RTLD_NODELETE`: `dlclose`-ийн дараа `C_Finalize` амьд (`0x190`). Модуль суугаагүй машин дээр `XCTSkip` |

## Скриптүүд

Бүгд macOS дээр, жинхэнэ токентой ажиллана — багцын build-д ордоггүй.

| Скрипт | Юу хийдэг | Ажиллуулах |
|---|---|---|
| `Scripts/test-token.swift` | `CryptoTokenKit`-ээр уншигч олох, session, ATR, SELECT applet, GET CHALLENGE | `swift Scripts/test-token.swift` |
| `Scripts/test-reset.swift` | PC/SC-ээр шууд: SELECT applet, GET CHALLENGE, үйлдвэрийн PIN-ээр VERIFY | `swift Scripts/test-reset.swift` |
| `Scripts/reset-token.swift` | Түгжигдсэн BioPass2003: GET DATA (FIPS илрүүлэх), reconnect, mutual auth | `xcrun swiftc -framework PCSC -framework Security Scripts/reset-token.swift -o /tmp/reset-token && /tmp/reset-token` |

`reset-token` mutual auth-д ч хүрч чадахгүй бол Windows-ийн FEITIAN
`ePassManagerAdm_2003.exe`-ээр reset хийхийг зөвлөнө.
