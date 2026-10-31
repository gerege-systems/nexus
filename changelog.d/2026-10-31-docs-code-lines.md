### Fixed — Docs-ийн код блок нэг мөр, хоосон дэлгэц болж харагддаг байсан (2026-10-31)

- Төхөөрөмжийн шугамын дэлгэцийн `.ln` класс (`frontend/src/features/line/line.css`: `min-height: 100dvh`,
  sans фонт, дэвсгэр) docs аппын кодын мөрийн `.ln`-тэй давхцаж, line CSS ачаалагдсан үед мөр бүр нэг
  дэлгэц өндөртэй болж байв: эхний мөр гараад үлдсэн нь хоосон мэт.
- `frontend/src/app/(public)/docs/docs.css`: `.doc .doc-cb .ln` тэдгээрийг буцаана (`min-height: 0`,
  `font`, `color`, `background`).
- Шалгалт: petronet.mn distribution-ийн docs (21 хуудас) локал дээр — кодын мөр 24px, моно фонт.
