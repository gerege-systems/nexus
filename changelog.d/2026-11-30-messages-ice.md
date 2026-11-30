### Added — Мессенжер P2P-ийн 0-р шат: өөрсдийн TURN, сүлжээний хэмжилт (2026-11-30)

- **Юу:** `GET /api/v1/messages/ice` бүс бүрийн coturn-ийн STUN/TURN (UDP, TCP, TLS 443) хаягийг 10 минутын
  HMAC credential-тэй өгнө (`MESSAGES_ICE_REGIONS`, `MESSAGES_TURN_SECRET`). Мессенжер өдөрт нэг удаа бүс бүрт
  ICE цуглуулж, хамгийн сайн candidate, RTT, NAT-ийн төрлийг `POST /messages/ice/report`-оор илгээнэ;
  Prometheus-д `messages_ice_probes_total`, `messages_ice_probe_rtt_seconds`, `messages_ice_nat_total`.
- **Яагаад:** файлыг P2P-ээр дамжуулахаас өмнө хэдэн хувь нь шууд холбогдож, хэд нь TURN шаардахыг бодит
  хэрэглэгч дээр хэмжих ([MESSAGES_P2P.md](../docs/MESSAGES_P2P.md)).
- **Хаана:** `backend/internal/workspace/messages/ice.go`, `frontends/classic/src/features/messages/ice.ts`,
  `deploy/coturn/turnserver.conf`.
- **Шалгасан:** credential-ийн Python HMAC вектор, handler-ийн тест, frontend-ийн `bestOf`/`natOf` тест;
  coturn 4.6.3 дээр: зөв credential allocation үүсгэнэ, буруу secret ба хугацаа дууссаныг татгалзана.
- **Үлдсэн:** coturn-ийг бүсүүдэд суулгах (дэд бүтцийн repo), 1-р шат — дохиолол.
