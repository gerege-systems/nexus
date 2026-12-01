### Changed — Үндсэн UI нь `frontends/modern`: esign-platform-ийн UI, Nexus-ийн дизайнаар (2026-12-01)

- **Юу:** одоо байгаа frontend `frontends/classic/` нэрээрээ хажууд үлдэж, шинэ үндсэн `frontends/modern/` нэмэгдсэн —
  classic-ийн бүх дэлгэц esign-platform-ийн UI давхарга дээр: shadcn/ui (new-york-v4, Radix) `src/components/ui/`-д,
  `@gerege-systems/ui` сан устсан (260 файлын import), theme нь shadcn-ий хувьсагч (`--primary` = Nexus индиго),
  токен нэг файлд (`src/app/tokens.css`). Шинэ `Pagination` компонент (сангийн API-тай).
- **Яагаад:** эзний шийдвэр — esign-platform-ийн UI-г бүхлээр нь авч, зарчмыг нь (гурван самбар, drill-downгүй,
  маягтын `Field` стандарт, `Combobox`, e-ID апп руу шууд үсрэх) яг хуулах.
- **Хаана:** `frontends/modern/`, CI-ийн «Frontend Build» (modern) ба «Frontend Build (classic)», image ба
  `make`/compose modern-аас; баримт [docs/FRONTEND_MODERN.md](../docs/FRONTEND_MODERN.md) (төлөвлөгөө, дүрэм).
- **Шалгасан:** `tsc`, 697 unit тест, 19 e2e, lint, prettier, build, shell/i18n/icon/api/pwa шалгалт; нэвтрэх ба нүүр
  хуудас 1440, 375px дээр.
- **Үлдсэн:** маягтыг `Field` руу, гурван самбартай хүрээ, drill-down арилгах, `openEidApp` — FRONTEND_MODERN.md-ийн 2–5.
