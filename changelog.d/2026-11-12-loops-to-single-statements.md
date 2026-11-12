### Changed — давталт доторх хоёр асуулга нэг statement болсон (2026-11-12)

- **Гарын үсгийн багц** (`signing.createBatch`): баримт бүрд нэг `INSERT … SELECT` (100 хүртэл) явдаг
  байсныг нэг statement болгосон — `unnest($2::text[]) WITH ORDINALITY`-г `esign_documents`-тэй нийлүүлж,
  `RETURNING "position"`-оор аль байрлал бичигдсэнийг авна. Байгууллагын эзэмшил, устгагдаагүй,
  гарын үсэг зураагүй гэсэн гурван шалгуур хэвээр join-д байна. Хариу өөрчлөгдөөгүй: авах боломжгүй
  **эхний** баримтыг нэрлэсэн `INVALID_DOCUMENT` 400, багц үлдэхгүй.
- **Эцэг байгууллагын гинж** (`profile.resolveParentTenant`): 32 хүртэл нэг мөрийн уншилтаар дээш алхдаг
  байсныг нэг `WITH RECURSIVE` болгосон; гүний хязгаар (32 байгууллага) ба хариу (409 «the two would
  report to each other») хэвээр.
- **Хөндөөгүй, шалтгаантай:**
  - `appinstall.SyncCatalog` — апп бүрд хоёр upsert. Давталт нь зориуд: нэг апп бичигдэхгүй бол
    бусдыг нь зогсоохгүй (функцийн тайлбар; өмнө нь нэг хуучирсан slug бүх каталогийг унагадаг байсан).
    Нэг statement болговол тэр тусгаарлалт алдагдана.
  - `appinstall.grantAppPermissions` — зөвшөөрөл бүрд 3–5 statement, суулгалтын нэг транзакцид. Нэг
    statement болгох боломжтой ч үр дүн нь яг ижил үлдэхгүй: ижил код хоёр удаа зарлагдвал
    `ON CONFLICT DO UPDATE` нэг мөрийг хоёр удаа хөндөж чадахгүй (21000), одоогийн давталт харин
    дарааллаар нь хэрэглэдэг; алдааны мэдээлэл ч зөвшөөрөл тус бүрээр нэрлэгддэг. Суулгалт ховор,
    зөвшөөрөл цөөн — хэмжилтгүйгээр эрхийн логикийг дахин бичээгүй.
- **Хаана:** [`signing/store_batches.go`](../backend/internal/workspace/signing/store_batches.go),
  [`profile/organisation.go`](../backend/internal/workspace/profile/organisation.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй:
  [`batch_order_db_test.go`](../backend/internal/workspace/signing/batch_order_db_test.go) — **tenant
  ролиор** (dbguard): `RETURNING` нь өөрийн бичсэн мөрийг уншдаг тул grant ба бодлого хоёуланг шаардана;
  дараалал хадгалагдах, өөр байгууллагын баримтыг нэрлэж татгалзах. `TestAParentThatIsAlreadyBelowIsRefused`
  ([`organisation_test.go`](../backend/internal/workspace/profile/organisation_test.go)) — хоёр шатны
  цаана хаагдах гинж 409, хаагдахгүй гинж 200. Одоо байгаа `TestABatchCannotBorrowAnotherOrganisationsDocument`,
  `TestABatchRefusesADocumentThatIsAlreadySigned` хэвээр ногоон байх ёстой.
