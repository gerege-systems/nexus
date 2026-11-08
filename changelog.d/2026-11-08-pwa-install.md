### Added — «Апп болгож суулгах»: платформыг хөтчөөс апп болгож суулгах (2026-11-08)

- **Юу:** `public/sw.js` болон `app/manifest.ts` байсан ч worker-ийг хэн ч бүртгэдэггүй, суулгах товч
  байхгүй байсан. Одоо хуудас ачаалагдсаны дараа worker бүртгэгдэнэ (зөвхөн production), дэлгэцийн баруун
  доод буланд хөвөгч «Апп болгож суулгах» санал гарна (цэсэнд нэмэгдэхгүй; ✕-ээр хаавал дахин гарахгүй): Chrome / Edge / Android дээр хөтчийн өөрийн суулгах цонх, iPhone / iPad
  дээр «Хуваалцах → Нүүр дэлгэцэд нэмэх» заавар; суусан эсвэл аль нь ч боломжгүй бол харагдахгүй. Суусан апп нүүр (landing) хуудсаар биш хүний
  нүүрээр (`/account/dashboard`; Easy горимд `/board`, нэвтрээгүй бол нэвтрэх) нээгдэнэ — distribution
  (contract.mn) `/`-д өөрийн landing тавьдаг.
- **Хаана:** `frontend/src/shared/pwa.ts` (`useInstall`, `useServiceWorker`), `frontend/src/shell/install-app.tsx`,
  `frontend/src/app/providers.tsx`, `frontend/src/app/manifest.ts`, `frontend/src/shared/i18n/web.ts`.
  Бүтээгдэхүүн (contract.mn г.м) өөрийн цэсэнд `useInstall()`-ийг шууд ашиглана.
- **Шалгасан:** `tests/pwa.test.ts`; vitest бүхэлдээ 539/539, `tsc`, eslint, prettier.
