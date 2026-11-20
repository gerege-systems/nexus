### Removed — Баримтын сан цөмөөс гарлаа, гарын үсгийн рэйл үлдлээ (2026-11-20)

- **Юу:** цөм бол зөвхөн платформ — бизнесийн функцгүй. Баримт, гэрээ distribution-д амьдарна (жишээ нь
  DocaryS-ийн «Гэрээ» модуль), цөм тэдэнд гарын үсгийн рэйлийг л өгнө ([APPS.md §0](../docs/APPS.md#0-хатуу-дүрэм-nexus-дээр-бизнесийн-апп-хөгжүүлэхгүй),
  [SIGNING.md](../docs/SIGNING.md)).
- **Хасагдсан:**
  - `pkg/nexus`: `DocumentFiler`, `DocumentDraft`, `FiledDocument`, `Documents()`, `UseDocumentFiler`,
    `ErrNoDocumentFiler` (`documents.go`). Цөмд түүнийг өгдөг юм байгаагүй. **SDK-ийн эвдэх өөрчлөлт:**
    `nexus.Documents()`-ийг дуудсан модуль баримтаа өөрөө хадгалж, `nexus.Signer` /
    `nexus.OrganisationSigner`-ээр гарын үсэг зуруулна (`testdata/api.txt`, `api_changes.txt`).
  - `/api/v1/esign`: `GET/POST /documents`, `POST /documents/upload`, `GET/DELETE /documents/{id}`,
    `GET /documents/{id}/download` (`handlers_documents.go`; `store_documents.go`-ийн `listDocuments`,
    `createDocument`, `documentPDF`, `softDeleteDocument`).
  - `frontends/classic`: `esign` API клиентийн `documents`, `document`, `upload`, `remove`,
    `downloadDocument`, `EsignDocument` — дуудагч байгаагүй.
- **Үлдсэн (рэйл):** e-ID ёслол (`/esign/sign/*`, PDF-ээ хүсэлтдээ авна), HSM, тамга, багц, байгууллагын
  нэрийн өмнөөс зурах, `/esign/signed`, лог, тохиргоо, `nexus.Signer`. `workspace.esign_documents`-д өмнө
  орсон мөрийг HSM (`/esign/documents/{id}/sign`), багц, `document_id`-тэй ёслол гарын үсэг зуруулсаар.
  Хүснэгт, өгөгдөл устаагүй (migration байхгүй); шинэ мөр орох зам л байхгүй болсон.
- **Шалгасан:** `go build`, `go vet`, `go test ./...` (шинэ migrate хийсэн DB дээр), canary;
  classic: `tsc`, `eslint`, vitest 674/674, `api:check`, `i18n:check`.
