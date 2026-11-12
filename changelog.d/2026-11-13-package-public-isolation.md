### Security — Багцын `/public/` зам зөвхөн зарласан, суулгасан зүйлийг дамжуулж, багцын баримт sandbox-д нээгдэнэ (2026-11-13)

- **Юу:**
  - Манифестад `package.public` талбар нэмэгдсэн (`/verify/` — доорх бүгд, `/terms` — ганц зам).
    `GET/HEAD /api/v1/apps/<slug>/public/…` одоо зөвхөн зарласан замыг, багцыг энэ суулгацад хэн нэгэн
    суулгаж идэвхжүүлсэн (`operator.packages.wanted`) үед л контейнер руу дамжуулна; бусад нь 404.
    `..`, `.`, `//`, `\` агуулсан зам татгалзагдана.
  - Багцаас ирсэн HTML/SVG/XML (эсвэл төрөлгүй) хариу бүрт proxy
    `Content-Security-Policy: sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads`
    нэмнэ — `allow-same-origin`-гүй тул хуудас opaque origin-д нээгдэж платформын cookie, storage, хуудсанд
    хүрэхгүй. `Service-Worker-Allowed` толгой хасагдана. `/ui/`, `/api/`, `/public/` бүгдэд хамаарна.
- **Яагаад:** `/public/*` session-гүй, суулгалтын шалгалтгүй байсан тул ажиллаж буй дурын багц платформын
  origin-оос хэнд ч дурын HTML/JS үйлчилж чадаж байв (дотоод шинжилгээ security H3).
- **Нийтлэгч анзаарах зүйл:** session-гүй хуудастай багц (жишээ нь баталгаажуулах хуудас) манифестдаа
  `package.public`-ийг зарлах ёстой, үгүй бол тэр хуудас 404 болно. Нийтийн хуудас өөрийн API-г JS-ээр
  дуудвал хариу нь `Access-Control-Allow-Origin`-той байх ёстой (хуудас opaque origin-д ажиллана).
- **Зан үйл өөрчлөгдсөн: одоогоор зөвхөн анхааруулна.** Шинэ тохиргоо `apps.isolation` (env
  `APPS_ISOLATION`; `warn` анхдагч, `enforce`). `warn` үед зарлаагүй `/public/` зам өмнөх шигээ дамжиж,
  sandbox CSP нэмэгдэхгүй (opaque origin нь storage, cookie, CORS-гүй өөрийн API дуудлагыг эвддэг тул
  хууль ёсны нийтийн хуудсыг эвдэж болзошгүй) — оронд нь `app_isolation_violations_total{rule}`
  (`package_public_path`, `package_document`), апп бүрээр процесст нэг WARN лог, консолын «Тохиргооны
  анхааруулга»-д дүрэм + апп id. Багц өөрөө `allow-same-origin`-гүй sandbox CSP өгвөл баримтын анхааруулга
  гарахгүй. Суулгалтын шалгалт, замын (`..`, `.`, `//`, `\`) татгалзалт, `Service-Worker-Allowed` хасах нь
  хоёр горимд хэрэгжинэ. `enforce` = дээр бичсэн бүрэн зан. Консол анхааруулгагүй болмогц `enforce`
  болгоно; дараагийн release-үүдийн нэгд анхдагч `enforce` болно.
- **Хаана:** `backend/pkg/catalog/package.go` (`PackageSpec.Public`, `ServesPublicly`),
  `backend/internal/workspace/appinstall/packages_proxy.go`, `apps.isolation`:
  `backend/internal/platform/settings/keys.go`, `backend/internal/workspace/appinstall/isolation.go`,
  `backend/internal/platform/telemetry/business.go`, `backend/internal/server/app/wire.go` (консолын анхааруулга),
  `.env.example`, [Багц апп](../docs/PACKAGES.md#апп-тусгаарлалт-appsisolation).
- **Хэрхэн шалгасан:** `pkg/catalog/package_test.go` — зарласан/зарлаагүй зам, буруу зам татгалзагдана;
  `appinstall/packages_proxy_test.go` — зарлаагүй, дээш авирсан, хоосон сегменттэй зам 404, хэн ч суулгаагүй
  багц 404, HTML хуудас sandbox CSP-тэй, `Service-Worker-Allowed` хасагдсан — `enforce` үед; `warn` үед
  зарлаагүй зам дамжиж, хуудас CSP-гүй, консолын анхааруулга дүрэм + апп id-тай, муу зам ба суулгаагүй багц
  404 хэвээр; `isDocument`, `cleanPath`, `sandboxedByItself`; `isolation_test.go` — анхдагч `warn`;
  `telemetry/metrics_test.go` — `app_isolation_violations_total{rule}` экспортлогдоно.
  Зөвхөн CI дээр гүйнэ — локалд тест, build ажиллуулаагүй.
- **Үлдсэн:** багцын дэлгэц (`/ui/entry.js`) shell-ийн origin дээр import хийгдсээр — sandbox iframe +
  postMessage bridge руу шилжүүлэх нь тусдаа ажил (багцын гэрээ `fetch(ctx.apiBase)` өөрчлөгдөнө). Тусдаа
  origin (домэйн) шаарддаг шийдэл энэ ажлын хүрээнээс гадуур. `pack.json` хуучирсан.
