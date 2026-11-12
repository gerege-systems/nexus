### Fixed — Distribution-ий цэсний түгээмэл icon хайрцаг болж харагдахаа больсон (2026-11-13)

- **Юу:** `frontend/scripts/generate-icon-map.mjs`-д `commonAppIcons` — боловсрол, бизнесийн аппын
  хамгийн түгээмэл 65 lucide icon-ы тогтмол, баримтжуулсан жагсаалт (graduation-cap, book-open, school,
  calendar, calendar-clock, user, user-plus, users-round, wallet, receipt, chart-line, folder, mail,
  search…). `icons.generated.ts` 46 → 111 icon.
- **Яагаад:** генератор зөвхөн энэ модны Go цэс, манифест, shell-ийг уншдаг тул цөмийн web image-ийг
  ашигладаг distribution-ий цэсний icon (graduation-cap, book-open, calendar, user, user-plus,
  calendar-clock…) fallback (`package`) болж зурагдаж байв.
- **Сонголт:** нэрээр ажиллах үед татах (`DynamicIcon`) замыг өмнө хэмжиж татгалзсан (1800+ lazy chunk,
  `.next/static` 3.5 → 11 MB) — генераторын тайлбарт. Тогтмол жагсаалт нэвтэрсэн shell-ийн chunk-д л
  орно, landing-ийн эхний ачаалалд биш (`tests/first-load-weight.test.ts` хэвээр). Шинэ хамаарал
  нэмээгүй.
- **Хаана:** `frontend/scripts/generate-icon-map.mjs`, `frontend/src/shell/icons.generated.ts` (генераторын
  гаралт), `frontend/tests/menu-icons.test.tsx`, `docs/MODULES.md` («Цэсний icon» — distribution icon
  хэрхэн нэмэх).
- **Хэрхэн шалгасан:** vitest `menu-icons.test.tsx` — дээрх зургаан нэр fallback биш зурагдана, map-ийн
  бүх утга lucide компонент, эрэмбэтэй, 150-аас ихгүй; CI-ийн `icons:generate -- --check` генераторын
  гаралттай тулгана. `icons.generated.ts`-ийг генераторын дүрмээр гараар бичсэн (локалд node
  ажиллуулаагүй) — CI-ийн check баталгаажуулна.
