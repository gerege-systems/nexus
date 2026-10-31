### Changed — Консол, мониторинг, тайлангийн нүүр брэндээ дагана; өөр загвараар сольж болно (2026-10-31)

- Консол (admin), мониторинг, тайлан (DWH), нөөцийн нүүр хуудас ба үндсэн landing `BRAND_THEME_COLOR`
  өгөөгүй ч `BRAND_THEME_CSS*` өгсөн суулгац дээр theme-ийн accent-аар зурагдана (өмнө нь Nexus-ийн
  цэнхэр рүү буцдаг байв). `Brand.accentColor` (`shell/brand-env.ts`, `shared/brand-accent.tsx`).
- Консолын хоёр газрын хатуу цэнхэр, DWH landing-ийн цэнхэр бичвэр токен болсон.
- Эдгээр таван хуудсыг distribution өөрийн React хуудсаар сольж болох нь албан ёсны гэрээ боллоо:
  [DISTRIBUTION.md — Өөр загвартай хуудас](../docs/DISTRIBUTION.md#өөр-загвартай-хуудас). Гэрээг
  `frontend/tests/replaceable-pages.test.mjs` барина.
- Шалгалт: улаан accent, contract-mn логотой локал серверээр admin, monitoring, reports-ийг зурж
  харсан; брэндгүй үед өмнөхтэйгээ ижил. vitest 518/518.
