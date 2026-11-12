### Changed — нэвтэрсэн хүний shell нийтийн хуудсуудтай хамт татагдахаа больсон (2026-11-12)

- **Юу:** `frontend/src/app/providers.tsx` shell-ийг (`shell/layout.tsx` — rail, самбар, Work ба
  board-ын хүрээ, хайлт, хонх, орчин солигч) статик импортоор авдаг байсныг `next/dynamic` болгов.
  Нийтийн хаяг (`isPublicPath`: `/`, `/login`, `/docs`, `/cp`, `/dev`, консолын апп-ууд, `/join/…`
  г.м.) дээр shell-ийн код татагдахгүй; хаалганы цаадах хаяг зурагдах үед л ирнэ.
- **Яагаад:** shell нийтийн замд `children`-ийг шууд буцаадаг ч код нь бүх хуудасны нийтлэг chunk-д
  суудаг байв (frontend-ийн шинжилгээ, R4).
- **Хэрхэн:** нийтийн хаягийн салаа (`ReturnBar` + хуудас) `providers.tsx`-ийн `Frame`-д давхар
  бичигдсэн — дүрэм нь ганц `isPublicPath` хэвээр. `ReturnBar` → `shell/return-bar.tsx`, бүтэн
  дэлгэцийн «ачаалж байна» → `shell/shell-loading.tsx` (shell-ийн код ирэх ба `/auth/me` хүлээх хоёр
  нэг ижил дэлгэцээр харагдана). `shell/layout.tsx` өөрийн `isPublic` салааг хэвээр хадгалсан.
- **Зан төлөв:** хуудсыг шууд нээхэд өөрчлөлтгүй (SSR хэвээр). Нийтийн хуудаснаас хаалганы цаана
  client талаар шилжихэд (нууц үгээр нэвтрээд `router.push`) shell шинээр mount болдог тул `/auth/me`
  ирэх хүртэл хоосон хүрээний оронд «ачаалж байна» дэлгэц харагдана; гарахад shell-ийн төлөв
  (хэрэглэгч, цэс) санах ойд үлдэхгүй.
- **Хаана:** `frontend/src/app/providers.tsx`, `frontend/src/shell/layout.tsx`,
  `frontend/src/shell/return-bar.tsx`, `frontend/src/shell/shell-loading.tsx`,
  `frontend/tests/first-load-weight.test.ts` (статик импорт буцаж ирэхийг барина).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — зөвхөн CI (tsc, vitest, build, Playwright).
  Bundle-ийн хэмжээг хэмжээгүй.
- **Үлдсэн:** (1) `landing.css`-ийг зөвхөн нийтийн route group-д ачаалах алхмыг ХИЙГЭЭГҮЙ — түүний
  толь (`lx-*`, `cp-*`, `--lx-*`) нийтийн group-ээс гадна хэрэглэгддэг: `shared/sign-in-card.tsx`
  (`/login`, дахин нэвтрэх цонх), `shared/landing-kit.tsx` (нэвтэрсэн хүний нүүр, профайл, сан),
  консол/dev/dwh/monitor/backups/MCP-ийн нүүрүүд; `(public)` group-д layout ч байхгүй, `/` нь group-ээс
  гадна. Харин 324 `lx-`/`cp-` классаас 200 орчим нь `src`-д огт дурдагдаагүй (хуучин нүүр хуудасных)
  — үхсэн дүрмийг хасах нь бодит хэмнэлт, гэхдээ build + харааны шалгалт шаардана. (2)
  `providers.tsx`-д `WorkspaceFromLink`, `FreshSignInSheet` (e-ID нэвтрэлттэй) статик хэвээр. (3)
  Маркетингийн сайтыг server component болгох ажил хөндөгдөөгүй.
