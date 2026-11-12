### Fixed — Гэрийн «Баримтын сан» өөр байгууллагад зурсан гарын үсгийг харуулна (2026-11-13)

- **Юу:** гэрийн сан (`GET /esign/signed`, `…/{id}/download`, `PUT …/{id}/note`, гэрт) одоо хүний өөр
  байгууллагад зурсан гарын үсгийг ч жагсааж, татаж, тайлбар бичнэ. Гэрийн замыг migration 00210-ийн гурван
  сесстэй холбогдсон definer функц хийнэ: `workspace.home_signed_library` (сангийн баганууд л, PDF-гүй),
  `workspace.home_signed_pdf` (нэг гарын үсэгтэй PDF ба нэр), `workspace.set_home_signed_note` (зөвхөн `note`).
  Гурвуулаа зөвхөн `signer_user_id` = сессийн хүн, дууссан мөр; tenant role-оор дуудахад сессийн хүн
  (`app.current_user`) өөрийн гэртээ (`app.current_tenant`, `kind = 'personal'`, `owner_user_id`) байх ёстой —
  эс бөгөөс 42501. EXECUTE зөвхөн `gerege_nexus_tenant`-д. Байгууллагын сан өөрчлөгдөөгүй.
- **Яагаад:** гэрийн хүсэлт гэрт холбогдсон tenant role-оор ажилладаг, `workspace.esign_sign_sessions` дээр
  түүнд зөвхөн `tenant_isolation` байсан тул өөр байгууллагад зурсан гарын үсэг гэрээс харагдахгүй, тайлбар
  нь бичигдэхгүй байв (тестэд superuser-ээр асууж байсан тул ногоон харагддаг байв). Policy нэмэх нь tenant
  role-ийн бүх кодын замд, бүх баганаар (эх PDF ч) нээх байсан тул функц сонгосон.
- **Хаана:** migration `00210_dwh_ask_and_home_library.sql` (2-р хэсэг),
  `backend/internal/workspace/signing/signed_list.go`.
- **Шалгасан:** `backend/internal/workspace/signing/store_db_test.go` — `TestTheLibraryIsAPersonsSignaturesOrAnOrganisations`
  одоо гэрийн замыг ч API-ийн pool дээр гэрт холбогдсон сессээр асууна: өөр байгууллагад зурсан өөрийн гарын
  үсэг гэрээс жагсаалт, PDF, тайлбартай; өөр хүнийх харагдахгүй, тайлбар бичигдэхгүй; байгууллагын сесс (хүн
  өөрөө ч) болон өөр хүний гэр функцийг ашиглахад 42501.
- **Үлдсэн:** —
