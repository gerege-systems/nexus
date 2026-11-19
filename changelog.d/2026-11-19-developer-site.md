### Added — Хөгжүүлэгчийн сайт олон хуудастай, баримт нь docs сайтад (2026-11-19)

- **Юу:** developer.* дээр docs сайтын жишгээр нийтийн (нэвтрэлтгүй) хуудсууд: нүүр (hero, дэлгэцүүд, дөрвөн алхам,
  заавар бүрийн карт), `/dev/start` (эхний «…-ээр нэвтрэх» дөрвөн алхам, PKCE, token, userinfo, алдаа),
  `/dev/oidc` (discovery, endpoint, grant, scope, хугацаа, claim, түлхүүр, logout), `/dev/eid` (CA-д RP болох,
  AUTH/SIGN, нэвтрэх замууд, SDK), `/dev/build` (хатуу дүрэм, локал / App Store / багц апп, `pkg/nexus`, mini app,
  AI холбогч). Нийтлэг frame (`developer-site.tsx`): хэсгүүд жинхэнэ хуудас, хэл, «Нэвтрэх» эсвэл «Консол», footer.
- **Баримт docs сайтад:** «Баримт» холбоос бүр `https://<DOCS_HOST>/docs/<slug>` руу (өмнө нь нүүрнээс
  нэвтрэлт шаарддаг `/dev/docs` руу явж, буцаад нүүрэнд ирдэг байв); консолын «Баримт» нь docs сайтын
  `systems-developer`; `/dev/docs`-д docs сайт ба заавар руу карт.
- **Хаана:** `frontend/src/features/dev/developer-site.tsx`, `developer-landing.tsx`, `dev-guide-{start,oidc,eid,build}.tsx`,
  `developer-console.tsx` (`DEV_GUIDES` нийтэд), `app/dev/layout.tsx` (`docsBase`), `docs/systems/DEVELOPER.md`.
- **Шалгасан:** `tsc`, lint, `vitest` 676/676, `links:check`, `host:check`, `i18n:check`, `npm run build`; хуудас бүрийг хөтчөөр.
