### Security — OAuth client-ийн нээлттэй бүртгэл өөрийн, бага төсөвтэй болсон (2026-11-12)

- **Юу:** `POST /oauth2/register` (AI туслахын өөрийгөө бүртгэх зам, RFC 7591) одоо `/oauth2/token`-ийн
  төсвийг (хаяг тутамд минутад 600) биш, өөрийн төсвийг зарцуулна: хаяг тутамд минутад 10, burst 10
  (`ssoprovider.RegistrationRatePerMinute`, `RegistrationBurst`); Redis байвал суулгацын хэмжээнд
  (`oauth2-register`). Хэтэрвэл 429.
- **Яагаад:** бүртгэл нэвтрэлтгүй нээлттэй бөгөөд амжилттай дуудлага бүр үүсгэн байгуулагч байгууллагын
  дор нэг client мөр бичдэг. Токены төсөв нь олон хэрэглэгчийн өмнөөс ярьдаг серверт зориулагдсан тул
  мөр үүсгэх замд хэт өгөөмөр байв.
- **Хаагаагүй, яагаад:** бүртгэлийг анхдагчаар хаах (хөгжүүлэгчийн session, initial access token эсвэл
  тохиргооны унтраалга шаардах) нь баримтжуулсан урсгалыг эвдэнэ — Claude, ChatGPT, Gemini CLI, Claude
  Code нь MCP серверт ямар ч итгэмжлэлгүйгээр өөрсдийгөө бүртгэдэг
  ([AI туслахаас Nexus руу илгээх](../docs/systems/AI_CONNECTORS.md)). Client-д «идэвхгүй / батлагдаагүй»
  төлөв схемд байхгүй. Одоо байгаа хамгаалалт хэвээр: callback зөвхөн туслахын өөрийн хост эсвэл
  loopback, эрх тогтмол (`openid profile offline_access nexus.send`), хүн өөрөө нэвтэрч зөвшөөрнө.
- **Анзаарагдах зүйл:** нэг хаягаас минутад 10-аас олон туслах холбогдвол 429 авна. Туслахын серверүүд
  бүх хэрэглэгчийнхээ өмнөөс цөөн хаягаас ирдэг тул тоог түүнд тааруулсан.
- **Хаана:** [`ratelimit.go`](../backend/internal/workspace/ssoprovider/ratelimit.go),
  [`routes.go`](../backend/internal/workspace/ssoprovider/routes.go) (`ProtocolRoutes` гурав дахь
  хязгаарлагч авна), [`app/routes.go`](../backend/internal/server/app/routes.go),
  [`route_chains.txt`](../backend/internal/server/app/testdata/route_chains.txt) — гараар засав:
  `/oauth2/register` `own#2` хэвээр (одоо өөрийн хязгаарлагч), `/oauth2/revoke` ба `/oauth2/token`
  `own#3` болсон. Баримт: `docs/systems/AI_CONNECTORS.md`-ийн нэг мөр. Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ
  [`registration_limit_test.go`](../backend/internal/workspace/ssoprovider/registration_limit_test.go)
  (DB шаардахгүй) ба `TestTheMiddlewareChainsAreTheOnesOnRecord` CI дээр ажиллана.
- **Үлдсэн (шийдвэр хэрэгтэй):** өөрөө бүртгүүлсэн client-ийг зөвшөөрлийн дэлгэц дээр «баталгаажаагүй»
  гэж тэмдэглэх (frontend), нэг ч удаа ашиглагдаагүй `mcp_` client-ийг хугацаатай цэвэрлэх, эсвэл
  бүртгэлийг тохиргоогоор унтраах боломж — аль нь ч энд хийгдээгүй. Мэдлэгийн багц (`pack.json`)
  баримтын мөр өөрчлөгдсөн тул хуучирсан; CI-ийн «Knowledge pack» job-оос авч шинэчилнэ.
