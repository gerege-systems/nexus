### Fixed — «Гарын үсэг зурах»-ын баримт «ачаалж байна»-аас цааш гарахгүй байсан (2026-12-15)

- **Юу:** pdf.js-ийн worker-ийг `{ type: "module" }`-гүй, classic-аар асаана (`frontends/modern`, `frontends/classic`: `features/esign/signature-placer.tsx`).
- **Яагаад:** Turbopack worker-ийг `importScripts()` дууддаг classic скрипт болгож bundle хийдэг; module worker үүнийг татгалзаж («Module scripts don't support importScripts()») унана. pdf.js «ready»-г хэзээ ч сонсохгүй тул `getDocument()` дуусдаггүй, баримт зурагдахгүй.
- **Шалгасан:** gerege.net-ийн production chunk-ууд дээр: module worker `importScripts` алдаагаар унана, classic worker pdf.js-ийн «ready»-г илгээнэ. Засварын дараах `next build`-ийн bundle-д worker сонголтгүй үүснэ.
