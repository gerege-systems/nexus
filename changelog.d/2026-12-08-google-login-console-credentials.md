### Changed — Google-ээр нэвтрэх түлхүүрийг консолоос тохируулна (2026-12-08)

- **Өмнө:** Google-ээр нэвтрэх товчны Client ID/Secret зөвхөн `GOOGLE_LOGIN_CLIENT_ID` /
  `GOOGLE_LOGIN_CLIENT_SECRET` орчны хувьсагчаас эхлэх үед нэг удаа уншигддаг байв; солиход
  restart хэрэгтэй, консолоос тохируулах боломжгүй байсан (Apple/Facebook/X/GitHub-ийнх консолд байсан).
- **Одоо:** консолын шинэ түлхүүр `auth.google_client_id`, `auth.google_client_secret` (env нь
  fallback). Google клиент хүсэлт бүрд шийдэгдэж, утгаар нь кэшлэгдэнэ — restart хэрэггүй.
  Товч гарах эсэх (`/api/v1/auth/sso/config`), нэвтрэх/холбох маршрут, консолын нээлтийн жагсаалт
  (`signin`) бүгд энэ утгыг ашиглана. Drive/Meet холбогчийн `google.oauth_client_id`-аас тусдаа
  хэвээр. Ажиллах боломжгүй тохиргоо (буцах хаяг гаргах боломжгүй) эхлэлийг унагахгүй — товч
  гарахгүй, log-д алдаа бичигдэнэ.
- **Яагаад:** Google-ийг бусад нэвтрэх товчтой адил операторын консолоос асааж, түлхүүрийг солих.
- **Хаана:** `backend/internal/platform/credentials/keys.go`, `backend/internal/workspace/ssoclient/google.go`
  (`GoogleLoginConfig`, `GoogleLogin`), `backend/internal/workspace/identity/google.go`, `identity.go`,
  `binding.go`, `backend/internal/server/app/wire.go`, `env.go`, `backend/internal/console/launch/launch.go`,
  `auth.google_login`-ийн тайлбар (`platform/settings/keys.go`), консолын шошго (`frontends/*/src/shared/i18n/addons/cp.ts`).
- **Шалгасан:** CI — `credentials/keys_test.go`, `ssoclient/google_test.go` (хүсэлт бүрд шийдэгдэх, утгаар кэшлэх).
