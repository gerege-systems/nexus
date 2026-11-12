### Changed — Мэдлэгийн багцыг CI дахин үүсгэж artifact болгон өгнө (2026-11-12)

- **Юу:** `ci.yml`-д «Knowledge pack» (`knowledge-pack`) job нэмэгдэв. PR бүрд `backend/`-д
  `go run ./cmd/knowledge-pack` ажиллуулж, гарсан `pack.json` commit хийгдсэнээс зөрвөл түүнийг
  `knowledge-pack` нэртэй artifact болгон (3 хоног) хадгалж, татах командыг run-ийн summary-д бичнэ:
  `gh run download <run-id> -n knowledge-pack -D backend/internal/workspace/ai/knowledge`. Зөрөөгүй бол
  юу ч хадгалахгүй. Job хоёр тохиолдолд ногоон — хуучирсан багцыг барих шалгуур нь хэвээр
  `TestThePackIsTheCheckoutsKnowledge`; энэ job бол засах арга, хоёр дахь хаалт биш. Тестийн
  хэсгүүдээс хамааралгүй (`needs` байхгүй) тул тест улаан үед ч ажиллана; `main`-ийн push дээр
  ажиллахгүй.
- **Яагаад:** багцыг үүсгэх команд хөгжүүлэгчийн машин дээр ажиллах ёстой байсан; локалд юу ч
  ажиллуулдаггүй орчноос баримт зассан PR багцаа шинэчлэх замгүй болсон. CI өөрөө commit хийдэггүй:
  `GITHUB_TOKEN`-оор хийсэн push workflow эхлүүлдэггүй тул PR-ийн head шалгагдаагүй үлдэнэ, мөн
  workflow-ууд зориуд `contents: read` эрхтэй.
- **Хамт зассан баримт:** [`OPERATIONS.md`](../docs/OPERATIONS.md) «Production орчны асахгүй
  тохиргоонууд» хэсэг `SEED_DEMO_DATA`-г «асахгүй» жагсаалтад тоолсон хэвээр байв. Одоо бодит зан
  үйлийг хэлнэ: production-д туг үл хэрэгсэгдэж, demo бүртгэл үүсэхгүй, нэг `ERROR` мөр гарна,
  backend асна (`config.SeedingEnabled`, `reportRefusedDemoSeeding`).
- **Хаана:** [`ci.yml`](../.github/workflows/ci.yml) (`knowledge-pack` job),
  [`DEVELOPMENT.md`](../DEVELOPMENT.md) («Мэдлэгийн багц»), [`docs/systems/AI.md`](../docs/systems/AI.md),
  [`docs/OPERATIONS.md`](../docs/OPERATIONS.md). Код, migration өөрчлөгдөөгүй, хувилбар ахиагүй.
- **Хэрхэн шалгасан:** PR-ийн CI — энэ өөрчлөлт өөрөө баримт зассан тул job анхны гүйлтдээ artifact
  гаргах ёстой.
- **Үлдсэн:** энэ commit-ийн дараах `pack.json` хуучирсан; job-ын artifact-аас татаж commit хийнэ.
