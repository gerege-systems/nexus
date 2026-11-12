### Fixed — registry тохируулаагүй үед каталог sync 500 биш, ойлгомжтой татгалзал буцаана (2026-11-12)

- **Юу:** `POST /api/platform/v1/catalog/sync` нь registry тохируулаагүй (каталогоо файлаас уншдаг)
  суулгац дээр 500 буцааж, log-д `control plane: could not sync the catalog` гэж ERROR бичдэг байв.
  Одоо 409 ба `this deployment reads its app catalog from a file; there is no registry to sync with`
  гэсэн мессежийг ердийн алдааны дугтуйгаар (`{"error": …}`) буцаана, ERROR log бичихгүй.
  Бусад бүх sync-ийн алдаа өмнөх шигээ log-той 500.
- **Яагаад:** registry байхгүй нь серверийн гэмтэл биш, суулгацын мэдэгдэж буй төлөв. Алдааг
  бичвэрээр нь биш, `catalog.ErrNoRegistry` sentinel-ээр (`errors.Is`) таньдаг болгосон.
- **Хаана:** [`backend/internal/platform/catalog/source.go`](../backend/internal/platform/catalog/source.go)
  (`ErrNoRegistry`), [`fetch.go`](../backend/internal/platform/catalog/fetch.go),
  [`backend/internal/console/catalog/handlers.go`](../backend/internal/console/catalog/handlers.go)
  (`failSync`). Migration байхгүй, frontend өөрчлөгдөөгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `TestASyncWithNoRegistryIsARefusalNotAServerError` (409 + мессеж, ERROR log
  хоосон; өөр алдаа → 500 + log), `TestRefreshWithNoRegistryIsRecognisable`; `gofmt -l .`,
  `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./internal/platform/catalog/... ./internal/console/...`.
- **Үлдсэн:** консолын frontend 409-д API-ийн мессежийг биш, ерөнхий «зөрчил» бичвэрийг харуулдаг
  (`frontend/src/shared/api/error.ts`) — энэ өөрчлөлтөөр хөндөөгүй.
