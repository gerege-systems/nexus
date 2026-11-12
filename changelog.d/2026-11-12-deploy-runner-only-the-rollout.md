### Security — Deploy-ийн runner-ийг зөвхөн rollout нэхнэ: Lint-ийн шалгалт, хугацааны хязгаар, админы тохиргооны жагсаалт (2026-11-12)

- **Юу:**
  - [`ci.yml`](../.github/workflows/ci.yml) — Lint job-д шинэ алхам «Only the rollout asks for the
    app host's runner»: `deploy-dev.yml`-ээс өөр workflow-ийн `runs-on` мөр runner-ийн шошгыг
    (`self-hosted`, `core-dev`) нэрлэвэл, эсвэл `runs-on` олон мөрөөр бичигдсэн бол (шошгыг уншиж
    чадахгүй) PR унана. Lint бол `main`-ийн заавал шалгалт.
  - [`deploy-dev.yml`](../.github/workflows/deploy-dev.yml) — `timeout-minutes: 15` (гацсан SSH
    runner болон бүх дараагийн deploy-ийн хүлээдэг concurrency бүлгийг 6 цаг барих байв). Job-ын
    нөхцөл, алхмууд **өөрчлөгдөөгүй**; тайлбарт runner-ийг юу хамгаалдаг, юу хамгаалдаггүйг бичив.
  - [Ажиллагаа — Deploy-ийн runner-ийг хэн ашиглаж болох](../docs/OPERATIONS.md#deploy-ийн-runner-ийг-хэн-ашиглаж-болох):
    дүрэм ба админы тавих гурван тохиргоо (хостын нэргүй).
- **Шалгаад өөрчлөөгүй зүйл:**
  - Self-hosted runner нэхдэг workflow ганц `deploy-dev.yml` (`runs-on` бүрийг уншсан);
    `ghcr-retention.yml` аль хэдийн `ubuntu-latest` дээр — шилжүүлэх зүйл байгаагүй.
  - Rollout job `pull_request` / `pull_request_target`-ээр эхлэхгүй: trigger нь `workflow_run`
    (CI дууссан) ба `workflow_dispatch`; `workflow_run`-ийн үед `event == 'push'` шаарддаг тул
    fork-ийн «main» нэртэй салбараас ирсэн PR-ийн CI тооцогдохгүй.
  - `environment: production` job-ын түвшинд тул орчны дүрэм runner-т хүрэхээс өмнө, өөрөөр хэлбэл
    түлхүүр хэрэглэх алхам бүрийн өмнө шалгагдана. Орчны deployment branches аль хэдийн зөвхөн
    `main` (2026-11-12-нд API-аас уншсан).
- **Яагаад:** rollout app host руу runner-ийн өөрийн түлхүүрээр нэвтэрдэг (GitHub-ийн secret биш).
  Тиймээс орчны дүрэм энэ job-ыг хамгаалдаг ч runner-ийг хамгаалдаггүй.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. Lint-ийн шинэ алхам энэ PR-ийн CI-д ажиллана
  (одоогийн workflow-уудад ногоон байх ёстой). `deploy-dev.yml` PR дээр ажилладаггүй — **хугацааны
  хязгаарын анхны бодит гүйлт нь merge-ийн дараах deploy**.
- **Үлдсэн (файлаар хаагдахгүй — админы ажил):** Lint зөвхөн `main` руу чиглэсэн PR-ийг хардаг,
  мөн `runs-on` мөрийг л уншдаг (matrix, оролтоор дамжсан шошгыг харахгүй). Runner group-ийн
  тохиргоо шалгагдаагүй (2026-11-12-ны шинжилгээнд байгууллагын API 403 хариулсан). Тавих тохиргоо ба түлхүүрийг орчны secret болгох
  хувилбар OPERATIONS-ийн дээрх хэсэгт. `docs/OPERATIONS.md` өөрчлөгдсөн тул commit хийгдсэн
  `pack.json` хуучирсан — PR-ийн CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.
