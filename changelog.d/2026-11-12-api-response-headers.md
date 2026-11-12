### Security — API-ийн хариунаас хуучирсан `X-XSS-Protection` толгой хасагдсан (2026-11-12)

- **Юу:** Go API-ийн хариу бүрд очдог `X-XSS-Protection: 1; mode=block` толгойг хасав. Бусад нь яг
  хэвээр: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `X-Frame-Options`, `Content-Security-Policy`, `Permissions-Policy`, production-д
  `Strict-Transport-Security` (утга, нөхцөл өөрчлөгдөөгүй).
- **Яагаад:** тэр толгойн асаадаг шүүлтүүрийг хөтчүүд хассан; одоо ч дэмждэг хуучин хөтчид
  `mode=block` нь өөрөө хуудсыг буруу ажиллуулах арга болдог. Скриптийг хязгаарлах ажлыг CSP хийдэг.
- **Зориуд нэмээгүй:**
  - `Cross-Origin-Opener-Policy` — redirect дээр ч мөрдөгддөг; `/oauth2/auth` нь redirect-ээр хариулдаг
    хөтчийн зам тул түүнийг popup-аар нээсэн relying party эсвэл mini app opener-оо алдана.
  - `Cross-Origin-Resource-Policy` — API файл, зураг ч өгдөг; аль origin тэднийг харуулдгийг
    ([Mini app](../docs/MINI_APPS.md)-ийн frame, developer/assistant хост) нэг ерөнхий толгой мэдэхгүй.
    Эргэлзээтэй тул хөндөөгүй; хариу нь зөвхөн өөрийн origin-д гэдгийг мэддэг handler өөрөө тавьж болно.
  - HSTS-ийн `preload`, API CSP-ийн `style-src 'unsafe-inline'` — өөрчлөөгүй (эхнийх нь домэйн эзний
    шийдвэр, хоёр дахь нь модулийн `/r/` хуудсуудад хэрэгтэй эсэхийг шалгаагүй).
- **Анзаарагдах зүйл:** толгой шалгадаг гадны scanner `X-XSS-Protection` байхгүйг мэдээлж болно — энэ нь
  зориудынх. Next-ийн HTML хариу, nginx-ийн толгой энэ өөрчлөлтөд хамаарахгүй.
- **Хаана:** [`security.go`](../backend/internal/platform/security/security.go) (`HeadersMiddleware`).
  Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр:
  [`security_test.go`](../backend/internal/platform/security/security_test.go)
  (`TestHeadersMiddlewareLeavesOutTheHeadersThatWouldHarm` — гурван толгой гурван төрлийн зам дээр
  байхгүй; `Referrer-Policy`-ийн утга) ба
  [`hardening_test.go`](../backend/internal/server/hardening_test.go) (угсарсан router дээр
  `X-XSS-Protection` байхгүй).
- **Үлдсэн:** frontend-ийн proxy ба nginx-ийн толгой (HTML хариуны HSTS / nosniff / Referrer-Policy) —
  тусдаа эзэнтэй, энд хөндөөгүй.
