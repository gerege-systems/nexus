### Added — Консолын хэмжүүрийг хуваалцсан Prometheus дээр job-оор шүүх (`PROMETHEUS_SELECTOR`) (2026-12-21)

**Юу.** Хоёр шинэ тохиргоо:
- `observability.prometheus_selector` (`PROMETHEUS_SELECTOR`): консолын асуулга бүрийн хэмжүүр бүрт нэмэгдэх label matcher-ууд, хаалтгүй — жишээ нь `job="geregeapp"`.
- `observability.prometheus_host_selector` (`PROMETHEUS_HOST_SELECTOR`): хост ба өгөгдлийн сангийн хэмжүүрт (`node_*`, `pg_*`, `redis_*`) нэмэгдэх шүүлтүүр. Хоосон бол эхнийх нь хэрэглэгдэнэ.

Хоёулаа хоосон байвал өмнөх зан төлөв хэвээр.

**Яагаад.** Консолын асуулгууд (`backend/internal/console/observability`) job-оор шүүдэггүй. Core-prod-ийн obs Prometheus-ийг хэд хэдэн суулгац хуваалцдаг тул geregeapp.mn-ийн консол petronet-api-ийн `http_server_request_duration_seconds_*` цувааг өөрийнх мэт нийлүүлж харуулах байсан. 2026-12-21-нд энэ шалтгаанаар `PROMETHEUS_URL`-ийг тохируулаагүй орхисон.

**Хаана.**
- `scope.go`: шүүлтүүрийг асуулга бүрийн хэмжүүр бүрт оруулна.
- Асуулга бүр хэмжүүрээ `name{}` хэлбэрээр бичдэг болсон.
- `settings.Spec.Check` ба `settings.LabelMatchers`: утгыг шалгана. Консол бичихдээ, store уншихдаа хоёуланд нь хэрэглэгдэнэ.
- Тохиргоонд буруу утга оруулбал шүүлтүүргүй асуулга явахгүй, самбар «уншиж чадсангүй» гэж харуулна (fail closed).
- `.env.example`, [`docs/systems/MONITORING.md`](../docs/systems/MONITORING.md).

**Шалгалт.** `go test ./internal/console/observability ./internal/platform/settings`:
- `TestEveryMetricHasBraces`, `TestInjectSelectorsScopesEveryMetric`, `TestSelectorFailsClosed`.
- `TestLabelMatchers`: injection оролдлогууд татгалзагдаж байгааг шалгана.
