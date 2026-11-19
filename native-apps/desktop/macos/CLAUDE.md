# NexusDesktop (macOS) — CLAUDE.md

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
- XcodeGen (`project.yml`)

## Урсгалууд

Апп нь **нимгэн бүрхүүл** (`docs/SHELL_CONTRACT.md`): нэвтрэлт → ажлын муж
(webview). Дэлгэц бүр вэб дээр бичигдэнэ; native талд зөвхөн вэбийн чадахгүй
зүйл үлдэнэ (e-ID нэвтрэлт, Keychain, биометр, menu bar).
**Шинэ native хуудас бүү нэм** — вэб дээр хий, гүүрт чадвар хэрэгтэй бол
`window.GeregeShell` method нэм.

### Нэвтрэлт (LoginView) — цөмийн `/api/v1/auth/eid/*`
UI нь вэбийн e-ID widget-ийн (`frontends/classic/public/eid-login.js`) native хуулбар:
`Features/Login/EIDLoginWidget.swift` (товч + sheet). Widget-ийн харагдац, урсгалыг
өөрчилбөл энэ файлыг ч дагуулж засна.
- **QR**: `POST start` → `{session_id, device_link_url, qr_refresh, flow_token, verification_code}`.
  QR-д `device_link_url`-ийг зурна; `qr_refresh` үед `POST qr` секунд тутам (вэбтэй ижил).
- **РД push**: `POST start-id {national_id}`.
- **Poll**: `POST poll {session_id, flow_token}` → COMPLETE үед `identity` (монгол нэр)
  + `Set-Cookie: session_token` → `WorkAreaSession` webview руу суулгана.
- Үр дүн → `StoredIdentity` Keychain-д, restore үед Touch ID gate.

## Тохиргоо (`Core/Network/AppConfig.swift`)

| Утга | Эх сурвалж (дараалал) | Default |
|---|---|---|
| Сервер URL | env `API_BASE_URL` (апп дотор тохиргоо байхгүй) | DEBUG ба Release НЭГ ижил: `https://nexus.gerege.net` (брэнд: Info.plist `BrandHost`). DEBUG нь өмнө `localhost:3000` байсныг болиулсан — локал сервергүй хүн «Could not connect» дээр гацдаг байв. |

Secret, RP UUID, RP name — **байхгүй** (first-party).

## Бүтэц

```
App/            GeregeApp (MenuBarExtra), AppState (identity + дэлгэц), ContentView
Core/Network/   AppConfig, Endpoints (e-ID нэвтрэлт), APIClient (actor, poll), WorkAreaSession
Core/Keychain/  KeychainManager (.identity key)
Infrastructure/ Security (Pinning/Integrity), System (login item)
Presentation/   Localization (L10nCatalog auto-gen + LocalizationService)
Features/       Login, Main (shell: толгой + ажлын муж), Platform (webview + гүүр), Settings (таб мөрнөөс / ⌘,), MenuBar
Design/         Colors, Typography, Styles
```

2026-10-15: native самбар, ID, лог, байгууллага, хүүхэд, гарын үсэг, Токенууд/Токен
уншигч, нуусан Home/Verify/Devices/Security хуудсууд хасагдсан — ажлын мужид байна.

## Build & Run

```bash
cd native-apps/desktop/macos
./build.sh                      # CI яг үүнийг дуудна (xcodegen + xcodebuild)
CONFIGURATION=Release ./build.sh
open NexusDesktop.xcodeproj    # ⌘R (build.sh үүсгэсний дараа)
```

`.xcodeproj` нь репод БАЙХГҮЙ (`.gitignore`): `project.yml` нь эх сурвалж,
төслийг `build.sh` бүр удаа `xcodegen`-ээр дахин үүсгэнэ.

⚠ `-scheme NexusDesktop` (`-target` биш) — local `GeregeShellKit` SPM resolve-д шаардлагатай.

Локал туршилт: `backend` (`make dev-backend`, эсвэл `cd backend && ENVIRONMENT=development go run ./cmd/api`) + `frontend`
(`cd frontends/classic && npm run dev`, :3000) хоёуланг нь асаана, дараа нь клиентийг
`API_BASE_URL=http://nexus.localhost:3000`-аар тийш заа
(`localhost` биш: байгууллагыг хостоор таньдаг тул ажлын муж 401 өгнө).
Анхдагчаар клиент прод шугам руугаа заадаг тул энэ алхмыг ЗААВАЛ хийнэ.

## Security

- Клиентэд secret байхгүй — нийтийн route-ууд rate limit-ээр хамгаалагдсан
  (web талд). Identity verify нь web сервер дээр (H3 ACSP_V2 шалгалт).
- SEC-1 SPKI pinning: DEBUG-д bypass; Release-д анхдагчаар **асаалттай**
  (`UserDefaults["security.tlsPinning"] = false` унтраана).
- SEC-2/3 SecurityGuard (anti-debug/tamper) — Release-д л идэвхтэй.

## Дүрэм

- `async/await` — callback хориотой; `@MainActor` UI update бүрт
- Error: Монгол мессежтэй `LocalizedError`
- Commit: conventional commits, English
- `L10nCatalog.swift` auto-generated — гараар бүү зас (`scripts/gen_l10n.py`)
