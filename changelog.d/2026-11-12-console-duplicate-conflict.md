### Fixed — консолд давхардсан оператор, байгууллага 500 биш 409 хариулна (2026-11-12)

- **Юу:** консолын хоёр «шалгаад оруулах» газар давхардлыг unique constraint-ээр шийдэж, 23505-ыг
  өөрийн алдаа руу буулгана (`pgerr.IsUniqueViolation` + constraint-ийн нэр); өмнөх `SELECT EXISTS` нь
  зөвхөн хурдан зам болж үлдэнэ.
  - Оператор нэмэх (`POST` оператор): `idx_operator_accounts_email` → `operator.ErrOperatorExists` → **409**
    `an operator with that address already exists`.
  - Байгууллага нээх: `tenants_slug_key` → `ErrSlugTaken` → **409** `that slug is already in use`.
- **Яагаад:** READ COMMITTED транзакцид зэрэг ирсэн хоёр хүсэлт хоёулаа шалгалтыг давж, хожигдсон нь
  23505-ыг тайлбаргүй 500 болгож авдаг байв. Операторын тухайд хурдан зам нь ч 500 хариулдаг байсан:
  `ErrOperatorExists` ямар ч хүснэгтэд бүртгэлгүй байв.
- **Зан төлөв өөрчлөгдсөн:**
  - давхардсан хаягтай оператор нэмэхэд 500 `that could not be completed` → 409;
  - авсан slug-тай байгууллага нээхэд 400 → 409 (хурдан зам, constraint хоёулаа). Консолын frontend 400-д
    серверийн өгүүлбэрийг, 409-д `base.error.conflict` гэсэн орчуулсан ерөнхий мөрийг харуулдаг тул
    дэлгэц дээрх бичвэр солигдоно. Бөөнөөр нээх (`bulk.go`) статусаар биш `errors.Is(err, ErrSlugTaken)`-ээр
    «exists» гэж тооцдог — өөрчлөгдөөгүй.
- **Хаана:** [`operators/handlers.go`](../backend/internal/console/operators/handlers.go) (`insertAccount`,
  `createRefusals`), [`operators/routes.go`](../backend/internal/console/operators/routes.go),
  [`tenants/bootstrap.go`](../backend/internal/console/tenants/bootstrap.go) (`insertTenant`),
  [`tenants/lifecycle.go`](../backend/internal/console/tenants/lifecycle.go). Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй, консолын роль (`gerege_nexus_operator`)-оор:
  [`operators/create_race_db_test.go`](../backend/internal/console/operators/create_race_db_test.go),
  [`tenants/create_race_db_test.go`](../backend/internal/console/tenants/create_race_db_test.go) —
  шалгалтыг алгасаж давхардлыг шууд оруулахад sentinel буцаж, дэлгэц 409 хариулна.
- **Үлдсэн:** `operator.createOperator` (`bootstrap.go`, CLI ба анхны тохиргооны шидтэн) ижил хэлбэртэй —
  жагсаалтад ороогүй тул хөндөөгүй; анхны операторын замд advisory lock бий.
