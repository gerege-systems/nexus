### Fixed — Самбарын «Холболт» хуудас орчуулгын түлхүүр харуулдаг байв (2026-11-09)

- **Юу:** `/board/settings/integrations` ба байгууллагын самбарын «Холболт», «API» хуудсанд `integrations.view.title`
  мэт түлхүүр гарч байсныг засав — одоо монгол, англи бичвэр гарна.
- **Яагаад:** Эдгээр хуудас `(account)`/`(organisation)` route-ийн page-ийг шууд дууддаг тул тухайн route-ийн
  `layout.tsx` (толь ачаалагч) ажилладаггүй байв.
- **Хаана:** `frontend/src/app/(board)/board/settings/[[...part]]/page.tsx`,
  `frontend/src/app/(board)/board/org/settings/[[...part]]/page.tsx`.
- **Шалгасан:** `tsc`, vitest 540/540.
