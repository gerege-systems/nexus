### Removed — Native клиентийн орчуулгын экспортлогч (2026-11-12)

- **Юу:** `frontend/scripts/export-native-auth-i18n.mjs` ба `npm run i18n:export-native` устсан.
- **Яагаад:** гаралтыг нь (`native-apps/generated-i18n/`, Android `auth.xml`, iOS `Login.xcstrings`)
  ямар ч клиент уншдаггүй — native клиентийн нэвтрэх дэлгэцийн мөр клиент бүрт гараар бичигдсэн.
  Түүнийг дууддаг `native-apps/sync-i18n.sh` ба CI-ийн шалгах алхам мөн өдөр native талын
  өөрчлөлтөөр (`2026-11-12-native-low.md`) хасагдсан тул экспортлогч дуудагчгүй үлдсэн байв.
- **Хаана:** `frontend/scripts/export-native-auth-i18n.mjs` (устсан), `frontend/package.json`,
  `frontend/src/shared/i18n/addons/home.ts` (тайлбар). `scripts/i18n-layout.mjs` хэвээр —
  `i18n:check` түүнийг уншдаг.
- **Хэрхэн шалгасан:** `git grep`-ээр: frontend дотор өөр ишлэл алга. Локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** энэ өөрчлөлт native талын өөрчлөлттэй **хамт** нэгтгэгдэх ёстой — түүнгүйгээр
  `native-apps/sync-i18n.sh` ба `native-clients.yml`-ийн guard алхам устсан скриптийг дуудна.
  `docs/TRANSLATION.md` («Native клиентийн мөр»), `docs/native/SHELL_KIT.md` экспортлогч
  «frontend-д үлдсэн» гэж бичсэн хэвээр — засах хэрэгтэй (энэ өөрчлөлтөд docs хөндөөгүй).
