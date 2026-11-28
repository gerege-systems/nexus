### Changed — Мониторинг өөрийн хостгүй: график консол дотор, workspace-д шууд мониторинг (2026-11-28)

- **Юу.** `monitoring.<домэйн>` хост (`MONITOR_HOST`, `/monitoring`, `SERVICE_URL_MONITOR`) хасагдав.
  Операторын хугацааны графикууд консолын Ops › «Хяналт»-д (`/cp/ops/monitoring`, `…/api`,
  `…/external`, `…/infra`); дохио нь консолын `/cp/ops/alerts` хэвээр.
- **Шинэ.** Байгууллагын «Тайлан» хуудсанд «Шууд мониторинг» картууд — workspace-ийн өөрийн тоо
  (гишүүд, идэвхтэй хүн, үйлдэл, апп, нэвтрэлт, элсэх хүсэлт, хэрэглэгчийн эрх; «Миний» хүрээнд өөрийн
  үйлдэл, нэвтрэлт, сесс). Дэлгэрэнгүй нь хэрэглэгчийн Grafana-д: `deploy/grafana` — платформ бүр
  суулгах загвар, tenant бүрт ижил самбарууд кодоор (`boards.mjs`), нэвтрэлт платформын OIDC,
  datasource нь платформын API хүний өөрийн токеноор.
- **Яагаад.** Тусдаа хост нь зөвхөн хаяг байсан (session, API нь консолынх) — vhost, сертификат, CORS
  origin нэмэхээс өөр юм өгөөгүй. Tenant-ийн үзүүлэлт огт байгаагүй (хэмжүүрт байгууллагын label
  байхгүй) тул өгөгдлийн сангаас, нэрлэсэн цуваагаар гаргав. Жишээ: docarys-mn.
- **Хаана.** `backend/internal/workspace/monitor` (`/api/v1/monitoring/*`), `ssoprovider`
  (`EnsureMonitorClient`, `ClientUser`), `console/apps/builtin.go` (цэс), `frontends/classic/src/app/cp/ops/monitoring`,
  `features/monitoring/live-cards.tsx`, `deploy/grafana`, [docs/systems/MONITORING.md](../docs/systems/MONITORING.md).
- **Deploy.** nginx-ийн `monitoring.<домэйн>` vhost, frontend-ийн `MONITOR_HOST`/`SERVICE_URL_MONITOR`,
  `ALLOWED_ORIGINS` дахь мониторингийн origin-ийг хасна. Шууд мониторинг асаахад: Grafana-г
  `deploy/grafana`-аас суулгаж, backend-д `MONITOR_GRAFANA_URL`, `MONITOR_OAUTH_SECRET`,
  `MONITOR_GRAFANA_ADMIN_PASSWORD`. Тохируулаагүй бол «Тайлан» өмнөх шигээ.
- **Шалгасан.** `go test ./internal/workspace/monitor` (тусгаарлалт: өөр байгууллагын тоо session, токен,
  хаягаар уншигдахгүй; самбар бүр байгаа цувааг нэрлэсэн), route-ийн бүртгэл, frontend-ийн vitest;
  local-д карт, хүрээ, `open` → Grafana руу шилжүүлэлт.
- **Үлдсэн.** Grafana-гийн OAuth буцалт ба токен дамжуулалтыг dev орчинд бүтнээр шалгах; байгууллагын
  хүрээ одоогоор зөвхөн админд (тусдаа эрх хэрэгтэй бол нэмнэ); хүний портал (`/account`) дээр карт
  тавиагүй — distribution `LiveCards`-ыг өөрөө байрлуулна.
