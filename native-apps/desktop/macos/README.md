# Nexus Work — macOS клиент (NexusDesktop)

SwiftUI дээрх нимгэн бүрхүүл: native e-ID нэвтрэлт, дараа нь вэбийн Work (`/work`)
`WKWebView` дотор. **First-party** клиент — RP secret, API түлхүүр байхгүй; бүх дуудлага
платформын өөрийн нийтийн `/api/v1/auth/eid/*` route-уудаар, хөтөчтэй ижил замаар явна.

Бүрэн баримт (дэлгэц, гүүр, нэвтрэлт, тохиргоо, хатуужилт, тест):
[docs/native/MACOS.md](../../../docs/native/MACOS.md). Дөрвөн клиентийн нийтлэг зарчим:
[native клиентүүд](../../README.md). Хатуужилтын тэмдэглэл:
[SECURITY-HARDENING.md](SECURITY-HARDENING.md).

## Барих

```bash
./build.sh                       # xcodegen generate + xcodebuild, Debug, CODE_SIGNING_ALLOWED=NO
CONFIGURATION=Release ./build.sh
```

Шаардлага: Xcode 16+, macOS 14+, `brew install xcodegen`. `.xcodeproj` нь артефакт
(`.gitignore`) — `project.yml`-ийг засна.

## Локал сервертэй туршилт

Репогийн үндсээс backend (`make dev-backend`) ба frontend (`cd frontends/classic && npm run dev`, `:3000`)
хоёуланг асаагаад Debug build-ийг `API_BASE_URL=http://nexus.localhost:3000`-аар тийш заана
(`localhost` биш: байгууллагыг хостоор таньдаг). Тавиагүй бол клиент `https://nexus.gerege.net`
руу заана.
