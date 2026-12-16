### Fixed — «Гарын үсэг зурах»-ын баримт «ачаалж байна»-аас цааш гарахгүй байсан (2026-12-15)

- **Юу:** pdf.js-ийн worker-ийг `{ type: "module" }`-гүй, classic-аар асаана (`frontends/modern`, `frontends/classic`: `features/esign/signature-placer.tsx`).
- **Яагаад:** Turbopack worker-ийг `importScripts()` дууддаг classic скрипт болгож bundle хийдэг; module worker үүнийг татгалзаж («Module scripts don't support importScripts()») унана. pdf.js «ready»-г хэзээ ч сонсохгүй тул `getDocument()` дуусдаггүй, баримт зурагдахгүй.
- **Шалгасан:** gerege.net-ийн production chunk-ууд дээр: module worker `importScripts` алдаагаар унана, classic worker pdf.js-ийн «ready»-г илгээнэ. Засварын дараах `next build`-ийн bundle-д worker сонголтгүй үүснэ.
- **Мөн (2026-12-16):** classic worker-той ч хуучин зочилсон браузерт баримт «ачаалж байна» хэвээр байв.
  Service worker (`public/sw.js`) Turbopack-ийн worker bootstrap-ийг (`turbopack-worker-*.js`, параметр нь
  URL-ийн `#`-д) кэшээсээ өгөхөд worker ажиллахгүй, алдаа ч мэдээлэхгүй гацаж байсан; тэр ганц кэшийн
  бичлэгийг устгахад засагдав. Одоо service worker worker-ийн скриптэд (`destination` `worker`,
  `sharedworker`) огт хүрэхгүй, кэшийн нэр `gerege-nexus-shell-v4` болж хуучин `v3` (гацаасан бичлэгтэйгээ)
  дараагийн зочлолтод устна. Шалгасан: gerege.net-ийн build-ийг локалаар, шинэ Chrome profile-оор — worker
  «ready» илгээж, кэшэд worker-ийн скрипт хадгалагдахгүй, зөвхөн `v4` үлдэнэ. Хуучин бичлэг яаж гацдагийг
  дахин үүсгэж чадаагүй.
