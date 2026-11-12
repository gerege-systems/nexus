### Fixed — 500 хариулдаг handler бүр шалтгаанаа логлодог болсон (2026-11-12)

- **Юу:** Алдааг хаяад 500 хариулдаг байсан 104 газар одоо уг алдааг хүсэлтийн context-той
  (`request_id`, `tenant_id`) нэг удаа логлоно. Шинэ `httpx.ServerError(w, r, err, message)` нь
  `httpx.Error(w, 500, message)`-тэй яг ижил хариу бичээд өмнө нь логлодог; 90 газар түүн рүү
  шилжсэн. `person`-ий `workFailure` (51 дуудлага) ба `taskFailure` (6 дуудлага)-ийн default салаа
  мөн логлодог болж, хүсэлтийг параметрээр авдаг болсон. Хариуны статус, бие нэг ч газар
  өөрчлөгдөөгүй — зөвхөн лог нэмэгдсэн.
- **Яагаад:** Access log зөвхөн статус, route-ийг бичдэг, алдааны мөрдөгч зөвхөн panic-ийг хардаг
  тул эдгээр 500-ийн шалтгааныг прод дээр дахин үүсгэж байж л олдог байв.
- **Хаана:** [`backend/internal/platform/httpx/httpx.go`](../backend/internal/platform/httpx/httpx.go)
  (`ServerError`); `backend/internal/workspace/` доторх `access`, `appinstall`, `auth`, `identity`,
  `integration`, `person`, `profile`, `ssoclients`, `ssoprovider`, мөн
  `backend/internal/console/operator/eid.go`. Алдааны утгагүй зургаан газар (e-ID урсгалын болон
  сессийн store тохируулагдаагүй) тогтмол мөр логлоно. `appinstall/packages_proxy.go` алдааг өөрийг
  нь биш `app_id`-г логлоно: `url.Parse`-ийн алдаа endpoint-ийг бүтнээр нь иш татдаг.
- **Хэрхэн шалгасан:** `httpx/servererror_test.go` (хариу `Error`-ынхтай байт бүрээр ижил, лог нэг
  мөр, `request_id`-тай, хүсэлтийн токен ороогүй), `person/work_failure_test.go` (гурван салаа).
  Шинэ харуул [`backend/internal/server_errors_test.go`](../backend/internal/server_errors_test.go)
  нь `internal/`, `pkg/`-ийн тест биш файл бүрийн синтаксийн модоор явж, 500-г нэрлэсэн мөрийн өмнө
  тухайн блокт `slog`-ийн Warn/Error дуудлага байхыг шаарддаг; нэг газрыг буцааж эвдээд улайхыг
  нь шалгасан. `gofmt -l`, `go vet ./...`, linux/amd64 build, хөндсөн багцуудын тест.
- **Үлдсэн:** `workspace/ai/handlers.go`-ийн `HandleAIForecast` чимээгүй хэвээр (тэр хавтас тусдаа
  ажилд байгаа; харуулын жагсаалтад «мэдэгдэж буй цоорхой» гэж бичигдсэн, засмагц тэр мөрийг
  устгана). Өмнө нь логлодог байсан 172 газар `slog.Error`-оор, хүсэлтийн context-гүй бичдэг тул
  мөрөнд нь `request_id` байхгүй. Харуул хувьсагчаар дамжсан статус, бусад 5xx-ийг харахгүй.
