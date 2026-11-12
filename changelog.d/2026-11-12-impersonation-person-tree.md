### Security — Impersonation: оператор хүний өөрийн бүртгэлд юу ч өөрчилж чадахгүй (2026-11-12)

- **Юу:** оператор хэн нэгний өмнөөс орсон (impersonation) session `/api/v1/me/*` ба
  `/api/v1/person/apps/*` модонд зөвхөн уншина (`GET`, `HEAD`). Бусад бүх method `403`
  `not available while an operator is acting as this person` — `RefuseImpersonated`-ийн бусад газар
  өгдөг хариутай яг ижил. Үүнээс гадна бүртгэлээ устгахаар товлох (`POST /api/v1/me/deletion`) ба
  үүсгэн байгуулсан байгууллагаа устгахаар товлох (`POST /api/v1/me/organisations/{id}/deletion`)
  одоо сүүлийн 10 минутад хийсэн нэвтрэлт шаардана (`nexus.RequireFreshSignIn`).
- **Яагаад:** `/api/v1/me` мод зөвхөн session middleware-ийн ард байсан, `/person/apps`-ийн
  өөрчлөлтүүд ч мөн. 30 минутын цонхонд оператор тухайн хүний бүртгэлийг болон түүний үүсгэн
  байгуулсан байгууллагыг устгахаар товлох, мэдэгдлийн суваг холбох, хувийн API түлхүүр ба connector
  нэмэх, хүний апп суулгах боломжтой байв — суваг, түлхүүр хоёр нь цонхноос урт насална. Энэ нь
  `auth.RefuseImpersonated`-ийн тайлбарт бичсэн дүрэмтэй зөрчилдөж байсан; модулийн route-ууд
  (`appinstall/gate.go`) үүнийг аль хэдийн хийдэг байсан. Устгалыг хуучин cookie-гоор товлож болдог
  байсан нь тусдаа цоорхой.
- **Зан үйл өөрчлөгдсөн:**
  - Impersonation дор «Ажил» (task, төсөл, хуудас, skill, хуваарь), мэдэгдлийг уншсан болгох,
    имэйлийн мэдэгдэл хаах, нэгдэх хүсэлт илгээх, RP хүсэлт зэрэг `/me` доторх бүх бичилт `403`
    болно. Унших нь хэвээр.
  - Устгалыг товлоход session 10 минутаас хуучин бол `403 fresh_sign_in_required` ирж, shell дахин
    нэвтрэх хуудсыг (passkey эсвэл e-ID) нээгээд хүсэлтийг давтана. Буцаах
    (`DELETE …/deletion`) нь хамгаалах үйлдэл тул шаардахгүй. Passkey ч, e-ID ч үгүй бүртгэл гараад
    дахин нэвтэрсний дараах 10 минутад товлоно.
- **Хаана:** шинэ `auth.RefuseImpersonatedWrites`
  ([`middleware.go`](../backend/internal/workspace/auth/middleware.go)) — route бүрд биш, бүлэг дээр:
  `/api/v1/me`-д composition root-ийн `personGate`
  ([`server.go`](../backend/internal/server/server.go); person feature өөр workspace feature импортлохгүй
  тул тэнд нийлнэ), `/person/apps`-д [`routes.go`](../backend/internal/workspace/appinstall/routes.go)-ийн
  бүлэг. Step-up: [`handlers.go`](../backend/internal/workspace/person/handlers.go). Баримт:
  [`IDENTITY.md`](../docs/IDENTITY.md) «Impersonation». Migration байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` (DB шаарддаг тестүүд локалд алгасагдсан). DB-гүй шинэ тестүүд:
  `TestRefuseImpersonatedWritesRefusesEverythingButReads`,
  `TestThePersonsTreeRefusesEveryWriteToAnImpersonatedSession` (person-ийн route хүснэгтийг алхаж
  бичилт бүрийг асууна), `TestPersonAppWritesRefuseAnImpersonatedSession`;
  [`route_chains.txt`](../backend/internal/server/app/testdata/route_chains.txt) дахин бичигдсэн
  (`/person/apps`-ийн 7 мөр). DB-тэй `TestAnImpersonatedSessionIsRefusedWhatChangesThePerson` одоо
  жинхэнэ router-ийн route хүснэгтийг алхаж хоёр модны бичилт бүрийг шалгадаг — тэр модонд бүлгээс
  гадуур нэмсэн бичилт түүн дээр унана; үүнийг зөвхөн CI баталгаажуулна.
- **Үлдсэн:** package апп-ийн proxy (`/api/v1/apps/{slug}/*`) энэ засварын хүрээнд ороогүй.
