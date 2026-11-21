### Changed — богино хаяг, нэг өргөн, ажлын орчин солих нэг газар (2026-11-21)

- **Юу:** хүний порталын хаяг `/me/…` → `/account/…`; байгууллагынх `/org/<UUID>/…` → `/org/<slug>/…`
  (жишээ нь `/org/demo/dashboard`). Хуучин `/me/…` хаяг ба UUID-тай холбоос шинэ хаяг руугаа шилжинэ. `/auth/me`
  `tenant_slug` илгээнэ; хэсгийн нэртэй давхцах slug (`dashboard`, `settings`, `reports`, `messages`, `services`)
  бүртгэгдэхгүй. Ажлын орчин солих: байгууллагад байхад хажуугийн цэсний байгууллагын карт (профайлын карттай ижил
  загвартай) өөр байгууллага руу, профайлын цэсний «Хувийн орчин руу очих» карт гэр рүү; гэрээс байгууллага руу
  «Миний тохиргоо» › «Харьяалагдах байгууллага»-ийн мөрийг дарж. Байгууллагын толгой brand-ийн арай гүн өнгөтэй.
  Хүний порталын бүх дэлгэц ба толгой нэг өргөн (1440px), «Самбар» толгойн цэсний эхэнд. Ажлын shell-ийн зүүн самбар
  240 → 288px.
- **Яагаад:** UUID-тай хаяг урт, уншигдахгүй байв; ажлын орчин солих гурван газар байж, нэг нь нөгөөгөө давтдаг байв.
  Байгууллага руу орсны дараа нийтийн нүүр (`/`) руу очдог алдааг зассан — одоо `/dashboard`.
- **Хаана:** `backend/internal/workspace/menu/menu.go` (`AtAddress`), `appinstall/store_menus.go`, `auth/me.go`,
  `integration/oauth.go`, `person/found.go`, `console/tenants/create.go`; `frontends/classic/src/shared/org-path.ts`,
  `portals/org/organisation/org-address.tsx`, `shell/tenant-switcher.tsx`, `shell/tenant-choices.tsx`,
  `shell/user-menu.tsx`, `portals/me/board/frame.tsx`, `app/shell-head.css`, `next.config.ts`;
  [PORTALS.md](../docs/PORTALS.md) (8-р алхам).
- **Шалгасан:** локалд demo бүртгэлээр хоёр порталыг дэлгэцийн зургаар; vitest, `go test` (menu, auth, integration,
  person, console/tenants, knowledge).
