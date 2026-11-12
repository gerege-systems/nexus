### Fixed — Windows клиент: TLS 1.2 зөвшөөрөгдөж, ажиллахгүй USB токен нэвтрэлт устсан (2026-11-13)

- **Юу:**
  - Backend рүү холбогдох `SocketsHttpHandler` одоо TLS 1.2 ба 1.3-ыг зөвшөөрнө (өмнө нь зөвхөн 1.3, pinning
    асаалттай үед). SPKI pinning хэвээр, 1.2-оос доош протокол татгалзагдана.
  - Нэвтрэх widget-ээс «USB токен» горим, PIN асуулт, токен хайх/нэвтрэх команд хасагдсан
    (`LoginViewModel`, `LoginPage.xaml`, `Resources.resw`). Токены код (`Infrastructure/Tokens`: PKCS#11, CNG,
    `TokenRegistry`), `Domain/Tokens`, `ICryptoTokenProvider`, `TokenOptions`, `ICitizenAuthService`-ийн
    `InitiateTokenChallengeAsync`/`VerifyTokenAsync`, `WebToken*` төрлүүд, DI бүртгэл, `Pkcs11Interop`
    package устсан. e-ID QR ба регистрийн дугаараар нэвтрэх хөндөгдөөгүй.
- **Яагаад:** зарласан доод хувилбар Windows 10 дээр SChannel-ийн TLS 1.3 дутмаг/байхгүй тул нэвтрэлт бүтэхгүй
  байж болзошгүй байв (дотоод шинжилгээ native R4). Токен нэвтрэлт backend-д first-party challenge/verify
  замгүй тул үргэлж унадаг ч PIN-ийг түүнээс өмнө асууж, буруу PIN хоёр оролдлого зарцуулдаг байв (R5).
- **Хаана:** `native-apps/desktop/windows/src/**` (дээрх файлууд), `Directory.Packages.props`,
  `BACKEND-INTEGRATION.md`, [docs/native/WINDOWS.md](../docs/native/WINDOWS.md).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй (build, тест алга) — зөвхөн PR-ийн CI-ийн `windows` job
  (Release build, `TreatWarningsAsErrors`, unit тест) шалгана. Устсан нэрсийг код, XAML, docs-оос `grep`-ээр
  хайж үлдсэн лавлагаа байхгүйг шалгасан.
- **Үлдсэн:** `packages.lock.json` файлууд `Pkcs11Interop`-ийг хэвээр агуулна — restore дараагийн удаа
  дахин үүсгэнэ (locked mode унтраалттай). Windows 10 дээр бодит нэвтрэлтийг гараар шалгаагүй.
