### Security — операторын handover токен хаягийн query-д биш, fragment-д явдаг болсон (2026-11-12)

- **Юу:** `BeginImpersonation` холбоосоо `/impersonate?token=…` биш `/impersonate#token=…` хэлбэрээр
  гаргана. `/impersonate` хуудас токеныг `location.hash`-аас уншина; хуучин console-ийн гаргасан
  холбоос (query) нэг release-ийн турш хэвээр ажиллана, хоёулаа байвал fragment давна. Аль ч
  тохиолдолд токеныг ашиглахаас өмнө хаягаас `history.replaceState`-ээр арилгана.
- **Яагаад:** query нь браузер ба платформын хоорондох proxy бүрийн access log-д бичигддэг; fragment
  серверт огт илгээгддэггүй, Referer-т ч ордоггүй (аюулгүй байдлын шинжилгээ, L4). Серверийн тал
  өмнө нь бэлэн байсан: токен нэг удаагийн, 60 секунд, hash-аар хадгалагддаг, POST-ийн биеэр солигддог.
- **Хаана:** `backend/internal/console/operator/impersonation.go` (нэг мөр),
  `frontend/src/features/auth/handover-token.ts` (шинэ), `frontend/src/app/(auth)/impersonate/page.tsx`,
  тест: `frontend/tests/impersonate-handover.test.tsx` (шинэ),
  `backend/internal/console/tenants/lifecycle_db_test.go`, `frontend/tests/cp/tenant-detail.test.tsx`.
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй — CI (vitest, tsc, go test). Уншиж тулгасан: алдааны
  тайлан (`instrumentation-client.ts` → `bareUrl`) хаягийн query, fragment хоёрыг хоёуланг нь тасалдаг
  ба бүх хуудсанд үйлчилнэ; console холбоосыг `window.open(url, "_blank", "noopener")`-ээр нээдэг.
- **Үлдсэн:** query-ийн нөөц уншилтыг дараагийн release-д хасах (`handover-token.ts`). HTML хариунд
  `Referrer-Policy` толгойг энэ repo тавьдаггүй (зөвхөн API хариунд — `platform/security`); fragment
  Referer-т ордоггүй тул энэ засварт шаардлагагүй, HTML-ийн толгой нь nginx-ийн тохиргооны асуудал.
