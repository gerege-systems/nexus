### Changed — classic: Classic / Easy сонголт нэг боллоо — хүний дэлгэц самбарын хүрээнд, байгууллагынх shell-д (2026-11-20)

- **Юу:** гэртээ байгаа хүний бүх дэлгэц самбарын хүрээнд (дээд мөр, утсан дээр доод таб), байгууллагын бүх дэлгэц
  ажлын shell-д зурагдана. Хүрээг session шийднэ: бүртгэлийн цэсний «Самбар: Classic | Easy» сонголт, суулгацын
  анхдагч (`platform.dashboard`)-ийг frontend уншихаа больсон. Хүний нүүр нэг — `/account/dashboard` (v1.118.0-ийн
  загвар), хажуудаа «Тойм / Тайлан» цэстэй; `/board` түүн рүү чиглэнэ.
- **Яагаад:** хүний нүүр, тохиргоо, тайлан хоёр хоёр хувилбартай байсан. Гурван портал (хүн, байгууллага,
  админ консол) руу шилжих эхний алхам — [төлөвлөгөө](../docs/PORTALS.md).
- **Хаана:** `frontends/classic/src/shell/layout.tsx`, `shell/switch-landing.ts`, `shell/user-menu.tsx`,
  `features/board/board-shell.tsx`, `frame.tsx`, `dash-menu.tsx`, `next.config.ts`. Устсан:
  `shared/dashboard-choice.ts`, `features/board/me.tsx`, `app/(board)/board/page.tsx`, `boardFor`,
  build arg `NEXT_PUBLIC_BOARD_HOME`.
- **Засагдсан:** самбарын хүрээнд Maintenance, зарлал, impersonation-ий туузууд зурагддаг болсон — өмнө нь Easy-д
  зурагддаггүй байв.
- **Шалгасан:** vitest, `tsc`, eslint, i18n / api / links / host / pwa шалгалт, `next build`, Playwright e2e.
- **Үлдсэн:** backend `/auth/me`-д `dashboard` талбарыг, консолд `platform.dashboard` тохиргоог хэвээр илгээж
  байгаа (үйлчлэхгүй) — төлөвлөгөөний 1b. `/board/org/*` хаягаараа нээгдсээр байгаа, цэснээс хүрэхгүй — 3-р алхам.
