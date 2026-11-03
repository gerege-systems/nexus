# NexusGeregeDesktop (macOS) — CLAUDE.md

## Тойм

macOS desktop клиент (SwiftUI) — **first-party**. iOS клиент шиг энд RP
secret/бүртгэл огт байхгүй: бүх дуудлага өөрийн хостын нийтийн `/api/*`
route-уудаар (хөтөчтэй яг ижил зам) дамжина. RP-ийн secret-ийг зөвхөн
сервер тал барина.

Хаяг нь платформын нийтийн гарал `https://nexus.gerege.net` (хөтөч, iOS-тэй ижил).
Апп нь төхөөрөмжийн шугам биш (2026-11-03): «Nexus Work» (`/work`) — вэбийн бүрэн апп.
UA тэмдэгт нэмэхгүй; вэб гүүрийн `formFactor: "desktop"`-оор таньдаг.

## Tech Stack

- Swift 5.10, Xcode 16+, macOS 14+
- SwiftUI, CoreImage (QR), Security (Keychain)
- GeregeTokenKit (`../gerege-token-kit`, local SPM) — USB FEITIAN token (локал PKCS#11/APDU)
- Sparkle 2 (auto-update), XcodeGen (`project.yml`)

## Урсгалууд

Апп нь **нимгэн бүрхүүл** (`docs/SHELL_CONTRACT.md`): нэвтрэлт → ажлын муж
(webview). Дэлгэц бүр вэб дээр бичигдэнэ; native талд зөвхөн вэбийн чадахгүй
зүйл үлдэнэ (eID нэвтрэлт, Keychain, USB токен, биометр, menu bar).
**Шинэ native хуудас бүү нэм** — вэб дээр хий, гүүрт чадвар хэрэгтэй бол
`window.GeregeShell` method нэм.

### Нэвтрэлт (LoginView) — цөмийн `/api/v1/auth/eid/*`
- **QR**: `POST start` → `{session_id, device_link_url, qr_refresh, flow_token, verification_code}`.
  QR-д `device_link_url`-ийг зурна; `qr_refresh` үед `POST qr` секунд тутам (вэбтэй ижил).
- **РД push**: `POST start-id {national_id}`.
- **Poll**: `POST poll {session_id, flow_token}` → COMPLETE үед `identity` (монгол нэр)
  + `Set-Cookie: session_token` → `WorkAreaSession` webview руу суулгана.
- Үр дүн → `StoredIdentity` Keychain-д, restore үед Touch ID gate.

## Тохиргоо (`Core/Network/AppConfig.swift`)

| Утга | Эх сурвалж (дараалал) | Default |
|---|---|---|
| Сервер URL | `UserDefaults["API_BASE_URL_OVERRIDE"]` (Settings) → env `API_BASE_URL` | DEBUG ба Release НЭГ ижил: `https://nexus.gerege.net` (брэнд: Info.plist `BrandHost`). DEBUG нь өмнө `localhost:3000` байсныг болиулсан — локал сервергүй хүн «Could not connect» дээр гацдаг байв. |

Secret, RP UUID, RP name — **байхгүй** (first-party).

## Бүтэц

```
App/            GeregeApp (Sparkle, MenuBarExtra), AppState (identity + дэлгэц), ContentView
Core/Network/   AppConfig, Endpoints (eID нэвтрэлт), APIClient (actor, poll), WorkAreaSession
Core/Keychain/  KeychainManager (.identity key)
Core/Token/     TokenManager (USB токен залгаас)
Infrastructure/ Security (Pinning/Integrity), System (login item)
Presentation/   Localization (L10nCatalog auto-gen + LocalizationService)
Features/       Login, Main (shell: толгой + ажлын муж), Platform (webview + гүүр), Settings, MenuBar
Design/         Colors, Typography, Styles
```

2026-10-15: native самбар, ID, лог, байгууллага, хүүхэд, гарын үсэг, Токенууд/Токен
уншигч, нуусан Home/Verify/Devices/Security хуудсууд хасагдсан — ажлын мужид байна.

## Build & Run

```bash
cd native-apps/desktop/macos
./build.sh                      # CI яг үүнийг дуудна (xcodegen + xcodebuild)
CONFIGURATION=Release ./build.sh
open NexusGeregeDesktop.xcodeproj    # ⌘R (build.sh үүсгэсний дараа)
```

`.xcodeproj` нь репод БАЙХГҮЙ (`.gitignore`): `project.yml` нь эх сурвалж,
төслийг `build.sh` бүр удаа `xcodegen`-ээр дахин үүсгэнэ.

⚠ `-scheme NexusGeregeDesktop` (`-target` биш) — local `GeregeTokenKit` SPM resolve-д шаардлагатай.

Локал туршилт: `backend` (`cd backend && go run ./cmd/api`) + `frontend`
(`cd frontend && npm run dev`, :3000) хоёуланг нь асаана, дараа нь клиентийг
Settings → Сервер эсвэл `API_BASE_URL=http://localhost:3000`-аар тийш заа.
Анхдагчаар клиент прод шугам руугаа заадаг тул энэ алхмыг ЗААВАЛ хийнэ.

## Security

- Клиентэд secret байхгүй — нийтийн route-ууд rate limit-ээр хамгаалагдсан
  (web талд). Identity verify нь web сервер дээр (H3 ACSP_V2 шалгалт).
- SEC-1 SPKI pinning: DEBUG-д bypass; Release-д **opt-in** —
  `UserDefaults["security.tlsPinning"] = true` (хуучин LE pin-үүд шинэ хостын
  CA-тай таарахгүй байж болзошгүй тул default OFF, system trust хэвээр).
- SEC-2/3 SecurityGuard (anti-debug/tamper) — Release-д л идэвхтэй.

## Дүрэм

- `async/await` — callback хориотой; `@MainActor` UI update бүрт
- Error: Монгол мессежтэй `LocalizedError`
- Commit: conventional commits, English
- `L10nCatalog.swift` auto-generated — гараар бүү зас (`scripts/gen_l10n.py`)
