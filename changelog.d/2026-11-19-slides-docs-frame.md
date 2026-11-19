### Fixed — Танилцуулгын галерей docs сайтын frame-ээс гардаг байсан (2026-11-19)

- **Юу:** `/docs/presentations` (ба `/en`) өөрийн толгойгүй тул өөр сайт руу үсэрсэн мэт харагддаг байв. Одоо docs сайтын
  нийтлэг frame дотор (`docs-site.tsx`: толгой цэс, хайлт, хэл, footer), цэсэнд «Танилцуулга» идэвхтэй; deck нээхэд
  бүтэн дэлгэцийн үзүүлэлт хэвээр.
- **Хаана:** `app/(public)/docs/presentations/page.tsx`, `en/page.tsx`, `features/docs/docs-site.tsx` (`slides` хэсэг),
  `features/slides/slides-gallery.tsx`.
