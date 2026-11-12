### Security — Клиентийн хаяг `X-Forwarded-For`-оос, `X-Real-IP` зөвхөн түүнгүй үед (2026-11-12)

- **Юу:** `security.ClientIP` итгэмжит proxy-оос ирсэн хүсэлтэд хаягийг `X-Forwarded-For`-ийг баруунаас зүүн
  тийш итгэмжит hop-уудыг алгасан уншиж олно; header олон мөртэй ирвэл бүх мөрийг дарааллаар нь. `X-Real-IP`-г
  зөвхөн `X-Forwarded-For` огт ирээгүй үед уншина. Итгэмжит биш peer-ийн header-ийг урьдын адил үл тооно;
  IPv6-ийн rate-limit түлхүүр (/64) өөрчлөгдөөгүй.
- **Яагаад:** итгэмжит peer-ээс ирсэн `X-Real-IP` `X-Forwarded-For`-ийн алхалтаас өмнө итгэгддэг байсан тул
  тэр header-ийг дарж бичдэггүй proxy-ийн ард дуудагч хаягаа өөрөө сонгож болох байв — үр дүн нь бүх rate
  limiter, аудит, консолын хаягийн жагсаалтад ордог. Мөн `X-Forwarded-For`-ийн зөвхөн эхний мөр уншигддаг байв.
- **Зан үйл өөрчлөгдсөн:** proxy хоёр header-ийг хоёуланг нь илгээдэг бол хаяг одоо `X-Forwarded-For`-оос
  гарна. nginx-ийн `$proxy_add_x_forwarded_for` тохиргоонд үр дүн ижил. `X-Real-IP`-д найдаж, `X-Forwarded-For`-т
  клиентийн бус утга дамжуулдаг proxy-тэй суулгац бол тохиргоогоо шалгана.
- **Хаана:** `backend/internal/platform/security/ratelimit.go`, [`../docs/OPERATIONS.md`](../docs/OPERATIONS.md).
- **Шалгалт:** `security_test.go` — `TestClientIPPrefersTheForwardedForWalkOverXRealIP` (header-ийн хослолууд,
  олон мөр, хэрэглэх боломжгүй утга, итгэмжит биш peer, IPv6), `TestClientIPUsesTrustedProxyBoundary` шинэчлэгдсэн.
- **Үлдсэн:** суулгацын nginx vhost (энэ repo-д биш) юу илгээдгийг шалгаагүй.
