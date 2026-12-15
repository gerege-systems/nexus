### Security — гэрийн гарын үсэг, апп тусгаарлалт, багцын зам, live stream-ийн унтралт (2026-12-15)

- **Гэрт PIN2 хүсэлт зөвхөн өөрт.** Хүн өөрийн гэртээ (`OwnHome`) `signer_id`-д дурын
  иргэний дугаар бичээд тухайн хүний утас руу өөрийн нэрээр PIN2 хүсэлт явуулж чаддаг байв. Одоо
  e-ID холбосон бүртгэл гэртээ зөвхөн өөрөө зурна; холбоогүй бүртгэл дугаар бичихийг шинэ
  `signing.personal_named_signer` (env `SIGNING_PERSONAL_NAMED_SIGNER`, анхдагч `false`)
  зөвшөөрнө, тэр үед ч өөр бүртгэлд холбогдсон дугаар 403.
  `backend/internal/workspace/signing/handlers_sessions.go`; шалгалт
  `TestAPersonInTheirHomeCannotAskAnotherCitizenToSign`.
- **`apps.isolation` анхдагч `enforce`.** `warn` үед багцын HTML платформын origin дээр хүний
  cookie-тэй ажиллаж, багцын зохиогч бүр бүртгэлийг бүрэн эзэмшдэг байв. Хуучин багц, mini app
  эвдэрвэл distribution `warn`-ийг санаатайгаар тавина ([PACKAGES.md](../docs/PACKAGES.md)).
- **Багцын прокси замыг цэвэрлэнэ.** `/api/v1/apps/<slug>/{ui,api}/…` угтварыг л шалгадаг тул
  `ui/../admin`, `api/%2e%2e/x` багцын бусад зам руу (api бол хэрэглэгчийн токентой) хүрдэг байв.
  `cleanPath` одоо escape хийсэн `..`, `\`-ийг ч таньж, хоёр handler-т хэрэгжинэ.
- **Унтрахад live stream хаагдана.** `http.Server.Shutdown` request-ийн context-ийг цуцалдаггүй
  тул нээлттэй `/me/live` бүх deploy-г ~45 секунд хүлээлгэдэг байв. `live.Hub.Close`
  `RegisterOnShutdown`-оор stream-үүдийг хааж, шинийг 503-аар буцаана.
- Шалгасан: `go test ./...` шинэ migrate хийсэн DB дээр (`TEST_DATABASE_REQUIRED=1`), frontend vitest.
