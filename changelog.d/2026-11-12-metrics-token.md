### Security — `/metrics` bearer token-оор хаалттай болсон (`METRICS_TOKEN`) (2026-11-12)

> **АНХААР — deploy-оос ӨМНӨ:** ажиллаж буй Prometheus-д token-ыг өгнө — API-ийн env-д `METRICS_TOKEN`,
> scraper-ийн `scrape_configs`-д ижил утгатай `authorization: {type: Bearer, credentials_file: …}`,
> Prometheus reload. Эс бөгөөс энэ хувилбар гармагц production-ийн `/metrics` 404 болж, хэмжүүр
> тасарна (консолын мониторингийн графикууд шинэ өгөгдөлгүй). Жор:
> [Ажиллагаа — Хэмжүүр](../docs/OPERATIONS.md#хэмжүүр).

- **Юу:** `/metrics` нийтийн router дээр нэвтрэлтгүй үйлчилдэг байв. Одоо `METRICS_TOKEN` тавьсан бол
  зөвхөн `Authorization: Bearer <token>`-д 200 өгнө; token байхгүй, буруу эсвэл схемгүй бол замыг
  мэдэхгүй мэт ижил 404. `METRICS_TOKEN` хоосон бол production-д хэнд ч 404, development/test-д
  нээлттэй. Харьцуулалт SHA-256 digest дээр `crypto/subtle`-ээр (уртаас ч хамаарахгүй).
- **Яагаад:** хэмжүүр нь route бүрийн жагсаалт, route тус бүрийн хариу ба хурд, нэвтрэлтийн үр
  дүнгийн тоолуур, `db_login_role_privileged`, runtime ба build-ийн мэдээллийг танихгүй хүнд өгдөг байв
  (аюулгүй байдлын шинжилгээ M5 / 039).
- **Хаана:** `backend/internal/server/metrics.go` (`metricsGate`), `server.go` (`/metrics`),
  `.env.example` (`METRICS_TOKEN`), `internal/env_reads_test.go`, `docs/OPERATIONS.md`,
  `docs/systems/MONITORING.md`.
- **Хөндөөгүй:** deploy-ийн health check (`/health`), консолын мониторингийн дэлгэц (Prometheus-ийн
  `query_range`-аас уншдаг, `/metrics`-ийг шууд уншдаггүй), `/health` `/ready` `/metrics`-ийн
  fail-closed үл хамаарал.
- **Шалгасан:** `TestMetricsAnswersOnlyTheBearerOfItsToken` — production token-гүй → 404, буруу
  token → ижил 404, зөв token → 200, development → нээлттэй; CI.
- **Үлдсэн:** scraper (proxmox-gerege-net `stack/nexus`)-ийн тохиргоог энэ репод өөрчлөх боломжгүй —
  гараар.
