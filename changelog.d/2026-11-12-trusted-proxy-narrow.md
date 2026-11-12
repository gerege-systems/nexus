### Security — `TRUSTED_PROXY_CIDRS`-д proxy-ийн ганц хаяг; өргөн мужид эхлэхдээ WARN (2026-11-12)

- **Юу:** баримт ба `.env.example` `TRUSTED_PROXY_CIDRS`-д бүхэл Docker мужийн (`172.16.0.0/12`) оронд
  reverse proxy-ийн өөрийн ганц хаягийг (хост дээрх nginx бол compose сүлжээний gateway) зөвлөнө.
  `TRUST_PROXY_HEADERS=true` үед жагсаалтад IPv4 `/24`-өөс, IPv6 `/64`-өөс өргөн муж (loopback-аас бусад)
  байвал API эхлэхдээ нэг удаа WARN бичнэ (`security.ReportTrustedProxies`, `server/run.go`). Эхлэхийг
  хориглохгүй.
- **Яагаад:** багц аппын контейнерүүд API-тай нэг Docker сүлжээнд ажилладаг (`PACKAGE_NETWORK` — API тэднийг
  нэрээр нь proxy хийдэг). Сүлжээ бүхэлдээ итгэмжит бол аль ч багц forwarding header-ээр rate limiter, аудит,
  консолын хаягийн жагсаалтад харагдах клиентийн хаягийг өөрөө сонгож чадна.
- **Зан үйл өөрчлөгдсөн:** `172.16.0.0/12` мэт утгатай суулгацын лог-д эхлэх бүрд нэг WARN мөр гарна; өөр
  өөрчлөлтгүй. Багц апп-д өөрчлөлт алга.
- **Хаана:** `backend/internal/platform/security/ratelimit.go`, `backend/internal/server/run.go`,
  [`../docs/OPERATIONS.md`](../docs/OPERATIONS.md), `.env.example`.
- **Шалгалт:** `trusted_proxies_test.go` — өргөн IPv4/IPv6 муж WARN; ганц хаяг, `/24`, `/64`, loopback-ийн
  анхдагч, header-т итгэдэггүй үед WARN-гүй.
- **Үлдсэн:** (1) суулгацын бодит `.env`-ийн утгыг (энэ repo-д биш) proxy-ийн хаяг руу нарийсгах — operator-ийн
  алхам. (2) Багцуудыг API-ийн итгэмжит замаас тусдаа сүлжээнд гаргах нь compose-ийн бүтцийн өөрчлөлт (API нь
  багцын сүлжээ ба proxy/DB-ийн сүлжээ хоёрт) — `packagerunner` дотор хийх боломжгүй, хийгдээгүй.
