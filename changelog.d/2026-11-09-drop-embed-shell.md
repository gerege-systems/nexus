### Removed — Embed хостын тусдаа «утасны апп» shell (2026-11-09)

- **Юу:** `embed.*` хост дээр гардаг тусдаа shell (өөрийн header, tab bar, «Тохиргоо» таб, 480px багана) болон
  `src/shell/embed-settings.tsx` устав. Embed хост одоо ердийн responsive layout-аар гарна: утсанд mobile, өргөн
  дэлгэцэнд desktop. Гэрийн утасны дэлгэц embed-ийн онцгой нөхцөлгүй болов; edge views-ийн «Mini app» карт хасагдав.
- **Яагаад:** Mobile responsive layout өөрөө embed-ийн харагдац болно — хоёр дахь shell давхардал байв.
- **Үлдсэн:** `/embed` нэвтрэх хаалга (`POST /auth/embed/exchange`) хэвээр — хостын launch-ийг session болгоно.
- **Хаана:** `frontend/src/shell/layout.tsx`, `src/shared/hooks/use-phone.ts`,
  `src/features/home/person-home-mobile.tsx`, `src/features/line/edge-views.tsx`.
- **Шалгасан:** `tsc`, vitest 540/540, eslint, prettier.
