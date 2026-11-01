### Changed — Нүүр хуудас шинэ дизайнаар: есөн хуудастай нийтийн сайт (2026-11-01)

- Хуучин нэг урт landing-ийг (`frontend/src/features/landing`) устгаж, 2026-11 дизайны есөн
  хуудсаар сольсон: `/` (Нүүр), `/subsystems`, `/identity`, `/security`, `/applications`,
  `/console`, `/architecture` (интерактив 3D давхарга), `/developers`. Код:
  `frontend/src/features/site/`. «Аппууд» `/applications` дээр — `/apps` нь нэвтэрсэн
  хэрэглэгчийн апп хуудас. Хуучин `/platform` → `/subsystems`, `/trust` → `/security` redirect.
- Монгол, англи хоёр хэлтэй: текст нь монголоор бичигдэж, бусад хэл `features/site/en.json`-оос
  англиар уншина. Header-т хэл солих товч, footer-ийн MN/EN товч ажилладаг болсон.
- Header-ийн «eID Mongolia» товч нэвтрэх widget-ийг хуудсан дээр нь нээнэ (eID QR шууд);
  федерацитай суулгацад `/login` руу. Widget нь хөгжүүлэгчийн сайттай нэг
  (`features/auth/user-sign-in.tsx`). Лого нь 3D тэмдэг (`/brand.webp`).
- `/login` дизайны хүрээтэй болсон: зүүн талд платформын зураг, баруун талд бодит маягт — eID,
  Google, passkey, SSO, 2FA урсгал өөрчлөгдөөгүй.
- Хасагдсан: `LANDING_SECTIONS`, `LANDING_STOREFRONT`, `LANDING_MEDIA_FILE` тохиргоо,
  `frontend/public/landing/` зургууд, `website.*` орчуулгын түлхүүрүүд. Нүүр хуудас суулгац бүрээр
  өөрчлөгдөхөө больсон (брэндийн өнгө ба dark mode нүүрэнд хамаарахгүй).
- Шалгалт: `tests/e2e/landing.spec.ts` — хуудас бүр нэг `h1`-тэй, 375px утсан дээр хажуу тийш
  гүйлгэхгүй; `tests/public-routes.test.ts`.
