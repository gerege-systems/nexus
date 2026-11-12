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
