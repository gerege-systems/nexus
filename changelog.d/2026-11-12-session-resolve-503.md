### Fixed — Сессийг шалгаж чадаагүй үед 401 биш 503 (2026-11-12)

- **Юу:** Сессийн мөрийг өгөгдлийн сангаас уншиж чадаагүй (pool дүүрсэн, statement timeout,
  сан түр салсан) хүсэлтэд одоо `503 {"error":"the session could not be checked; try again"}`
  хариулж, шалтгааныг хүсэлтийн `request_id`-тай нь нэг удаа логлоно. Хүчингүй, хугацаа нь дууссан
  сесс (`ErrSessionInvalid`) өмнөх шигээ 401, бие нь өөрчлөгдөөгүй. Консолын `RequireOperator`
  ийм үед cookie-г цэвэрлэхээ больсон.
- **Яагаад:** `SessionStore.Resolve` хоёр тохиолдлыг ялгаж буцаадаг байсан ч middleware хоёуланг
  нь 401 болгож, юу ч логлодоггүй байв. Баталгаажсан хүсэлт бүр эндээр дамждаг тул сангийн нэг
  удаашрал бүх хэрэглэгчид «гарсан» мэт харагдаж, сервер талд шалтгаан үлддэггүй байсан. Консол
  талд логлодог байсан боловч 401 хариулаад cookie-г устгадаг тул оператор осол дундуур үнэхээр
  гарч байв.
- **Хаана:** [`backend/internal/workspace/auth/middleware.go`](../backend/internal/workspace/auth/middleware.go)
  (`refuseUnresolved`), [`backend/internal/console/operator/middleware.go`](../backend/internal/console/operator/middleware.go).
  Frontend өөрчлөгдөөгүй: бүрхүүл 401-ээс өөр алдаанд сессээ хадгалж, дахин оролдох мөр харуулдаг.
- **Хэрхэн шалгасан:** `session_unresolved_test.go` (хоёр багцад) — 401 салаа ба бие нь хэвээр,
  хаагдсан pool-той middleware 503 хариулж дараагийн handler-т хүрэхгүй, cookie хөндөгдөхгүй,
  лог нэг мөр, сессийн токен логт ороогүй. `gofmt`, `go vet`, linux/amd64 build.
- **Үлдсэн:** Ижил төрлийн боловч өөр хэлбэртэй газрууд хөндөгдөөгүй: OAuth2-ын bearer токен ба
  client-ийн хайлт (`ssoprovider/resource.go`, `token.go`) сангийн алдааг `invalid_token` /
  `invalid_client` гэж хариулдаг; `ssoprovider.currentUser`, Google/social холболтын эхлэл сангийн
  алдааг «нэвтрээгүй» гэж уншдаг.
