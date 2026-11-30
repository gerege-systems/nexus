### Added — Nexus Messenger: macOS ба iOS апп (2026-11-30)

- **Юу:** `NexusMessenger` target macOS (`mn.gerege.nexus.messenger`) ба iOS (`mn.gerege.nexus.messenger.ios`)-д — Nexus
  Work / Nexus аппын ижил код, эхлэх хуудас нь `/account/messages` (Info.plist `StartPath`), өөрийн нэр, icon, нэвтрэх
  дэлгэцийн лого, уриа. P2P файл, relay, «Уншсан», «бичиж байна…» бүгд вэбийнх.
- **Хаана:** `native-apps/desktop/macos/project.yml`, `native-apps/mobile/ios/project.yml`, `AppConfig.isMessenger`,
  `SignInIntent.startPath`; баримт [MESSENGER.md](../docs/native/MESSENGER.md). CI-ийн `macos` job хоёуланг барина.
- **Шалгасан:** дөрвөн апп компайл; iOS Simulator (iPhone 17 Pro, iOS 26.5) ба macOS дээр ажиллуулж нэвтрэх дэлгэц, icon-ыг харсан.
- **Үлдсэн:** push (APNs түлхүүр), e-ID app2app буцах scheme-ийн бүртгэл, AASA, App Store бүртгэл.
