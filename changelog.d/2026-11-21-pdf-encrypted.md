### Fixed — нууц үгтэй PDF «e-ID хариу өгөхгүй» гэж буруу хэлэгддэг байсан (2026-11-21)

- **Юу:** шифрлэгдсэн (нууц үгтэй) PDF-д e-ID гарын үсэг эхлүүлэхэд `POST /esign/sign/init` 502 `EID_UNAVAILABLE`
  («түр хариу өгөхгүй, дахин оролдоно уу») буцаадаг байв. Одоо 400 `PDF_ENCRYPTED` — файлыг нууц үггүй хадгалаад дахин оруулахыг хэлнэ.
- **Яагаад:** eidsign-ийн `PDF_ENCRYPTED` алдааг `translateEIDError` танихгүй тул «e-ID унасан» болж, хэрэглэгч хэзээ ч
  гарахгүй давталтад ордог байв (docarys.mn, 2026-11-21).
- **Хаана:** `backend/internal/workspace/signing/eid_helpers.go`.
- **Шалгасан:** `go test ./internal/workspace/signing/ -run TestASignedDocumentsRefusalsAreNamed`.
