### Fixed — CI/ops аудитын олдворууд: deploy-ийн дараалал, image цэвэрлэгээ, GHCR prune, TURN IPv6 (2026-12-04)

- **Өмнө:** `deploy-dev.yml` хамгийн сүүлд дууссан CI run-ийг гаргадаг байсан тул хуучин merge шинийг дарж болох байв; сервер дээр `docker image prune -f` зөвхөн dangling image устгаж, хуучин SHA image хуримтлагдаж байв. `ghcr-retention.yml` rollout-ын concurrency group-ийг хуваалцаж хүлээж буй deploy-г цуцалж болох байв, зөвхөн backend/frontend-ийг цэвэрлэж, provenance attestation-ий tag-гүй хүүхэд manifest-ийг устгаж хамгаалсан image-ийг эвдэж болох байв. coturn зөвхөн IPv4 дотоод сүлжээг хаадаг байв. macOS `.app` хавтсаар артефакт болж exec бит, symlink алдагдаж байв.
- **Одоо:** deploy нь `main`-ийн head биш бол (тодорхой `tag`-тай гар run-аас бусад) notice өгөөд зогсоно; эрүүл rollout-ын дараа стекийн image-ээс `$TAG`, өмнөх tag-аас бусдыг устгана. Prune өөрийн `ghcr-retention` group-тэй, deploy-dev run хүлээгдэж/ажиллаж байвал алгасна, `frontend-classic`, `grafana`-г мөн цэвэрлэнэ. CI image-ийг `provenance: false`, `sbom: false`-оор түлхэнэ. coturn IPv6 loopback/ULA/link-local/IPv4-mapped болон `0.0.0.0/8`-ыг хаана. macOS артефакт `ditto`-оор zip болно (нэр хэвээр).
- **Яагаад:** CI/ops аудит (O1–O7).
- **Хаана:** `.github/workflows/deploy-dev.yml`, `ghcr-retention.yml`, `ci.yml`, `native-release.yml`, `deploy/coturn/turnserver.conf`.
- **Шалгасан:** статикаар уншиж шалгасан; локалд юу ч ажиллуулаагүй, CI-аар баталгаажаагүй.
- **Үлдсэн:** өмнө нь attestation-тэй түлхсэн image-ийн хүүхэд manifest-ууд хуучин image-тэйгээ хамт window-оос гарна.
