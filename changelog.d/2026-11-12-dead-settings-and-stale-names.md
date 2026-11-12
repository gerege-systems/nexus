### Removed — `.env.example`, скрипт, workflow-ийн тайлбарт үлдсэн хэн ч уншдаггүй тохиргоо, буруу нэр, хуучирсан лавлагаа (2026-11-12)

- **Юу** (зан үйл өөрчлөгдөөгүй; тайлбар, жишээ утга, нэг алхмын нэр):
  - [`.env.example`](../.env.example):
    - **Хассан:** «Open Gerege RP-API» хэсэг (`RP_API_UUID`, `RP_API_SECRET`). Нотолгоо: `grep -rI RP_API`
      репо даяар (`backend/`, `frontend/`, `scripts/`, workflow-ууд, `docker-compose.yml`, `deploy/`,
      `docs/`, `native-apps/`) зөвхөн энэ гурван мөрийг олно. e-ID-ийн RP итгэмжлэл нь `EID_RP_UUID`,
      `EID_RP_SECRET` (`backend/internal/platform/credentials/keys.go`).
    - «Nexus Template» → «Gerege Nexus» таван газар: гурав нь тайлбар, хоёр нь жишээ утга
      (`EID_RP_NAME`, `EID_DISPLAY_TEXT`). Кодын анхдагч нь «Gerege Nexus»
      (`config/brand.go`, `identity/eid/eid.go`; [EID.md](../docs/systems/EID.md)-ийн хүснэгт) — файлыг
      хуулсан суулгац утсан дээр байхгүй бүтээгдэхүүний нэр харуулдаг байв.
    - «Level 1 of docs/MODULES.md» — тэр баримтад ийм түвшин байхгүй (`docs/`-д «Level N», «Түвшин N»
      олдохгүй); одоо [DISTRIBUTION.md](../docs/DISTRIBUTION.md) «Брэнд ба харагдац».
    - Дөрвөн замын route group: `frontend/src/app/{monitoring,dwh,backups,docs}` →
      `(console)/monitoring`, `(console)/dwh`, `(console)/backups`, `(public)/docs`.
  - `scripts/`: `check-doc-links.mjs`-ийн толгойн «Nexus Template» → «Gerege Nexus», мөн «six translated
    READMEs» (орчуулсан README нэг ч байхгүй); `core-release-payload.sh`-ийн тайлбар `Removed`-ийг
    орхисон байсан (код `Fixed|Removed` → `fix`).
  - Workflow-ийн тайлбар:
    - [`ci.yml`](../.github/workflows/ci.yml): `lib/apiBase.ts` (байхгүй) →
      `frontend/src/shared/api/base.ts`; `VERSION`-ийг «release workflow нийцүүлдэг» (нийцүүлдэггүй —
      Lint-ийн «The platform version is the newest release» барьдаг); i18n алхмын тайлбар «Warning mode,
      257 keys» гэж байсан ч скрипт дутуу `mn`/`en` бүрд унадаг — тайлбарыг зөв алхам руу нь зөөж,
      нэрийг «Check every key has both languages» болгосон.
    - [`security.yml`](../.github/workflows/security.yml): `ci.yml` `install-mode: goinstall` хэрэглэдэг
      гэсэн (одоо `none` + кэштэй `go install`).
    - [`release.yml`](../.github/workflows/release.yml): «under CI=true» — `CI`-г ямар ч Go код уншдаггүй
      (`grep 'Getenv("CI")' backend` хоосон), тестийг унагадаг нь `TEST_DATABASE_REQUIRED`.
    - `release.yml`, [`eid-smoke.yml`](../.github/workflows/eid-smoke.yml): «plan 7» — төлөвлөгөөний
      баримтууд устсан (`docs/`-д байхгүй).
    - [`distribution-ci.yml`](../.github/workflows/distribution-ci.yml): «the ecosystem strategy, §5 rule
      1» — тийм дугаарлалттай баримт репод байхгүй; дүрэм нь DISTRIBUTION.md «Хувилбарыг түгжих».
    - [`ghcr-retention.yml`](../.github/workflows/ghcr-retention.yml): image-ийг `deploy-dev.yml`
      түлхдэг гэсэн (түлхдэг нь `ci.yml`-ийн Image job; deploy зөвхөн татна).
- **Яагаад:** шинжилгээний native L5-ын үлдэгдэл — #152, #156 native талыг цэвэрлэсэн; энэ нь репогийн
  үндэс, скрипт, workflow талынх.
- **Хэрхэн шалгасан:** нэр бүрийг grep-ээр, зам бүрийг файл байгаа эсэхээр тулгасан. `.env.example`-ийн
  226 нэрийг `backend/`, `frontend/`, `scripts/`, workflow, compose, `deploy/`-оос хайхад уншигчгүй
  нь зөвхөн дээрх хоёр (`CONNECTOR_*_SHOWN` нь `settings/keys.go`-д нэрээ угсардаг). Локалд юу ч
  ажиллуулаагүй.
- **Хөндөөгүй, шалтгаантай:**
  - `scripts/check-native-tests.mjs`, `check-shell-contract.mjs`, `check-teams-package.mjs`-ийн толгойн
    «Nexus Template» — эдгээр файл өөрчлөгдөхөд `native-clients.yml` асна (эхний хоёр нь macOS, Windows
    runner-ийг); толгойн нэг үгийн төлөө биш, дараагийн native өөрчлөлттэй хамт.
  - `scripts/parity.sh` — хэн ч дууддаггүй, толгой нь «хуучин репо архивлагдмагц устга» гэдэг; архивлагдсан
    эсэхийг энэ ажлаар шалгаагүй.
  - `ci.yml`-ийн `npm run i18n:check -- --warn` — туг уншигдахгүй, гэхдээ `frontend/scripts/i18n-check.mjs`-ийн
    толгой «CI passes it» гэдэг тул хоёуланг хамт засна.
  - `makefile`-ийн `docker-compose` (бусад газар `docker compose`) — Docker Desktop-д ажилладаг, үхсэн биш.
  - `makefile`, `frontend/package.json`-ийн script-үүд: зорилт, хувьсагч бүр хэрэглэгдэж, файл бүр байгаа.
  - `native-clients.yml`, `native-release.yml` — өөр ажлынх.
