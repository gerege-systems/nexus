### Added — Distribution «Харилцагчид»-ын шүүлтүүрийг нэмж, хасна (2026-11-14)

- **Юу:** `MessengerFilters` context (`shared/messages-shell.tsx`). Distribution цөмийн «Уншаагүй»,
  «Харилцагчид», «Хүсэлт» шүүлтүүрээс нууж, өөрийн шүүлтүүр нэмнэ: чип (тоотой), жагсаалт, сонгосон зүйлийн
  дэлгэц. `PartnerAction`, `PartnerInfo`-той адил хүрээнээсээ `Provider`-оор өгнө; өгөөгүй бол дэлгэц хэвээр.
- **Яагаад:** мессенжер цөмд ерөнхий хэвээр байж, гэрээ гэх мэт бизнесийн жагсаалт зөвхөн distribution-оос
  орно (contract.mn: «Гэрээ»).
- **Хаана:** `features/messages/messenger.tsx`, `shared/messages-shell.tsx`;
  [DISTRIBUTION.md — «Харилцагчид»-ыг өргөтгөх](../docs/DISTRIBUTION.md#харилцагчид-ыг-өргөтгөх).
- **Шалгасан:** `tests/messenger.test.tsx` (шүүлтүүр нуух, өөрийн чип, жагсаалт, сонгосон зүйл), frontend-ийн бүх тест, tsc, eslint.
