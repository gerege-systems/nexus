### Fixed — Shell ачаалагдсаны дараа session дуусвал нэвтрэх дэлгэц рүү буцаана (2026-11-13)

- **Юу:** `request()` 401 хүлээн авбал `setUnauthorizedHandler`-ээр бүртгэгдсэн handler-ийг дуудна
  (`frontend/src/shared/api/unauthorized.ts`, `request.ts`-ээс дахин экспорт). Shell (`shell/use-session-expiry.ts`,
  `layout.tsx`) нэвтэрсэн хүн байгаа үед handler бүртгэж, `/login?next=<одоогийн хуудас>` руу илгээнэ (shell-ийн mount-ын
  шалгалттай ижил гарц: төхөөрөмжийн шугам хэвээр, embed host `/embed`). Нэг дор олон 401 ирвэл нэг л redirect.
- **Хамрахгүй:** `/auth/…` дуудлага (нэвтрэх, `me`, `logout` — буруу код ч 401), өөр origin (`base`), handler бүртгэгдээгүй
  (нийтийн хуудас, SSR, тест) — өмнөх зан үйл хэвээр; алдаа бүх тохиолдолд өмнөх шигээ throw хийгдэнэ.
- **Яагаад:** cookie дундаа дуусахад дэлгэц бүр «Таны session дууссан» гэсэн мөрийг холбоос/redirect-гүй үзүүлж, бөглөсөн
  форм хадгалагдах боломжгүй дэлгэц дээр үлддэг байв (дотоод шинжилгээ R3).
- **Шалгалт:** `frontend/tests/unauthorized.test.ts` (burst → нэг дуудлага, `/auth/login` дуудахгүй, handler-гүй хэвээр) — PR-ийн CI.
- **Үлдсэн:** `/auth/tenants*` дуудлага redirect өдөөхгүй (дараагийн API дуудлага өдөөнө).
