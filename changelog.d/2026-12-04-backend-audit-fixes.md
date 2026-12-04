### Fixed — backend-ийн аудитын засварууд (2026-12-04)

- **Хуваарьт ажил (person):** `runDueSchedules` өгөгдлийн сангийн бүх алдааг чимээгүй залгидаг
  байв. Одоо `pgx.ErrNoRows`-ийг (хугацаа болсон мөр алга) л энгийн төгсгөл гэж үзэж, бусад алдааг
  контексттэй буцааж log-д бичнэ. Хаана: `backend/internal/workspace/person/schedules.go`.
- **Хэрэглээний тоолуур (metering):** хаагдсан өдрийг өөрчлөгддөг `sessions.last_seen_at`-аас
  дахин тоолж, ажиллах бүрд өчигдрийн идэвхтэй хэрэглэгчийн тоо буурдаг байв. Одоо хаагдсан
  өдрийн утгыг дахин бууруулахгүй (үйл явдлын тоонд их нь, storage-д хадгалсан нь үлдэнэ); зөвхөн
  нээлттэй өдрийг дахин бичнэ. Migration шаардаагүй. Хаана: `backend/internal/console/metering/metering.go`.
- **Бүртгэл устгах цэвэрлэгээ (tenants):** хугацаа нь дууссан бүх бүртгэлийг нэг cascade `DELETE`-ээр
  15 секундын `statement_timeout`-д устгаж байсан тул хуримтлал ихсэхэд бүгд буцаагддаг байв. Одоо
  нэг бүртгэлийг нэг transaction-д `SET LOCAL statement_timeout`-тай (`purgeTenant`-тай адил),
  `SKIP LOCKED`-оор, нэг удаад 500 хүртэл устгана. Хаана: `backend/internal/console/tenants/deletion.go`.
- **Push ба имэйл мэдэгдлийн sweep:** DB алдаа эсвэл унтрах үед авсан (`claimed`) багцын үлдсэн мөрүүд
  үүрд `claimed` хэвээр үлддэг байв. Одоо үр дүнг `context.WithoutCancel`-аар бичиж, оролдоогүй
  мөрүүдийг эрт буцахад `pending` руу буцаана; оролдсон мөрийг давхар илгээхгүйн тулд буцаахгүй.
  Хаана: `backend/internal/workspace/pushtokens/deliver.go`, `backend/internal/workspace/person/notify.go`.

Шалгасан: статик уншилт, `gofmt -l`; тест/build CI дээр.
