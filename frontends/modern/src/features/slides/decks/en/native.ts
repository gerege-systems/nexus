import type { Deck } from "../../types";
import iosSignIn from "../../shots/ios-sign-in.jpg";
import macosSignIn from "../../shots/macos-sign-in.jpg";

const deck: Deck = {
  slug: "native",
  eyebrow: "Native apps",
  title: "Native clients",
  description: "macOS, Windows, iOS, Android: native sign-in, web Work for everything else — one bridge, one contract.",
  hosts: ["macOS", "Windows", "iOS / iPadOS", "Android"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Native apps",
      title: "Four *clients*",
      sub: "One product, a thin shell: sign-in and Settings are native, the rest is web Work (/work).",
      tags: ["SwiftUI", "WinUI 3", "Jetpack Compose", "window.GeregeShell"],
      meta: "Ulaanbaatar · 2026",
    },
    {
      kind: "statement",
      eyebrow: "Problem",
      title: "Hand-copied bridges silently *diverge*",
      pill: "macOS registered handlers for a year, yet no client defined window.GeregeShell",
    },
    {
      kind: "statement",
      eyebrow: "Answer",
      title: "Native owns sign-in, web owns the *work*",
      pill: "Don't add native pages — build it on the web, add a bridge method if needed",
    },
    {
      kind: "shots",
      eyebrow: "Screens",
      title: "Sign-in is *native*, one design",
      shots: [
        {
          src: macosSignIn.src,
          width: macosSignIn.width,
          height: macosSignIn.height,
          alt: "Nexus Work macOS sign-in screen: sign in with e-ID button, three steps",
          caption: "macOS · Nexus Work",
          device: "desktop",
        },
        {
          src: iosSignIn.src,
          width: iosSignIn.width,
          height: iosSignIn.height,
          alt: "Nexus iOS sign-in screen: sign in with e-ID, sign in with email",
          caption: "iOS · Nexus",
          device: "phone",
        },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Naming",
      title: "Names describe the *line*, not the platform",
      cards: [
        { tag: "NexusDesktop", title: "macOS and Windows", text: "Used the same way, so one app, one name — «Nexus Work»." },
        {
          tag: "NexusMobile",
          title: "iOS and Android",
          text: "«Nexus» on the home screen: native sign-in, then web Work full screen.",
        },
        { tag: "NexusKiosk", title: "Custom builds", text: "UA marker GeregeShell/kiosk — no client yet." },
      ],
      takeaway: "The citizen-facing name is none of these — Gerege Nexus. Source: shared/device_lines.json.",
    },
    {
      kind: "cards",
      eyebrow: "Principles",
      title: "The same *three* rules for every client",
      cards: [
        { tag: "1", title: "No secrets in clients", text: "Same public /api/… routes as browsers. Only the web server holds RP secret." },
        {
          tag: "2",
          title: "Snapshot and session apart",
          text: "Secure storage holds only «who signed in». Session is in webview cookies — HttpOnly session_token.",
        },
        {
          tag: "3",
          title: "Names in Mongolian",
          text: "Certificates are Latinized; display name from the poll identity, no extra call.",
        },
      ],
      takeaway: "Offline, the app still opens from the snapshot; the work area fetches no new data.",
    },
    {
      kind: "cards",
      eyebrow: "macOS",
      title: "SwiftUI window, *one* WKWebView",
      cards: [
        { tag: "1.1.0 (13)", title: "Requirements", text: "macOS 14+, Swift 5.10, Xcode 16+, xcodegen. Bundle mn.gerege.nexus.desktop." },
        {
          tag: "Sign-in",
          title: "QR + national ID push",
          text: "Approver is a nearby phone: callbackUrl empty. Poll 60s, 300s total.",
        },
        { tag: "Touch ID", title: "Asked only on launch", text: "Keychain WhenUnlockedThisDeviceOnly. Not asked on wake." },
        { tag: "Sandbox", title: "Release hardening", text: "App Sandbox, Hardened Runtime, SecurityGuard, SPKI pin always on." },
      ],
      takeaway: "Menu bar mode and login item (SMAppService) — macOS only.",
    },
    {
      kind: "split",
      eyebrow: "Code sharing",
      title: "iOS compiles desktop files, never *copies* them",
      points: [
        "iOS project.yml includes macOS source files by path.",
        "Endpoints, translations and Keychain cannot diverge between apps.",
        "#if os(macOS) / #if os(iOS) holds the differences.",
        "The CI macos job builds iOS too — one broken file turns both red.",
      ],
      code: "desktop/macos/\n  App/AppState.swift      → iOS\n  Core/Network/           → iOS\n  Core/Keychain/          → iOS\n  Presentation/           → iOS\n  Infrastructure/Pinning/ → iOS\n  Features/MenuBar/       macOS only\n  SecurityGuard.swift     macOS only",
      codeLabel: "mobile/ios/project.yml",
    },
    {
      kind: "cards",
      eyebrow: "Windows",
      title: "WinUI 3 twin — a *thin* bridge",
      cards: [
        { tag: ".NET 8", title: "Stack", text: "WinUI 3, Windows App SDK 2.0.1, MVVM. Two screens: LoginPage, PlatformPage." },
        {
          tag: "Backend",
          title: "Now first-party",
          text: "No RP secret, HMAC, Bearer. CitizenAuthService: eid/start, start-id, poll, qr.",
        },
        {
          tag: "DPAPI",
          title: "Session in two places",
          text: "Vault and WebView2 profile. No Windows Hello — signs out after 15 idle min.",
        },
        { tag: "USB token", title: "Removed", text: "Never worked: the backend has no token challenge path. QR and ID remain." },
      ],
      takeaway: "0.1.0.0 · MSIX. Without signtool, the package ships unsigned.",
    },
    {
      kind: "cards",
      eyebrow: "iOS / iPadOS",
      title: "The phone *itself* is the approver",
      cards: [
        {
          tag: "xcodegen",
          title: "project.yml — source",
          text: ".xcodeproj is output; build.sh runs xcodegen generate. iOS 16+, iPhone + iPad.",
        },
        {
          tag: "app-to-app",
          title: "Sign-in without QR",
          text: "device_link or geregesmartid://approve. No app → ID push; QR on iPad.",
        },
        {
          tag: "Keychain",
          title: "Excluded from backups",
          text: "Library/Cookies, Library/WebKit skip iCloud and computer backups (excludeFromBackup).",
        },
        {
          tag: "Brand.xcconfig",
          title: "White-label",
          text: "Name, bundle ID, host, scheme, two colors — no fork. Brand.local.xcconfig stays out of git.",
        },
      ],
      takeaway: "Bridge extras: document.scan (VisionKit), badge.set. 1.0.0 (3).",
    },
    {
      kind: "cards",
      eyebrow: "Android",
      title: "Kotlin port — same rules, *hand-written* code",
      cards: [
        { tag: "Compose", title: "One Activity", text: "minSdk 26, targetSdk 35. Three states: LOGIN, LOCKED, SHELL." },
        { tag: "Keystore", title: "AES-GCM snapshot", text: "Key never leaves the device — copied backups stay sealed." },
        { tag: "FLAG_SECURE", title: "Screen hidden", text: "Hidden from app switcher and screenshots. allowBackup=false." },
        { tag: "Missing", title: "No poll retry", text: "Unlike iOS: on 5xx or network errors it returns to idle." },
      ],
      takeaway: "Bridge, allowlist and pins come from gen-shell.mjs's Generated.kt; the rest by hand. 1.0.1 (2).",
    },
    {
      kind: "table",
      eyebrow: "Sign-in",
      title: "Different paths, the same *session*",
      head: ["Client", "How", "Why"],
      rows: [
        ["macOS, Windows", "QR + ID push", "The approver is a nearby phone"],
        ["iOS, Android", "app-to-app, fallback ID push", "Can't scan its own QR"],
        ["iPad, Android tablet", "QR", "A second screen, like the web"],
        ["All", "POST /api/v1/auth/eid/start → poll", "No new endpoint for app-to-app"],
      ],
    },
    {
      kind: "flow",
      eyebrow: "Phone sign-in",
      title: "The poll cookie goes straight to the *work area*",
      nodes: [
        { title: "eid/start", text: "session_id, flow_token, device_link" },
        { title: "e-ID app", text: "universalLinksOnly or approve scheme" },
        { title: "Return URL", text: "https://…/auth/eid/callback?to=app" },
        { title: "eid/poll", text: "Server holds 25s; until COMPLETE" },
        { title: "WorkAreaSession", text: "Set-Cookie session_token → webview" },
      ],
      caption: "The return is only a «check now» signal — the result always comes from the server poll",
    },
    {
      kind: "split",
      eyebrow: "Bridge contract v1.6",
      title: "The *only* border between web and shell",
      points: [
        "Without a shell, window.GeregeShell is absent — browser mode is unchanged.",
        "Undeclared methods are rejected without reaching native.",
        "Accepts only the main frame and its own origin.",
        "Native → web has just two entries: __geregeShellResolve, __geregeShellEmit.",
      ],
      code: 'interface GeregeShell {\n  version: string; // "1.6"\n  platform: "macos" | "windows"\n    | "ios" | "android" | "kiosk";\n  formFactor: "desktop" | "mobile"\n    | "tablet" | "kiosk";\n  capabilities: string[];\n  invoke<T>(method, params?): Promise<T>;\n  on(event, handler): () => void;\n}',
      codeLabel: "SHELL_CONTRACT.md §3",
    },
    {
      kind: "layers",
      eyebrow: "Shell kit",
      title: "One source, three language *copies*",
      layers: [
        { name: "native-apps/shared", items: ["gerege-shell-bridge.js", "device_lines.json", "tls_pins.json"] },
        { name: "gen-shell.mjs", items: ["Generated.swift", "Generated.kt", "GeneratedShell.cs"] },
        { name: "Client rules", items: ["GeregeShellKit (macOS + iOS)", "shell/*.kt", "WorkAreaPolicy.cs"] },
        { name: "CI guard", items: ["check-shell-contract.mjs", "check-native-tests.mjs", "git diff --exit-code"] },
      ],
    },
    {
      kind: "table",
      eyebrow: "Comparison",
      title: "The four clients are deliberately not *identical*",
      head: ["Client", "Bridge methods", "Owner gate", "Session excluded from backup"],
      rows: [
        ["macOS", "7", "Only on app launch", "No"],
        ["iOS / iPadOS", "9", "On launch and return", "Yes"],
        ["Android", "9", "On launch and return", "Yes"],
        ["Windows", "4", "None; 15 min idle timeout", "No"],
      ],
    },
    {
      kind: "cards",
      eyebrow: "Current status",
      title: "What is *not done* yet",
      cards: [
        { tag: "Push", title: "No notifications", text: "No client has push; no shell implements notify.show." },
        {
          tag: "Session",
          title: "Cookie in the webview",
          text: "The gate locks the screen, not the session. Cookie not yet moved to Keychain/Keystore.",
        },
        {
          tag: "Signing",
          title: "Unsigned builds",
          text: "native-release.yml ships unsigned .app and exe. Sparkle was removed on macOS.",
        },
        { tag: "Tests", title: "No XCTest in Apple apps", text: "Logic lives in GeregeShellKit, run by swift test. No kiosk client yet." },
      ],
    },
    {
      kind: "end",
      title: "Thin shell, strict *contract*",
      sub: "Details in the docs: each client, the bridge, the shell kit.",
      links: [
        { label: "Native overview", href: "/docs/native/en" },
        { label: "macOS", href: "/docs/native-macos/en" },
        { label: "Windows", href: "/docs/native-windows/en" },
        { label: "iOS / iPadOS", href: "/docs/native-ios/en" },
        { label: "Android", href: "/docs/native-android/en" },
        { label: "Bridge and shell kit", href: "/docs/native-shell-kit/en" },
        { label: "Bridge contract", href: "/docs/shell-contract/en" },
        { label: "All slides", href: "/docs/presentations/en" },
      ],
    },
  ],
};

export default deck;
