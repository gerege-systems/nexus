### Added — Консол апп маршрут тус бүрийн эрх: `nexus.ConsoleOperatorFrom`, `nexus.RequireConsoleCapability` (2026-12-01)

- **Юу:** консол аппын gate (`internal/console/apps/service.go` `Gate`) эрхээ шалгасны дараа нэвтэрсэн операторыг
  (id, и-мэйл, нэр, дүр, `May(capability)`) request-ийн context-д тавина. Апп `nexus.ConsoleOperatorFrom(ctx)`-ээр уншиж,
  маршрутаа `nexus.RequireConsoleCapability(cap)`-аар тусад нь хаана: бүх дүр уншина, Дэмжлэг асуултад хариулна,
  Админ ба Оператор л нийтэлнэ гэх мэт.
- **Яагаад:** апп нэг л `ConsoleCapability`-тэй байсан тул Дэмжлэг, Аудитор аппын дэлгэцийг огт харж чаддаггүй байв
  (esign-platform-ын консол — тусламжийн асуулт, нотариатч).
- **Хаана:** `pkg/nexus/console_operator.go`, `internal/console/apps/service.go`; баримт [MODULES.md](../docs/MODULES.md).
- **Шалгасан:** `TestRequireConsoleCapability` (401 / 403 / нэвтэрнэ), `TestTheGateOpensOnlyForAnInstalledAppAndAnEntitledRole`
  — gate-ийн дараа апп операторыг ба түүний эрхийг авна (TEST_DATABASE_URL-тай).
