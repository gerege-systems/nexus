### Fixed — e-ID-ээр баталсан нэвтрэлт хариу нь хүрээгүй ч алдагдахгүй (2026-12-15)

- **Юу:** `/auth/eid/poll` flow-ыг зарцуулсан хариу хөтөчид хүрээгүй бол (таб нуугдахад poll цуцлагдсан, iOS хөтчийг
  түр зогсоосон, iPhone Chrome буцахдаа эхэлсэн табыг түр харуулсан) ижил хөтөч 2 минутын дотор дахин poll хийхэд
  шинэ session авна. Нэвтрэлтийг эхлүүлсэн хөтчийн flow token-оор, CA-аас дахин асуухгүйгээр (CA сессийг нэг
  уншаад устгадаг). Audit: `auth.eid_app_login_refinished`. Frontend (classic, modern): буцах хуудас ба виджет
  `403`-ын дараа `/auth/me`-ийг асууж, poll-ыг 3 удаа давтана.
- **Яагаад:** mutar.mn prod log (iPhone Chrome, Safari, 2026-12-15): poll `200` (session дууссан) → 444 ms дараа
  буцах таб `403 already used` → `/auth/me` дандаа `401`. Хэрэглэгч «Нэвтрэлт баталгаажлаа… буцна уу» дээр гацдаг.
- **Хаана:** migration `00242_eid_flow_refinish.sql` (`eid_flow_record`, `eid_flow_refinish`),
  `backend/internal/platform/eid/flow` (`Refinisher`, `RefinishWindow`), `identity/eid_flow.go`
  (`refinishEIDSignIn`, `recordEIDFinish`), `identity/handlers.go` HandleEIDPoll,
  `frontends/{classic,modern}/src/features/auth/eid-return.tsx`, `public/eid-login.js`. Шинжилгээ:
  [LOGIN_PATHS.md](../docs/LOGIN_PATHS.md).
- **Шалгасан:** `TestAFinishedFlowIsReadBackOnlyByItsOwnToken` (DB, 4 role), `TestASpentSignInIsFinishedAgainOnlyByItsOwnBrowser`,
  migration-ийн тестүүд, frontend vitest (classic, modern).
- **Үлдсэн:** консол, link, bind нэг л удаа дуусгана (LOGIN_PATHS.md §5).
