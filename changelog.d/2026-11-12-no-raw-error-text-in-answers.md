### Security — Алдааны түүхий бичвэр хариунд очихгүй; үүнийг тест барина (2026-11-12)

- **Юу:** доод давхаргын (өгөгдлийн сан, гадны сервер, сүлжээ) алдааны бичвэрийг клиент рүү тэр чигт нь
  дамжуулдаг дөрвөн газрыг зассан. Статус кодууд хэвээр, шалтгаан нь логт.
  - Байгууллагын интеграцийн OAuth callback — буцах холбоосын `reason` нь одоо зөвхөн хүнд зориулж
    бичсэн хоёр татгалзлын аль нэг (холбоос хугацаа дууссан / аль хэдийн ашиглагдсан; provider `state`,
    `code` буцаагаагүй). Бусад алдаанд `reason` байхгүй — дэлгэц өөрийн ерөнхий мэдэгдлээ харуулна.
  - Хүний connector-ийн нэвтрэлт эхлүүлэх, дуусгах (`/me/connectors/{id}/connect`, `/me/connectors/callback`)
    — 400-ийн мэдэгдэл шалтгаангүй, тогтмол өгүүлбэр.
  - Консолын «агуулахаас асуух» — загварын бичсэн SQL ажиллаагүй үед 400 хэвээр, гэхдээ өгөгдлийн
    сангийн алдааны бичвэргүй (`the query did not run; the server log has the reason`).
- **Яагаад:** ийм бичвэр хүснэгт, constraint-ийн нэр, хүрч чадаагүй хост, provider-ийн хариуг агуулдаг —
  дуудагчид хэрэггүй, системийн дотоод бүтцийг харуулдаг мэдээлэл.
- **Шалгаад засаагүй (зөв байсан):** хариунд `err.Error()` өгдөг үлдсэн 22 функц бүгд кодын өөрийн
  бичсэн татгалзал (sentinel, баталгаажуулалтын мэдэгдэл) дамжуулдаг — тус бүрийг эх сурвалжаар нь
  шалгаж, шалтгаантай нь тестийн жагсаалтад бичсэн.
- **Хамгаалалт:** шинэ [`raw_error_text_test.go`](../backend/internal/raw_error_text_test.go)
  (`TestNoAnswerCarriesARawErrorText`, `server_errors_test.go`-ийн хэв маягаар, синтаксийн мод дээр):
  хариу бичдэг дуудлагад (`httpx.Error/ErrorCode/JSON`, `nexus.Error/JSON`, `http.Error`,
  `http.Redirect`, `writeOAuthError`) `err.Error()`, мөн татгалзал үүсгэгчид (`invalid`,
  `operator.Invalid`, `BadRequest`, …) `err` өөрийг нь өгвөл унана; зөвшөөрөгдсөн газрууд шалтгаантай
  жагсаалтад, хэрэггүй болсон мөр ч тестийг унагана.
- **Анзаарагдах зүйл:** оператор «агуулахаас асуух» дэлгэц дээр SQL яагаад ажиллаагүйг харахгүй — backend
  логоос (`dwh: a model's query did not run`) харна. Интеграц холбох амжилтгүй болоход хэрэглэгч ихэнх
  тохиолдолд ерөнхий мэдэгдэл харна.
- **Хаана:** [`integration/handlers.go`](../backend/internal/workspace/integration/handlers.go)
  (`connectFailureReason`), [`integration/oauth.go`](../backend/internal/workspace/integration/oauth.go),
  [`person/connectors.go`](../backend/internal/workspace/person/connectors.go),
  [`dwh/ask.go`](../backend/internal/console/dwh/ask.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`; хамгаалалтын тестийн жагсаалтыг эх кодын текстэн
  хайлтаар тулгасан (Go-оор ажиллуулаагүй). CI дээр: дээрх бүтцийн тест ба
  [`errors_test.go`](../backend/internal/workspace/integration/errors_test.go)
  (`TestAFailedConnectCarriesBackOnlyARefusalWrittenForThePerson`).
- **Үлдсэн:** туслахын connector хэрэгслийн алдаа загварт очдог бичвэр (`ai/connectors.go`), шидтэний
  системийн шалгалтын `detail` (зөвхөн тохируулаагүй суулгацад) — HTTP хариуны `error` биш тул энэ
  дүрэмд ороогүй; мөн callback-ийн `error` query параметр дэлгэц рүү тэр чигтээ очдог хэвээр.
