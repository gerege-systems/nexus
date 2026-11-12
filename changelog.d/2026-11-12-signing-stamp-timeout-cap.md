### Fixed — e-ID ёслол: PDF-ийн ажил хугацаандаа багтахгүй бол 10 оролдлогоор хаагдана (2026-11-12)

- **Юу:** stamp-ийн оролдлого PDF-ийн ажил хугацаандаа багтаагүйгээр (`eidsign.ErrPDFTooSlow`) дуусвал
  ёслол урьдын адил `stamping` үлдэж backoff-оор давтана — гэхдээ 24 цагийн цонх дуустал биш: 10 дахь
  оролдлого (`stampTimeoutAttempts = 10`, эхнийхээс ойролцоогоор 32 минутын дараа) мөн тэгж дуусвал
  ёслол `failed` / `stamp_unavailable` болж (цонх дуусахад sweep-ийн бичдэг шалтгаантай ижил), гарын
  үсгийн логт нэг мөр бичигдэнэ. TSA, OCSP/CRL-ийн өөрсдийн мэдээлсэн тасалдал (`TSA_UNAVAILABLE`,
  `LTV_UNAVAILABLE`) энэ хязгаарт **орохгүй** — урьдын адил цонхны турш давтагдана.
- **Яагаад:** PDF сан context хардаггүй тул хугацаа дууссан оролдлогын goroutine зогсдоггүй, орхигддог
  (`boundedPDFWork`). Сан өөрөө эргэлдэж гацсан бол оролдлого бүр нэг goroutine үлдээж, backoff-ийн 5
  минутын дээд хязгаараар 24 цагт нэг ёслол ~290 goroutine хуримтлуулах байв. Одоо ёслол бүрд дээд тал
  нь 10.
- **Хэрхэн:** `complete` `ErrPDFTooSlow`-ийг `ErrStampUnavailable` дотор `%w`-ээр хадгалсаар ирсэн тул
  `closingReason` одоогийн оролдлогыг ялгаж чадна. Хаах бичилт өөрийн 5 секундын context-той
  (`stampCloseTimeout`): хугацаа дууссан оролдлогын context аль хэдийн дууссан байдаг тул түүгээр
  бичвэл ёслол хэзээ ч хаагдахгүй.
- **Хязгаарлалт (migration хийгээгүйн үр дагавар):** мөрөнд зөвхөн **бүх** оролдлогын тоо
  (`stamp_attempts`) хадгалагддаг. Тиймээс дүрэм нь «10 дахь ба түүнээс хойших дугаартай оролдлого
  PDF-ийн хугацаа хэтрэлтээр дуусвал хаана» — өмнөх есөн оролдлого нь TSA-ийн тасалдал байсан ч мөн.
  Мөн `ErrPDFTooSlow` нь 25 секундын дотор TSA/OCSP-ийн олон удаагийн (тус бүр 4 секунд) хүлээлт
  нийлж хугацаа дуусгасан тохиолдлыг ч хамарна; сангийн гацалтаас үүнийг ялгах тэмдэг кодод алга.
- **Зан төлөв:** иргэн PIN2-оо оруулсны дараа PDF-ийн ажил ~30 минутын турш 10 удаа хугацаа хэтрүүлбэл
  «тамгыг хүлээж байна» төлөв 24 цаг биш тэр үед алдаагаар дуусна; дахин гарын үсэг зурна.
- **Хаана:** [`stamping.go`](../backend/internal/workspace/signing/stamping.go) (`closingReason`,
  `stampFailed`), [`domain.go`](../backend/internal/workspace/signing/domain.go),
  [`pades.go`](../backend/internal/platform/eid/sign/pades.go) (тайлбар); баримт
  [`OPERATIONS.md`](../docs/OPERATIONS.md) «Complete унавал». Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр: `TestClosingReason`-ийн шинэ мөрүүд,
  `pades_test.go` (хугацаа хэтрэлт `ErrPDFTooSlow` нэртэй хэвээр), DB-тэй
  `TestAStampThatKeepsTimingOutClosesItsCeremonyOnTheTenthAttempt` (9 хүртэл `stamping`, 10 дахьд
  дууссан context-той ч `failed`) ба `TestAnOutageIsRetriedPastTheTimeoutLimit`
  ([`stamp_failure_db_test.go`](../backend/internal/workspace/signing/stamp_failure_db_test.go)).
- **Үлдсэн:** `docs/` өөрчлөгдсөн тул knowledge pack хуучирсан (CI-ийн artifact-аас).
