### Changed — Баталгаажуулах кодын захиа HTML болов (2026-11-09)

- **Юу:** И-мэйл солих кодын захиа брэндийн гарчиг, өнгөт тууз, голд нь том тод код, «Кодыг хэнд ч бүү дамжуул»
  анхааруулга, яагаад ирснийг хэлсэн тайлбартай HTML захиа болов (англи хураангуйтай). Gmail зэрэг нь кодыг таньж
  «Copy code» гаргана. Хаяг солигдсон тухай захиа ижил хэлбэртэй. Gateway-ээр явдаг бусад энгийн текст захиа
  (тайлан, мэдэгдэл) одоо escape хийгдэж, мөр шилжилтээ хадгална (`<br>`).
- **Яагаад:** Gateway-ийн `body` нь HTML тул энгийн текстийн мөрүүд нийлж, код бусад үгтэй холилдож байв.
- **Хаана:** `../backend/internal/workspace/profile/mail.go` (шинэ), `profile/email.go`,
  `../backend/internal/platform/geregecore/email.go` (`Email.HTML`), `../backend/internal/server/app/wire.go`.
- **Шалгасан:** `TestCodeLetter`, `TestHTMLBody` (шинэ), profile/geregecore/server тест.
