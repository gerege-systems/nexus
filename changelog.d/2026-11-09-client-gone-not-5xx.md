### Fixed — Хэрэглэгч тасалсан хүсэлт алдаа болж тоологдохоо больсон (2026-11-09)

- **Юу:** Хүсэлтийн context цуцлагдсан, өөрөөр хэлбэл client хариуг хүлээлгүй тасарсан бол access log ба
  `http_server_request_duration_seconds` түүнийг 499 гэж бичнэ. Энэ нь 5xx биш тул INFO түвшинд бичигдэнэ.
  `ObserveExternal` цуцлагдсан гадаад дуудлагыг `status="error"` гэж тоолохоо больсон. eID-ийн
  «session poll failed» WARN ч цуцлалт дээр бичигдэхгүй. Хугацаа дуусах (deadline) нь өмнөх шигээ алдаа хэвээр.
- **Яагаад:** Иргэн eID-ийн long-poll-ын үеэр tab-аа хаах эсвэл цуцлахад poll `context canceled`-ээр
  тасардаг. Үүнийг eID-ийн алдаа гэж тоолж, 502 гэж бичдэг байв. Сүүлийн 7 хоногт nexus-ийн 12 poll
  алдаа бүгд ийм байв, petronet-д 9. Ачаалал бага үед хэдхэн ийм тасралт хангалттай:
  `NexusExternalSystemFailing` (eid) болон `NexusAPIErrorBudgetBurningFast` хоёулаа хуурамчаар өдөөгдөнө.
- **Хаана:** `backend/internal/platform/telemetry/{metrics,logging,external}.go` (`responseStatus`),
  `backend/internal/workspace/identity/eid/eid.go`.
- **Хэрхэн шалгасан:** Шинэ хоёр тест (`TestCancelledExternalCallIsNotAnError`, `TestClientGoneIsNot5xx`)
  засваргүй үед унаж, засвартай давна. `go test ./...` бүгд давсан. Шалтгааныг Loki-ийн 7 хоногийн лог ба
  Prometheus-ийн `external_request_duration_seconds`-аас тогтоосон.
- **Үлдсэн:** `/profile/eid/{resource}` дээр «eid person record refused by the CA» (403 → 502) гарсаар
  байна. Энэ нь RP-ийн эрхийн тохиргооны асуудал, өөрчлөөгүй.
