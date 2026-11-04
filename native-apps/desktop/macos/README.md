# e-ID Mongolia macOS Desktop

macOS (SwiftUI) desktop app — **first-party** клиент. iOS app-тай ижил зарчмаар
клиентэд ямар ч RP secret/бүртгэл байхгүй: browser-тэй яг ижил, өөрийн web
backend-ийн нийтийн `/api/*` route-уудыг дууддаг (RP-API-ийн secret зөвхөн web
серверийн орчинд байдаг).

## Урсгал

| Үйлдэл | Web route |
|---|---|
| QR нэвтрэлт | `POST /api/v1/auth/eid/start` → QR = `device_link_url`, `qr_refresh` үед `POST /api/v1/auth/eid/qr` |
| РД push нэвтрэлт | `POST /api/v1/auth/eid/start-id {national_id}` |
| Poll | `POST /api/v1/auth/eid/poll {session_id, flow_token}` → `identity` + `session_token` cookie |

## Build

```bash
xcodegen generate
xcodebuild -project NexusDesktop.xcodeproj -scheme NexusDesktop \
           -configuration Debug -destination 'platform=macOS,arch=arm64' build
```

Шаардлага: Xcode 16+, macOS 14+, `brew install xcodegen`.

## Локал туршилт

```bash
cd ../../server && SMARTID_RP_API_SECRET= go run ./cmd/smartid   # Go API :8080
cd ../../web && npm run dev                                      # web :3000
```

Default сервер DEBUG, Release хоёуланд `https://nexus.gerege.net`. Локал руу
Settings → Сервер эсвэл env `API_BASE_URL=http://nexus.localhost:3000`.

Дэлгэрэнгүй: [CLAUDE.md](CLAUDE.md), нууцлалын хатуужилт: [SECURITY-HARDENING.md](SECURITY-HARDENING.md).
