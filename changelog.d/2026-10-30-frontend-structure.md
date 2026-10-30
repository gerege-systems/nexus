### Changed — frontend бүтэц: src/app, features, shell, shared (2026-10-30)

- **Юу:** `frontend/` шинэ бүтэцтэй боллоо: `src/app` (route), `src/features/<нэр>/` (feature бүрийн дэлгэц,
  `api.ts`, туслах), `src/shell/` (хүрээ: layout, цэс, theme, icon), `src/shared/` (API client, i18n, hook,
  motion, brand). `components/`, `lib/` хасагдсан; файлын нэр kebab-case; Prettier (`npm run format:check` CI-д).
- **Дүрэм:** `tests/structure.test.mjs` — shared дээш import хийхгүй; feature хоорондын болон shell → feature
  import жагсаалтаар (шалтгаантай); 500 мөрөөс урт файл, 30 мөрөөс урт `page.tsx` томрохгүй.
  Файл зөөх: `node scripts/move-files.mjs <map.json>`. Дэлгэрэнгүй: `frontend/AGENTS.md`.
- **Ажиллагаа:** өөрчлөгдөөгүй — URL жагсаалт хуучин репотой ижил (`scripts/parity.sh`), CSS bundle байт
  тутамд ижил, build, unit, Playwright тест бүгд.
- **Дараа нь:** 3b нэг API давхарга, 3c theme, 3d нимгэн хуудас ([төлөвлөгөө](../docs/plans/2026-10-30-nexus-plan-3-frontend-structure.md)).
