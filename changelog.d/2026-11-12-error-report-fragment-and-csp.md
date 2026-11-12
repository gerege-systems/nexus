### Security — Алдааны тайланд хаягийн fragment явахгүй; role-ийн id кодлогдоно; `form-action` нарийссан (2026-11-12)

- **Юу:**
  - Хөтчийн алдааны тайлан (Sentry, DSN тавигдсан үед л) хаягаас query-гээс гадна fragment-ийг
    (`#…`) ч тайрдаг болов — `request.url`, breadcrumb-ийн `url`/`from`/`to`, мөн `Referer` толгой.
  - Хандалтын удирдлагын таван дуудлага (`decideJoinRequest`, `updateRole`, `deleteRole`,
    `setRolePermissions`, `setMembershipRoles`) id-г замд `encodeURIComponent`-оор оруулна.
  - CSP-ийн `form-action` нь зөвхөн `'self'` боллоо. Өмнө нь `connect-src`-тэй нэг жагсаалт
    хуваалцаж API-ийн origin, консолын хост, Sentry-ийн ingest хостыг ч зөвшөөрдөг байв.
- **Яагаад:** embed-ийн launch token хаягийн fragment-д түр байдаг (`src/shared/miniapp-guest.ts`),
  `?`-гүй хаягт `stripQuery` түүнийг огт тайрдаггүй байсан. Кодлогдоогүй id нь замд сегмент, query
  нэмж чадна. Frontend-ийн нэг ч форм `action`/`method`/`target` заадаггүй (76 форм, бүгд script-ээр
  `request()`-ээр илгээдэг) тул форм өөр origin руу илгээх шаардлага байхгүй (аюулгүй байдлын
  шинжилгээ, L29).
- **Нарийсгаагүй нь:** `frame-src https:` (суулгасан mini app-ийн `launch_url`-ийг frame-д зурдаг —
  `apps/ext/[slug]`) ба `img-src https:` (байгууллагын лого, OAuth клиентийн лого, аппын дүрс,
  киоскийн медиа) хоёулаа кодод хэрэглэгддэг тул хэвээр.
- **Хаана:** `frontend/src/shared/bare-url.ts` (шинэ), `frontend/src/instrumentation-client.ts`,
  `frontend/src/shared/api/client.ts`, `frontend/src/proxy.ts`.
- **Хэрхэн шалгасан:** `frontend/tests/error-report-and-csp.test.ts` (fragment тайрах, `beforeSend`
  ба `beforeBreadcrumb`, id нэг сегмент, `form-action 'self'`, нэг ч форм action заадаггүйг эх
  кодоос) — зөвхөн CI дээр гүйнэ; локалд юу ч ажиллуулаагүй.
- **Үлдсэн:** feature-ийн API файлуудад (`features/*/api.ts`, 12 файл, ~65 мөр) id кодлогдоогүй
  хэвээр — id-ууд серверээс ирдэг UUID тул эрсдэл бага, тусдаа цэвэрлэгээ.
  `docs/systems/SUBDOMAINS.md`-ийн «CSP» мөр `form-action`-д консолын хост нэмэгддэг гэж бичсэн
  хэвээр — засах хэрэгтэй (энэ өөрчлөлтөд docs хөндөөгүй).
