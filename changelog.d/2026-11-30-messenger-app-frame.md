### Fixed — Nexus Messenger апп Work-ийн хүрээнд нээгддэг байсан (2026-11-30)

- **Юу:** Native апп бүрийг вэб Work-ийн хүрээнд (`WorkShell`) зурдаг тул Messenger апп Work-ийн цэстэй харагддаг байв.
  Messenger апп одоо User-Agent-даа `NexusMessenger/<хувилбар>` гэж хэлнэ; вэб (`shell/messenger-app.ts`) тэгвэл
  мессенжерийг цонх дүүрэн, зөвхөн жагсаалт ба ярианаар зурна.
- **Шалгасан:** vitest (UA-ийн тэмдэг), Chromium-д апп-ын UA ба macOS бүрхүүлтэй screenshot; macOS ба iOS build.
