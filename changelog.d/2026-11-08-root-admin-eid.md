### Added — Консолд анх нэвтрэхэд хөгжүүлэгч байгууллагын анхны админыг eID-ээр (2026-11-08)

- **Юу:** оператор консол руу нэвтэрмэгц хөгжүүлэгч (root) байгууллагад идэвхтэй админ байхгүй бол «Хөгжүүлэгч
  байгууллагын анхны админ» цонх eID QR-ийг шууд харуулна; баталсан хүн платформын хүн, root-ийн админ болно.
  «Дараа» — дараагийн нэвтрэлт хүртэл. Түр токен үгүй: операторын session ба `tenant.create` эрхийн доор.
- **Хаана:** `console/tenants/root_admin.go` (`GET/POST /api/platform/v1/root-admin`, админ байвал 409),
  `tenants.GrantRootAdmin`; `features/console/root-admin-prompt.tsx`, `app/cp/layout.tsx`.
- **Нэр:** «Профайл ба eID» → «Профайл» (цэс, дэлгэцийн гарчиг).
- **Шалгасан:** консол ба server DB тест (шинэ `TestTheRootTenantsFirstAdmin`), route table, frontend 537 тест,
  tsc, prettier, eslint, i18n. Браузерт бүтэн урсгалыг туршаагүй.
