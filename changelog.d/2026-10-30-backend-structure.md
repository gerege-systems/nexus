### Changed — backend бүтэц: server, platform, workspace, console, testutil (2026-10-30)

- **Юу:** `backend/internal` шинэ бүтэцтэй боллоо. `kernel` → `platform` (eID нь `platform/eid/{rp,sign,flow}`,
  `gemini` → `platform/llm/gemini`, `memo` → `platform/cache/memo`, `appcatalog` → `platform/catalog`);
  `operator` → `console`; `person` → `workspace/person`; `pkg/host`-ийн угсралт ба `workspace/app` →
  `internal/server`, `internal/server/app`. `pkg/host` нь `Run` ба `Options` л үлдсэн нимгэн хаалга.
  Хоосон `internal/apps` хасагдсан. DB тест бүр нэг `TEST_DATABASE_URL`-ийг `internal/testutil`-ээр уншина.
- **Яагаад:** нэг ойлголт нэг газар, нэг угсралтын цэг ([төлөвлөгөө](../docs/plans/2026-10-30-nexus-plan-2-backend.md)).
- **Ажиллагаа:** өөрчлөгдөөгүй — `api.txt`, `routes.txt` нэг ч мөр өөрчлөгдөөгүй, `route_chains.txt` зөвхөн
  багцын замаар; `scripts/parity.sh` хуучин репотой таван шалгалтаар ижил.
- **Шалгасан:** импортын дүрмийн тестүүд (`internal/planes_test.go`, `internal/workspace_layers_test.go`),
  бүх Go тест DB-тэй, canary `host.Run` дуудлагыг хөрвүүлнэ.
