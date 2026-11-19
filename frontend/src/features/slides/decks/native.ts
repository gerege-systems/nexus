import type { Deck } from "../types";
import iosSignIn from "../shots/ios-sign-in.jpg";
import macosSignIn from "../shots/macos-sign-in.jpg";

const deck: Deck = {
  slug: "native",
  eyebrow: "Native апп",
  title: "Native клиентүүд",
  description: "macOS, Windows, iOS, Android: нэвтрэлт нь native, ажил нь вэбийн Work — нэг гүүр, нэг гэрээ.",
  hosts: ["macOS", "Windows", "iOS / iPadOS", "Android"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Nexus · Native апп",
      title: "Нэг бүтээгдэхүүн, дөрвөн *клиент*",
      sub: "Нимгэн бүрхүүл: нэвтрэлт ба Тохиргоо native, нэвтэрсний дараах бүх дэлгэц вэбийн Work (/work).",
      tags: ["SwiftUI", "WinUI 3", "Jetpack Compose", "window.GeregeShell"],
      meta: "Улаанбаатар · 2026",
    },
    {
      kind: "statement",
      eyebrow: "Асуудал",
      title: "Гараар хуулсан гүүр чимээгүй *салбарладаг*",
      pill: "macOS жилийн турш handler бүртгэсэн ч ямар ч клиент window.GeregeShell-ийг тодорхойлоогүй",
    },
    {
      kind: "statement",
      eyebrow: "Хариу",
      title: "Native нь нэвтрэлтийг, вэб нь *ажлыг* эзэмшинэ",
      pill: "Шинэ native хуудас бүү нэм — вэб дээр хий, хэрэгтэй бол гүүрт method нэм",
    },
    {
      kind: "shots",
      eyebrow: "Дэлгэц",
      title: "Нэвтрэх дэлгэц нь *native*, загвар нэг",
      shots: [
        {
          src: macosSignIn.src,
          width: macosSignIn.width,
          height: macosSignIn.height,
          alt: "Nexus Work macOS аппын нэвтрэх дэлгэц: e-ID-ээр нэвтрэх товч, гурван алхам",
          caption: "macOS · Nexus Work",
          device: "desktop",
        },
        {
          src: iosSignIn.src,
          width: iosSignIn.width,
          height: iosSignIn.height,
          alt: "Nexus iOS аппын нэвтрэх дэлгэц: e-ID-ээр нэвтрэх, и-мэйлээр нэвтрэх",
          caption: "iOS · Nexus",
          device: "phone",
        },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Нэр",
      title: "Нэр платформыг биш, *шугамыг* нэрлэнэ",
      cards: [
        { tag: "NexusDesktop", title: "macOS ба Windows", text: "Хүн хоёртой ижил харьцдаг тул нэг апп, нэг нэр — «Nexus Work»." },
        {
          tag: "NexusMobile",
          title: "iOS ба Android",
          text: "Home screen дээр «Nexus»: native нэвтрэлт, дараа нь вэбийн Work бүтэн дэлгэцээр.",
        },
        { tag: "NexusKiosk", title: "Захиалгатай", text: "UA тэмдэгт GeregeShell/kiosk — клиент хараахан байхгүй." },
      ],
      takeaway: "Иргэний харах нэр нь эдгээрийн аль нь ч биш — Gerege Nexus. Эх: shared/device_lines.json.",
    },
    {
      kind: "cards",
      eyebrow: "Зарчим",
      title: "Клиент бүрд ижил *гурван* дүрэм",
      cards: [
        { tag: "1", title: "Клиентэд secret байхгүй", text: "Хөтөчтэй ижил нийтийн /api/… route. RP-ийн нууцыг зөвхөн web сервер барина." },
        {
          tag: "2",
          title: "Snapshot ба session тусдаа",
          text: "Хамгаалагдсан санд зөвхөн «хэн нэвтэрсэн». Session нь webview-ийн cookie санд — HttpOnly session_token.",
        },
        { tag: "3", title: "Нэр монголоор", text: "Гэрчилгээнд латин галиг; дэлгэцийн нэр poll-ын identity-ээс, нэмэлт дуудлагагүй." },
      ],
      takeaway: "Апп сүлжээгүй ч snapshot-оор нээгдэнэ; ажлын мужид шинэ өгөгдөл татагдахгүй.",
    },
    {
      kind: "cards",
      eyebrow: "macOS",
      title: "SwiftUI цонх, *нэг* WKWebView",
      cards: [
        { tag: "1.1.0 (13)", title: "Шаардлага", text: "macOS 14+, Swift 5.10, Xcode 16+, xcodegen. Bundle mn.gerege.nexus.desktop." },
        { tag: "Нэвтрэлт", title: "QR + РД push", text: "Зөвшөөрөгч нь хөрш утас тул callbackUrl хоосон. Poll 60с, нийт 300с." },
        { tag: "Touch ID", title: "Нээхэд л асууна", text: "Keychain WhenUnlockedThisDeviceOnly. Унтаад сэрэхэд асуухгүй." },
        { tag: "Sandbox", title: "Release хатуужилт", text: "App Sandbox, Hardened Runtime, SecurityGuard, SPKI pin үргэлж асаалттай." },
      ],
      takeaway: "Menu bar горим, login item (SMAppService) — зөвхөн macOS-д.",
    },
    {
      kind: "split",
      eyebrow: "Код хуваалцах",
      title: "iOS ширээний файлыг *хуулахгүй*, компайлдана",
      points: [
        "iOS-ийн project.yml macOS-ийн эх файлыг замаар нь оруулна.",
        "Endpoint, орчуулга, Keychain хоёр апп дээр салбарлах боломжгүй.",
        "Ялгааг #if os(macOS) / #if os(iOS) барина.",
        "CI-ийн macos job iOS-ийг ч барина — нэг файл эвдэрвэл хоёулаа улаан.",
      ],
      code: "desktop/macos/\n  App/AppState.swift      → iOS\n  Core/Network/           → iOS\n  Core/Keychain/          → iOS\n  Presentation/           → iOS\n  Infrastructure/Pinning/ → iOS\n  Features/MenuBar/       зөвхөн macOS\n  SecurityGuard.swift     зөвхөн macOS",
      codeLabel: "mobile/ios/project.yml",
    },
    {
      kind: "cards",
      eyebrow: "Windows",
      title: "WinUI 3 ихэр — гүүр нь *нимгэн*",
      cards: [
        { tag: ".NET 8", title: "Стек", text: "WinUI 3, Windows App SDK 2.0.1, MVVM. Хоёрхон дэлгэц: LoginPage, PlatformPage." },
        {
          tag: "Backend",
          title: "First-party болсон",
          text: "RP secret, HMAC, Bearer алга. CitizenAuthService л: eid/start, start-id, poll, qr.",
        },
        {
          tag: "DPAPI",
          title: "Session хоёр газар",
          text: "Vault ба WebView2 профайл. Windows Hello байхгүй — 15 минут сул зогсвол гаргана.",
        },
        { tag: "USB токен", title: "Хасагдсан", text: "Backend-д токен challenge зам байхгүй тул ажиллаж байгаагүй. QR ба РД үлдсэн." },
      ],
      takeaway: "0.1.0.0 · MSIX. signtool олдохгүй бол гарын үсэггүй багц гарна.",
    },
    {
      kind: "cards",
      eyebrow: "iOS / iPadOS",
      title: "Зөвшөөрөгч нь *өөрөө* тэр утас",
      cards: [
        {
          tag: "xcodegen",
          title: "project.yml — эх",
          text: ".xcodeproj нь артефакт. build.sh бүрд xcodegen generate. iOS 16+, iPhone + iPad.",
        },
        {
          tag: "app-to-app",
          title: "QR-гүй нэвтрэлт",
          text: "device_link эсвэл geregesmartid://approve. Апп байхгүй бол РД push; iPad-д QR.",
        },
        {
          tag: "Keychain",
          title: "Нөөцлөлтөөс хасна",
          text: "Library/Cookies, Library/WebKit iCloud ба компьютерын нөөцөд орохгүй (excludeFromBackup).",
        },
        {
          tag: "Brand.xcconfig",
          title: "White-label",
          text: "Нэр, bundle ID, host, scheme, хоёр өнгө — fork хийхгүй. Brand.local.xcconfig git-д орохгүй.",
        },
      ],
      takeaway: "Гүүрт нэмэлт: document.scan (VisionKit), badge.set. 1.0.0 (3).",
    },
    {
      kind: "cards",
      eyebrow: "Android",
      title: "Kotlin порт — дүрэм ижил, код *гараар*",
      cards: [
        { tag: "Compose", title: "Нэг Activity", text: "minSdk 26, targetSdk 35. Гурван төлөв: LOGIN, LOCKED, SHELL." },
        { tag: "Keystore", title: "AES-GCM snapshot", text: "Түлхүүр төхөөрөмжөөс гардаггүй — нөөц хуулсан ч задрахгүй." },
        { tag: "FLAG_SECURE", title: "Дэлгэц халхална", text: "Апп сэлгэгч, дэлгэцийн агшин харагдахгүй. allowBackup=false." },
        { tag: "Дутуу", title: "Poll давтдаггүй", text: "iOS-оос ялгаатай: 5xx, сүлжээний алдаанд idle руу буцна." },
      ],
      takeaway: "Гүүр, allowlist, pin нь gen-shell.mjs-ийн Generated.kt; бусад нь гараар. 1.0.1 (2).",
    },
    {
      kind: "table",
      eyebrow: "Нэвтрэлт",
      title: "Зам өөр, *session* ижил",
      head: ["Клиент", "Хэрхэн", "Яагаад"],
      rows: [
        ["macOS, Windows", "QR + РД push", "Зөвшөөрөгч нь хөрш утас"],
        ["iOS, Android", "app-to-app, fallback РД push", "QR-аа өөрөө скан хийж чадахгүй"],
        ["iPad, Android таблет", "QR", "Вэб шиг хоёр дахь дэлгэц"],
        ["Бүгд", "POST /api/v1/auth/eid/start → poll", "App-to-app-д шинэ endpoint нэмээгүй"],
      ],
    },
    {
      kind: "flow",
      eyebrow: "Утасны нэвтрэлт",
      title: "Poll-ын cookie шууд *ажлын муж* руу",
      nodes: [
        { title: "eid/start", text: "session_id, flow_token, device_link" },
        { title: "e-ID апп", text: "universalLinksOnly эсвэл approve схем" },
        { title: "Буцах хаяг", text: "https://…/auth/eid/callback?to=app" },
        { title: "eid/poll", text: "Сервер 25с барина; COMPLETE хүртэл" },
        { title: "WorkAreaSession", text: "Set-Cookie session_token → webview" },
      ],
      caption: "Буцалт зөвхөн «одоо шалга» дохио — үр дүн үргэлж серверийн poll-оос",
    },
    {
      kind: "split",
      eyebrow: "Bridge гэрээ v1.6",
      title: "Вэб ба бүрхүүлийн *цорын ганц* хил",
      points: [
        "Бүрхүүлгүй үед window.GeregeShell байхгүй — хөтчийн горим өөрчлөгдөхгүй.",
        "Зарлаагүй method native руу илгээгдэлгүй reject.",
        "Зөвхөн гол frame, өөрийн origin хүлээн авна.",
        "Native → web хоёр л entry: __geregeShellResolve, __geregeShellEmit.",
      ],
      code: 'interface GeregeShell {\n  version: string; // "1.6"\n  platform: "macos" | "windows"\n    | "ios" | "android" | "kiosk";\n  formFactor: "desktop" | "mobile"\n    | "tablet" | "kiosk";\n  capabilities: string[];\n  invoke<T>(method, params?): Promise<T>;\n  on(event, handler): () => void;\n}',
      codeLabel: "SHELL_CONTRACT.md §3",
    },
    {
      kind: "layers",
      eyebrow: "Shell kit",
      title: "Нэг эх, гурван хэлний *хуулбар*",
      layers: [
        { name: "native-apps/shared", items: ["gerege-shell-bridge.js", "device_lines.json", "tls_pins.json"] },
        { name: "gen-shell.mjs", items: ["Generated.swift", "Generated.kt", "GeneratedShell.cs"] },
        { name: "Клиентийн дүрэм", items: ["GeregeShellKit (macOS + iOS)", "shell/*.kt", "WorkAreaPolicy.cs"] },
        { name: "CI guard", items: ["check-shell-contract.mjs", "check-native-tests.mjs", "git diff --exit-code"] },
      ],
    },
    {
      kind: "table",
      eyebrow: "Харьцуулалт",
      title: "Дөрвөн клиент зориуд *ижил* биш",
      head: ["Клиент", "Гүүрийн method", "Эзний хаалга", "Session нөөцөөс хасагдсан"],
      rows: [
        ["macOS", "7", "Апп нээгдэхэд л", "Үгүй"],
        ["iOS / iPadOS", "9", "Нээгдэхэд ба буцахад", "Тийм"],
        ["Android", "9", "Нээгдэхэд ба буцахад", "Тийм"],
        ["Windows", "4", "Байхгүй; 15 мин сул зогсолт", "Үгүй"],
      ],
    },
    {
      kind: "cards",
      eyebrow: "Одоогийн байдал",
      title: "Юу *хийгдээгүй* вэ",
      cards: [
        { tag: "Push", title: "Мэдэгдэл алга", text: "Аль ч клиентэд push байхгүй; notify.show-г ямар ч бүрхүүл хэрэгжүүлээгүй." },
        {
          tag: "Session",
          title: "Cookie webview-д",
          text: "Хаалга дэлгэцийг түгжинэ, session-ийг биш. Cookie-г Keychain/Keystore руу зөөх нь хийгдээгүй.",
        },
        {
          tag: "Гарын үсэг",
          title: "Гарын үсэггүй build",
          text: "native-release.yml гарын үсэггүй .app, exe гаргана. macOS-д Sparkle хасагдсан.",
        },
        { tag: "Тест", title: "Apple аппад XCTest алга", text: "Логик GeregeShellKit-д, swift test-ээр. Kiosk клиент хараахан байхгүй." },
      ],
    },
    {
      kind: "end",
      title: "Бүрхүүл нимгэн, *гэрээ* хатуу",
      sub: "Дэлгэрэнгүйг баримтаас: клиент бүр, гүүр, shell kit.",
      links: [
        { label: "Native тойм", href: "/docs/native" },
        { label: "macOS", href: "/docs/native-macos" },
        { label: "Windows", href: "/docs/native-windows" },
        { label: "iOS / iPadOS", href: "/docs/native-ios" },
        { label: "Android", href: "/docs/native-android" },
        { label: "Bridge ба shell kit", href: "/docs/native-shell-kit" },
        { label: "Bridge гэрээ", href: "/docs/shell-contract" },
        { label: "Бүх slide", href: "/docs/slides" },
      ],
    },
  ],
};

export default deck;
