### Fixed — Самбаруудын огнооны мөр, сарын шошго Chromium дээр англиар гардаг байсан (2026-11-19)

- **Юу:** Хувийн самбар, байгууллагын самбар, Easy самбарын (`/board`) гарчгийн доорх өнөөдрийн мөр
  монгол хэл дээр «Thursday, November 19», сарын баганын шошго «Jun … Nov» гэж гардаг байв. Одоо
  «11 сарын 19, Пүрэв», «6-р сар … 11-р сар». Англи хэл дээр өөрчлөлтгүй.
- **Яагаад:** Chromium (Chrome, Edge, Electron) `Intl`-д монгол хэлний өгөгдөлгүй тул `mn-MN` нь
  чимээгүй англи руу унадаг. `weekdayOf` үүнийг аль хэдийн гараар шийдсэн; эдгээр дөрвөн газар
  `Intl`-ийг шууд дуудсаар байв.
- **Хаана:** `frontend/src/shared/datetime.ts` (`todayLine`, `monthShort`),
  `frontend/src/shared/dashboard-kit.tsx` (`monthLabels` — `timeZone` параметргүй болсон),
  `frontend/src/features/home/home-board.tsx`, `frontend/src/features/organisation/org-board.tsx`,
  `frontend/src/features/board/me.tsx`.
- **Шалгасан:** `tsc`, eslint, prettier. vending.mn дээр Chromium 156-аар алдааг харсан
  (`Intl.DateTimeFormat.supportedLocalesOf("mn")` хоосон).
- **Үлдсэн:** Нэгж тест алга.
