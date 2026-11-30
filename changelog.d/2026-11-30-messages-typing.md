### Added — «бичиж байна…» (2026-11-30)

- **Юу:** Бичиж буй хүний тухай ярианы бусад оролцогчид live урсгалаар (`event: typing`) хүрнэ, хадгалахгүй.
  `POST …/conversations/{id}/typing`; live hub «нэг хүнд нэг үйл явдал» сувгаар `signal`, `typing` хоёрыг дамжуулна.
  Thread-ийн дараалал `features/messages/order.ts`-д (thread.tsx 500 мөрөөс доош).
- **Шалгасан:** DB тест (бусад оролцогчид, гадны хүн 404), live hub-ийн тест, vitest.
