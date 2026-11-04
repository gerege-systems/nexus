### Changed — Gerege API Gateway: байгууллага зөвхөн регистрээр, SMTP хасагдсан (2026-11-04)

- **Байгууллага зөвхөн регистрийн дугаараар нээгдэнэ:** консолын «Шинэ байгууллага»
  (`POST /api/platform/v1/tenants`, `/tenants/bulk`) зөвхөн `registration_number` авна; нэр,
  хуулийн нэр, slug (= регистр) `api.gerege.mn/core/partner/organization/find`-аас ирнэ. Нэр,
  хуулийн нэр, slug-ийг гараар бөглөх талбар ба «бүртгэл холбогдоогүй бол гараар» зам устсан.
  Бүртгэлд байхгүй бол `400`, gateway холбогдоогүй бол `503`. Нэр гараар авдаг, хэн ч
  дууддаггүй `tenants.Bootstrap` устсан. Хүн өөрөө бүртгэх (eID төлөөлөл) урсгалд slug хоосон
  ирвэл регистр болно.
- **SMTP хасагдсан:** товлосон тайлан, мэдэгдлийн мэйл, и-мэйл солих код
  `api.gerege.mn/email/send`-ээр (`sender_id`, `to`, `subject`, `body`). `REPORT_SMTP_URL`,
  `REPORT_MAIL_FROM`, `REPORT_SMTP_STARTTLS`, консолын `reports.smtp_url` устсан.
- **Нэг түлхүүр:** консолын `gerege.api_key` (`GEREGE_API_KEY`, `X-API-Key`) ба
  `gerege.email_sender_id` (`GEREGE_EMAIL_SENDER_ID`). Хуучин `core.api_token`
  (`GEREGE_CORE_TOKEN`, `GEREGE_CORE_URL`) устсан — **deploy-ын дараа консолд шинэ түлхүүрийг
  оруулна.** Хаяг `GEREGE_API_URL` (анхдагч `https://api.gerege.mn`).
- **Үлдсэн:** хавсралттай тайлан gateway-ийн хавсралтын бүтэц тодорхой болтол илгээгдэхгүй;
  `api.gerege.mn`-ийн nginx `Connection: upgrade` дамжуулдаг тул нийтийн хаяг одоогоор бүх
  хүсэлтэд `400` өгдөг (дотоод хаягаар шалгасан).
