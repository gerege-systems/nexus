### Changed — байгууллага: «Удирдлага» нэг бүлэгт, самбарын байгууллагын тал устсан (2026-11-20)

- **Юу:** байгууллагын цэсний «Байгууллагын тохиргоо» бүлэг **«Удирдлага»** болж, «Ажилтан» түүн рүү шилжсэн. Шинэ
  дэлгэц **«Багц ба хязгаар»** (`/settings/plan`): операторын тогтоосон хязгаар ба байгууллагын хэрэглээ
  (`GET /tenant/plan`), эрх удирдах эрхтэйд (admin, manager).
- **Устсан:** самбарын байгууллагын тал `/board/org/*` — нүүр, тойм, гишүүд, тохиргоо, төлбөр. Ижил чадвар shell-ийн
  дэлгэцүүдэд аль хэдийн байсан; хуучин хаяг бүр тохирох дэлгэц рүү чиглэнэ (`next.config.ts`).
- **Яагаад:** байгууллагын тохиргоо, тайлан, гишүүдийн жагсаалт хоёр хоёр хувилбартай байв —
  [Гурван портал](../docs/PORTALS.md)-ын 3-р алхам.
- **Хаана:** `backend/internal/workspace/menu/menu.go` (`PlanItemID`), `appinstall/store_menus.go`,
  `frontends/classic/src/portals/org/organisation/plan-limits.tsx`, `src/app/(organisation)/settings/plan`,
  `src/portals/me/board/frame.tsx`, `next.config.ts`.
