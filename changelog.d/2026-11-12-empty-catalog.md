### Fixed — хоосон апп каталогийг «ачаалаагүй» гэж үзэхээ больсон (2026-11-12)

- **Юу:** апп авч явдаггүй distribution дээр операторын консолын App Store-ийн замууд
  (`GET /api/platform/v1/apps`, `/apps/menus`, `/catalog/local`, `/catalog/global`) 500 буцааж,
  log-д `the app catalog has not been loaded yet` гэж бичдэг байсныг зассан. Одоо хоосон жагсаалт буцаана.
- **Яагаад:** каталогийг локал апп-уудтай нэгтгэдэг `withLocal` нь bundled файл, кодоор бүртгэсэн
  локал апп, ачаалсан жагсаалт гурвуулаа хоосон үед `nil` буцаадаг, харин `ListApps` нь `nil`-ийг
  «каталог хараахан ачаалагдаагүй» гэж уншдаг байв. Каталог хадгалах ганц цэг (`remember`) үргэлж
  `withLocal`-оор дамждаг тул нэгтгэл хэзээ ч `nil` буцаахгүй болгосноор файл, registry, дискний cache
  гурван замд «ачаалсан боловч хоосон» нь «огт ачаалаагүй»-тэй андуурагдахгүй. Огт ачаалаагүй
  provider өмнөх шигээ алдаа буцаана.
- **Хаана:** [`backend/internal/platform/catalog/local_apps.go`](../backend/internal/platform/catalog/local_apps.go),
  тест нь [`source_test.go`](../backend/internal/platform/catalog/source_test.go). Migration, API-ийн
  хэлбэр өөрчлөгдөөгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** шинэ тест `TestAnEmptyCatalogIsLoadedNotMissing` (`[]` файл, локал апп байхгүй →
  `ListApps` хоосон жагсаалт, алдаагүй), `TestAProviderThatNeverLoadedSaysSo` (ачаалаагүй provider алдаа
  буцаана); `gofmt -l .`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./internal/platform/catalog/... ./internal/console/...`.
