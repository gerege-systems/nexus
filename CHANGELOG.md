# Өөрчлөлтийн түүх

Gerege Nexus-ийн хувилбар бүрийн өөрчлөлт. Формат: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
хувилбар: [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Гаргаагүй бичлэг
[`changelog.d/`](changelog.d/README.md)-д файл тус бүрээр бичигдэж, release-ийн өмнө нэгтгэгдэнэ.

## [Unreleased]

## [1.112.0] - 2026-11-04

### Added — AI-д өгөх өгөгдлийн горим (`ai.data_policy`) (2026-11-04)

- **Дөрвөн горим, консолоос:** `off` — юу ч гарахгүй; `blind` (анхдагч) — зөвхөн асуулт, заавар,
  хэрэгслийн тайлбар; `public` — дээр нь консолын нийтийн мэдлэг; `local` — бүгд, гэхдээ зөвхөн
  өөрийн сервер дээрх загвар руу (`AI_LOCAL_BASE`). Үйлчилгээ үзүүлэгч (`ai.provider`) тусдаа
  сонголт хэвээр.
- **Нэг хаалга:** copilot, дуу, DWH-ийн асуулт бүгд `llm.Guard`-аар дамжина; горимыг хүсэлт бүрд уншина.
- **`blind`/`public`:** хэрэгслийн олсон зүйл загварт биш хүнд шууд харагдана; ярианы түүхээс зөвхөн
  хүний асуултууд явна; РД, имэйл, 8+ оронтой тоо орлуулагчаар гарч хариунд буцаж тавигдана;
  орчуулга, дуу унтарна.
- **Консол:** горимыг сулруулахад шалтгаан заавал; өөрчлөлт бүр audit-д.
- **Шалгасан:** горим бүрийн хүснэгт тест, canary тест (байгууллагын бичлэг, өмнөх хариу, РД загварт
  хүрэхгүй), backend unit тест бүгд, консолын frontend 148 тест.

## [1.111.0] - 2026-11-04

### Changed — Native аппууд: вэбийн e-ID нэвтрэх widget дөрвөн апп дээр (2026-11-04)

- **Нэг харагдац:** macOS, iOS, Android, Windows дөрвүүлээ вэбийн `eid-login.js`-ийн
  widget-ийг native-аар зурна — «e-ID | Нэвтрэх →» товч, dialog дотор QR + баталгаажуулах
  код (цифр бүр хайрцагт) + хугацааны мөр + алхмууд, хугацаа дуусвал «Шинэ QR», регистрийн
  дугаараар нэвтрэх, амжилт. Тоолуур серверийн `expires_at`-аар явна.
- **Утас ба таблет:** утас session-ийг e-ID Mongolia апп руу шууд шилжүүлнэ, апп байхгүй бол
  регистрийн дугаар; iPad ба Android таблет (≥ 600dp) ширээ шиг QR авна (Android: zxing core).
  Апп урд гарч ирэхэд poll-оо сэргээнэ — iOS callback холбоосын төлөв устсан.
- **«Dev нэвтрэх»:** Debug build-ийн тусдаа товч биш — start-ийн хариу `mock: true` бол
  widget-ийн доод хэсэгт гарна (прод хэзээ ч биш).
- **Windows:** нэвтрэх дэлгэц macOS шиг (мэндчилгээ + брэнд самбар); USB токен widget-ийн
  гурав дахь зам болж үлдсэн. Мөрүүд `{services:Loc Key=…}`-ээр — resw түлхүүр `.Text`
  дагаваргүй тул `x:Uid` хэзээ ч орчуулдаггүй байв. QR руу шилжихэд хоёр session эхэлдэг
  race засагдсан.
- **Хаана:** `native-apps/desktop/macos/Features/Login/EIDLoginWidget.swift` (macOS + iOS),
  `native-apps/mobile/android/…/ui/EidLoginWidget.kt`, Windows `LoginPage.xaml`,
  `LoginViewModel.cs`; [IOS](docs/native/IOS.md), [ANDROID](docs/native/ANDROID.md),
  [WINDOWS](docs/native/WINDOWS.md).
- **Шалгасан:** macOS (prod-оос жинхэнэ QR), iOS simulator, Android утас ба таблетын emulator;
  macOS/iOS build, Android `compileDebugKotlin testDebugUnitTest`. Windows — CI.
- **Үлдсэн:** жинхэнэ утсан дээр app-to-app бүтэн урсгал (e-ID апп руу шилжиж буцах) туршаагүй.

## [1.110.0] - 2026-11-04

### Fixed — Native аппууд: Face ID, дахин түгжих, гарах хамгаалалт (2026-11-04)

- **Face ID нэг дарахад нээгдэнэ (iOS, macOS):** нүүр танигдахгүй бол төхөөрөмжийн нууц кодоор
  орно; давхар асуулт бие биенээ цуцлахаа больсон; апп урд гарч ирэх мөчид систем цуцалбал дахин
  асууна; арын фоноос буцахад дахин асууна.
- **Түгжээ тойрох цоорхой хаагдсан:** Face ID/Touch ID lockout болоход түгжээ баталгаажуулалтгүй
  нээгддэг байсан (iOS, macOS, Android). Одоо зөвхөн огт түгжээгүй төхөөрөмж л асуултгүй нээгдэнэ.
  Touch ID-гүй Mac апп нээх бүрд Mac-ийн нууц үг асууна (тохиргооноос унтраана).
- **Android:** арын фоноос буцахад дахин түгжинэ (баримт скан, файл хадгалалтын дараа биш);
  `FLAG_SECURE`; backup-аас нэвтрэлтийн cookie гарахаа больсон; WebView файл/контент хандалт хаалттай.
- **Гарах:** дөрвөн апп сервер дээрх session-ийг `POST /api/v1/auth/logout`-оор (Bearer) дуусгана.
- **Гарах үеийн URL хяналт:** зөвхөн өөрийн серверийн `/login`-д хариу үйлдэл хийнэ — 404-ийн
  «Нүүр» холбоос хэрэглэгчийг гаргахаа больсон.
- **iOS:** түгжээний ард VoiceOver уншихгүй; апп солих зурган дээр Work харагдахгүй; түгжээтэй үед
  скан/файл хадгалах цонх нээгдэхгүй; өөр session-ий callback үл тоогдоно.
- **macOS:** QR таб руу шилжихэд нуугдмал нэвтрэлт үргэлжлэхээ больсон; Release зөвхөн https;
  ажиллагаагүй Sparkle шинэчлэгч устсан.
- **Windows:** Release-д DevTools унтарсан; log-д регистрийн дугаар бичихээ больсон.
- **Шалгасан:** macOS Debug/Release, iOS build; GeregeShellKit (24); Android `test assembleDebug
  compileReleaseKotlin` (21); Bearer logout production дээр 200. Windows — CI.

## [1.109.0] - 2026-11-03

### Changed — Native аппууд: нэг нэвтрэх дэлгэц, зөвхөн Work, хэрэггүй код устсан (2026-11-03)

- **iOS нэвтрэлт:** десктопынхтой ижил — бараан брэнд самбар, «Nexus-д тавтай морил». eID
  зөвшөөрлийг тусдаа «Баталгаажуулах» дэлгэцгүйгээр нэвтрэх дэлгэц дээрээ хүлээнэ. Face ID
  түгжээ мөн navy самбартай.
- **Android апп «Nexus»:** iOS-тэй ижил — `/work` бүтэн дэлгэцээр, доод табгүй, `GeregeShell/mobile`
  илгээхээ больсон; `/` эсвэл `/login` руу орвол native нэвтрэлт рүү буцна; Debug-д «Dev нэвтрэх»;
  3D Nexus дүрс; зөвхөн монгол, англи.
- **Хэрэггүй дэлгэц устсан:** iOS/Android-ийн тохиргоо, хадгалсан, QR скан; macOS-ийн тохиргооны
  sheet ба «Шинэчлэлтийн түүх»; Windows-ийн хуучин 10 хуудас. `shell.openPane`, `saved.*`-ийг ямар
  ч клиент зарлахгүй; серверийн route дүрэм (хэзээ ч өгөгдөөгүй) хасагдсан.
- **Ашиглагдахгүй код** дөрвөн аппаас устсан (~8 600 мөр), `gerege-token-kit` хамт. macOS
  `gerege-nexus://` бүртгэхээ больсон, токены entitlement хасагдсан. Windows-ийн хэл/өнгөний
  тохиргоо хуудасгүй болсон (хадгалсан хэл хэвээр, өнгө системийг дагана).
- **TLS pinning** macOS, iOS, Android дээр анхдагчаар асаалттай боллоо (Windows-тэй ижил): натив
  HTTP хүсэлт ISRG-ийн үндсээр pin хийгдэнэ, `security.tlsPinning = false` унтраана. nexus.gerege.net-ийн
  гинжтэй тулгаж, production руу бодит delegate-ээр шалгасан.
- **Нэр:** `NexusGeregeDesktop` → `NexusDesktop`, `NexusGeregeMobile` → `NexusMobile` (bundle ID,
  Windows-ийн өгөгдлийн хавтас хэвээр).
- **Шалгасан:** macOS, iOS build; GeregeShellKit (24); Android `test assembleDebug` (20);
  `check-shell-contract`, `check-native-tests`. Windows-ийг CI л шалгана.

## [1.108.0] - 2026-11-03

### Changed — Mobile шугам хасагдсан: утасны апп нь Work; iOS апп «Nexus» (2026-11-03)

- **Mobile шугам:** `GeregeShell/mobile`, `mobile.` host, `/edge/mobile` ба түүний дэлгэц хасагдсан —
  desktop шугам шиг. Үлдсэн шугам нь зөвхөн `kiosk`. Аппын дотор (гүүр байгаа, `formFactor` нь
  `kiosk` биш) хуудас бүр Work-ийн хүрээнд зурагдана, самбар руу буцах товч гарахгүй.
- **iOS апп «Nexus»:** `/work` бүтэн дэлгэцээр, доод таб хасагдсан; хадгалсан, тохиргоо, QR
  сканнер нь гүүрээр (`shell.openPane` — `scan` нэмэгдсэн). Ажлын муж `/` эсвэл `/login` руу орвол
  аппын нэвтрэлт рүү буцна. Debug-д «Dev нэвтрэх». 3D Nexus дүрс.
- **Анхаар:** Android апп хараахан шинэчлэгдээгүй — `GeregeShell/mobile` тэмдэгт илгээсээр, вэб
  түүнийг танихаа больсон тул Work-ийн хүрээгээр харагдана, native таб нь хуучин дэлгэцгүй үлдэнэ.
- **Шалгасан:** vitest (529), `check-shell-contract`, GeregeShellKit, iOS `./build.sh`.

## [1.107.0] - 2026-11-03

### Added — «Work»-ийн бүх дэлгэц: ур чадвар, хуваарь, хуудас, суваг, API түлхүүр (2026-11-03)

- **Юу:** Dashboard v3 загварын үлдсэн дэлгэцүүд `/work` дор: Ур чадвар
  (`/work/skills` — Nexus-ийн 5 бэлэн + өөрийн, асаах/унтраах), Хуваарьт ажил
  (`/work/scheduled` — нэг удаа/өдөр бүр/ажлын өдөр/7 хоног/сар, «Одоо ажиллуулах»),
  Миний хуудсууд (`/work/pages`, `/work/pages/<id>`, холбоосоор хуваалцах `/p/<token>`),
  Мессеж суваг (`/work/channels` — Telegram холбох код), API түлхүүр (`/work/api-keys` —
  нэг л удаа харагдана, hash-аар хадгална), Хэрэглээ (`/work/usage`). Хажуу цэс эдгээрийг
  агуулна; «Тохиргоо» цонх (хэл, өнгөний горим); «Тусламж» docs.nexus.gerege.net руу.
  Даалгаврын талбарт «/» бичихэд ур чадвар сонгогдоно; хариу бүрийг «Хуудас болгох».
  Хуваарьт ажил ирэхэд эхний хариуг өөрөө авна.
- **Backend:** migration 00182 (`person_skills`, `person_schedules`, `person_pages`,
  `person_channels`, `person_api_keys` — бүгд `user_id`-аар RLS), 00181-д
  `person_tasks.origin`. `/api/v1/me/{skills,schedules,pages,channels,api-keys}`,
  нийтийн `GET /api/v1/pages/{token}`, `POST /api/v1/channels/telegram/webhook`
  (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `PUBLIC_ORIGIN`). Хуваарь минут
  тутам шалгагдана (`StartSchedules`, `FOR UPDATE SKIP LOCKED`).
- **Хийгдээгүй:** Pro багц/төлбөр, API түлхүүрээр нэвтрэх (одоогоор зөвхөн үүсгэж,
  цуцална), Telegram руу хариу/мэдэгдэл буцаах.
- **Шалгасан:** `tests/work-tools.test.tsx`, `tests/work-home.test.tsx`, бүтэн vitest
  (орчноос хамаарах 3-аас бусад нь), `tsc`, eslint, prettier; Go-г gofmt-оор.
  `go test ./...`-ийг Go 1.26-тай орчинд ажиллуулах.

### Added — «Work»-ийн ажлууд хадгалагдана (2026-11-03)

- **Юу:** `/work` дээр өгсөн даалгавар бүр ажил болж хадгалагдана: эхний алхам
  ажлыг үүсгэж, хаяг нь `/work/t/<id>` болно; туслахын хариу, ашигласан хэрэгслүүд,
  дараагийн заавар бүгд дагаж хадгалагдана. Хуудсыг шинэчилсэн ч, өөр төхөөрөмжөөс
  ч ажил нээгдэнэ. Хариулагдаагүй ажлыг (хариу дунд нь шинэчилсэн) «Дахин асуух»-аар
  асууна. Work-ийн хажуу цэс «Бэхэлсэн» ба «Ажлууд» жагсаалттай — төлөвийн цэгтэй,
  бэхлэх/авах, устгах товчтой.
- **Backend:** `registry.person_tasks`, `registry.person_task_turns` (migration 00181) —
  хүнийх, `user_id`-аар RLS-тэй, person_received шиг. `GET/POST /api/v1/me/tasks`,
  `GET/PATCH/DELETE /api/v1/me/tasks/{id}`, `POST /api/v1/me/tasks/{id}/turns`
  (`internal/workspace/person/work.go`). Загварын (model) хариу ажлыг `done`, алдаатай
  хариу `failed` болгоно.
- **Frontend:** `src/features/work/api.ts`, `work-page.tsx`, `app/(work)/work/t/[id]`,
  `src/shell/work-tasks.tsx`.
- **Шалгасан:** `tests/work-home.test.tsx`, `tests/work-shell.test.tsx`, бүтэн vitest,
  `tsc`, eslint, prettier; Go-г gofmt-оор. `go test ./...` (ялангуяа
  `internal/workspace/person`, `db/migrations`)-ийг Go 1.26-тай орчинд ажиллуулах.

### Changed — «Ур чадвар» нь AI туслахын Skills сан боллоо (2026-11-03)

- **Юу:** `/work/skills` нь Зах (Market), Суурилсан (Built-in), Суулгасан (Installed) гэсэн гурван хэсэгтэй.
  Зах нь ангиллаар (контент, дизайн, өгөгдөл, судалгаа, бүтээмж, маркетинг) 14 ур чадвар санал болгоно
  (ux-designer, content-research-writer, mongolian-editor, translation, copywriting, seo, sql-analyst,
  data-analyst, academic-researcher, grill-me, contract-reviewer, meeting-notes, email-writer,
  presentation-builder). «+» дарахад суулгана, карт бүр хэдэн хүн суулгасныг харуулна. Суурилсан нь Nexus-ийн
  таван ажил (хүсэлт ангилах, сарын тайлан, гишүүн урих, аюулгүй байдлын шалгалт, өглөөний тойм). Хүн өөрийн ур
  чадварыг нэр, «хэзээ хэрэглэх», заавартайгаар үүсгэнэ.
- **Туслах хэрхэн ашиглах:** асаалттай ур чадваруудын нэр, тайлбар системийн зааварт орно; даалгаварт тохирохыг
  туслах `use_skill` хэрэгслээр дуудаж зааврыг нь уншина (`internal/workspace/ai/skills.go`). «/»-ээр нэрлэж ч болно.
- **Хаана:** `internal/workspace/person/{skills.go,skill_catalog.go}`, migration 00183 (`person_skills.description`),
  `POST /api/v1/me/skills/{id}` (суулгах), `frontend/src/features/work/skills.tsx`.
- **Шалгасан:** `person/skills_db_test.go`, `ai/skills_test.go`, `tests/work-tools.test.tsx`, локал дээр суулгалт.

### Changed — Work-ийн дэлгэцүүд, ширээний апп = Work, хоёр хэл (2026-11-03)

- **Work-ийн хажуу цэс ба дэлгэцүүд:** «+ Шинэ ажил», Өргөтгөл (Ур чадвар, Холболт),
  Хуваарьт ажил, Ирсэн хүсэлт (жагсаалт ба дэлгэрэнгүй, «Агентад даатгах»), Миний хуудсууд
  (картууд, «Засуулах»), Мессеж суваг, Үр дүн (файлууд — хүснэгт CSV-ээр, бусад Markdown-аар
  татагдана). Доор нь «Ажлууд / Сувгууд» таб: Төслүүд (migration 00185, `person_projects`,
  ажил төсөлд хадгалагдана), «Ажил ба чат» хураагддаг, шүүлтүүр нь бүлэглэх · эрэмбэлэх ·
  төлөв · сүүлийн үйлдэл. Хэрэглэгчийн цэс хажуу цэсний доор (байгууллага солих, eID,
  тохируулга, тохиргоо ⌘,, хэрэглээ, гарын авлага, API түлхүүр, гарах). Хажуу цэсний ирмэгийг
  чирж өргөнийг тохируулна. Самбар руу буцах товч баруун доод буланд.
- **Ажлын хуудас хуваагдана:** туслахын хариуг «Самбарт нээх» — баруун талын самбарт гарчиг,
  «Хуваалцах» (хуудас болгож холбоос хуулна), томруулах, хаах; хоорондох ирмэг чирэгдэнэ.
- **Desktop шугам хасагдсан:** `GeregeShell/desktop`, `desktop.` host, `/edge/desktop` алга.
  Ширээний апп (macOS, Windows) нь «Nexus Work»: вэб гүүрийн `formFactor`-оор таньж бүх
  хуудсыг Work-ийн хүрээнд зурна, самбар руу буцахгүй, гарахад аппын нэвтрэлт рүү буцна
  (`auth.reLogin`). macOS: гарчгийн мөргүй цонх, 3D Nexus дүрс, `Nexus Work.app`, Debug-д
  «Dev нэвтрэх». `*.localhost` нь локал гэж тооцогдоно (GeregeShellKit, Windows).
- **Хоёр хэл:** интерфейс, API, native клиент, баримт бүгд зөвхөн монгол, англи. Араб, хятад,
  франц, орос, испани хэлний overlay, сонголт, баруунаас зүүн бичих горим хасагдсан.
- **Шалгасан:** vitest (531), backend `go test ./...`, GeregeShellKit (29), macOS/iOS/Android
  build, `check-shell-contract`. Windows энд compile хийгдээгүй.

### Added — «Холболт»: гадны үйлчилгээний MCP серверүүд AI туслахад (2026-11-03)

- **Юу:** `/work/connectors` нь Зах ба Суулгасан хэсэгтэй, ангиллаар (систем, харилцаа, дизайн, төсөл, мэдлэг,
  хөгжүүлэлт, төлбөр). Сан: Canva, Figma, Linear, Atlassian, Notion, Sentry, Vercel, Stripe, Intercom (OAuth),
  DeepWiki, Cloudflare Docs (нэвтрэлтгүй); Browser, Computer Use, macOS Apps нь ширээний аппаар (одоогоор зөвхөн
  жагсаалтад). Хүн өөрийн MCP хаягийг (заавал биш токентой) нэмж болно. Туслах асаалттай, холбогдсон холболтуудын
  хэрэгслийг харж, дуудна.
- **Нэвтрэлт:** MCP-ийн authorization-ийн дагуу — protected-resource ба authorization-server metadata, client-ийн
  динамик бүртгэл (RFC 7591), PKCE; буцах хуудас `/work/connectors/callback`. Токенууд
  `INTEGRATION_ENCRYPTION_KEY`-ээр шифрлэгдэж, хугацаа дуусахад сэргэнэ. **Энэ түлхүүргүй суулгацад OAuth холболт
  ажиллахгүй** — тохиргоонд нэмэх шаардлагатай.
- **Аюулгүй байдал:** хүний оруулсан хаяг руу зөвхөн интернэтээр холбогдоно — дотоод сүлжээг dial үед хориглодог
  хамгаалалт `internal/platform/netguard` руу шилжиж, webhook ба холболт хоёулаа түүгээр явна.
- **Хаана:** migration 00184 (`registry.person_connectors`), `internal/platform/mcpclient`,
  `internal/workspace/person/{connectors,connector_oauth,connector_catalog}.go`, `internal/workspace/ai/connectors.go`,
  `frontend/src/features/work/connectors.tsx`.
- **Шалгасан:** `person/connectors_db_test.go` (өөрийн хаяг; хуурамч сервертэй бүтэн OAuth урсгал),
  `mcpclient_test.go` (JSON ба event-stream), `ai/connectors_test.go`, `tests/work-connectors.test.tsx`, локал дээр
  DeepWiki холбогдсон.

### Changed — «Work» нь туслахтай ярих цорын ганц газар; хүн гэртээ туслахтай ярина (2026-11-03)

- **AI туслах цонх хасагдсан:** дээд мөрний товч ба хажуугаас нээгддэг цонх (`features/ai/ai-copilot.tsx`)
  устсан. Туслахтай `/work` («Nexus Work») дээр ярина. Ашиглагдахаа больсон `/ai/copilot`, `/ai/tts`,
  `/ai/translate` дуудлагууд frontend-ээс хасагдсан (backend-ийн зам хэвээр).
- **`ai.read` эрх:** `/ai/*` замууд энэ эрхийг шаарддаг ч эрх нь бүртгэгдээгүй байсан тул зөвхөн админ
  туслахтай ярьж чаддаг байв. Migration 00180 эрхийг бүртгэж, хувийн гэр бүрийн `user` үүрэгт олгоно.
  Шинэ гэр, шинэ байгууллага `*.read`-ийг үүсэхдээ авдаг тул энэ эрхийг өөрөө авна; одоо байгаа
  байгууллагын гишүүдэд олгоогүй.
- **Work:** туслах алдаа буцаавал тэмдэг нь «Хариулсан» биш «Амжилтгүй» гэж улаанаар гарна. Хэрэглэгчийн
  цэс хажуу цэсний доор, дээшээ нээгдэнэ (`UserMenu` `variant="foot"`).
- **Консол:** «eID холбох» цонх холбогдмогц хаагдана (өмнө нь «Амжилттай…» дээр зогсдог байсан).
- **Шалгасан:** `db/migrations/ai_at_home_test.go` (migration-гүй үед унана), `tests/work-home.test.tsx`,
  `tests/cp/profile-account.test.tsx`, бүтэн vitest, `tsc`, backend-ийн тест.

### Added — «Work»: туслахад ажил өгөх тусдаа самбар, macOS аппын шинэ бүрхүүл (2026-11-03)

- **Юу:** `/work` — хүний самбарын загвар биш, ӨӨРИЙН замтай, өөрийн бүрхүүлтэй тусдаа
  самбар. Мэндчилгээ, даалгаврын талбар (бичих эсвэл дуугаар), уншаагүй мэдэгдэл
  «Таныг хүлээж байна» мөрөөр, санал болгох ажлууд. Даалгавар өгмөгц хуудас тэр ажил
  болно: асуусан зүйл, туслахын хийсэн алхмууд, хариу, дараагийн заавар. Туслах нь
  `POST /ai/chat` — шинэ backend endpoint байхгүй.
- **Яагаад тусдаа:** «Work» нь өөр ажил хийдэг дэлгэц. Загварын сонголт (`dashboard`)
  болгох нь бүрхүүл, хуудас бүрт `design === …` салаа тарааж байсан; одоо тэд хөндөгдөхгүй
  — `DashboardDesign` нь `"classic" | "v2"` хэвээр.
- **Хаана:** `frontend/src/app/(work)/work/page.tsx`, `src/features/work/`, бүрхүүл
  `src/shell/work-shell.tsx` (`shell/layout.tsx` нь `/work` дээр түүнийг зурна).
  Хэрэглэгчийн цэсэнд «Nexus Work» мөр, Work-ийн хажуу цэсэнд «Хяналтын самбар».
- **macOS апп:** QwenWork / Claude-ийн ажлын апп шиг бүрхүүл — нэвтрэх цонх хоёр
  хэсэгтэй (зүүн: мэндчилгээ, нэвтрэлт, хэл, сүлжээ; баруун: брэнд), цайвар хажуу цэс
  (Шинэ ажил ⌘N, Хяналтын самбар, Аппууд, Ирсэн хүсэлт, eID, Бүртгэл, Гарын авлага, доор
  нь хүн ба түүний цэс), ⌘\ хураана, ⌘R, ⌘[. Ажлын муж `/work`-оос эхэлнэ. Native
  самбар (`Features/Main/DashboardPage.swift`) хасагдсан. Шинэ өнгөний токенууд
  `Design/Colors.swift`-д; Android `EidColors.kt` дахин үүсгэгдсэн.
- **Шалгасан:** `tests/work-home.test.tsx`, бүтэн vitest, `tsc --noEmit`, eslint,
  prettier. macOS-ийг `native-apps/desktop/macos/build.sh`-ээр шалгах.
- **Үлдсэн:** Windows апп; ажил хадгалах (`/work/t/[id]`), ур чадвар, хуваарьт ажил,
  сувгийн дэлгэцүүд — backend шаардана.

## [1.106.6] - 2026-11-03

### Changed — «AI-аас ирсэн» хуудас шинэ дүр төрхтэй (2026-11-03)

- Жагсаалтын мөр бүр хаанаас ирснийг (Claude, ChatGPT, Gemini) өнгөтэй тэмдгээр харуулна.
  Хоосон үед дүрстэй карт гарна.
- «AI туслахаа холбох» карт: хаягийг хуулах мөр, туслах тус бүрийн алхам гурван баганаар,
  `/assistants` дэлгэрэнгүй заавар руу холбоос.
- Хаана: `frontend/src/features/received/received.tsx`, `frontend/src/shared/i18n/addons/home.ts`.
- Шалгасан: `npm test` (510 тест), `tsc`, `eslint`, `prettier`.

## [1.106.5] - 2026-11-02

### Changed — Нүүрний «Нэг платформ, N хаяг»-д хөгжүүлэгч ба MCP, карт тэгш (2026-11-02)

- Шинэ `SERVICE_URL_DEVELOPER`, `SERVICE_URL_MCP` (`.env.example`): тохируулсан бол нүүрний үйлчилгээний
  хэсэг ба footer-т «Хөгжүүлэгчийн портал», «AI туслах (MCP)» карт гарна
  (`frontend/src/features/site/services-data.ts`).
- Картууд мөр бүрт ижил өндөртэй; найм (дөрөвт хуваагддаг) бол дөрвөн баганаар — сүүлийн мөр хоосон
  зайгүй. Хостын шошго нарийн картанд цэгийн дараа л таслагдана, дүрс шахагдахгүй.
- Шалгалт: 1300, 800, 390px-д зургаар; frontend тест бүгд.

## [1.106.4] - 2026-11-02

### Fixed — Gemini бүртгүүлэхдээ sandbox-ийн хаягийг хамт илгээдэг (2026-11-02)

- Gemini `/oauth2/register`-д өөрийн callback-ийн хажууд `oauth-redirect-sandbox.googleusercontent.com`-ийг
  илгээдэг тул 1.106.3-ийн дараа ч бүртгэл бүхэлдээ татгалзагдаж байв. Одоо зөвшөөрөгдсөн хаягууд нь
  бүртгэгдэж, бусад нь хасагдана (RFC 7591-ийн дагуу хариунд үлдсэнийг нь буцаана); нэг ч зөвшөөрөгдөөгүй
  бол татгалзана. Sandbox хостыг ч жагсаалтад нэмсэн. Хасагдсан хаяг логт бичигдэнэ.
- Шалгалт: хослосон хаягтай бүртгэлийн DB тест; production дээр Gemini-ийн жинхэнэ хаягаар бүртгэл 201.

## [1.106.3] - 2026-11-02

### Fixed — Gemini вэб апп Nexus-тэй холбогдоно (2026-11-02)

- Gemini (gemini.google.com → Connected Apps → Custom apps) OAuth-ийн буцах хаягаа
  `oauth-redirect.googleusercontent.com/r/…` дээр авдаг тул `/oauth2/register` түүнийг татгалздаг байв.
  Тэр хостыг туслахуудын callback-ийн жагсаалтад нэмсэн
  (`backend/internal/workspace/ssoprovider/connector.go`).
- Шалгалт: бүртгэлийн дүрмийн тест.

## [1.106.2] - 2026-11-02

### Added — MCP дэд системүүд ба баримтад (2026-11-02)

- Нийтийн сайтын «Дэд системүүд»: хаягийн жагсаалтад `mcp.nexus.gerege.net`, «AI туслах (MCP)» карт
  (мөрийг бүтэн эзэлнэ), гарчиг «зургаан хаяг» → «долоон хаяг»; англи орчуулгатай
  (`frontend/src/features/site/subsystems/part-21.tsx`, `part-13.tsx`, `part-1.tsx`).
- Баримт: «AI туслахаас илгээх (MCP)» docs-ийн «Дэд системүүд» бүлэгт (`docs/mkdocs/pages.mjs`);
  [AI_CONNECTORS.md](docs/systems/AI_CONNECTORS.md)-д Claude, ChatGPT, Gemini CLI, Claude Code-ийг
  алхам алхмаар холбох ба ашиглах заавар.
- Шалгалт: дэд системийн хуудас ба docs хуудсыг зургаар; frontend тест бүгд; баримтын холбоос.

## [1.106.1] - 2026-11-02

### Fixed — «AI-аас ирсэн»-ийн давхар гарчиг, MCP хуудасны ChatGPT заавар (2026-11-02)

- Claude, ChatGPT агуулгаа гарчгаараа эхлүүлдэг тул хуудсан дээр гарчиг хоёр удаа гардаг байв. Эхний
  гарчиг нь хуудасны гарчиг (эсвэл түүний эхлэл) бол харуулахгүй (`withoutTitle`,
  `frontend/src/features/received/markdown.ts`).
- mcp.nexus.gerege.net: ChatGPT-ийн цэс хувилбараас хамаарч «Apps», «Connectors», «Integrations →
  Plugins» гэж өөр байдаг тул заавар Settings-ийн хайлтаар Developer mode-ийг олохыг зааж байна;
  утсан дээр header-ийн «AI-аас ирсэн» товч тасардаг байсныг нуусан.
- Шалгалт: `withoutTitle`-ийн тест; header 390 ба 1280px-д зургаар; frontend тест бүгд.

## [1.106.0] - 2026-11-02

### Added — Claude, ChatGPT, Gemini-ээс «Nexus руу явуул» (2026-11-02)

- **Юу:** Nexus MCP сервертэй боллоо (`/api/v1/mcp`). Хүн туслахдаа энэ хаягийг connector болгон
  нэмж, Nexus-ээр нэг удаа нэвтэрнэ. Дараа нь чатад «Nexus руу явуул» гэхэд `send_to_nexus`
  хэрэгсэл гарчиг, агуулгыг хүний «AI-аас ирсэн» (`/account/received`) хэсэгт хадгалж, хонхонд
  мэдэгдэнэ. Хуудас дээр холбох хаяг ба Claude, ChatGPT, Gemini CLI-д нэмэх заавар байна.
- **OAuth:** `/oauth2/register` (RFC 7591) — зөвхөн туслахуудын callback эсвэл loopback, эрх нь
  тогтмол (`openid profile offline_access nexus.send`); шинэ scope `nexus.send`; discovery-д
  `registration_endpoint`; `/.well-known/oauth-authorization-server` Next-ээр.
- **Хаана:** `backend/internal/workspace/ssoprovider/connector.go`,
  `backend/internal/workspace/person/received.go`, migration `00179_what_a_person_sends_themselves`,
  `frontend/src/features/received/`, цэсэнд «AI-аас ирсэн»; баримт
  [docs/systems/AI_CONNECTORS.md](docs/systems/AI_CONNECTORS.md).
- **Шалгасан:** MCP-ийн DB тест (401 ба metadata, initialize, tools/list, tools/call → мөр ба
  мэдэгдэл), хүн өөрийнхөө session-оор (workspace role) уншдаг ба өөр хүнийхийг уншихгүйг шалгах
  тест, бүртгэлийн дүрмийн тест, markdown-ийн XSS тест. Локал дээр бүтэн урсгал: бүртгэл →
  нэвтрэх → зөвшөөрлийн дэлгэц → token (+ refresh) → `send_to_nexus` → «AI-аас ирсэн» хуудас.
  Жинхэнэ Claude/ChatGPT-ээр холбож үзэх нь deploy-ийн дараа.
- **Өөрийн хост:** `MCP_HOST` (nexus.gerege.net дээр `mcp.nexus.gerege.net`) тохируулбал хаяг нь
  `https://<MCP_HOST>/mcp`; edge нь `/mcp`, metadata, `/api/`-г API руу, `/`-г frontend руу явуулна.
- **mcp.nexus.gerege.net-ийн нүүр:** `/` дээр танилцуулга — туслах юу хийж чадах, хуулах хаяг,
  Claude, ChatGPT, Gemini CLI, Claude Code тус бүрийн алхам алхмаар холбох заавар, юу гэж хэлэх,
  хаанаас харах, хязгаар ба салгах, протокол (`frontend/src/features/received/mcp-landing.tsx`).
- Агуулга markdown-аар зурагдана; түүхий HTML текст болж, холбоос нь зөвхөн http(s)/mailto.

## [1.105.2] - 2026-11-02

### Fixed — e-ID-ээс буцах хуудас цайвар загвартай, App Store картын дугаар (2026-11-02)

- Нэвтрэлтийн дараа, хянах самбараас өмнө гардаг e-ID-ээс буцах хуудас (`/auth/eid/callback`) бүтэн
  хар хөх дэвсгэртэй байсан. Одоо нэвтрэх хуудасны цайвар дэвсгэр дээр нэг карт: e-ID лого, хүлээх үед
  жижиг эргэлдэх тэмдэг, хариу эсвэл «Дахин нэвтрэх». Код: `frontend/src/features/auth/eid-wait.tsx`.
- Нүүрний App Store картын том «03» бусдаас ялгаатай хар өнгөтэй байв: `var(--site-accent)14` шиг
  хувьсагчид hex alpha залгасан өнгө хүчингүй тул хөтөч хаядаг. Сайтын 7 файлд `color-mix(…)` болгосон.
- Шалгалт: карт ба буцах хуудсыг 1280px, 390px-д зургаар; frontend тест 505/505.

## [1.105.1] - 2026-11-02

### Fixed — Нүүрний 3D зураг утсан дээр гацдаг (2026-11-02)

- Эргэдэг логоны ирмэг 60 тусдаа 3D бүлгээс бүрддэг байсан тул iPhone кадр бүрт 100 гаруй давхарга
  нийлүүлж гацдаг байв. petronet.mn-ийн адил 11 хавтгай диск ба хоёр нүүр болгосон
  (`frontend/src/features/site/subsystems/part-9.tsx`; `part-8.tsx` устсан).
- 768px-ээс нарийнд header наалддаггүй, хуудастайгаа гүйлгэгдэнэ — 3D зургийн дээрх тунгалаг header
  гүйлгэх бүрт дахин зурагддаг байв.
- Шалгалт: эргэлтийн гурван агшинд логоны дүрсийг харьцуулсан; frontend тест 505/505.

## [1.105.0] - 2026-11-02

### Changed — e-ID товчны шинэ загвар, нийтийн сайт утсан дээр (2026-11-02)

- **e-ID товч.** 2026-11-ийн загвар, гурван хувилбар: цэнхэр — цагаан e-ID лого, зураас, «Нэвтрэх» →;
  цагаан — цэнхэр лого, «Mongolia»; хар цэнхэр — цагаан лого, «Нэвтрэх». Нэвтрэх виджетийн товчийг шинэ
  `EID_BUTTON` (`primary` | `secondary` | `small`, хоосон бол `secondary`) сонгоно; нүүрний header-т үргэлж цэнхэр. Виджет ба e-ID-ийн нэвтрэх цонх
  зөвхөн e-ID-ийн логотой (`public/eid-wordmark.svg`) — `logo` сонголт хасагдсан, суулгацын брэнд
  гарахгүй. Апп доторх маягтад товч хажуугийнхтайгаа ижил 44px (`--eid-btn-h`). Код:
  `frontend/public/eid-login.js`, `frontend/src/shared/eid-button.tsx`; баримт:
  [docs/systems/EID.md](docs/systems/EID.md).
- **Нийтийн сайт утсан дээр.** 1320px-ээс нарийнд header хоёр мөр, цэс хэвтээ гүйлгэгдэнэ; утсан дээр
  e-ID товч зөвхөн лого. Хуудас бүрийн загварын тогтмол баганыг утсанд тааруулсан: босоо тасарч байсан
  текст, дэлгэцээс гарч байсан гарчиг (`/identity`), консол ба App Store-ийн загвар, аюулгүй байдлын
  давхарга, CTA-ийн тоонууд; хүснэгтүүд хажуу тийш гүйлгэгдэнэ. 3D зураг утсан дээр зөвхөн эргэдэг
  логотойгоо — бусад хөдөлгөөн бүх SVG-г кадр бүрт дахин зурж гацаадаг байв. Гарчгийн дангаар үлддэг
  «—»-г авсан; SQL жишээний алга болсон мөр таслалтыг буцаасан.
- Шалгалт: 9 хуудсыг 360–1180px-ийн 8 өргөнд скриптээр, 390px-д нүдээр шалгасан.

## [1.104.0] - 2026-11-01

### Changed — Нүүрэнд 3D зураг, дэд системүүдэд хүсэлтийн зам (2026-11-01)

- Нүүр хуудасны `flow` хэсэг «Хүсэлт бүр нэг замаар» диаграмын оронд эргэдэг логотой изометр 3D
  зураг, доорх хаягийн мөрийн хамт харуулна; `/subsystems` хуудас эсрэгээрээ тэр диаграмыг авсан.
- Код: `frontend/src/features/site/subsystems/scene.tsx`, `frontend/src/features/site/home/flow.tsx`.
  Локал дээр хоёр хуудсыг дэлгэцийн зургаар шалгасан.

## [1.103.0] - 2026-11-01

### Added — Нүүр хуудас дахин суулгац бүрийн брэндийг дагана (2026-11-01)

- 1.101-ийн шинэ загвар нэр, лого, өнгө, текстийг кодонд бичсэн байсан тул distribution-ууд нүүр
  хуудсаа өөрчлөх чадвараа алдсан байв. Одоо шинэ загвар дээр буцаж ирлээ:
  - Нэр, лого, өнгө — `BRAND_NAME`, `BRAND_LOGO_URL`, `BRAND_THEME_COLOR` (header, footer, нүүр,
    `/login`, дэлгэрэнгүй хуудасны гарчиг).
  - Текст — `brand/copy.json`-ийн `website.*` түлхүүрүүд (5 хэлний орчуулгатай буцаж ирсэн),
    `/login`-д `auth.frame.*`. Хуучин `website.view.hero_*` нэрс ч уншигдана; хоосон утга нь тэр мөрийг нуух.
  - Хэсгүүд — `LANDING_SECTIONS`: hero, flow, services, audiences, explore, capabilities, showcase,
    technology, architecture, platform, trust, proof, faq, cta. Хоосон бол загварын өөрийн нүүр.
  - `LANDING_STOREFRONT` (App Store-ийн каталог), `LANDING_MEDIA_FILE` (зураг), `SERVICE_URL_*`
    (үйлчилгээний картууд, footer-ийн хаягууд).
  - Платформын 8 дэлгэрэнгүй хуудас зөвхөн `LANDING_SECTIONS` тохируулаагүй суулгацын цэсэнд гарна;
    бусад суулгацын цэс өөрийн хэсгүүд рүү үсэрнэ.
- Distribution-уудын одоогийн тохиргоо засваргүй ажиллана: contract-mn ба power-grid-mn-ийн бодит
  `copy.json`-оор шалгасан. Түлхүүрийн хүснэгт: [brand/README.md](brand/README.md).
- `SERVICE_URL_*`-ийн баримтыг буцааж оруулсан. Код: `frontend/src/features/site/` (`landing.ts`,
  `site-shell.tsx`, `copy.ts`, `kit.tsx`, `sections/`). Шалгалт: `tests/site-landing.test.ts`,
  `tests/landing-media.test.ts`.

## [1.102.0] - 2026-11-01

### Changed — eID нэвтрэлтийн шинэ загвар, dev орчинд «Dev нэвтрэх» (2026-11-01)

- **eID widget** (`frontend/public/eid-login.js`) шинэ загвартай: зүүн 40% нь QR (булангийн хүрээ,
  скан шугам) ба «Хүчинтэй 2:58» хугацаа, баруун 60% нь баталгаажуулах код ба гурван алхам; толгойд
  «Хүлээж байна / Хугацаа дууссан / Баталгаажсан» статус; хугацаа дуусахад QR дээр «Шинэ QR»; регистр,
  push, амжилттай төлөв тус бүр өөрийн дэлгэцтэй; хөлд «Регистрийн дугаараар» ба «PIN зөвхөн апп
  дотор · Апп татах». Байршил нь өөрийн өргөнөөс (container query) хамаарна: нарийн газарт нягт хоёр
  багана, утсанд нэг багана. Нүүр хуудас, `/login`, Google холбох, embed, консол бүгд энэ widget.
- **Хэрэглэгчийн нэвтрэх цонх** (нүүр, хөгжүүлэгчийн сайт) зөвхөн eID — нууц үгийн tab-гүй; нууц үг
  `/login`-д хэвээр.
- **Консолын нэвтрэх card** аль ч tab-д ижил өргөн (40rem); нууц үгийн tab нь зүүн талд тайлбар, баруун
  талд и-мэйл, нууц үг, TOTP код (40/60).
- **«Гарах»** бүх dashboard дээр профайлын карт шиг: том дүрс, «Гарах», доор нь бүртгэлийн и-мэйл
  (`frontend/src/shell/logout-card.tsx`) — бүртгэлийн цэс, утасны цэс, утасны тохиргоо, Teams.
- **Mock eID** өөрөө батлагдахаа больсон: QR-тай дэлгэц бүр (widget, `EIDLogin`, kiosk) хөлдөө «Dev
  нэвтрэх» товчтой, `POST /auth/eid/mock-approve` (консол `/session/eid/mock-approve`) session-ийг
  батална. Товч зөвхөн start-ийн хариу `mock: true` үед гарна; mock rail-аас гадна болон production-д
  хоёр зам 404. Mock poll бодит eID шиг зөвшөөрөл хүлээж нээлттэй байна (консолын poll хязгаарт
  тулахгүй). `EID_MOCK_APPROVE_AFTER` өгвөл хуучин шиг өөрөө батлагдана ([EID.md](docs/systems/EID.md)).
- **Нэр:** «eID Mongolia» → «e-ID Mongolia» хүн уншдаг бүх газар (web, native апп, backend-ийн нэр,
  баримт). Сертификатын өөрийн нэр (X.509 CN, «eID Mongolia Issuing CA») CA-ийн бичсэнээр үлдэнэ.
- Шалгалт: `identity/eid` тест (approve, мэдээгүй session, автомат горим); DB тестүүд
  `EID_MOCK_APPROVE_AFTER=1.5s`-тэй; route-ийн бүртгэл (`routes.txt`, `route_chains.txt`);
  `tests/mock-login.test.tsx`.

## [1.101.0] - 2026-11-01

### Changed — Нүүр хуудас шинэ дизайнаар: есөн хуудастай нийтийн сайт (2026-11-01)

- Хуучин нэг урт landing-ийг (`frontend/src/features/landing`) устгаж, 2026-11 дизайны есөн
  хуудсаар сольсон: `/` (Нүүр), `/subsystems`, `/identity`, `/security`, `/applications`,
  `/console`, `/architecture` (интерактив 3D давхарга), `/developers`. Код:
  `frontend/src/features/site/`. «Аппууд» `/applications` дээр — `/apps` нь нэвтэрсэн
  хэрэглэгчийн апп хуудас. Хуучин `/platform` → `/subsystems`, `/trust` → `/security` redirect.
- Монгол, англи хоёр хэлтэй: текст нь монголоор бичигдэж, бусад хэл `features/site/en.json`-оос
  англиар уншина. Header-т хэл солих товч, footer-ийн MN/EN товч ажилладаг болсон.
- Header-ийн «eID Mongolia» товч нэвтрэх widget-ийг хуудсан дээр нь нээнэ (eID QR шууд);
  федерацитай суулгацад `/login` руу. Widget нь хөгжүүлэгчийн сайттай нэг
  (`features/auth/user-sign-in.tsx`). Лого нь 3D тэмдэг (`/brand.webp`).
- `/login` дизайны хүрээтэй болсон: зүүн талд платформын зураг, баруун талд бодит маягт — eID,
  Google, passkey, SSO, 2FA урсгал өөрчлөгдөөгүй.
- Хасагдсан: `LANDING_SECTIONS`, `LANDING_STOREFRONT`, `LANDING_MEDIA_FILE`, `SERVICE_URL_*` тохиргоо,
  `frontend/public/landing/` зургууд, `website.*` орчуулгын түлхүүрүүд. Нүүр хуудас суулгац бүрээр
  өөрчлөгдөхөө больсон (брэндийн өнгө ба dark mode нүүрэнд хамаарахгүй).
- Шалгалт: `tests/e2e/landing.spec.ts` — хуудас бүр нэг `h1`-тэй, 375px утсан дээр хажуу тийш
  гүйлгэхгүй; `tests/public-routes.test.ts`.

## [1.100.5] - 2026-11-01

### Fixed — Хөгжүүлэгчийн сайтын «Миний бүртгэл» 404 байв (2026-11-01)

- developer.*-ийн бүртгэлийн цэсний «Миний бүртгэл» консолын `/cp/profile` руу заадаг байв (тэр хост
  дээр 404). Одоо `/dev/account` — нэвтэрсэн хүний нэр, и-мэйл, ажлын талбар (`GET /auth/me`),
  ажлын талбар солих холбоостой (`features/dev/developer-account.tsx`).

## [1.100.4] - 2026-11-01

### Added — Хөгжүүлэгчийн сайтад «Мэдэгдэл» (inbox) (2026-11-01)

- developer.*-д `/dev/inbox`: хэрэглэгчийн мэдэгдэл (`GET /me/notifications`), нүүр хуудасны
  «Мэдэгдэл» карттай ижил. Цэсний «Бүртгэл» бүлгийн эхэнд, утсан дээр доод мөрөнд.
- Хонх: `ConsoleSession.inbox` — консолын хонх (компьютер, утас) сессийн өөрийн inbox руу. Өмнө нь
  developer.* дээр `/cp/inbox` руу заадаг байсан (тэр хост дээр 404).
- Шалгалт: `tests/console-phone-single-app.test.tsx`.

## [1.100.3] - 2026-11-01

### Fixed — Хөгжүүлэгчийн сайт утсан дээр доод табгүй, нүүр нь «буцах» товчтой байв (2026-11-01)

- Утасны консолын (`features/console/console-phone.tsx`) доод мөр нь зөвхөн консолын дэлгэцүүд
  (/cp/operators, …) байсан тул developer.*-д хоосон болж таб огт гардаггүй байв. Тэдгээрийн аль нь ч
  байхгүй консолд бүлэг бүрийн эхний дэлгэц доод мөрөнд орно.
- Хостын нүүр `/` (proxy.ts-ийн rewrite) цэсэнд `/dev` гэж бичигдсэн тул `shell/phone-frame.tsx` түүнийг
  гүн дэлгэц гэж үзэн буцах товч, гарчиг зурдаг байв. `/` хэзээ ч гүн биш.
- Шалгалт: `tests/console-phone-single-app.test.tsx` (засваргүй кодон дээр унана).

## [1.100.2] - 2026-11-01

### Fixed — Зөвшөөрөгдөөгүй сүлжээнээс консолын нэвтрэх карт ажиллахгүй маягт харуулдаг байв (2026-11-01)

- Консол `CONTROL_PLANE_ALLOWED_CIDRS`-ээс гадуурх хаяг бүрд 404 өгдөг. Карт eID табаа нууж, татгалзагдах
  л нууц үгийн маягт зурдаг байв (утсан дээр monitoring.*-ийн popup). Одоо `/session/eid` 404 бол
  «Энэ сүлжээнээс консол руу нэвтрэх боломжгүй» гэж хэлнэ (`frontend/src/features/console/console-sign-in.tsx`).
- Шалгалт: `tests/console-closed-network.test.tsx`.

## [1.100.1] - 2026-11-01

### Fixed — Хөгжүүлэгчийн сайтад утсаар eID-ээр нэвтрэхэд «invalid eID callback URL» (2026-11-01)

- 1.100.0-оос өөрөө нэвтрүүлдэг суулгацын developer.* хэрэглэгчийн нэвтрэх картыг өөр дээрээ нээдэг
  болсон ч утсан дээр eID эхлэхэд буцах хаяг нь developer.*-ийнх байсан тул API татгалзаж байв (CA ч
  тэр хостыг жагсаагаагүй). Одоо консолынх шиг бүртгэлтэй `PUBLIC_ORIGIN/auth/eid/callback`-ээр
  `to=dev` тэмдэгтэй буцаж, тэндээс `DEVELOPER_HOST`-ийн `/auth/eid/callback` руу дамжина. Зөвхөн
  `ALLOWED_ORIGINS`-д буй origin (`backend/internal/workspace/identity/handlers.go`,
  `frontend/src/app/(auth)/auth/eid/callback/`, `frontend/src/shell/control-plane-host.mjs`).
- Шалгалт: `TestValidEIDCallback`, `tests/eid-callback.test.tsx`, `tests/control-plane-host.test.mjs`.

## [1.100.0] - 2026-11-01

### Fixed — docs.*-ийн нүүр хуудас хоёр толгойтой харагддаг байсан (2026-11-01)

- 1.99.0-оос docs хостын `/` нь `/docs`-ийг хаягаа өөрчлөхгүйгээр үзүүлдэг болсон ч `DocsShell` зөвхөн
  `/docs`, `/docs/en`-ийг нүүр гэж таньдаг байв: нүүр хуудас shell дотор зурагдаж, хоёр толгой, хоёр
  хайлт гарч байлаа. `/` ч нүүр болов (`frontend/src/features/docs/docs-shell.tsx`).
- Шалгалт: `tests/docs-shell-door.test.tsx` (засваргүй кодон дээр унана); локал docs хост дээр.

### Changed — Нүүр хуудас, хөгжүүлэгчийн сайт консолын нэвтрэх картыг хэрэглэнэ (2026-11-01)

- Операторын нэвтрэх карт `frontend/src/shared/sign-in-card.tsx` болж хуваалцагдана; консол өөрийн
  үгээр, нүүр хуудас ба хөгжүүлэгчийн сайт хэрэглэгчийн үгээр дүүргэнэ. Нүүр хуудасны «eID Mongolia»
  товч картыг нээнэ: эхний таб eID Mongolia-ийн QR, нөгөө нь нууц үг (`auth.username_login` асаалттай үед).
- Хөгжүүлэгчийн сайт (`/dev`) хэрэглэгчийн нэвтрэлтээр: өөрөө нэвтрүүлдэг суулгацад ижил карт,
  federated (developer.*) бол эх сайтын нэвтрэлт рүү. Толгойн товч нүүр хуудасных шиг eID тэмдэгтэй.
- Ганц апптай консолын (хөгжүүлэгчийн сайт) хажуу цэсэнд сангийн «Хураах» товч гарахаа больж,
  хувилбарын мөр бусад консолынх шиг цэсний өнгөн дээр болов. Next-ийн dev тэмдэг баруун доод буланд.
- Шалгалт: локал дээр нүүр хуудас, `/dev`-ийн карт, mock eID-ээр бүтэн нэвтрэлт. vitest 520/520.

### Changed — Хөгжүүлэгчийн сайтын API платформын өөрийнх болов; App Store-оос хамаарахгүй (2026-11-01)

- `/api/v1/sso-clients/*` (OAuth2 клиент бүртгэх, түлхүүр, scope, гарын үсгийн түлхүүр, аудит)
  2026-08-25-наас хойш App Store-ийн апп (`io.gerege.nexus.sso_clients`, appstore-gerege-nexus)
  байсан тул түүнийг суулгаагүй суулгацад `/dev`-ийн бүх дэлгэц «Хайсан зүйл олдсонгүй» гэж байв.
  Одоо цөмд: `backend/internal/workspace/ssoclients` (дүрэм, тестүүд нь хамт), нэвтэрсэн бүлэгт
  холбогдоно, суулгах зүйлгүй. Хөгжүүлэгчийн консол дэлгүүрээс юу ч суулгахаа больсон.
- Эрх: унших `sso_clients.read`, өөрчлөх `sso_clients.manage` (админ үргэлж). Хүний өөрийн гэр
  (`kind = 'personal'`) дүргүй тул тэнд эзэн нь шууд орно — `auth.RequirePermissionOrOwnHome`.
  `route_chains.txt`-д 12 мөр нэмэгдсэн.
- Анхаар: `appstore-gerege-nexus`-ийн `ssoclients` модулийг compile хийдэг distribution энэ цөм рүү
  шилжихдээ модулиа хасна — үгүй бол `/api/v1/sso-clients` хоёр удаа бүртгэгдэнэ. Хуучин
  `/api/v1/developer/*` зам цөмд ороогүй.
- Шалгалт: локал дээр `/dev` нүүр, scope дэлгэц; апп бүртгэх 201 → жагсаалт → устгах 204.
  `own_home_db_test.go` (гэр — нэвтэрнэ, байгууллага эрхгүй — 403).

## [1.99.0] - 2026-10-31

### Changed — Операторын нэвтрэх картын шинэ загвар (2026-10-31)

- Карт гурван хэсэгтэй: толгой (брэндийн лого цагаан дөрвөлжинд, «ОПЕРАТОРЫН КОНСОЛ» дээд гарчиг,
  «Операторын нэвтрэлт», консолын host chip, брэнд өнгийн зөөлөн градиент), их бие (дүрстэй таб —
  бамбай «Нууц үг + TOTP», цэг «eID Mongolia» — ба маягт), хөл (ногоон бамбай, «Хэрэглэгчийн
  нэвтрэлтээс тусдаа хаалга · оролдлого бүр аудитын мөрд»). Popup-д толгой хаах товчинд зай үлдээнэ.
- Маягтын талбар focus авахад давхар хүрээ гардаг байсан: нүүр хуудасны `.lx :focus-visible`
  input, textarea-г алгасна; картын дотор сангийн ring-ийг арилгаж, зөвхөн accent хүрээ үлдэнэ
  (`features/console/operator-card.css`).
- Шалгалт: локал дээр консолын нүүр, `?next` хуудас, мониторингийн popup дээр зурж харсан. vitest 520/520.

### Fixed — Docs-ийн код блок нэг мөр, хоосон дэлгэц болж харагддаг байсан (2026-10-31)

- Төхөөрөмжийн шугамын дэлгэцийн `.ln` класс (`frontend/src/features/line/line.css`: `min-height: 100dvh`,
  sans фонт, дэвсгэр) docs аппын кодын мөрийн `.ln`-тэй давхцаж, line CSS ачаалагдсан үед мөр бүр нэг
  дэлгэц өндөртэй болж байв: эхний мөр гараад үлдсэн нь хоосон мэт.
- `frontend/src/app/(public)/docs/docs.css`: `.doc .doc-cb .ln` тэдгээрийг буцаана (`min-height: 0`,
  `font`, `color`, `background`).
- Шалгалт: petronet.mn distribution-ийн docs (21 хуудас) локал дээр — кодын мөр 24px, моно фонт.

### Changed — Консол, дэд системийн хаяг цэвэр: `/` (2026-10-31)

- `admin.*`, `monitoring.*`, `reports.*`, `backups.*`, `docs.*`, `developer.*` хост дээр `/` нь
  аппынхаа нүүрийг хаяг өөрчлөхгүйгээр үзүүлнэ (`proxy.ts` rewrite) — өмнө нь `/cp`, `/dwh`,
  `/monitoring` … руу 308 хийж хаягт угтвар гардаг байв. Яг угтвар руу орвол `/` руу буцна, query
  хэвээр (`/cp?next=…` → `/?next=…`). Доторх хуудсууд (`/dwh/ask` г.м.) хэвээр.
- Консолын цэс `/` дээр нүүр хуудсаа идэвхтэй гэж тэмдэглэнэ (`console.tsx` `atHome`).
- Шалгалт: локал дээр admin, monitoring, reports, backups хостын `/` цэвэр, угтвар → `/`,
  `?next` дамжсан; нэвтрэлт, самбар, цэсний тэмдэглэгээ ажилласан. `developer.*` локал дээр
  тохируулаагүй — unit тестээр л. vitest 520/520, `scripts/check-control-plane-host.mjs`.

## [1.98.0] - 2026-10-31

### Changed — Бүх дэлгэц нүүр хуудасны брэнд өнгийг дагана (2026-10-31)

- Нүүр хуудас `BRAND_THEME_COLOR`-ийг (Nexus: #1869eb), бусад дэлгэц theme-ийн accent-ийг (#2f4fe0)
  хэрэглэдэг байсан — нэг брэнд хоёр өнгөтэй харагдав. Одоо root layout `<body>`-д брэнд өнгийг
  тавина (`brand-accent`), консол, мониторинг, тайлан, нөөц, popup, хүн/байгууллагын дэлгэц бүгд
  нүүр хуудастай ижил өнгөтэй.
- Хэрэглэгч Тохиргоо → Харагдац дээр өөр accent сонгосон бол тэр нь давуу хэвээр. `theme.css` өгч
  `BRAND_THEME_COLOR` өгөөгүй суулгацад theme-ийн accent хэвээр (`Brand.accentColor`).
- Өнгөний тооцоо (`normaliseHex`, `readableOn`) server дээр ч ажиллах `shared/brand-colour.ts`-д
  шилжив.
- Шалгалт: локал дээр нүүр хуудас, консолын landing ба самбар, мониторинг `<body>`-ийн accent
  #1869eb; консолоор нэвтрэх, `?next` буцаалт хэвээр ажилласан. vitest 520/520.

## [1.97.0] - 2026-10-31

### Changed — Операторын нэвтрэх widget popup; дэд системүүд консолоор нэвтэрнэ (2026-10-31)

- Консолын «Операторын нэвтрэлт» карт (нууц үг + TOTP, eID) нэг widget боллоо — `OperatorCard`
  (`features/console/operator-card.tsx`). Консолын нүүр хуудас түүнийг хэрэглэнэ.
- Мониторинг, тайлан (DWH), нөөцийн нүүр хуудас хэвээр. Толгой, hero, доод хэсгийн нэвтрэх товч
  бүгд «Консолоор нэвтрэх» болж, дармагц хуудас шилжихгүйгээр тэр widget popup болж гарна
  (`SignInPopup`) — консолын нэг session-д нэвтэрч, хяналтын самбар шууд нээгдэнэ. 1.96.0-ийн
  консол руу шилжүүлдэг товч хасагдсан. Дэд системд eID таб нэмэгдсэн.
- `/cp?next=<хаяг>`-аар ирсэн хүнд консол зөвхөн widget-ийг харуулна (`CardDoor`), нэвтэрмэгц
  буцаана. Дэд систем дээрх eID нэг төхөөрөмж дээр ингэж буцна.
- Хөгжүүлэлт: mock eID дээр (production биш) карт «Dev: eID mock» товчтой — консолын
  `/session/eid` `mock`-ийг хэлнэ (`operator.HandleEIDAvailable`), товч эхлэлийн `flow_token`-ийг
  буцааж илгээнэ.
- Хөгжүүлэлт: локал хостууд `*.nexus.localhost` боллоо (`admin.nexus.localhost` г.м.). `*.localhost`
  нь хөтчид тус тусдаа site тул дэд систем консолын cookie-г хүлээн авдаггүй, нэвтэрсний дараа
  нүүр хуудас руу буцдаг байв.
- Тайлангийн «Хамгийн идэвхтэй» жагсаалт ижил нэртэй хоёр байгууллагад давхардсан key алдаа
  өгдөг байсан — байрлалаар нь ялгана.
- Шалгалт: локал дээр monitoring-ийн popup-аас Dev товчоор нэвтэрч самбар нээгдсэн; тайлан, нөөц,
  консол тэр session-оор нээгдсэн; `?next` буцаалт, гадны хаяг үл тоосон. vitest 520/520,
  `go test ./internal/console/... ./internal/server/...`.

## [1.96.0] - 2026-10-31

### Changed — Консол, мониторинг, тайлангийн нүүр брэндээ дагана; өөр загвараар сольж болно (2026-10-31)

- Консол (admin), мониторинг, тайлан (DWH), нөөцийн нүүр хуудас ба үндсэн landing `BRAND_THEME_COLOR`
  өгөөгүй ч `BRAND_THEME_CSS*` өгсөн суулгац дээр theme-ийн accent-аар зурагдана (өмнө нь Nexus-ийн
  цэнхэр рүү буцдаг байв). `Brand.accentColor` (`shell/brand-env.ts`, `shared/brand-accent.tsx`).
- Консолын хоёр газрын хатуу цэнхэр, DWH landing-ийн цэнхэр бичвэр токен болсон.
- Эдгээр таван хуудсыг distribution өөрийн React хуудсаар сольж болох нь албан ёсны гэрээ боллоо:
  [DISTRIBUTION.md — Өөр загвартай хуудас](docs/DISTRIBUTION.md#өөр-загвартай-хуудас). Гэрээг
  `frontend/tests/replaceable-pages.test.mjs` барина.
- Шалгалт: улаан accent, contract-mn логотой локал серверээр admin, monitoring, reports-ийг зурж
  харсан; брэндгүй үед өмнөхтэйгээ ижил. vitest 518/518.

### Changed — Дэд системүүд консолын нэвтрэлтээр нэвтэрнэ (2026-10-31)

- Мониторинг, тайлан (DWH), нөөц өөрийн нэвтрэх маягтгүй боллоо: нүүрэнд нь «Консолоор нэвтрэх»
  товч (`features/console/operator-sign-in.tsx`) гарч, admin консолын нэвтрэлт рүү `?next=`-тэй очно.
  Нэвтэрмэгц (нууц үг + TOTP эсвэл eID) консол хүнийг ирсэн хаяг руу нь буцаана
  (`app/cp/return-to-app.tsx`). Аль хэдийн нэвтэрсэн бол шууд буцна.
- Буцах хаяг зөвхөн `MONITOR_HOST`, `REPORTS_HOST`, `BACKUPS_HOST` дээр: бусад `next` үл тоогдоно
  (open redirect биш). Шалгалт: `tests/return-to-app.test.ts`.
- Консолын eID нэвтрэлт нэг төхөөрөмж дээр буцаж ирэхдээ `?next`-ийг хадгална.
- Шалгалт: локал дээр monitoring-ийн товч `admin…/cp?next=http://monitoring…/monitoring/api` руу
  очиж консолын маягт гарсан. Жинхэнэ операторын нэвтрэлтийн дараах буцалт локал backend-гүй тул
  зөвхөн unit тестээр шалгагдсан.

## [1.95.0] - 2026-10-31

### Changed — Нэвтрэх дэлгэц брэндээ дагана (2026-10-31)

- Нэвтрэх дэлгэцийн 3D зургийн цэнхэр өнгө, арын градиент одоо deployment-ийн accent-аас
  (`BRAND_THEME_CSS_FILE`) гарна. Зургийн голд брэндийн лого (`BRAND_LOGO_URL`) зурагдана.
  Брэндгүй суулгац Nexus-ийн хуучин дүрээрээ харагдана (`features/auth/sign-in-scene.tsx`).

### Fixed — Deployment-ийн өнгө өдрийн горимд хэрэгждэггүй байсан (2026-10-31)

- `globals.css`-ийн `:root:not(.dark)` дүрэм (2026-10-ийн цэнхэр) deployment-ийн `:root`-оос хүчтэй
  байсан тул өдрийн горимд брэнд өнгө огт хэрэгждэггүй байв. Одоо энгийн `:root`-д орсон тул
  deployment-ийн theme дарааллаараа ялна.
- Шалгалт: локал дээр улаан accent, contract-mn логотойгоор нэвтрэх дэлгэцийг зурж харсан; брэндгүй
  үед өмнөхтэйгээ ижил.

## [1.94.0] - 2026-10-31

### Added — Холбоос өөрийн байгууллагыг нэрлэж болно (`?ws=`) (2026-10-31)

- Аппын хүсэлт хүний «Ирсэн»-д гэрт нь харагддаг. Харин холбоос нь байгууллагын дэлгэц (`/apps/…`)
  байвал өмнө нь «апп энэ tenant-д суугаагүй» гэсэн алдаа гардаг байсан.
- Одоо холбоос `?ws=<байгууллагын id>`-тэй байж болно. Shell эхлээд тэр байгууллага руу шилжинэ
  (гишүүн биш бол сервер татгалзана), дараа нь `?ws`-гүй хаягийг нээнэ
  (`shell/workspace-from-link.tsx`, [MODULES.md](docs/MODULES.md)).
- Шалгалт: `tests/workspace-from-link.test.tsx` (шилжих, аль хэдийн тэнд байх, татгалзсан).
  Локал дээр contract.mn: байгууллагын даргад очсон батлах хүсэлтийг гэрийн «Ирсэн»-ээс нээхэд
  тэр байгууллага руу шилжиж, гэрээ батлах товчтойгоо нээгдсэн.

## [1.93.0] - 2026-10-31

### Added — Хүсэлт бүр өөрийн шийдвэрийн дэлгэц, энгийн шийдвэрийн API-тай (2026-10-31)

- `nexus.PersonItem` дээр `Screen`, `Decide` нэмэгдсэн (migration 00178,
  `registry.publish_person_item`-ийн шинэ хувилбар; хуучин 7 аргументтай хувилбар хэвээр).
  - `Screen` нь аппын тухайн хүсэлтийн дэлгэц. «Хүсэлт» жагсаалтын мөрийг дарахад тэр нээгдэнэ.
  - `Decide` байвал байгууллага «Ирсэн» жагсаалтаас шууд «Зөвшөөрөх / Татгалзах»-аар дуусгана.
- Өмнө нь хүсэлт дээр дарахад ерөнхий демо хуудас руу очдог байсан ба тэнд юу ч шийдэгддэггүй байв.
  Одоо «Демо хүсэлт» `?id=` үед зөвхөн тэр нэг хүсэлтийн шийдвэрийн дэлгэцийг харуулна. Тодорхойлолт
  нь `Decide`-тэй тул жагсаалтаас шийдэгдэнэ. Цаг захиалга, санал гомдол дэлгэц дээрээ шийдэгдэнэ.
- Демо: байгууллагын жагсаалтад зөвхөн тухайн байгууллагын мөр гарна. Иргэнээс зөвшөөрөл хүсэхдээ имэйл
  бичихгүй, бүртгэлтэй хүмүүсээс (гишүүд болон хүсэлт илгээсэн иргэд) сонгоно.
- Локал дээр туршсан: тодорхойлолтыг жагсаалтаас батлах; цаг захиалгын мөрийг нээж тухайн дэлгэц дээр
  «Шийдэж эхлэх».

### Changed — «Үйл ажиллагаа» эхний дэлгэц, апп бүр түүгээр эхэлнэ (2026-10-31)

- «Хүсэлт» цэс **«Үйл ажиллагаа»** болж нэрлэгдсэн. Дотор нь «Ирсэн хүсэлт», «Илгээсэн хүсэлт» ба
  **«Мэдэгдэл»** гэсэн гурван таб байна. Мэдэгдлийн жагсаалт өмнө Хянах самбарын «Үйл явдал»-д байсан
  (`/account/requests/notifications`, `features/home/notifications.tsx`).
- Платформын цэсний дараалал: Үйл ажиллагаа, Үйлчилгээ, Хянах самбар (`workspace/menu`).
- Үйл ажиллагаа эхний дэлгэц болсон. Түүний дээр мэндчилгээ ба workspace-ийн нэр бүхий энгийн толгой бий:
  байгууллагад нэр нь, гэрт иргэний нэр.
  - Нэвтэрсний дараа (нууц үг, eID, Google, SSO — `defaultLandingPath`, `safeReturnPath`) энд ирнэ.
  - Workspace солиход ч энд ирнэ. Аппын «landing app» тохиргоо үүнийг өөрчлөхгүй: эхлээд платформ руу буух ёстой.
- Апп бүрийн самбар Үйл ажиллагаа (1), Үйлчилгээ (2)-гаар эхэлж, аппын өөрийн цэс 3-аас эхэлнэ. Rail
  дээр апп дарахад тухайн аппын самбартайгаар Үйл ажиллагаа нээгдэнэ. Лого, гэрийн tile нь
  платформын самбар руу буцаана.
- Локал дээр туршсан: Баримт бичиг, Демо хүсэлт аппын самбар; Demo Trade LLC руу шилжихэд платформын
  Үйл ажиллагаа нээгдэх.
- **Засвар:** байгууллагын «Мэдэгдэл» табад өөр байгууллагын мэдэгдэл холилдож гардаг байсан. Одоо
  зөвхөн тухайн байгууллагын илгээсэн мэдэгдэл гарна (`GET /me/notifications?from=workspace`,
  `sender_tenant_id`-ээр шүүнэ). Гэрт иргэний бүх мэдэгдэл хэвээр гарна.
- «Демо хүсэлт» апп өөрийн хүсэлтийн жагсаалтгүй болсон. Хүсэлтүүд зөвхөн «Үйл ажиллагаа»-ны «Ирсэн хүсэлт»,
  «Илгээсэн хүсэлт»-д гарна. Тэндээс мөр дарахад аппын тухайн хүсэлтийн шийдвэрийн дэлгэц нээгдэнэ. Аппад
  зөвхөн хүсэлт илгээх маягтууд үлдсэн.
- Үйлчилгээ хаанаас эхэлдэг тэнд л харагдана: иргэнээс эхлэх нь хүний гэрт, байгууллагаас эхлэх нь
  байгууллагад. Compiled module ч `MenuDefinition.Surface`-ээр цэсийнхээ мөр бүрийн surface-ийг нэрлэж
  болдог болсон. «Демо хүсэлт»: тодорхойлолт, цаг захиалга, санал гомдол гэрт; иргэнээс зөвшөөрөл хүсэх
  байгууллагад. Аппын дэлгэц ч мөн адил ганц маягттай.
- Утсан дээрх «Самбар» таб Хянах самбар руу очно (өмнө нь платформын эхний хуудас болох Үйл ажиллагаа
  руу очиж байсан).
- Утасны цэс: аппын мөр аппын өөрийн эхний дэлгэцийг нээнэ (бүгд `/account/requests` руу очиж, React-ийн
  давхардсан key алдаа гарч байсан). «Үйл ажиллагаа»-ны доор «Мэдэгдэл» нэмэгдсэн.
- Утасны цэс ба доод таб desktop-ын дараалалтай болсон: Үйл ажиллагаа, Үйлчилгээ, Самбар (дараа нь Гишүүд,
  Тохиргоо).

### Added — Core апп: бүх tenant-д суусан, admin хасаж чадахгүй (2026-10-31)

- Локал апп **core** байж болно ([APPS.md](docs/APPS.md)).
  - Core апп байгууллага бүр, хүн бүрийн гэрт суусан гэж тооцогдоно. Sweep
    (`EnsureDefaultApps`, `ensurePersonDefaults`) суулгаж, унтраасан байвал буцааж асаана. Console-ийн
    зөвшөөрлийн жагсаалт түүнийг хаахгүй.
  - Tenant-ийн admin унтрааж, хасаж чадахгүй: API `409` (`ErrCoreApp`), дэлгүүрт «Үндсэн апп» гэж
    гарч товчгүй.
  - Аль нь core болохыг платформ шийднэ: `platform.Options.CoreApps`, эсвэл кодоор `AddCoreApp`.
    App Store-ын апп өөрийгөө core болгож чадахгүй.
- «Демо хүсэлт» core апп (`DEMO_REQUESTS=true` үед).
- Шалгалт: `coreapp_db_test.go` (sweep суулгана, унтраах татгалзана, унтраасан мөрийг sweep буцааж
  асаана). Локал дээр: дөрвөн байгууллагад асаалттай суусан; иргэний дэлгүүрт «Үндсэн апп»; унтраах,
  хасах API `409`.

## [1.92.0] - 2026-10-31

### Added — Локал апп ба «Демо хүсэлт» (2026-10-31)

- **Шинэ дүрэм ([docs/APPS.md](docs/APPS.md)):** платформ өөрийн локал апп-тай байж болно. Тэр нь
  зөвхөн тухайн платформд үйлчилнэ. Хүсвэл түүнийгээ App Store руу илгээж нийтэлнэ. Гол аппууд
  App Store-той нийцтэй хөгжүүлэгдэнэ. Баримтад шинэ апп хөгжүүлэх дүрэм, шалгах жагсаалт бий.
  Холбоос `CLAUDE.md`, docs-ийн жагсаалтад нэмэгдсэн.
- **Каталог:** платформын өөрийн (локал) каталог App Store-ын registry-тэй нийлдэг болсон. Өмнө нь
  registry бүхэлд нь сольдог байсан. Локал апп алга болохгүй. Ижил `id`-тай бол registry-ийнх давуу.
  Кодоос бүртгэхэд `catalog.RegisterLocal` ашиглана.
- «Демо хүсэлт» нь платформын өөрийн **локал апп** (`nexus.Module`), `DEMO_REQUESTS=true` үед
  бүртгэгдэнэ. Түүнийг App Store-ын «Локал» табаас суулгана: иргэн гэртээ, байгууллага өөртөө.
  App bar дээр «Демо» гэсэн богино нэртэй гарна. Дөрвөн үйлчилгээ
  байна: «Тодорхойлолт авах», «Цаг захиалах», «Санал, гомдол» (иргэн → байгууллага) ба
  «Иргэнээс зөвшөөрөл хүсэх» (байгууллага → гишүүн).
  - Хэрэгжилт: `/account/demo`, `internal/workspace/demo` (иргэний маршрут нь person gate-ийн, байгууллагынх
    нь аппын gate-ийн ард), `workspace.demo_requests` (migration 00177, хоёр талын RLS-тэй).
  - Суулгаагүй байгууллагад 403 буцаана.
- Бүх алхам жинхэнэ механизмаар явна: иргэний хуулбар (`PersonItem`), байгууллагын «Ирсэн»/«Илгээсэн»,
  шийдвэр бүрийн мэдэгдэл, `ask.consent`. Байгууллагын «Ирсэн»-ийн демо мөрийг дарахад шийдэх дэлгэц
  нь нээгдэнэ. «Апп» баганад «Демо хүсэлт» гэж гарна.
- Локал хөгжүүлэлтэд (`make dev-packages`) анхдагчаар асаалттай, бусад орчинд унтраалттай.
- Локал дээр туршсан урсгалууд:
  - тодорхойлолт хүсэх → зөвшөөрөх (хариутай);
  - цаг захиалах → шийдэгдэж буй → гүйцэтгэсэн;
  - байгууллага гишүүнээсээ зөвшөөрөл хүсэх → иргэн «Ирсэн»-ээс нээж зөвшөөрөх;
  - App Store-оос суулгасны дараа санал, гомдол илгээх → гүйцэтгэсэн (хариутай).

## [1.91.0] - 2026-10-31

### Changed — «Хүсэлт»: нэг хүснэгт, мөр бүр гарал үүслээ агуулна (2026-10-31)

- «Ирсэн», «Илгээсэн» хоёр апп бүрийн tab-гүй, нэг хүснэгт болсон. Энэ нь «Ирсэн баримт»-ын
  загвартай ижил: төлөвөөр шүүх товчнууд, тоо, хайлт, баганууд (Хүсэлт, Илгээгч/Хүлээн авагч,
  Апп, Төлөв, Огноо). Утсан дээр баганууд давхарлана. Хүсэлт бүр хаанаас ирсэн, хаашаа явсан,
  ямар апп-аар дамжсанаа өөрөө харуулна.
  - Мэдэгдэлд илгээсэн байгууллагын нэр (`sender`) нэмэгдсэн.
  - Аппын өөрийн ирсэн, илгээсэн дэлгэцүүд тухайн аппын panel-д мөр болж үлдсэн.
  - Байгууллагын workspace дотор байхад ч «Илгээсэн» иргэний өөрийн хүсэлтүүдийг харуулдаг болсон.
- Байгууллагад нэгдэх жагсаалтад гишүүн болсон эсвэл аль хэдийн хүсэлт илгээсэн байгууллага гарахгүй.
  Нэгдэх хүсэлтээс татгалзсан шалтгааныг ерөнхий «өөрчлөлт орсон» бичгийн оронд тодорхой бичгээр
  харуулна: олдсонгүй, хаалттай, аль хэдийн гишүүн, аль хэдийн хүсэлт илгээсэн.
- Шалгалт:
  - Нэгдэх хүсэлтийн шийдвэр иргэнд мэдэгдэл очуулдгийг шалгах тест нэмэгдсэн.
  - Локал дээр бүтэн урсгалыг туршсан: иргэн хүсэлт илгээх, админ зөвшөөрөх, «Илгээсэн»-д
    «Зөвшөөрсөн» болох, хонхонд мэдэгдэл гарах, гишүүнчлэл үүсэх, хаалттай байгууллагаас татгалзах.
- «Хүсэлт» нь тухайн workspace-ийнх болсон.
  - Байгууллагад байхад «Ирсэн» нь иргэдээс байгууллагад аль ч апп-аар ирсэн бүх хүсэлтийг харуулна.
    Нэгдэх хүсэлтийг тэндээс шууд зөвшөөрнө эсвэл татгалзана.
  - Байгууллагын «Илгээсэн» нь иргэдэд илгээсэн `ask.` хүсэлтүүдийг, иргэн харсан эсэхтэй нь харуулна.
  - Хэрэгжилт: `registry.organisation_inbox`, `organisation_outbox` (migration 00176),
    `GET /admin/access/requests/inbox|outbox`.
  - Хоёр чиглэлийг локал дээр туршсан: иргэний хүсэлт байгууллагын «Ирсэн»-д, байгууллагын хүсэлт
    иргэний «Ирсэн»-д орж, иргэн нээхэд байгууллагын талд «Харсан» болдог.

## [1.90.0] - 2026-10-31

### Added — Хүсэлтийн нэгдсэн загвар (2026-10-31)

- [docs/REQUESTS.md](docs/REQUESTS.md) иргэн ба байгууллагын хоорондох бүх хүсэлтийг нэг
  урсгалаар тодорхойлно: Үйлчилгээ → Хүсэлт → үйлчлэгчийн «Ирсэн», хүсэгчийн «Илгээсэн» →
  Төлөв → мэдэгдэл.
- Хоёр тал ижил төлөвийн үг хэрэглэнэ: `nexus.RequestPending`, `RequestInProgress`,
  `RequestAccepted`, `RequestDeclined`, `RequestDone`, `RequestCancelled`. «Илгээсэн» зургаан
  төлөвийг бүгдийг нэр, өнгөтэйгөөр харуулж, байгууллагын хариуг (`Answer`) төлөвийн доор
  гаргана.
- `nexus.KindAsk`: иргэнээс юм хүсэх мэдэгдлийн `Kind` нь `ask` эсвэл `ask.`-аар эхэлнэ. Ийм
  мэдэгдэл «Ирсэн»-д гарна. Үгээр таамагладаг хуучин дүрэм хуучин аппуудад хэвээр үйлчилнэ.
- Байгууллага нэгдэх хүсэлтийг шийдэхэд иргэн мэдэгдэл хүлээж авна. Мэдэгдлийн холбоос нь
  «Илгээсэн» рүү хөтөлнө (`internal/workspace/access/joinrequests.go`). Өмнө нь иргэнд мэдэгддэггүй
  байсан.
- «Байгууллагад нэгдэх» цонхонд гурван арга нэмэгдсэн: байгууллагын QR-ыг уншуулах, урилгын код
  эсвэл холбоос оруулах, бүртгэлтэй байгууллагын жагсаалтаас нэрээр хайж сонгох
  (`GET /me/directory/organisations`). Жагсаалтад sandbox болон хаалттай байгууллага гарахгүй.
- Байгууллага иргэдэд нээлттэй эсвэл хаалттай байх тохиргоотой болсон. Үүнийг админ
  «Тохиргоо → Хандалт»-д шийднэ (`join_policy: "closed"`, migration 00175). Хаалттай байгууллага
  жагсаалтад гарахгүй, түүний QR хуудас хаалттай гэж харуулна, нэгдэх хүсэлтийг DB-ийн trigger
  татгалзана.

## [1.89.0] - 2026-10-31

### Added — «Хүсэлт», «Үйлчилгээ» цэс, аппын эрх, rail дээрх богино нэр (2026-10-31)

- **«Хүсэлт» цэс:** «Ирсэн», «Илгээсэн» хоёр тусдаа цэс байсныг байгууллага, хувь хүн
  хоёуланд нь inbox icon-той нэг «Хүсэлт» цэс болгож, тэр хоёрыг дотор нь tab болгосон
  (`/account/requests`, `/account/requests/outbox`). Хуучин `/account/inbox`, `/account/outbox`
  хаягууд шинэ рүүгээ шилжинэ (`frontend/next.config.ts`). Ирсэн-ээс «Мэдэгдэл» tab хасагдсан,
  учир нь мэдэгдэл хонхонд гардаг.
- **Аппын эрх:** console-ийн App Store-д (Локал) апп бүр «Эрх» товчтой болсон. Тэнд «Бүгд»
  эсвэл «Зөвхөн сонгосон» байгууллага, хувь хүн гэж сонгоно (`registry.app_audience`,
  migration 00174, `GET/PUT /api/platform/v1/catalog/audience/{id}`). Сонгогдоогүй нэгэнд апп
  Store-д харагдахгүй. Суулгах, асаах оролдлогыг татгалзана, gate хаалттай болж цэсэнд гарахгүй.
  Өгөгдөл нь хэвээр үлдэнэ ([docs/MODULES.md](docs/MODULES.md)).
- **Үйлчилгээ:** шинэ `place: "services"` (`nexus.PlaceServices`) болон `MenuDefinition.Description`/
  `Descriptions` нэмэгдсэн. Апп иргэнд үзүүлэх бүх үйлчилгээгээ ингэж зарлана. «Үйлчилгээ» дэлгэц
  (`/account/services`) тэдгээрийг аппаар бүлэглэж card болгон харуулна, утсанд icon grid болно.
  Энэ дэлгэц цэсэнд байнга харагдана, утсанд доод tab болсон.
  Тусдаа «Хүсэлт гаргах» үйлдэл хасагдсан. Аппуудын хүсэлтийн төрөл бүр, мөн гэрт
  «Байгууллагад нэгдэх» нь «Үйлчилгээ» дээр card болж гарна, хүсэлт тэндээс эхэлнэ.
- **Богино нэр:** manifest-д `short_name`/`short_names` (12 үсгээс ихгүй) нэмэгдсэн. Rail-ийн
  tile доор богино нэр, tooltip-д бүтэн нэр гарна. Богино нэр зарлаагүй апп нэрийнхээ эхний
  үгээр гарна («Баримт бичиг» → «Баримт»). `pkg/nexus`-д `MenuDefinition.AppShortName`
  нэмэгдсэн, энэ нь нэмэлт талбар тул хийх зүйлгүй.
- **Утас:** header брэндийн цэнхэр, tab bar цайвар шар болсон. Tab bar одоо «Самбар, Үйлчилгээ,
  Хүсэлт, (Гишүүд), Тохиргоо» гэсэн дараалалтай. Цэсэнд «Бусад»-ын оронд «Тохиргоо» бүлэг
  гарна, дотор нь «Ерөнхий», «Апп Дэлгүүр» гэсэн хоёр мөр байна.
- **Шалгалт:** байгууллага, хүний эрхийг шалгах DB тест нэмэгдсэн
  (`appinstall/audience_db_test.go`). Мөн console дээр хадгалах, дахин ачаалах, буцааж
  «Бүгд» болгох урсгалыг локал дээр шалгасан.

## [1.88.2] - 2026-10-31

### Fixed — Нэг сервер дээрх хоёр deployment багцын контейнерээ булаацалддаг байв (2026-10-31)

- Багцын контейнерийн нэр (`nexus-pkg-<slug>-<хувилбар>`) Docker host даяар нэг тул nexus.gerege.net ба
  enotary.mn хоёулаа «Баримт бичиг» 1.10.1-ийг суулгахад нэг нь нөгөөгийнхөө контейнерийг «үлдэгдэл» гэж
  устгаад нэрийг нь эзэлдэг байв; ялагдсан тал аппаа «Аппыг ачаалж чадсангүй» гэж нээж чадахгүй болов. Нэр
  одоо runner-ийн сүлжээгээр эхэлнэ (`<network>-pkg-<slug>-<хувилбар>`,
  `backend/internal/server/packagerunner/docker.go`).

## [1.88.1] - 2026-10-30

### Fixed — Утасны цэсэнд аппын бүх дэлгэц (2026-10-30)

- Утасны цэс суусан апп бүрийг ганц мөр болгодог байсан тул аппын эхний дэлгэцээс бусад нь (жишээ нь
  App Store-ын «Хянах дараалал») утаснаас хүрэх газаргүй байв. Нэгээс олон дэлгэцтэй аппын дэлгэцүүд одоо
  sidebar-ынх шиг аппын мөрийн доор гарна (`frontend/src/shell/workspace-phone.tsx`).

## [1.88.0] - 2026-10-30

### Added — Аппын Ирсэн, Илгээсэн, Тохиргоо нь платформынх (`MenuDefinition.Place`) (2026-10-30)

- **Дүрэм:** апп өөрийн Inbox, Outbox, Тохиргоо цэс зурахгүй. Цэсний мөрд `place` (`inbox`, `outbox`,
  `settings`) тавибал «Ирсэн» / «Илгээсэн»-д аппын нэрээр tab болж (багцын дэлгэц tab дотроо нээгдэнэ),
  эсвэл платформын «Тохиргоо» бүлэгт App Store-ын өмнө мөр болж гарна ([docs/MODULES.md](docs/MODULES.md)).
- **pkg/nexus:** `MenuDefinition.Place`, `PlaceInbox`, `PlaceOutbox`, `PlaceSettings` (нэмэлт; хийх зүйлгүй).
- Багцын дэлгэцийг холбох код `frontend/src/shared/package-screen.tsx`-д тусгаарлагдав.
- **Шалгасан:** backend `go test ./...`, frontend `vitest` (509) давсан.

## [1.87.0] - 2026-10-30

### Added — Ирсэн / Илгээсэн, аппын хүсэлтийн төрөл, «Тохиргоо» цэсний бүлэг (2026-10-30)

- **Ирсэн (Inbox):** байгууллага, хувийн гэр, консолд бүх аппын мэдэгдэл нэг дор (`/account/inbox`, `/cp/inbox`),
  «Хүсэлт» ба «Мэдэгдэл» гэсэн хоёр tab. Байгууллагад нэгдэх хүсэлтийг эрхтэй хүн эндээс шийднэ; консолд RP
  хүсэлтүүд, тиймээс консолын «RP өргөдөл» цэс хасагдав (хуудас нь Ирсэн-ээс нээгдэнэ). Хонхны «Бүгдийг харах» энд хөтөлнө.
- **Илгээсэн (Outbox):** тусдаа цэс (`/account/outbox`): бусдаас хүссэн зүйл ба төлөв, «Хүсэлт гаргах».
- **Аппын хүсэлтийн төрөл:** апп цэсийн мөрөө `request: true`-ээр хүсэлтийн төрөл болгон зарлана
  (`GET /menus/requests`); «Хүсэлт гаргах» тэдгээрийг аппаар нь бүлэглэж харуулна, гэрт «Байгууллагад нэгдэх» нэмэгдэнэ
  ([docs/MODULES.md](docs/MODULES.md)).
- **«Тохиргоо» цэсний бүлэг:** байгууллага, хувийн гэр, консолд «Ерөнхий» (tab-уудтай), байгууллагад «Холболтууд»,
  App Store хамгийн сүүлд. App Store-ын тусдаа хавтан хасагдав.
- **Аппын цэс:** платформын самбарт суусан аппуудын цэсний бүлэг «Байгууллага» / «Миний гэр» ба «Тохиргоо»-ны
  дунд орно; app bar-ын аппын icon дээр дарахад зөвхөн тэр аппын цэс харагдана.
- **App Store-ын Локал / Глобал:** байгууллага ба хувийн гэрийн App Store-д хоёр tab: Локал нь энэ суулгацын
  дэлгүүр, Глобал нь бүх каталог (`?scope=global`); локалд нэмэгдээгүй аппыг суулгахгүй, тэмдэглэж харуулна.
- **package-runner:** digest-ээр бэхэлсэн image daemon-д аль хэдийн байвал дахин татахгүй (registry-ийн эрх хэрэггүй).
- **`make dev-packages`:** локалд багц апп ажиллуулах — API ба package-runner Docker-т нэг network дээр ([docs/PACKAGES.md](docs/PACKAGES.md)).
- **Хэрэглэгчийн цэс:** нэрийн доор имэйл гарахгүй; эрх нь байгууллагын картанд.

### Changed — «Эрүүл мэнд» богино нэр; платформын төлөв консолд, workspace-ийн хөлд нээлттэй апп (2026-10-30)

- **Эрүүл мэнд:** консолын Хянах самбарын гурав дахь tab ба цэсний мөр «Эрүүл мэнд» гэнэ; хуудасны гарчиг
  «Платформын эрүүл мэнд» хэвээр (`frontend/src/features/console/dashboard-tabs.tsx`, `console-phone.tsx`).
- **Sidebar-ын хөл:** дарахад Төлөв / Хувилбар / Сервер гардаг хэсэг операторын консолд шилжив
  (`frontend/src/shell/system-status.tsx`). Байгууллага, хувийн гэрийн хөл зөвхөн мөр: Platform нээлттэй үед
  «Gerege Nexus v…», өөр апп нээлттэй үед тухайн аппын нэр ба суусан хувилбар.
- **Шалгасан:** backend `go test ./...`, frontend `vitest` (506) бүгд давсан; локал browser-оор шалгасан.

## [1.86.0] - 2026-10-30

### Changed — Утсан дээр консол, байгууллага, хувийн гэр нэгдсэн mobile загвараар (2026-10-30)

- **Юу:** 768px-ээс нарийн дэлгэц (ба embed шугам) «Mobile App — нэгдсэн prototype»-ийн дагуу нэг frame-тэй
  (`frontend/src/shell/phone-frame.tsx`): дээд мөрөнд лого (цэс нээнэ), ажлын орчин сонгогч (доороос гарах sheet,
  «Гарах»), хонх; дэд хуудсанд логоны оронд «‹», сонгогчийн оронд гарчиг. Цэс зүүнээс — хэрэглэгч, бүлгүүд,
  Харанхуй горим, гарах. Доод tab: консол — Самбар · Оператор · Байгууллага · Хэрэглэгч · Тохиргоо; байгууллага —
  Самбар · Дэлгүүр · Гишүүд · Тохиргоо; хувийн гэр — Самбар · Дэлгүүр · Тохиргоо.
- **Дэлгэцүүд:** консолын самбар (Профайл / Үйл явдал / Эрүүл мэнд), Операторууд (урих, эрх, түдгэлзүүлэх sheet),
  Хэрэглэгчид (шүүлтүүр, дэлгэрэнгүй sheet), Байгууллагууд, RP өргөдөл, Тохиргоо; байгууллагын самбар (Эхлэлийн 4
  алхам), Үйл явдал, Дэлгүүр, Гишүүд, Тохиргоо; хувийн Тохиргоо (бүлэглэсэн мөрүүд, Аюулгүй байдал самбараас
  энд шилжив); нэвтрэх. Нийтлэг хэсгүүд `frontend/src/shared/phone-ui.tsx`, `phone-bar.tsx`, `phone-events.tsx`.
- **Сонгодог болсон:** байгууллагын ба хувийн цагийн бүс, хэл, валют чөлөөт текст биш, жагсаалтаас сонгоно
  (`frontend/src/shared/intl-choices.ts` — браузерын `Intl` жагсаалт).
- **Мөн:** Chrome монгол `RelativeTimeFormat`-гүй тул «2 цагийн өмнө» гараар; хүснэгт утсан дээр карт болно;
  товч, tab дор хаяж 44px. Desktop өөрчлөгдөөгүй.
- **Оруулаагүй (API алга):** байгууллагын профайлын хувь ба «Баталгаажуулах», онлайн байдал, хэрэглэгчийн эрх солих /
  түдгэлзүүлэх, гишүүнийг имэйлээр урих, операторын Passkey ба мэдэгдлийн тохиргоо.
- **Шалгасан:** frontend `vitest` бүгд давсан; дэлгэц бүрийг локал 390–500px өргөнд нээж шалгасан.

### Changed — App Store: локал жагсаалт глобал каталогоос гараар бүрдэнэ (2026-10-30)

- **Юу:** байгууллагын App Store (`/store/apps`, хувийн `/me/apps`) ба консолын App Store (`/cp/apps`) глобал
  каталогийн (appstore.gerege.net) бүх аппыг биш, зөвхөн **локал** аппуудыг санал болгоно: оператор глобал каталогоос
  хайж нэмсэн апп, мөн энэ binary-д компайлдсан ба түгээлтийн default аппууд (мөргүйгээр локал). Локал биш аппыг
  суулгах, идэвхжүүлэх хүсэлт «апп олдсонгүй» (404) гэж татгалзана. `registry.tenant_app_access` (байгууллагын
  зөвшөөрсөн аппууд) дээр нь хэвээр үйлчилнэ.
- **Консол:** `/cp/apps` «Локал» ба «Глобал» табтай, хоёуланд нь «Бүгд / Консол / Байгууллага» шүүлтүүр. Локал:
  консолын аппууд суулгах/идэвхжүүлэх товчтойгоо, байгууллагын аппууд «Хасах»-тай. Глобал: хайлт, мөр бүрт «Нэмэх»
  эсвэл «Локалд байгаа». API: `GET /api/platform/v1/catalog/global?q=&kind=`, `GET /catalog/local`,
  `POST /catalog/local {app_id, reason}`, `DELETE /catalog/local/{id}` — бичих нь `settings.write` эрхтэй
  операторт, операторын аудитад `catalog.local_add` / `catalog.local_remove`.
- **Хасах:** апп зөвхөн дэлгүүрээс гарна — суусан байгууллага, өгөгдөл, цэс, автомат шинэчлэл нь хэвээр; суусан
  аппуудын дэлгэц дээр унтрааж, устгаж болно. Унтраасны дараа дахин идэвхжүүлэхийн тулд локалд буцааж нэмнэ.
- **Хаана:** migration `00173_local_app_store.sql` (`registry.local_apps`: `app_id`, `kind` = `console` |
  `organisation`, `added_by`, `added_at`); дүрэм `backend/internal/platform/catalog/local.go`,
  `backend/internal/workspace/appinstall/local.go`, `backend/internal/console/catalog/local.go`; UI
  `frontend/src/features/console/app-store.tsx`, `global-apps.tsx`.
- **Байгаа өгөгдлийн сан:** migration өнөөдөр хаана ч суусан аппуудыг (байгууллага, хувь хүн → `organisation`,
  консол → `console`) локал жагсаалтад оруулна — ашиглагдаж буй апп алга болохгүй. `registry.apps`-д мөргүй id
  (консолын цөмийн аппууд) алгасагдана.
- **Шалгасан:** seed-ийн DB тест, дэлгүүрийн шүүлт (нэмээгүй апп жагсаалтад гарахгүй, суухгүй; компайлдсан нь
  гарна), нэмэх/хасах handler (эрх, аудит), frontend-ийн табууд, шүүлтүүр, «Нэмэх»; backend `go test -p 1 ./...`
  шинэ сан дээр, frontend `vitest` бүгд давсан.
- **Локал хөгжүүлэлт:** `make dev-backend` глобал App Store-той холбогдоно (`APP_CATALOG_URL=https://appstore.gerege.net/api/v1/registry`,
  нийтийн түлхүүр нь `/.well-known/appstore-keys.json`-оос) — консолын «Глобал» табаас апп нэмж туршина.
- **Migration-ы дугаар:** main-д `00171_a_notification_may_only_ring` орсон тул энэ migration `00173` боллоо.
  Branch-ийг 00171 гэж хэрэгжүүлсэн локал DB-д goose 00171-ийг (мэдэгдэл) алгасна — тийм DB-г дахин үүсгэнэ.

### Removed — Wallet ба mini app консолын дэлгэц цөмөөс гарав (2026-10-30)

- **Юу:** `mn.gerege.bank` (Gerege Wallet) ба `mn.gerege.miniapp` (mini app-ын хөгжүүлэгчийн консол, төлбөр,
  review дараалал)-ын бүх дэлгэц, клиент, орчуулга, тест цөмөөс устав: `/apps/bank`, `/apps/miniapp`,
  `/account/wallet`, `/account/miniapps`, `/dev/miniapp`, нийтийн төлбөрийн `/pay/*` хуудас (ба AASA-ийн `/pay/*`,
  `BRAND_IOS_APP_URL`). Хүний гэрийн хэтэвчийн картууд, «Гүйлгээ» таб, mini app-ын мөр, mobile шугамын «Хэтэвч»
  таб ба дэлгэц, хөгжүүлэгчийн тоймын «Mini апп ба төлбөр» карт хамт гарав.
- **Яагаад:** Wallet нь App Store-оос суудаг бие даасан mini app болж тусдаа репод хөгжинө.
- **Үлдсэн:** ерөнхий mini app хост — `/apps/ext/[slug]`, `POST /miniapps/{slug}/launch`, guest протокол,
  `miniapp-sdk.js`, embed шугам ([Mini app](docs/MINI_APPS.md)). `launchMiniApp` клиент
  `frontend/src/shared/miniapp-launch.ts` руу шилжив.
- **Native:** iOS, Android-ын доод табаас «Хэтэвч» хасагдав (Нүүр · Баримт · Скан · Апп).
- **Анхаар:** geregeapp.mn (`app-gerege-nexus`) энэ цөмийн `web` образыг ашигладаг тул шинэ образ руу шилжвэл
  bank, miniapp-ын дэлгэцгүй болно.
- **Шалгасан:** `tsc`, `eslint`, `vitest` (бүтэн), `next build`, Android unit тест, iOS build, `go build`,
  `go test ./internal/workspace/pushtokens/...`.

## [1.85.0] - 2026-10-30

### Added — Хүн профайлаасаа и-мэйлээ солино; мэдэгдэл и-мэйлээр явах эсэхийг модуль хэлнэ (2026-10-30)

**Юу:** хуучин репод (`nexus-gerege-private`) хөлдөөсний дараа гарсан 1.83.0, 1.83.1 энэ репод орж ирэв.

- **И-мэйл солих:** «Нэвтрэх нэр ба нууц үг» картын эхний мөр «И-мэйл». Шинэ хаяг руу 6 оронтой код
  (10 минут, 5 оролдлого, 60 секунд тутам дахин) — `GET /profile/email`, `POST /profile/email/start`,
  `POST /profile/email/confirm`. Платформын зохиосон хаяг (`*.invalid`, `<тоо>@gemail.com`) нүүр,
  мэндчилгээнд харагдахаа болив (`src/shared/shown-email.ts`).
- **Мэдэгдлийн и-мэйл:** `nexus.Notification.SendEmail`. Мэдэгдэл анхдагчаар зөвхөн хонхоор; модуль
  `SendEmail: true` гэвэл баталгаажсан хаягтай хүнд и-мэйлээр давхар явна. Хувийн Тохиргоонд «И-мэйлээр
  ирэх мэдэгдэл» карт (`GET /me/notifications/email-kinds`).

**Яагаад:** хуучин репогийн 1.83.0 production-д ажиллаж байсан; 1.84.0 (энэ репо) түүнийг агуулаагүй тул
шилжилтээр и-мэйл солих боломж алга болсон байв.

**Migration-ы дугаар:** production-ий өгөгдлийн сан хуучин репогийн `00170_a_person_changes_their_email`-ийг
аль хэдийн хэрэгжүүлсэн (goose хувилбар 170), тиймээс энэ репогийн `00170_a_sandbox_is_named_by_its_person`
алгасагдаж байв. Одоо: 00170 — и-мэйл (production-тэй ижил), 00171 — `notification_may_only_ring`,
00172 — sandbox-ийн нэр. 1.83.0/1.84.0-аар 00170-г sandbox болгож хэрэгжүүлсэн локал DB-д `user_id` багана
байхгүй — тийм DB-г дахин үүсгэнэ.

**Distribution-уудад:** `nexus.Notify`-гаар и-мэйл явуулдаг байсан мэдэгдэлд `SendEmail: true` нэмнэ —
үгүй бол зөвхөн хонхонд очно.

**Шалгасан:** `go test ./...` шинэ PostgreSQL дээр (`TEST_DATABASE_REQUIRED=1`, migration 172 хүртэл);
`tsc`, `eslint`, `vitest` (699); `native-apps/sync-i18n.sh`.

## [1.84.0] - 2026-10-30

### Changed — хянах самбар, тохиргоо: байгууллага, хувь хүн, консол (2026-10-30)

- **Байгууллагын Хянах самбар:** «Профайл» (тоймын картууд) ба «Үйл явдал» (мэдэгдлийн хажууд, ижил өргөнтэй). Үйл
  явдлын мөр дунд баганадаа юу болсныг үгээр (сольсон байгууллагууд, апп, нэвтрэх арга) — картын өргөнөөр.
- **Байгууллагын Тохиргоо** (`/settings`, цэсэнд нэг мөр, табууд нь доор нь): «Бүртгэл» (эхний таб — бүртгэлийн
  маягт, үндсэн тохиргоо, хаалга; засварлах нь админд), «Эрхийн тохиргоо», «Холболтууд» (админд). Байгууллагын
  хуудас хувийн гэрээс нээгдвэл session байгууллага руу шилжинэ (`OrganisationOnly`).
- **Хувийн гэр:** «Аппууд» таб хасагдав (аппууд «Профайл»-ын карт). Хувийн Тохиргоо: «Бүртгэл» (эхэнд — нэр, утас,
  хэл, цагийн бүс, нэвтрэх арга, passkey, хоёр шатлалт, бүртгэлээ устгах) ба «Харагдах байдал»
  (`/account/settings/appearance`).
- **Консол:** Хянах самбар хэрэглэгчийн самбарын загвараар — «Профайл», «Үйл явдал» (идэвхтэй дохиотой мэдэгдлийн
  картын хажууд), «Платформын эрүүл мэнд» (`/cp`) гурван таб, мэндчилгээ дээр нь; эрүүл мэнд цэсэнд тусдаа мөргүй.
  «Операторууд» цэсэнд «Хянах самбар»-ын дараа, хоёрдугаарт.
  Тохиргоо 10 табаас 4: «Бүртгэл» (операторын нэр, нууц үг, eID), «Платформ» (Ерөнхий, Нэвтрэлт, AI, AI туслах,
  Хяналт, Холболтууд — нэг хуудсанд, «Бүгд»-ээр шүүнэ), «Зарлал», «Шинэчлэл». App Store цэс, табаас хасагдав
  (`/cp/apps` хуудас хэвээр). Хэрэглэгчийн цэс: «Профайл», «Тохиргоо». Хуучин хаягууд шинэ байрлал руу шилжинэ.
- **Цэс:** «Хянах самбар», «Тохиргоо»-ын табууд цэсэнд мөрийнх нь доор — гурван орчинд.
- **Edge дэлгэц:** production биш орчинд (`ENVIRONMENT` ≠ `production`, жишээ нь локал) төхөөрөмжийн шугамын
  дэлгэцүүд (desktop, mobile, kiosk) үргэлж гарна; production-д консолын `platform.edge_views` тохиргоогоор.

### Removed — urtuu ба egov репоос гарав (2026-10-30)

- **urtuu (Өртөө), egov:** энэ репоос бүрэн гарав — тусдаа апп болж хөгжинө. Frontend-ийн өртөөний дэлгэц, клиент,
  орчуулга (backend route-ууд нь аль хэдийн байхгүй байсан), egov-ийн эрхийн дүрс ба шошго устав. Хүснэгтүүд нь
  `00078`/`00087`-оор аль хэдийн устсан.

### Changed — migration-ууд нэг суурь файлд (2026-10-30)

- **Юу:** `backend/db/migrations/` дахь 00001–00169-ийн 168 файл (urtuu, egov-ийнх ч мөн) нэг
  `00169_baseline.sql`-д нэгтгэгдэв: хуучин файлуудаас үүссэн өгөгдлийн сангийн `pg_dump` (schema, анхны өгөгдөл)
  ба role, өгөгдлийн сангийн тохиргоо. 00170-аас хойш ердийнх шиг.
- **Байгаа өгөгдлийн сан:** 00169 хүртэл ажилласан тул goose суурийг алгасна — «no migrations to run» (production-той
  ижил хуулбар дээр шалгасан). Суурийг буцаах (Down) зориуд хориотой.
- **Шалгасан:** шинэ сан суурь файлаас 0.3 секундэд; хуучин файлуудаас үүссэнтэй хүснэгт, функц, trigger, policy, эрх,
  default privilege, role, тохиргоо ижил; `pg_dump`-ийн ялгаа зөвхөн CHECK-ийн хэвлэх хэлбэр. Backend-ийн бүх тест
  (DB-тэй) суурь файлаас үүссэн сан дээр давсан.
- **Түүх:** файл бүрийн шалтгаан git түүхэд (`git log -- backend/db/migrations`).

## [1.83.0] - 2026-10-30

### Changed — Шинэ репо, шинэ module зам (breaking)

- **Юу:** nexus.gerege.net `gerege-systems/nexus` репоноос гарна (`nexus-gerege-private` archive болно). Go module
  зам `github.com/gerege-systems/nexus-gerege-private/backend` → `github.com/gerege-systems/nexus/backend`; image-ууд
  `ghcr.io/gerege-systems/nexus/{backend,frontend}`. Distribution бүр import ба `go.mod`-оо шинэ зам руу солих ёстой
 . Өгөгдлийн сан өөрчлөгдөхгүй.

### Changed — хувийн байгууллага бусад tenant-тай адил харагдана (2026-10-30)

- **Юу:** хүний sandbox байгууллагын нэр « · Sandbox» дагаваргүй — хүний нэр л (жишээ нь «Батболд»). Сэлгэгч,
  профайлд тусдаа «Sandbox» тэмдэг байхгүй; бусад tenant шиг нэр + slug. Профайлын гарчиг, товч «Хувийн
  байгууллага» (англиар «Personal organisation»). Ажиллагаа өөрчлөгдөөгүй: зөвхөн test горим, хуулийн нэр, регистр,
  ТТД-гүй.
- **Өгөгдөл:** migration `00170_a_sandbox_is_named_by_its_person.sql` — `registry.found_sandbox` дагаваргүй; байгаа
  sandbox-ын « · Sandbox» дагаврыг арилгана (Down буцааж нэмнэ).
- **Хамаарахгүй:** mini app-ын «sandbox» (тест төлбөрийн орчин) — өөр ойлголт.

### Changed — sandbox-гүй хүнд 204 (2026-10-30)

- **`GET /api/v1/me/sandbox`:** туршилтын байгууллагагүй хүнд `404 no_sandbox` биш `204` хариулна — байхгүй нь алдаа
  биш, хариулт; самбар бүр ачаалалд браузерын консолд улаан алдаа үлдээдэг байв. Вэб клиент 204-ийг `null` гэж уншина.

### Changed — сүлжээгүй хуудас шинэ загвараар (2026-10-30)

- **Юу:** сүлжээгүй үед гарах хуудас (`public/offline.html`) «багангүй» загварын өнгө, хэлбэрийг авлаа: индиго
  товч (`#3f43bb`), Inter, 16px булантай карт, `#f5f6fa` дэвсгэр. Харанхуй горим платформын өнгөөрөө үлдэнэ.

### Changed — frontend бүтэц: src/app, features, shell, shared (2026-10-30)

- **Юу:** `frontend/` шинэ бүтэцтэй боллоо: `src/app` (route), `src/features/<нэр>/` (feature бүрийн дэлгэц,
  `api.ts`, туслах), `src/shell/` (хүрээ: layout, цэс, theme, icon), `src/shared/` (API client, i18n, hook,
  motion, brand). `components/`, `lib/` хасагдсан; файлын нэр kebab-case; Prettier (`npm run format:check` CI-д).
- **Дүрэм:** `tests/structure.test.mjs` — shared дээш import хийхгүй; feature хоорондын болон shell → feature
  import жагсаалтаар (шалтгаантай); 500 мөрөөс урт файл, 30 мөрөөс урт `page.tsx` томрохгүй.
  Файл зөөх: `node scripts/move-files.mjs <map.json>`. Дэлгэрэнгүй: `frontend/AGENTS.md`.
- **Ажиллагаа:** өөрчлөгдөөгүй — URL жагсаалт хуучин репотой ижил (`scripts/parity.sh`), CSS bundle байт
  тутамд ижил, build, unit, Playwright тест бүгд.
- **Дараа нь:** 3b нэг API давхарга, 3c theme, 3d нимгэн хуудас.

### Fixed — eID mock rail: CA руу юу ч явахгүй (2026-10-30)

- **Юу:** `EID_MOCK_MODE` горимд `/me/representations` 502 өгдөг байв: байгууллагын төлөөллийг `eidmongolia`
  үйлчилгээ өөрийн client-ээр уншдаг, тэр нь зөвхөн `EID_SIGN_MOCK_MODE`-ийг хардаг тул жинхэнэ CA руу RP нууцгүй
  явж 401 авдаг байв. Өмнөх засвар зөвхөн `identity/eid`-ийн client-ийг mock болгосон, тэр нь ч жинхэнэ client-ийг
  embed хийж хоёрхон method-ийг дарж бичсэн тул бусад нь CA руу явах боломжтой байв.
- **Шийдэл:** нэг `rp.Mock` (`backend/internal/platform/eid/rp/mock.go`) — `rp.Client`-ийн method бүрийг
  хэрэгжүүлнэ, юу ч embed хийхгүй (шинэ method нэмбэл compile хийгдэхгүй). eID client бүтээдэг хоёр үйлчилгээ
  хоёулаа mock горимд түүнийг авна. `EID_MOCK_MODE` гарын үсгийн mock-ийг ч асаана. `make dev-backend`
  `EID_MOCK_MODE=true`-тэй ажиллана (docker-compose-тэй адил).
- **Демо байгууллага:** mock иргэний төлөөлөл «Демо ХХК» (регистр `1234567`) — локалд байгууллага нээж турших.
- **Шалгасан:** `TestTheMockRailNeverReachesTheCA`, `TestEIDMockModeKeepsRepresentationsOffTheCA` — CA-г
  орлох сервер ямар нэг хүсэлт ирвэл тестийг унагана; хуучин кодон дээр
  `GET /organization/representations/...` гэж унасан.

### Added — хөгжүүлэлтийн mock нэвтрэлт (2026-10-30)

- **Юу:** eID mock горимд (`EID_MOCK_MODE`) бөгөөд `ENVIRONMENT` нь production биш үед `/login` дээр «Dev: sign in as
  AA90010111» товч гарна — нэг товшилтоор mock иргэнээр нэвтэрнэ. API `/auth/sso/config`-д `mock_login` гэж хариулна.
- **Mock eID бичлэг:** mock горимд профайлын eID дэлгэцүүд (`/profile/eid/*`: товч мэдээлэл, гэрчилгээ, төхөөрөмж,
  үйл ажиллагаа, хүүхэд, төлөөлөл) жинхэнэ CA руу биш mock-оос хариулна — өмнө нь RP нууцгүй тул 502 өгдөг байв.
- **Яагаад:** локал хөгжүүлэлтэд QR, утас хүлээлгүй нэвтрэх, eID дэлгэцүүдийг харах.
- **Хаана:** `backend/internal/workspace/identity/sso.go`, `frontend/src/features/auth/mock-login.tsx`.
- **Шалгасан:** `TestSSOConfigOffersMockLoginOnlyOnADevelopmentMockRail` (production-д гарахгүй), `tests/mock-login.test.tsx`, локал браузерт.

### Changed — консолын App Store-д цөм апп мэт харагдахгүй (2026-10-30)

- **Юу:** «Платформ», «Тохиргоо» нь апп биш, цөм өөрөө — консолын App Store-ийн жагсаалтад «цөмийнх» карт болж
  харагдахаа больсон. Дэлгэцүүд нь (байгууллага, хүмүүс, операторууд, тохиргоо, App Store) хэвээр. Ops — цөмийн
  суулгаж/устгаж болдог апп — жагсаалтад үлдэнэ.

### Changed — backend бүтэц: server, platform, workspace, console, testutil (2026-10-30)

- **Юу:** `backend/internal` шинэ бүтэцтэй боллоо. `kernel` → `platform` (eID нь `platform/eid/{rp,sign,flow}`,
  `gemini` → `platform/llm/gemini`, `memo` → `platform/cache/memo`, `appcatalog` → `platform/catalog`);
  `operator` → `console`; `person` → `workspace/person`; `pkg/host`-ийн угсралт ба `workspace/app` →
  `internal/server`, `internal/server/app`. `pkg/host` нь `Run` ба `Options` л үлдсэн нимгэн хаалга.
  Хоосон `internal/apps` хасагдсан. DB тест бүр нэг `TEST_DATABASE_URL`-ийг `internal/testutil`-ээр уншина.
- **Яагаад:** нэг ойлголт нэг газар, нэг угсралтын цэг.
- **Ажиллагаа:** өөрчлөгдөөгүй — `api.txt`, `routes.txt` нэг ч мөр өөрчлөгдөөгүй, `route_chains.txt` зөвхөн
  багцын замаар; `scripts/parity.sh` хуучин репотой таван шалгалтаар ижил.
- **Шалгасан:** импортын дүрмийн тестүүд (`internal/planes_test.go`, `internal/workspace_layers_test.go`),
  бүх Go тест DB-тэй, canary `host.Run` дуудлагыг хөрвүүлнэ.

### Changed — frontend нэг API давхарга: request(), ApiError, useResource (2026-10-30)

- **Юу:** бүх HTTP дуудлага `frontend/src/shared/api/request.ts`-ийн нэг `request()`-ээр явна: core, console,
  documents, esign, miniapp, reports client-үүд, server-side болон хуудасны дуудлагууд. Алдааны нэг төрөл
  `ApiError` (401 → `Unauthorized`); серверийн алдааны бичвэрийг нэг `refusal()` задлана.
- **Дүрэм:** `fetch` зөвхөн `request.ts`-д (ESLint шалгана). 15 дэлгэц ачаалах төлөвөө `useResource`-ээр
  авдаг; гараар ачаалдаг 22 дэлгэц `tests/structure-allowlist.json`-д (`handLoaded`) шалтгаантайгаар
  жагсаагдана. Энэ жагсаалт зөвхөн багасна (`tests/structure.test.mjs` хамгаална).
- **Ажиллагаа:** дуудлага бүр `Accept-Language` илгээнэ; `Content-Type: application/json` зөвхөн string body-д.
  Серверээс алдааны бичвэр ирээгүй үед нөөц бичвэр нэгдсэн: `request failed with <status>` (өмнө "Request
  failed" эсвэл "HTTP <status>"). Бусад ажиллагаа өөрчлөгдөөгүй.

## [1.82.0] - 2026-10-29

- Шинэ репо `gerege-systems/nexus`-ийн эхлэл. 1.82.0 хүртэлх бүх түүх:
  `gerege-systems/nexus-gerege-private` (archive).
