### Fixed — Каталог sync: registry-гүй суулгацын татгалзал 409 биш 422 (2026-11-12)

- **Юу:** registry тохируулаагүй (каталогоо файлаас уншдаг) суулгацад `POST /api/platform/v1/catalog/sync`
  одоо `422 Unprocessable Entity` буцаана; биеийн бичвэр хэвээр
  (`this deployment reads its app catalog from a file; there is no registry to sync with`).
- **Яагаад:** консолын frontend API-ийн өөрийн бичвэрийг зөвхөн 400 ба 422-д харуулдаг
  (`frontend/src/shared/api/error.ts`), 409-д «зөрчил гарлаа» гэсэн ерөнхий мөр тавьдаг. Тиймээс
  оператор sync яагаад болоогүйг хардаггүй байв. Энэ татгалзал нь өөр хэн нэгний өөрчлөлттэй мөргөлдсөн
  зөрчил биш, «энэ суулгацад хийх боломжгүй хүсэлт» — 422 утгаараа ч илүү таарна.
- **Хаана:** [`handlers.go`](../backend/internal/console/catalog/handlers.go) (`failSync`). Зөвхөн backend;
  frontend, migration өөрчлөгдөөгүй. Бусад алдаа урьдын адил логлогдсон 500.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр
  [`handlers_test.go`](../backend/internal/console/catalog/handlers_test.go)-ийн
  `TestASyncWithNoRegistryIsARefusalNotAServerError` одоо 422 ба тэр бичвэрийг шаардана.
- **Үлдсэн:** sync функц огт холбогдоогүй үеийн `501` (`syncCatalogFn == nil`) ижил бичвэртэй боловч
  frontend түүнийг мөн ерөнхий мөрөөр харуулна — энэ засварын хүрээнд ороогүй.
