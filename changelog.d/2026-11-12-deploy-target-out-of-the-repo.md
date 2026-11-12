### Security — Deploy-ийн хост, хэрэглэгч, зам репоос гарч орчны хувьсагч болов (2026-11-12)

- **Deploy хийхээс өмнө хийх зүйл (merge-ээс ӨМНӨ):** репогийн админ GitHub-ийн `production` орчинд
  (Settings → Environments → production → Environment variables) гурван хувьсагч тавина:
  `DEPLOY_SSH_HOST` (app host — runner-аас хүрдэг нэр эсвэл хаяг), `DEPLOY_SSH_USER` (runner-ийн
  түлхүүрээр нэвтэрдэг хэрэглэгч), `DEPLOY_STACK_DIR` (compose stack-ийн үнэмлэхүй зам). Тавиагүй бол
  merge-ийн дараах анхны deploy эхний алхам дээрээ дутуу хувьсагчийн нэрийг хэлж унана — юу ч
  гарахгүй, ажиллаж буй хувилбар хөндөгдөхгүй.
- **Юу:** [`deploy-dev.yml`](../.github/workflows/deploy-dev.yml) app host-ын дотоод хаяг, SSH
  хэрэглэгч, stack-ийн хавтсыг шууд бичсэн байсныг `vars.DEPLOY_SSH_HOST`, `vars.DEPLOY_SSH_USER`,
  `vars.DEPLOY_STACK_DIR`-ээс уншдаг болов; runner ба app host-ын нэрс тайлбараас хасагдав. Шинэ эхний
  алхам («Check the rollout target is configured») хувьсагч бүр тавигдсан, энгийн нэр/зам хэлбэртэй
  эсэхийг шалгана — утгууд app host дээрх командын мөрөнд ордог тул. Гараар ажиллуулахад бичдэг `tag`
  оролт ч мөн image tag хэлбэртэй эсэхээр шалгагдана (өмнө нь шалгалтгүйгээр алсын shell-ийн мөрөнд
  ордог байв). Алдааны мөр нэрийг хэлнэ, утгыг хэвлэхгүй. Job-ын нэр («Roll out to core-dev»),
  concurrency бүлэг, нийтийн шалгалт (`https://nexus.gerege.net`) хэвээр.
- **Баримт:** [`RUNBOOKS.md`](../docs/RUNBOOKS.md), [`OPERATIONS.md`](../docs/OPERATIONS.md),
  [`DEVELOPMENT.md`](../DEVELOPMENT.md)-ээс app host-ын нэр, хостингийн pool-ийн нэр, stack-ийн бодит
  зам, өөр системийн хостын хоч хасагдаж `<app-host>`, `<deploy-user>`, `/opt/<stack>` гэсэн ерөнхий
  хэлбэрээр бичигдэв; [`AI.md`](../docs/systems/AI.md)-ийн жишээ дотоод хаяг `<ai-host>` болов.
  Алхмууд хэвээр уншигдана. Дүрэм OPERATIONS-ийн «Байршуулалт»-д: хостын нэр, хаяг, хэрэглэгч,
  замыг баримт, кодод бичихгүй.
- **Яагаад:** эдгээр нь нууц үг биш ч сүлжээг дүрсэлдэг. Баримтууд туслахын мэдлэгийн багцад
  (`pack.json`, бинарьт шингэдэг — distribution бүр авч явна) ордог, мөн баримтын app
  (`docs.nexus.gerege.net`) тэднийг нэвтрэлтгүй үйлчилдэг; workflow файлыг хост ажиллуулдаг хүмүүсээс
  олон хүн уншдаг.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй; PR-ийн CI (холбоос шалгагч, shellcheck). Deploy
  workflow PR дээр ажилладаггүй тул анхны бодит шалгалт нь merge-ийн дараах deploy — хувьсагчдыг
  түрүүлж тавих шалтгаан.
- **Үлдсэн:** git-ийн түүх дахин бичигдээгүй — өмнөх commit-ууд хуучин утгуудыг агуулсан хэвээр
  (`deploy-dev.yml`, `docs/RUNBOOKS.md`-ийн түүх). Commit хийгдсэн `pack.json` энэ PR-ийн CI-ийн
  «Knowledge pack» artifact-аас шинэчлэгдэх хүртэл хуучин мөрүүдийг агуулна. Хувьсагчдын утга
  run-ийн логт (алхмын `env` толгойд) харагдана — нуух шаардлагатай бол орчны secret болгоно.
  Runner-ийн шошго (`core-dev`) workflow-д хэвээр: job-ын нэр, concurrency бүлгийг
  `ghcr-retention.yml` нэрээр нь уншдаг.
