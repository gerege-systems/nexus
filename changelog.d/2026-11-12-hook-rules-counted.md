### Changed — hook-ийн lint дүрмийн зөрчил тоологдож, `immutability` алдаа болсон (2026-11-12)

- **Тоо (CI-ийн lint, 2026-11-12, нийт 153 анхааруулга → энэ өөрчлөлтийн дараа, уншиж тоолсноор):**

  | Дүрэм | Өмнө | Одоо | Түвшин |
  | --- | --- | --- | --- |
  | `react-hooks/set-state-in-effect` | 96 | 96 | warn |
  | `react-hooks/refs` | 12 | 7 | warn |
  | `react-hooks/purity` | 10 | 5 | warn |
  | `react-hooks/immutability` | 0 | 0 | **error** |

  PR #152-ын «үлдсэн» хэсгийн эхний алхам: анхны тоо бүртгэгдэж, тэг дээр байгаа дүрэм `"error"` боллоо
  (`frontend/eslint.config.mjs`, тоо нь тайлбарт).
- **Зассан (зан төлөв өөрчлөгдөхгүй нь уншаад тодорхой):**
  - `refs` 5: `useUrlState`-ийн анхны `defaults` ref биш, хэзээ ч тавигддаггүй state болсон (render дотор
    ref уншихгүй; `useMemo`/`useCallback`-ийн dependency-д нэмэгдсэн ч identity нь тогтмол);
    `useIdle`, `MenuFits`, `PhoneBack` «сүүлийн handler»-ээ render дотор биш effect дотор ref-д бичнэ
    (уншдаг effect-ээсээ өмнө зарлагдсан тул тэр нь шинэ утгыг авна).
  - `purity` 5: `email-row`, `phone-row`-ийн `useState(Date.now())` → lazy initialiser; `useIdle`-ийн
    `useRef(Date.now())` → `useRef(0)` (эхний tick-ээс өмнө `reset()` тавьдаг).
- **Зориуд хөндөөгүй (зөв засвар нь тодорхой биш):**
  - `set-state-in-effect` 96: бараг бүгд өгөгдөл ачаалах (`void load()`), hydration-ы дараа браузерын
    утга унших (`localStorage`, `window.location`), эсвэл prop солигдоход төлөв цэвэрлэх — «цэвэр
    уламжилсан төлөв» нэг ч байгаагүй. Засвар нь `useResource` / `useSyncExternalStore` / `key` руу
    шилжүүлэх бүтцийн ажил.
  - `refs` 7: `console/app-frame.tsx` (`text.current = t` — хүүхэд компонент render дотроо уншдаг тул
    effect руу зөөвөл хэл солиход хуучин бичвэр үлдэнэ), `esign/document-view.tsx` (render дотор
    дуудагддаг `grab(...)`), `shared/motion/use-tab-direction.ts` ×5 (зориуд render дотор уншдаг).
  - `purity` 5: render дотор `Date.now()`-оор «өчигдөр» / насыг тооцдог тав (`board/me.tsx`,
    `console/operator-dashboard.tsx`, `home/cards.tsx`, `organisation/activity-tab.tsx`,
    `shell/work-tasks.tsx`) — цаг хэрэгтэй, нэг мөрийн засвар биш.
  - `react-hooks/exhaustive-deps`: хадгалсан гаралтад мөрүүд нь байгаагүй тул тоологдоогүй, хөндөөгүй
    (`t`-г dependency-д нэмэх нь толь бичиг ачаалагдахад effect-ийг дахин ажиллуулдаг — өмнө нь
    хоёр удаа алдаа гаргасан хэлбэр).
- **Хаана:** `frontend/eslint.config.mjs`, `frontend/src/shared/hooks/url-state.ts`,
  `frontend/src/features/line/parts.tsx`, `frontend/src/shell/menu-fits.tsx`,
  `frontend/src/shared/phone-bar.tsx`, `frontend/src/features/profile/email-row.tsx`,
  `frontend/src/features/profile/phone-row.tsx`.
- **Хэрхэн шалгасан:** локалд ESLint ажиллуулаагүй — тоо нь CI-ийн lint-ийн хадгалсан гаралтаас, «одоо»
  багана нь уншиж тоолсон. Баталгаа: CI-ийн Lint (`immutability` алдаа болсон тул нэг ч зөрчил байвал
  унана) ба vitest.
- **Үлдсэн:** `set-state-in-effect` 96, `refs` 7, `purity` 5 — тэг болсон дүрэм бүр `"error"` болно.
