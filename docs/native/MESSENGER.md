# Nexus Messenger — macOS ба iOS апп

`NexusMessenger` — платформын мессенжерийг ([MESSAGES.md](../MESSAGES.md), [MESSAGES_P2P.md](../MESSAGES_P2P.md))
тусдаа апп болгосон хувилбар. Nexus Work (macOS) ба Nexus (iOS)-ийн **ижил эх код**, ижил нимгэн бүрхүүл;
ялгаа нь эхлэх хуудас, нэр, bundle ID, icon, нэвтрэх дэлгэцийн үг л.

[Баримтын төв](../README.md) · [macOS](MACOS.md) · [iOS](IOS.md) · [Бүрхүүлийн гэрээ](../SHELL_CONTRACT.md)

## Товчоор

| | macOS | iOS / iPadOS |
| --- | --- | --- |
| Target / scheme | `NexusMessenger` (`desktop/macos/project.yml`) | `NexusMessenger` (`mobile/ios/project.yml`) |
| Нэр | «Nexus Messenger» | Home screen: «Messenger» (`BRAND_MESSENGER_DISPLAY_NAME`), апп дотор «Nexus Messenger» |
| Bundle ID | `mn.gerege.nexus.messenger` | `mn.gerege.nexus.messenger.ios` (`BRAND_MESSENGER_BUNDLE_ID`) |
| URL scheme (e-ID app2app буцах) | — | `gerege-messenger` (`BRAND_MESSENGER_URL_SCHEME`) |
| Icon | `MessengerIcon` (macOS хэлбэр, ил тод захтай) | `MessengerIcon` (1024) |
| Эхлэх хуудас | `/account/messages` (Info.plist `StartPath`) | мөн адил; эхний таб «Мессеж» (`StartTitle`, `StartSymbol`) |
| Барих | `SCHEME=NexusMessenger ./build.sh` | `SCHEME=NexusMessenger ./build.sh` |

## Яаж ажилладаг вэ

- **Ганц шийдвэр — `StartPath`.** `SignInIntent.startPath` (`EIDLoginWidget.swift`) Info.plist-ийн `StartPath`-ыг
  уншина, байхгүй бол `/work`. Ажлын муж (macOS `PlatformView`, iOS `MobilePlatformPage`) тэндээс эхэлнэ;
  `AppConfig.isMessenger` нь нэвтрэх дэлгэцийн лого (`MessengerLogo`), уриа, гурван картыг сонгоно.
- **Work-ийн хүрээ биш.** WebView-ийн User-Agent-д `NexusMessenger/<хувилбар>` (`AppConfig.messengerUserAgent`,
  `applicationNameForUserAgent`). Вэб (`src/shell/messenger-app.ts`) үүнийг хармагц `WorkShell` Work-ийн цэсний оронд
  мессенжерийг цонх дүүрэн зурна: самбарын толгой, «Харилцаа»-ны зүүн цэсгүй, жагсаалт (340px) ба яриа
  (`app/messages.css`, `.nx-messenger-app`); macOS-ийн гарчиггүй цонхонд жагсаалтын дээд талд цонхны товчлуурын зай.
- **Мессенжерийн бүх чадвар вэбийнх:** P2P файл (WebRTC, OPFS), шифрлэгдсэн түр relay, swarm, «Уншсан»,
  «бичиж байна…». WKWebView (iOS 16+, macOS 14+) WebRTC DataChannel ба OPFS-ийг дэмждэг тул native код нэмэгдээгүй.
  Мессенжер нээлттэй байх хугацаанд тухайн төхөөрөмж файлаа бусдад өгнө ([MESSAGES_P2P.md](../MESSAGES_P2P.md#4-р-шат-swarm)).
- **Нэвтрэлт, Keychain, Face ID / Touch ID** — Nexus апптай ижил. Хоёр апп тус тусдаа нэвтэрнэ (гарын үсэгтэй
  build-д Keychain, cookie сан аппын өөрийнх).
- Ажлын мужаас байгууллагын мессеж рүү шилжих нь вэбийн ажлын орчин солих замаар (`/org/<slug>/messages`).

## Хийгдээгүй (шаардлага)

| Юу | Юу хэрэгтэй |
| --- | --- |
| **Push мэдэгдэл** (шинэ мессеж) | Apple Developer-ийн APNs `.p8` түлхүүр → backend `APNS_KEY_PATH`, `APNS_KEY_ID`, `APNS_TEAM_ID`; апп `registerForRemoteNotifications` → `POST /api/v1/push-tokens` (`app_id` = bundle ID), `aps-environment` entitlement. Backend тал (`pushtokens`) бэлэн |
| **e-ID app-to-app буцах** (iOS, нэг утсан дээр) | `EID_APP_CALLBACKS`-д `gerege-messenger://auth`, e-ID RP-ийн `callback_hosts`-д мөн. Тэр хүртэл QR ба РД-ээр push нэвтрэлт ажиллана |
| **Universal links** | `apple-app-site-association`-д `mn.gerege.nexus.messenger.ios` app ID (`/account/messages*`) |
| **App Store** | App Store Connect-д хоёр шинэ апп бүртгэх, screenshot, тайлбар |
| **Арын горим (iOS)** | iOS апп арын горимд WebRTC-г зогсооно: файл өгөх нь апп нээлттэй үед л; түр relay энэ цоорхойг нөхнө |
