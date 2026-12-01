### Changed — Хөгжүүлэгчийн сайт (modern) гурван зорилго, гурван самбартай (2026-12-01)

- **Юу:** developer.<домэйн> нь esign-platform-ийн «зорилгоор» консол болсон, Nexus-ийн токеноор: зүүнд «Юу хийх вэ?» —
  гурван зорилго («Nexus дээр апп бүтээх», «{brand}-аар нэвтрүүлэх», «e-ID-г шууд ашиглах»), тус бүр «Эхлээгүй /
  N алхам үлдсэн / Бэлэн» төлөвтэй, анх ороход эхнийх сонгогдсон; доор «Лавлах» (API лавлах, баримт бичиг). Голд
  сонгосон зорилго: «Тохируулах → Турших → Амьд» шугам, нэг хэрэгслийн мөр (платформ/хэлбэрийн сегмент, ганц «турших»
  товч), хуулаад ажиллах код (бодит issuer, client_id; нууц хэзээ ч дахин харагдахгүй) хажууд нь үр дүн (нэвтрэх товч,
  зөвшөөрлийн дэлгэц, хэрэглээ, өргөдлүүд). Баруунд алхмын самбар: ✓ дууссан, шар «Одоо — таны ээлж» карт, ○ дараагийн;
  хөлд ганц гол товч хадгалаад цааш явна, «Бусад»-д нууц солих, идэвхгүй болгох, токен цуцлах, устгах.
- **Popup зөвхөн:** нууц нэг удаа («Хуулаад хаах»), баталгаажуулалт, ажлын талбар солих (туршилтын талбар нээх,
  бүртгэл, гарах, хэл), хонх.
- **Утас:** зорилгын жагсаалт нүүр; зорилго бүтэн дэлгэцээр `×`-тэй, одоогийн алхам доод хуудас.
- **Хуучин хаяг:** `/dev/start` → `/dev/build`, `/dev/oidc` → `/dev/docs`, `/dev/apps/*` → `/dev/login`
  (`/dev/apps/keys` → `?platform=server`), `/dev/ca` → `/dev/eid`, `/dev/{inbox,workspace,account}` → `/dev`
  (`next.config.ts`). Танихгүй хүн зорилгыг нэвтрэлгүй уншина, эхний алхам нь «Нэвтрэх».
- **Хаана:** `frontends/modern/src/features/dev/{console-frame,console-kit,console-data,step-panel,goal-build,goal-login,goal-login-steps,goal-eid,ref-docs}.tsx`,
  `src/app/dev/{page,build,login,eid,docs}`, үг `src/shared/i18n/addons/{dev_console,dev_reference}.ts`. Хуучин
  `developer-inbox`, `developer-account`, `dev-guide-*` устсан; `(apps)/apps/sso-clients` дэлгэцүүд хэвээр.
- **Шалгасан:** tsc, vitest (`tests/dev-console-goals.test.ts` шинэ), eslint, prettier, i18n:check, links:check, build,
  Playwright; 1440×900 ба 390×844-д stub API-тай нүдээр. classic-д хүрээгүй.
