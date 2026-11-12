### Removed — Frontend-ийн жижиг үлдэгдлүүд (2026-11-12)

- **Юу:**
  - Зөвхөн redirect хийдэг гурван хуудсыг (`/security`, `/identity`, `/subsystems`) устгаж,
    `next.config.ts`-ийн `redirects()`-д шилжүүлэв. `/platform` ба `/trust` нь өөр redirect-ээр
    дамжилгүй шууд `/about#…` руу очно. Сайтын `/subsystems#core`, `/identity#idp` гэсэн гурван
    дотоод холбоос шууд `/about#core`, `/about#idp` болов.
  - Хүний нүүрний «Жишээ» гэсэн хэтэвчийн картыг (зохиомол үлдэгдэл, гүйлгээ) хасав; «Танд хийх
    зүйл» карт бүтэн өргөнөөр.
  - Хэн ч импортолдоггүй гурван файлыг устгав: `features/auth/sign-in.ts`,
    `features/line/locale-picker.tsx`, `shared/motion/index.ts`.
  - Давхардсан туслахууд нэг газартай болов: `stripPort` (3 хуулбар → `shell/control-plane-host.mjs`),
    `colorScheme` (2 → `shared/color-scheme.ts`), `isSitePath` (5 → `shared/notification-asks.ts`).
  - Work-ийн яриаг хадгалж чадаагүй бол (`startWorkTask` / `keepWorkTurn` унавал) чимээгүй өнгөрөхгүй,
    анхааруулга (toast) гарна.
  - `frontend/AGENTS.md`-ийн route group хүснэгтэд `(board)` нэмж, `(public)`-ийн жишээнээс
    `/trust`-ийг `/about` болгов.
- **Яагаад:** frontend-ийн шинжилгээний R12. Redirect-only хуудас streaming layout-тай үед 200 +
  клиент талын шилжилтээр хариулдаг (төслийн өөрийн дүрэм: «зөвхөн redirect хийдэг хуудас бол
  хуудас биш»); цөм хэтэвчийн тоо баримтгүй байж зохиомол дүн харуулж байв.
- **Хаана:** `frontend/next.config.ts`, `frontend/src/app/(public)/{security,identity,subsystems}`
  (устсан), `frontend/src/features/home/home-board.tsx`, `frontend/src/features/work/work-home.tsx`,
  `frontend/src/shared/i18n/addons/home.ts` (`home.work.unkept`), дээр нэрлэсэн туслахуудын файлууд,
  `frontend/AGENTS.md`.
- **Хэрхэн шалгасан:** зөвхөн уншиж (импорт бүрийг grep-ээр) — локалд юу ч ажиллуулаагүй; CI-ийн
  typecheck, lint, vitest, build шалгана.
- **Үлдсэн:** `shared/i18n/apps/index.ts`-ийг үлдээсэн (17 layout-ын тайлбар ба `docs/TRANSLATION.md`
  түүнийг толь бичгийн бүртгэл гэж заадаг). Нүүрний «Мөнгө илгээх», «Төлбөр нэхэх» идэвхгүй товч
  хэвээр. `features/line/line.css`-ийн `.ln-langs` загвар хэрэглэгчгүй үлдсэн. `SITE_PATHS`-д гурван
  хуучин зам хэвээр (хор хөнөөлгүй: redirect нь shell-д хүрэхээс өмнө хариулна).
