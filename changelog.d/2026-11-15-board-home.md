### Added — Distribution Easy горимын нүүрээ өөрөө заана (`NEXT_PUBLIC_BOARD_HOME`) (2026-11-15)

- **Юу:** Custom (Easy) горимд `/account/dashboard`, `/organisation/dashboard` нь frontend-ийн build arg
  `NEXT_PUBLIC_BOARD_HOME`-д заасан зам руу шилжинэ; заагаагүй бол өмнөх шиг «Харилцаа» (`/account/messages`).
- **Яагаад:** gerege.mn-ийн нүүр нь өөрийн гурван баганатай feed (`/home`); дэлхийн жишгийн хаяг.
- **Хаана:** `frontend/src/shell/layout.tsx` (`boardFor`), `frontend/Dockerfile`, [DISTRIBUTION.md — Easy горим](../docs/DISTRIBUTION.md).
- **Шалгасан:** `tests/sidebar-external-url.test.tsx`: заасан зам, `//host`, URL, `/\host`, «/»-гүй утгыг хүлээн авахгүй.
- **Distribution:** юу ч өөрчлөх шаардлагагүй.
