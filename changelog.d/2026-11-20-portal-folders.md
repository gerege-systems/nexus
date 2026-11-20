### Changed — classic: frontend-ийн код гурван порталын хавтаст (2026-11-20)

- **Юу:** хүний (`src/portals/me`: самбар, нүүр, профайл), байгууллагын (`src/portals/org`), админ консолын
  (`src/portals/admin`) код өөр өөрийн хавтаст. Олон портал ашигладаг чадвар `src/features`-д үлдсэн. Хаяг өөрчлөгдөөгүй.
- **Хил:** `tests/structure.test.mjs` портал хоорондын ба feature → порталын import-ийг зөвхөн
  `structure-allowlist.json`-д шалтгаантай нь бүртгэсэн газар зөвшөөрнө (backend-ийн `planes_test.go`-той ижил санаа).
- **Яагаад:** [Гурван портал](../docs/PORTALS.md)-ын 2-р алхам.
- **Distribution-д:** өөрийн `frontend/`-д эдгээр файлыг засаж байгаа бол замууд нь шилжсэн: `features/board|home|profile`
  → `portals/me/…`, `features/organisation` → `portals/org/organisation`, `features/console` → `portals/admin/console`,
  `features/console/audit-action.ts` → `shared/audit-action.ts`. `node scripts/move-files.mjs` нэг map-аар зөөнө.
