### Fixed — Хяналтгүй goroutine-ууд: гарын үсгийн эхний stamp процессыг унагаж болох байсан (2026-11-12)

- **Юу:** `async.Go`-г (recover + унтрах үеийн хүлээлт) тойрсон дөрвөн goroutine түүгээр явдаг болов:
  гарын үсгийн ёслолын эхний stamp оролдлого (`esign-first-stamp`), гарын үсэгтэй баримтыг e-ID-д
  бүртгэх (`eidsign-register`), цөмийн шинэ хувилбар ажиглагч (`core-release-watch`), «Ажил»-ын
  хуваарийн давталт (`work-schedules`). `pades.Complete` одоо `Prepare`-тэй ижил `boundedPDFWork`
  дотор ажиллана: PDF сангийн panic тухайн оролдлогын алдаа болж буцна.
- **Яагаад:** эхний stamp HTTP recoverer-ийн гадна, нүцгэн `go` дотор ажилладаг байсан тул
  `pades.Complete` доторх panic бүх процессыг унагах байв (багц өөрөө үүнийг `pdf.go`-д тэмдэглэсэн
  боловч зөвхөн `Prepare`-ийг хамгаалсан). Дөрвөөс аль нь ч унтрах үед хүлээгддэггүй байсан тул
  pool нь явж буй stamp-ийн доороос хаагдаж болох байв. Дүрэм зөвхөн тохиролцоо байсан, шалгадаг
  тест байгаагүй.
- **Зан төлөв:** panic → `ErrStampUnavailable` биш энгийн алдаа, тэгэхээр ёслол `failed`
  (`stamp_state_lost`) болж хаагдана — ижил төлөвийг ижил panic руу 24 цагийн турш дахин оруулахгүй.
  Хугацаа дуусах (дуудагчийн 25 с, эсвэл дуудагч хугацаагүй бол шинэ 1 минутын хязгаар) →
  `ErrStampUnavailable`, өмнөх шигээ дахин оролдоно; бэлтгэсэн төлөв хэвээр. Ёслолын төлөвийн машин
  өөрчлөгдөөгүй.
- **Хаана:** [`stamping.go`](../backend/internal/workspace/signing/stamping.go),
  [`pades.go`](../backend/internal/platform/eid/sign/pades.go),
  [`eidsign.go`](../backend/internal/platform/eid/sign/eidsign.go),
  [`corerelease.go`](../backend/internal/platform/corerelease/corerelease.go),
  [`schedules.go`](../backend/internal/workspace/person/schedules.go); шинэ бүтцийн тест
  [`goroutines_test.go`](../backend/internal/goroutines_test.go) — `internal/platform/async`-аас
  гадуурх тестийн бус кодод нүцгэн `go` байвал унана. Зөвшөөрөгдсөн ганц тохиолдол:
  `boundedPDFWork` (өөрийн recover-тэй, panic-ийг хүлээж буй дуудагчид алдаа болгож өгдөг, timeout
  үед зориуд орхигддог). Migration байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `staticcheck` (хөндсөн багцууд), `go test ./...` (DB шаарддаг тестүүд алгасагдсан). Шинэ тестүүд:
  `TestAPanicWhileCompletingIsAnErrorAndNotAnOutage`,
  `TestRunningOutOfTimeWhileCompletingKeepsTheSignatureForARetry`, `TestGoroutinesStartThroughAsync`
  (түр нүцгэн `go` нэмж улайдгийг нь баталсан).
- **Үлдсэн:** давталт доторх panic нэг log мөр үлдээгээд тэр давталтыг процессын турш зогсоодог
  хэвээр (`async.run` бүх функцийг нэг recover-ээр хамардаг) — тусдаа олдвор. `completeSession` ба
  `markSigned` хоёр тусдаа statement хэвээр — мөн тусдаа олдвор.
- **Review-ийн дараа:** `boundedPDFWork`-ийн recover одоо panic-ийн stack-ийг (`debug.Stack()`,
  `stack` талбар) Error түвшинд нэг мөр логлоно — `pades.Complete` хүсэлтийн зам дээр ч энэ
  goroutine дотор ажилладаг болсноор HTTP recoverer-ийн барьдаг байсан stack алдагдсан байв. Зөвхөн
  frame-үүд; panic-ийн утга буцах алдаанд хэвээр, баримтын агуулга логт орохгүй. Тест:
  `TestBoundedPDFWorkSurvivesAPanickingParser`.
