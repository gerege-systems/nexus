### Fixed — Нэг panic платформын үечилсэн ажлыг бүрмөсөн, чимээгүй зогсоодог байсан (2026-11-12)

- **Юу:** үечилсэн ажил бүр шинэ `async.Every` / `async.EveryFunc`-ээр явдаг болов. Ажиллагаа бүр
  тус тусдаа recover-тэй: panic нь stack-тайгаа нэг лог мөр болж, тоологдоод, ажил дараагийн
  ээлжиндээ дахин ажиллана. Context цуцлагдмагц дараагийн tick-ийг хүлээлгүй зогсоно, нэг ажил
  өөртэйгөө давхцахгүй, унтрах үеийн `async.Wait` түүнийг хүлээнэ.
- **Яагаад:** давталтууд `async.Go` дотор гараар бичсэн ticker байсан бөгөөд `async.Go`-ийн recover
  бүх давталтыг нэг дор ороодог. Тиймээс нэг ээлжийн panic нэг лог мөр үлдээгээд тэр ажлыг
  процесс дахин асах хүртэл зогсоодог байв — session цэвэрлэгээ, гарын үсгийн stamp-ийн давталт,
  байгууллага устгах sweep, хэрэглээний тооцоо, тохиргооны refresh. «Энэ ажил ажиллахгүй байна»
  гэдгийг хэлэх хэмжүүр ч байгаагүй.
- **Шилжүүлсэн ажлууд (21 давталт, 23 ажил):** `platform-settings-refresh`,
  `feature-flags-refresh`, `platform-credentials-refresh` (нэг `reloader`), `core-release-watch`,
  `report-scheduler`, `esign-housekeeping` (stamp-ийн давталттай нь), `eid-state-housekeeping`,
  `session-housekeeping`, `notification-mail`, `work-schedules`, `integration-housekeeping`,
  `oauth2-janitor`, `ai-memory`, `catalog-sync`, `default-apps-sweep`,
  `email-verification-housekeeping`, `notification-push`, `impersonation-sweep`,
  `identity-binding-sweep`, `dwh-load`, `control-plane-deletion-sweep`, `usage-metering`,
  `control-plane-session-housekeeping`. Интервал, context, хийх ажил, лог мөрүүд хэвээр; эхлээд
  ажиллаад дараа нь хүлээх эсэх (`RunFirst`), минутын эхэнд тааруулах (`Aligned`, тайлангийн
  хуваарь), ээлж бүрд хүлээх хугацааг дахин асуух (`EveryFunc`: каталогийн sync-ийн тохиргоо,
  тооцооны шөнийн 01:10) нь өмнөх шигээ.
- **Цагийн жижиг зөрүү:** `core-release-watch`, `dwh-load` өмнө нь ажил дууссанаас хойш интервал
  хүлээдэг байсан, одоо бусадтай адил тогтмол хэмнэлтэй (үе нь ажлын үргэлжлэх хугацаагаар
  богиносно). `catalog-sync` интервалын тохиргоог tick дээр биш, sync дууссаны дараа уншина.
  `ai-memory`, `integration-housekeeping`-ийн ticker эхний ажиллагааны өмнөөс тоологдоно.
- **Хэмжүүр:** `periodic_job_runs_total{job,result}` (`ok|error|panic`) ба
  `periodic_job_last_success_timestamp_seconds{job}` (процесс асснаас хойш амжилтгүй бол `0`).
  Тоолуур нь `async` дотор, `telemetry` scrape хийх үед уншина — `telemetry` аль хэдийн `async`-аас
  хамаардаг тул эсрэгээр импортлох боломжгүй. Алдаагаа өөрөө лог бичээд буцаадаггүй sweep-үүд
  `error`-оор тоологдохгүй: тэдгээрт `ok` нь «panic-гүй дууссан».
- **Хөндөөгүй:** `modulejobs` (ажиллагаа бүр аль хэдийн recover, timeout, `module_job_runs_total`,
  `operator.module_jobs`-тэй), `dbguard.ProbeUntilEnabled` (ажил биш — guard асмагц дуусдаг давталт),
  `memo`-гийн sweep ба rate limiter-ийн цэвэрлэгээ (context-гүй `async.Daemon`, instance бүрд нэг;
  `Every` нь унтрах үед хүлээгддэг), `cmd/package-runner`-ийн үндсэн давталт (panic процессыг
  чанга унагаж, supervisor дахин асаана).
- **Хаана:** [`every.go`](../backend/internal/platform/async/every.go),
  [`collectors.go`](../backend/internal/platform/telemetry/collectors.go); бүтцийн тест
  [`goroutines_test.go`](../backend/internal/goroutines_test.go) — `internal/platform/async`-аас
  гадуурх тестийн бус кодод `time.NewTicker`/`time.Tick` байвал унана (зөвшөөрөгдсөн гурав
  шалтгаантайгаа жагсаалтад). Баримт: [Ажиллагаа — Хэмжүүр](../docs/OPERATIONS.md#хэмжүүр).
  Migration байхгүй, шинэ хамаарал байхгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l .`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` (DB шаарддаг тестүүд алгасагдсан),
  `go test -count=20 ./internal/platform/async/` ба `-race`. Туслахын тестүүд `testing/synctest`-ийн
  хуурамч цаг дээр: panic хийсэн ээлжийн дараа ажил үргэлжилнэ, цуцлахад tick хүлээлгүй зогсож drain
  буцна, давхцахгүй, `RunFirst`/`Aligned`/`EveryFunc`-ийн цаг, тоолуур ба сүүлийн амжилт хөдөлнө;
  `telemetry`-д хоёр хэмжүүрийн нэр, төрөл, label ба утга.
- **Үлдсэн:** хэмжүүр дээр дохио (alert) нэмээгүй — ажил бүрийн интервал өөр тул босгыг ажил
  тус бүрээр тавих хэрэгтэй. `golangci-lint`/`staticcheck` локалд байхгүй, CI дээр шалгагдана.
