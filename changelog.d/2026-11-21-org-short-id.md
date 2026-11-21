### Changed — байгууллагын хаяг богино: `/org/e276a2a1/…` (2026-11-21)

- **Юу:** `/org/<id>/…` хаягт бүтэн UUID биш id-ийн эхний 8 тэмдэгт орно — цэс (`menu.go`), OAuth-ийн буцах хаяг
  (`integration/oauth.go`), frontend-ийн `withOrgId`. Бүтэн id-тай хуучин холбоос хэвээр нээгдэнэ (`sameOrg`).
- **Яагаад:** `https://nexus.gerege.net/org/e276a2a1-47bc-4e60-aa2c-040bdbadc5bd/messages` хэт урт, муухай байв.
- **Хаана:** `frontends/classic/src/shared/org-path.ts`, `src/portals/org/organisation/org-address.tsx` (богино id-г
  гишүүнчлэлээс бүтэн id болгож шилжинэ); [PORTALS.md](../docs/PORTALS.md).
- **Шалгасан:** vitest (org-path, org-address, switch-landing), `go test` (menu, integration), tsc, eslint.
