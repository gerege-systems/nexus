### Fixed — Мэдэгдлийн холбоос бүх дэлгэц дээр нэг helper-ээр шалгагдана (2026-11-13)

- **Юу:** `frontend/src/shared/open-notification-link.ts` дахь `openNotificationLink(link, go)` нь зөвхөн энэ сайтын зам
  (`isSitePath`) руу шилжинэ; гадаад хаяг, `javascript:`, `//host`, `\` бүхий холбоосыг үл тооно. Bell, home inbox/cards/notifications,
  work inbox, board notifications — бүгд үүгээр дамжина.
- **Яагаад:** `board/notifications.tsx` нь `n.link`-ийг шалгалтгүй `router.push` хийдэг байв (апп/байгууллага бичсэн холбоос → нээлттэй
  redirect). Таван газар шалгалттай, нэг нь үгүй байсан нь `isSitePath`-ийн давхардлаас болсон (дотоод шинжилгээ R2).
- **Хаана:** `frontend/src/shared/open-notification-link.ts`, `frontend/tests/open-notification-link.test.ts`.
- **Шалгалт:** vitest (сайтын зам, гадаад URL, `javascript:`, `//host`, `\`-тай хуурамч зам) — PR-ийн CI.
- **Үлдсэн:** `person-home-mobile.tsx` одоо байхгүй (тэр дэлгэц `home/cards.tsx` болсон), шалгалт тэнд орсон.
