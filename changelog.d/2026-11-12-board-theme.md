### Changed — цөмийн дэлгэц distribution-ий загвараар; энгийн дөрвөлжин товч (2026-11-12)

- **Easy горимд цөмийн дэлгэц distribution-ий CSS-ийг авна:**
  - Ажлын хэсгийн дэлгэцүүдийн үлдсэн hex өнгө token болов (success, warning, danger, line, subtle, accent…) — distribution-ий
    `brand/theme.css`-ийн token тэдэнд хүрнэ.
  - Цөмийн ажлын хэсгийн дүрэм (`src/app/tabs.css`) `:where()` дотор — жин нь тэг, `theme.css` ямар ч сонгогчоор давна.
  - Самбарын ажлын хэсэг `data-board-area` шинжтэй (`features/board/frame.tsx`) — distribution цөмийн дэлгэцийг тэнд
    өөрийн CSS-ээр өөрчилнө. Дүрэм: [DISTRIBUTION.md](../docs/DISTRIBUTION.md) «Цөмийн дэлгэц Easy горимд».
- **Товч:** 3D (градиент, гэрэлтэлт) хасагдаж хавтгай, энгийн дөрвөлжин (10px булан) — contract.mn-ий «Шинэ гэрээ»-ний
  хэмжээгээр: 40px өндөр, 6px завсар, үндсэн товч 800 жинтэй; landing-ийн товч ч ижил.
- Шалгасан: vitest 608/608, хөтөч дээр Nexus-ийн харагдац өөрчлөгдөөгүй (харилцаа, мэдээлэл ба хуваалцалт, профайл).
