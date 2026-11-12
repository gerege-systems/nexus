### Changed — README-г шинэчилсэн (2026-11-12)

- **Юу:** README-ийн танилцуулгыг дахин бичив: платформ юу болох, юунаас бүтдэг (хүснэгт),
  суулгац/баримт/журмын холбоос, Security ба Native clients badge, «Хувь нэмэр» хэсэг.
  «Репогийн бүтэц» одоогийн модтой таарахаар засагдсан (`internal/` = platform, workspace, console,
  server; `frontend/src/` = app, features, shared, shell; `brand/`, `changelog.d/`, `native-apps/teams`).
  Node.js-ийн шаардлага CI-ийн хувилбартай (22) таарсан.
- **Яагаад:** бүтцийн хэсэг хуучирсан (`kernel`, `operator`, `person`, `components/`, `lib/` гэсэн
  хавтас одоо байхгүй), шинээр ирсэн хүн платформ юу хийдгийг эхний дэлгэцээс олж харахгүй байв.
- **Хаана:** [`README.md`](../README.md). Код өөрчлөгдөөгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `node scripts/check-doc-links.mjs`; хавтас бүрийг `ls`-ээр тулгасан.
