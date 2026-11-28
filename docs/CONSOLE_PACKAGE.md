# Админ консолыг багц болгох төлөвлөгөө

Энэ баримт админ консолыг (`admin.*/cp`) distribution-д хуулдаг кодоос цөмийн хувилбартай хамт гардаг npm
багц болгох алхмуудыг тодорхойлно. Алхам бүр дууссаны дараа «Төлөв» багана шинэчлэгдэнэ.

## Яагаад

Distribution бүх frontend-ийг нэг удаа хуулж эзэмшдэг ([DISTRIBUTION.md — Frontend](DISTRIBUTION.md#frontend)). Хүний ба
байгууллагын порталд энэ зөв: тэднийг distribution дураараа өөрчилдөг. Харин консол бол платформын операторын хэрэгсэл —
цөмд нэмэгдсэн дэлгэц, засвар distribution бүрд шууд очих ёстой, гэхдээ distribution хүссэн дэлгэцээ сольж чаддаг байх
ёстой (эзэмшигчийн шийдвэр, 2026-11-22). Хуулбар загварт сайжруулалт очдоггүй; overlay (2026-10-д хасагдсан) нь эсрэгээрээ
distribution-ий өөрчлөлтийг build бүрд дарж байсан.

## Хүрэх бүтэц

- **Багц:** `@gerege-systems/nexus-console`, хувилбар нь цөмийнхтэй ижил (`backend/vX.Y.Z` → `X.Y.Z`), `release.yml`
  GitHub Packages-д private-аар гаргана (эзэмшигчийн сонголт, 2026-11-22); distribution-ий CI `read:packages` token-оор татна. TypeScript эх, CSS-тэйгээ (Next-ийн `transpilePackages`-оор уншина).
- **Бие даасан:** консол өөрийн provider-уудыг (`ConsoleRoot`: i18n, theme, брэнд, operator session) `/cp` layout дотроо
  барина — root layout-ын provider-оос хамаарахгүй. Тиймээс багц өөрийн `shared`, `shell`-ийн хэсгийн хуулбарыг (одоо ~190
  файл, 31k мөр, шууд бус хамаарлаар) дотроо агуулна; хүний ба байгууллагын порталын код түүнд хамаарахгүй.
- **Хуудас бүр нэг мөр:** `app/cp/**/page.tsx` нь `export { default } from "@gerege-systems/nexus-console/pages/tenants"`
  хэлбэртэй. Distribution дэлгэцийг солих бол тэр мөрийг өөрийн компонентоор солино; бусад нь багцаас ирсээр.
- **Залгаасууд:** цэс backend-ийн `ConsoleApp` бүртгэлээр (одоо ч өөрчлөгддөг), нүүр хуудас `console-landing`-оор
  (одоо ч сольдог), өнгө, брэнд `BRAND_*`-аар. Шинэ залгаас шаардлагатай бол энд нэмнэ.
- **Classic нь өөрөө хэрэглэгч:** цөмийн `frontends/classic` багцыг workspace-аас уншина — цөмд консолыг засахад
  nexus.gerege.net шууд, distribution хувилбараа ахиулахад авна.

## Алхмууд

| # | Алхам | Төлөв |
| --- | --- | --- |
| 1 | Консолын хамаарлыг тасдах: `app/cp`, `portals/admin/console`-оос хүний/байгууллагын порталын код руу хийх import-ийг (`portals/me`, `features/store`, `features/work` г.м.) зайлуулах эсвэл консолынх болгох | Хүлээгдэж буй |
| 2 | `ConsoleRoot`: `/cp` layout өөрийн provider-уудыг барина; root layout-аас хамаарлыг тест баталгаажуулна | Хүлээгдэж буй |
| 3 | `packages/console/` workspace: build скрипт консол ба түүний хамаарлыг хуулж, `@/` import-ийг багц доторх зам болгоно; `pages/*` экспорт | Хүлээгдэж буй |
| 4 | Classic-ийн `app/cp/**/page.tsx` багцаас нэг мөрөөр; `portals/admin/console` classic-аас хасагдана | Хүлээгдэж буй |
| 5 | `release.yml` багцыг tag бүрд GitHub Packages-д гаргана; distribution-ий frontend `.npmrc`, `transpilePackages` | Хүлээгдэж буй |
| 6 | [DISTRIBUTION.md](DISTRIBUTION.md), CLAUDE.md-ийн дүрэм: консол хуулагдахгүй, багцаас; дэлгэц солих заавар | Хүлээгдэж буй |
| 7 | Нэг distribution (contract-mn) дээр шилжүүлж шалгах | Хүлээгдэж буй |

Консолын аппууд (`/dwh`, `/backups`, `portals/admin/{dwh,backups}`; графикийн хэсгүүд `portals/admin/monitor`) 1–7-ийн дараа ижил замаар.

## Шалгах

- Алхам бүрд: `npm run typecheck`, vitest, `tests/structure.test.mjs`, консолын e2e (`tests/e2e/console.spec.ts`).
- 3-аас хойш: багцыг хоосон Next апп дээр суулгаж `/cp` build болж, нэвтрэх хуудас нээгддэгийг CI шалгана.
