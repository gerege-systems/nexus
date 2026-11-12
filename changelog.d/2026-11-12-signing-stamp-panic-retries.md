### Fixed — e-ID ёслол: PDF сангийн ганц panic баталгаажсан гарын үсгийг хаахгүй (2026-11-12)

- **Юу:** stamp-ийн оролдлого PDF сангийн panic-аар дууссан бол ёслол одоо `stamping` хэвээр үлдэж,
  одоогийн backoff-оор (30с → 1м → …) дахин оролдоно. Гурав дахь оролдлого (`stampPanicAttempts = 3`)
  бас panic хийвэл ёслол урьдын адил `failed` / `stamp_state_lost` болж, гарын үсгийн логт нэг мөр
  бичигдэнэ. e-ID state алга болсон зэрэг давтаад засрахгүй алдаа урьдын адил эхний оролдлогоор хаана;
  TSA/OCSP/CRL-ийн тасалдал (`ErrStampUnavailable`) урьдын адил 24 цагийн цонхны турш давтагдана.
- **Яагаад:** `boundedPDFWork` panic-ийг энгийн алдаа болгож буцаадаг, `stamp` түүнийг «state алга
  болсон»-оос ялгадаггүй байсан тул иргэн PIN2-оо оруулж, гарын үсэг нь шалгагдсан ёслолыг ганц
  panic тэр дор нь хаадаг байв. Тэр оролдлого юу ч бичээгүй, гарын үсэг хадгалагдсан хэвээр байдаг.
- **Хэрхэн:**
  - `eidsign.ErrPDFPanicked` — шинэ нэрлэсэн алдаа; `boundedPDFWork` panic-ийн утгыг түүнд ороож буцаана
    (бичвэр нь өмнөхтэй үсэг үсгээр ижил). `complete` → `Stamp` → `StampSigned` гинжээр `%w`-ээр дамжина.
  - `claimStampAttempt` одоо авсан оролдлогын дугаарыг (`stamp_attempts`, эхнийх нь 1; аваагүй бол 0)
    буцаана — query өөрчлөгдөөгүй, `RETURNING stamp_attempts`-ийг өмнө нь хаядаг байсан.
  - `closingReason(err, attempt)` шийднэ: хаах `failure_reason`, эсвэл хоосон (дахин оролдоно).
    `stampFailed` түүнийг бичнэ.
- **Хязгаарлалт (migration хийгээгүйн үр дагавар):** мөрөнд зөвхөн **бүх** оролдлогын тоо
  (`stamp_attempts`) хадгалагддаг, panic-ийн тусдаа тоолуур байхгүй. Тиймээс дүрэм нь «3 дахь ба
  түүнээс хойших дугаартай оролдлого panic хийвэл хаана». Ижил state ижил panic өгдөг ердийн тохиолдолд
  энэ нь яг 3 panic; харин эхлээд TSA-ийн тасалдлыг хэд дахин хүлээсэн ёслол дараа нь panic хийвэл тэр
  эхний panic-аар хаагдана (өмнөх зан төлөвтэй ижил).
- **Хаана:** [`pdf.go`](../backend/internal/platform/eid/sign/pdf.go),
  [`pades.go`](../backend/internal/platform/eid/sign/pades.go) (тайлбар),
  [`stamping.go`](../backend/internal/workspace/signing/stamping.go) (`closingReason`, `stampFailed`),
  [`store_sessions.go`](../backend/internal/workspace/signing/store_sessions.go) (`claimStampAttempt`),
  [`domain.go`](../backend/internal/workspace/signing/domain.go); баримт
  [`OPERATIONS.md`](../docs/OPERATIONS.md) «Complete унавал». Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр: DB-гүй `TestClosingReason`
  ([`stamp_failure_test.go`](../backend/internal/workspace/signing/stamp_failure_test.go)),
  `bounded_test.go` ба `pades_test.go`-ийн panic тестүүд одоо `ErrPDFPanicked`-ийг шаарддаг; DB-тэй
  [`stamp_failure_db_test.go`](../backend/internal/workspace/signing/stamp_failure_db_test.go) (1, 2 дахь
  panic-ийн дараа `stamping`, 3 дахьд `failed` + логийн нэг мөр; state алга болсон бол эхний оролдлогоор),
  `store_db_test.go`-ийн claim тестүүд оролдлогын дугаарыг шалгана.
- **Үлдсэн:** `docs/` өөрчлөгдсөн тул knowledge pack хуучирсан (CI-ийн artifact-аас).
