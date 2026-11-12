### Changed — нэвтрэх дэлгэцийн давхардсан зураг нэг болж, shell-ийн hex өнгө тоологддог болсон (2026-11-12)

- **Юу:**
  1. `features/site/login/part-1…6.tsx` нь `features/site/subsystems/part-2…7.tsx`-тэй мөр мөрөөрөө
     ижил байсан (`diff`: файл бүрд зөвхөн толгойн тайлбар ба функцийн нэр). Зургаан файлыг (1 533
     мөр) устгаж, `login/sign-in-frame.tsx` subsystems-ийнхыг импортолдог болов. Зураг өөрчлөгдөөгүй.
  2. `src/shell`-ийн hex өнгөнөөс яг таарах токентой нь ганц — `#e3e8f2` = `--border-input`: орчин
     солигч ба хэрэглэгчийн цэсний хүрээ `border-[#e3e8f2]` → `border-input` (`dark:border-line`
     хэвээр, тиймээс цайвар, бараан хоёрт өнгө яг ижил).
  3. `frontend/tests/shell-hex.test.mjs` — `src/shell`-ийн файл бүрийн hex өнгийн тоог барина: тоо өсвөл,
     жагсаалтад байхгүй файлд hex орвол унана; hex-гүй болсон файл жагсаалтаас гарна.
- **Яагаад:** «зөвхөн токен, hex үгүй» дүрэм (`frontend/CLAUDE.md`) хүрээнд ч зөрчигдсөн, шинээр нэмэгдэхийг
  юу ч барьдаггүй байв; давхардсан artboard-ын засвар нэг хуулбарт л орох эрсдэлтэй байв
  (frontend-ийн шинжилгээ, R6).
- **Тоо:** `src/shell` — 58 hex (44 мөр, 10 файл) → 56 (42 мөр). `src/**/*.tsx` даяар hex-тэй мөр
  2 837 → 2 803.
- **Хаана:** `frontend/src/features/site/login/` (6 файл устсан, `sign-in-frame.tsx`),
  `frontend/src/shell/tenant-switcher.tsx`, `frontend/src/shell/user-menu.tsx`,
  `frontend/tests/shell-hex.test.mjs`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (tsc, vitest, build, Playwright). Хосуудыг
  `diff`-ээр, токены утгыг `globals.css`-ээс (`--color-input` → `--gerege-border-input` →
  `--border-input: #e3e8f2`) уншиж тулгасан.
- **Үлдсэн:** shell-д 56 hex: 23 нь `theme.tsx`-ийн сонгох өнгөний өгөгдөл, 7 нь бусдын лого
  (`provider-mark.tsx`), 26 нь токенгүй 9 өнгө — `#c9d6ff` (7), `#dce5ff` (5), `#0f9e8a` (4), `#f4f6fa` (3),
  `#f6f8ff` (2), `#f3f6fe` (2), `#39415f`, `#6f7894`, `#8a93b0` (тус бүр 1). Эдгээрт токен нэмэх нь
  дизайны шийдвэр (accent-ийн хоёр шугам, «онлайн» ногоон, хоёр токены дундах саарлууд).
  `features/site`-ийн hex, arbitrary класс, gradient, raw `<button>` хөндөгдөөгүй.
