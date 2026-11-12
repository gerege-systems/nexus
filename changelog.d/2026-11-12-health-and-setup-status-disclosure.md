### Security — `/health` хувилбарыг, `/setup/status` консолын хаягийг нэвтрээгүй хүнд хэлэхгүй (2026-11-12)

- **Юу:**
  - `GET /health` — хэнд ч `{"status":"ok"}` (HTTP 200 хэвээр). `platform_version` ба `version` талбар
    зөвхөн амьд session-тэй дуудагчид очно: хүний session (cookie эсвэл `Authorization: Bearer`), эсвэл
    консолын хост дээрх операторын session. Хариу `Cache-Control: no-store`-той.
  - `GET /api/v1/setup/status` — `required`, `launched` хэвээр. `console_url` зөвхөн (a) суулгац
    тохируулагдаагүй үед (`required: true` — анхны операторыг шидтэн рүү чиглүүлэхэд хэрэгтэй), эсвэл
    (b) амьд session-тэй дуудагчид очно.
  - `GET /api/platform/v1/setup/status` (консолын хост, host gate-ийн ард) — өөрчлөгдөөгүй.
- **Яагаад:** хувилбарын дугаар ба консолын хаяг хоёулаа нэвтрээгүй хэнд ч очдог байв. Эхнийх нь
  суулгац юугаар засагдаагүйг, хоёр дахь нь удирдлагын самбар хаана байгааг хэлдэг.
- **Шалгасан хэрэглэгчид:**
  - `deploy-dev.yml` (`curl -fsS …/health`, public HTTPS-ийн 200), `docs/RUNBOOKS.md`-ийн `curl` —
    зөвхөн статус код уншдаг; **эвдрэхгүй**. `release.yml`, `eid-smoke.yml`, `scripts/` `/health`-ийн
    талбар уншдаггүй. `native-apps/`-д хэрэглэгч олдоогүй.
  - Frontend `api.platformHealth` (`frontend/src/shared/api/client.ts`, `credentials: "omit"`) →
    `shell/system-status.tsx`, `shell/work-area-mark.tsx`, `shell/phone-frame.tsx`,
    `features/line/kiosk-line.tsx`: cookie илгээдэггүй тул **хувилбарын мөр алга болж, зөвхөн нэр
    харагдана** (эвдрэхгүй, хоосон утгыг аль хэдийн тооцсон). Сэргээхэд тэр дуудлагыг cookie-тэй болгох
    нэг мөрийн frontend засвар хэрэгтэй — энэ PR-д хийгээгүй.
  - Frontend `/setup/status`: `app/page.tsx`, `shared/setup.ts`-ийн `siteStateOnServer` (`required`,
    `launched`) — хэвээр. `consoleURLOnServer` → `/opening` хуудас: тохируулагдаагүй суулгацад холбоос
    хэвээр; тохируулсан боловч нээгээгүй суулгацад **холбоосгүй, нэрээр** (хуудас хоосон утгыг тооцсон).
    `settings/integrations` хуудас (нэвтэрсэн хэрэглэгч, cookie-тэй) — хэвээр. Консолын
    `cp.setupStatus()` — консолын хостын зам, хэвээр.
- **Хэрхэн:** [`server.go`](../backend/internal/server/server.go) — `healthHandler`,
  `carriesLiveSession` (session middleware-үүдээс зөвхөн «өнгөрөх үү» гэдгийг асууна; cookie ч,
  `Authorization` ч үгүй хүсэлтэд өгөгдлийн сан руу огт хандахгүй, тусгаарлалт шалгагдаагүй үед мөн);
  [`console/service.go`](../backend/internal/console/service.go) — `SessionGate`;
  [`setup.go`](../backend/internal/console/setup/setup.go) — `DiscloseConsoleTo`, `handleStatus`.
  Migration, шинэ тохиргоо байхгүй; route хүснэгт өөрчлөгдөөгүй.
- **Анхаарах:** session-тэй `/health` дуудлага session-ийг «идэвхтэй» гэж тоолно (бусад нэвтэрсэн
  хүсэлтийн адил). Probe-ууд итгэмжлэлгүй тул тэдэнд хамаагүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр:
  [`health_test.go`](../backend/internal/server/health_test.go) (DB шаардахгүй),
  [`hardening_test.go`](../backend/internal/server/hardening_test.go)
  (`TestHealthNamesTheBuildOnlyToSomebodySignedIn` — угсарсан router, жинхэнэ session),
  [`setup_test.go`](../backend/internal/console/setup/setup_test.go)
  (`TestThePublicStatusKeepsTheConsoleAddressFromAStranger`).
- **Үлдсэн:** frontend-ийн `platformHealth`-ийг cookie-тэй болгох; `/metrics` (тусдаа, Medium олдвор)
  build-ийн мэдээллийг нэвтрэлтгүй өгсөөр байгаа.
- **Review-ийн дараа:** frontend-ийн `api.platformHealth`-аас `credentials: "omit"`-ийг хассан
  ([`client.ts`](../frontend/src/shared/api/client.ts)) — `request()` анхдагчаараа cookie илгээдэг тул
  нэвтэрсэн хүнд хувилбарын мөр буцаж харагдана; нэвтрээгүй хүнд өмнөх шиг зөвхөн нэр. Прод-д `/health`
  ижил origin; хөгжүүлэлтэд (`:3000` → `:8080`) router-ийн CORS (`AllowCredentials: true`,
  `ALLOWED_ORIGINS`-ийн жагсаалт) `/health`-ийг мөн хамардаг. Дээрх «хувилбарын мөр алга болно» ба
  «Үлдсэн»-ий эхний зүйл үүгээр хаагдсан.
