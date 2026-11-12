### Fixed — Репо шилжсэний дараа хуучирч үлдсэн баримт, тайлбарууд (2026-11-12)

- **Юу:** код, workflow, golden файлтай тулгаж худал болсон мөрүүдийг зассан. Зан үйл өөрчлөгдөөгүй
  (ганц үл хамаарах нь `make seed`, доор).
  - [`ARCHITECTURE.md`](../docs/ARCHITECTURE.md): байхгүй `backend/internal/apps` багцыг одоогийн
    зам (`pkg/host` → `internal/server/app`, `registerAppModuleRoutes`)-аар сольсон; «Хэмжсэн хэмжээс»
    хүснэгтийг golden файлаас дахин уншсан — 352 өөр зам (95 нь `/api/platform`), `routes.txt` 423 мөр,
    37 migration файл (`00169_baseline` – `00205`), schema-ийн хүснэгт 36 / 58 / 9. Go ба frontend-ийн
    мөрийн тоо (61.7 мянга г.м.) хасагдсан: өдөр бүр хөдөлдөг тул зөвхөн тоолох команд үлдэв. Golden
    файлыг шинэчлэх командын багц (`./internal/server`) зассан. Ижил тоонууд
    [`DIAGRAMS.md`](../docs/DIAGRAMS.md), [`pages.mjs`](../docs/mkdocs/pages.mjs)-д.
  - `internal/apps`-ийн одоо цагийн дурдлага [`DEVELOPMENT.md`](../DEVELOPMENT.md),
    [`OPERATIONS.md`](../docs/OPERATIONS.md), [`MODULES.md`](../docs/MODULES.md)-д мөн зассан.
  - [`RUNBOOKS.md`](../docs/RUNBOOKS.md): дохионы бүлэг бүр «одоо байршаагүй» гэж тэмдэглэгдэв —
    ажиглалтын стек (Prometheus, Alertmanager, Grafana, Loki) nexus.gerege.net-д байхгүй тул `Nexus…`
    дохиог юу ч илгээдэггүй. Алхмууд устаагүй; эхний тэмдэглэл Grafana/Loki-ийн алхмыг юугаар орлохыг
    хэлнэ (`/metrics`, `docker compose logs`, `/health`, `/ready`). [`DIAGRAMS.md`](../docs/DIAGRAMS.md)-ийн
    байршуулалтын диаграмм ба урсгалын тайлбар мөн адил.
  - [`OPERATIONS.md`](../docs/OPERATIONS.md), [`DOCS_APP.md`](../docs/systems/DOCS_APP.md):
    `docs.nexus.gerege.net` нь статик MkDocs биш, frontend-ийн docs app; байхгүй
    `docs/mkdocs/deploy.sh`, `stage.mjs`-ийн дурдлага хасагдсан.
  - [`catalog/README.md`](../catalog/README.md): байхгүй `publish-catalog.yml` workflow-ийн дурдлага
    хасагдсан; «2026-09-21-нээс ганц бичлэг бий» гэсэн хэсэг өнгөрсөн цагт (`apps.json` 10-25-наас `[]`).
  - [`SECURITY.md`](../SECURITY.md): дэмжигдэх хувилбар «0.1.x» биш, хамгийн сүүлийн release; төслийн
    нэр `private-gerege-nexus` биш Gerege Nexus. Issue-ийн загварт мөн (Go 1.26, Node 22).
  - `.github/CODEOWNERS`, [`DEVELOPMENT.md`](../DEVELOPMENT.md): «13 заавал шалгалт merge-ийг хаадаг»,
    «CODEOWNERS-ийн review заавал» гэсэн нь энэ репод үнэн биш — `main` салбар хамгаалалтгүй,
    ruleset байхгүй (2026-11-12-нд `gh api`-аар шалгасан). Одоо байгаагаар нь бичсэн.
  - Workflow-ийн тайлбар: `deploy-dev.yml` («nexus.gerege.net хаагдсан» → `.mn`),
    `ghcr-retention.yml` (байхгүй «Roll out private Nexus» job, «preflight» job-ийн дурдлага).
    PR-ийн загвараас «New App Module» сонголт хасагдсан — цөмд бизнес модуль нэмэхгүй.
  - `.infisical.json` устсан: репогийн аль ч workflow, скрипт, makefile, баримт түүнийг уншдаггүй
    байсан, зөвхөн нууцын сангийн workspace-ийн танигчийг ил байлгаж байв.
  - `makefile`-ийн `seed`: `SEED_DEMO_DATA=true`-гүй ажилладаг байсан тул юу ч seed хийдэггүй байв
    (`config.SeedingEnabled`). Одоо тавьдаг.
- **Яагаад:** баримтууд кодоос уншиж бичигдсэн, ихэнх нь шинэ; эдгээр нь 2026-10-29-ний репо
  шилжилт, API гарц ба ажиглалтын стекийг хассаны дараа засагдаагүй үлдсэн хэсгүүд. Баримт бинарьт
  мэдлэгийн багц болж ордог тул худал мөр туслахын хариулт болж гардаг.
- **Хэрхэн шалгасан:** мөр бүрийг модтой тулгасан (`routes.txt`, `schema_split_test.go`,
  `backend/db/migrations`, workflow файлууд, `git log`); `docs.nexus.gerege.net`-ийн хариуг нэг удаа
  уншсан (Next.js docs app). Локалд юу ч ажиллуулаагүй — холбоосыг PR-ийн CI
  (`check-doc-links.mjs`) шалгана.
- **Үлдсэн:** `scripts/parity.sh` хэвээр — «хуучин репо архивлагдмагц устга» гэдэг ч
  `nexus-gerege-private` GitHub дээр архивлагдаагүй байна. `ghcr-retention.yml` rollout-ийн
  run-ийн `head_sha`-г image tag гэж үздэг нь `tag` оролттой гар ажиллагаа ба CI-ийн үеэр `main`
  урагшилсан тохиолдолд яг таардаггүй (одоогоор хамгийн шинэ 30 хувилбарыг хадгалдаг нь хамгаална) —
  тайлбарт бичсэн, логик өөрчлөгдөөгүй. Native клиентийн README, `native-clients.yml`-ийн «required
  check» гэсэн тайлбар тусдаа ажилд. `pack.json` хуучирсан — CI-ийн «Knowledge pack» artifact-аас.
