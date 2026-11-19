### Changed — Баримтуудыг кодтой дахин тулгав (2026-11-19)

- **Юу:** `docs/` (42 файл) бүхэлдээ кодоос дахин уншиж шинэчлэгдэв — тоо, зам, хувьсагч, урсгал одоогийн кодтой
  таарна. Гол засварууд: хүснэгт 37/61/9 (107), API зам 367, migration `00169_baseline`–`00226`; интерфейс 2 хэл
  (mn, en); операторын чадвар 14, консолын идэвхгүй хугацаа 30 мин, step-up ямар ч үйлдэлд шаардагддаггүй;
  dbguard `PrepareConn`; нэвтрэлтэд Apple, Facebook, X, GitHub; мессеж polling биш SSE (`/api/v1/me/live`);
  Web Push; distribution 18 Go dependency + 2 snapshot; embed-ийн амьд хост `embed.docarys.mn`
  (`nexus.gerege.net`-д embed шугам байхгүй); native аппын нэр «Nexus Work» / «Nexus»; ажиллахгүй байсан
  runbook командууд (`migrate /app/migrate up`) засагдав.
- **Баримтын сайт:** `APPS.md`, `REQUESTS.md` сайтад нэмэгдэв (`pages.mjs`), нүүрний тоонууд шинэчлэгдэв;
  `/docs/slides`-ийн deck-үүд (MN, EN) ижил баримтаар засагдав; AI мэдлэгийн багц (`pack.json`) дахин үүсэв.
- **Шалгасан:** `check-doc-links.mjs`, `check-shell-contract.mjs`, `generate-docs.mjs` (45 хуудас), knowledge тест,
  `tsc`; гол баримтуудыг (хэл, migration, step-up, embed vhost) кодоор давхар шалгав.
- **Үлдсэн:** production compose ба `.env` нь proxmox-gerege-net-д тул nginx log-ийн зам шалгагдаагүй;
  `scripts/teams-package.mjs`-ийн анхдагч `embed.nexus.gerege.net` амьд биш.
