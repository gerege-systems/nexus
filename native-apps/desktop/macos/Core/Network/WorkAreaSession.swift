import Foundation
import WebKit
import os

/// Native нэвтрэлтийг ажлын муж руу дамжуулагч.
///
/// `APIClient` нь cookie-г ЗОРИУДААР хүлээж авдаггүй (`httpCookieAcceptPolicy
/// = .never`) бөгөөд тэр нь зөв хэвээр: native дуудлагууд session биш,
/// `sessionId` + `pollToken` хосоор ажилладаг тул ambient authority шаардахгүй.
///
/// Гэвч платформын нэвтрэлт (`/api/v1/auth/eid/poll`) амжилттай болоход сервер
/// `session_token`-ыг `Set-Cookie`-гээр буцаадаг ба тэр нь **ажлын мужийн
/// цорын ганц нэвтрэлт**: төхөөрөмжийн шугам дээр web-ийн `/login` хаалттай
/// (`frontends/classic/src/proxy.ts` — тэнд нэвтрэлт бол native UI) тул webview өөрөө
/// нэвтэрч ЧАДАХГҮЙ. Энэ дамжуулалтгүйгээр ажлын муж нь native талд нэвтэрсэн
/// хүнийг ч «нэвтрээгүй» гэж уншина — яг тэр байдал 2026-09-03 хүртэл
/// үргэлжилсэн.
///
/// Cookie-г задлаад дахин угсрахгүй, серверийн толгойг `HTTPCookie`-оор
/// шууд уншина: `HttpOnly`, `Secure`, `SameSite`, дуусах хугацаа бүгд хэвээр
/// үлдэнэ. Гараар барьсан cookie нь тэдгээрийг чимээгүй унагаадаг.
///
/// What this means for the credential: `session_token` IS the session — the
/// server takes its value as a Bearer token too (`APIClient.endSession`). It
/// lives in WebKit's cookie store inside the app's container, not in the
/// Keychain, and the Face ID / Touch ID gate (`AppState.passBiometricGate`)
/// decides only whether the app shows the work area; it does not encrypt or
/// release the cookie. The Keychain holds the identity snapshot alone.
enum WorkAreaSession {

    /// `backend/internal/platform/security/csrf.go` → `TenantSessionCookie`.
    static let cookieName = "session_token"

    /// Хариунд session cookie байвал webview-ийн сан руу суулгана.
    ///
    /// Бусад бүх cookie-г алгасна: энэ нь cookie jar биш, нэг тодорхой
    /// нэвтрэлтийн гүүр.
    static func capture(from response: HTTPURLResponse, for url: URL?) {
        guard let url,
              let fields = response.allHeaderFields as? [String: String] else { return }
        let session = HTTPCookie.cookies(withResponseHeaderFields: fields, for: url)
            .filter { $0.name == cookieName && !$0.value.isEmpty }
        guard !session.isEmpty else { return }
        Task { @MainActor in
            for cookie in session {
                await WKWebsiteDataStore.default().httpCookieStore.setCookie(cookie)
            }
        }
    }

    #if os(iOS)
    /// Keeps the web view's stores out of iCloud and computer backups.
    ///
    /// The work area's session cookie is not in the Keychain: WebKit keeps it in
    /// the app's own container (`Library/Cookies`, `Library/WebKit`), and iOS
    /// backs up `Library` (caches aside) by default. The identity snapshot never
    /// leaves the device (`ThisDeviceOnly`); a session that did would outlive it
    /// on a restored phone. Called at launch, before the web view exists: the
    /// flag sits on the two directories, so what WebKit writes under them is
    /// left out with them. Best effort — a failure is logged and changes nothing
    /// else.
    ///
    /// iOS only: there the container is the app's alone. An unsandboxed macOS
    /// build shares `~/Library/Cookies` and `~/Library/WebKit` with other apps.
    static func excludeFromBackup() {
        guard let library = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first else { return }
        for name in ["Cookies", "WebKit"] {
            var directory = library.appendingPathComponent(name, isDirectory: true)
            do {
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try directory.setResourceValues(values)
            } catch {
                Logger(subsystem: "mn.gerege.nexus.desktop", category: "WorkAreaSession")
                    .error("Library/\(name) could not be excluded from backup: \(error.localizedDescription)")
            }
        }
    }
    #endif

    /// Гарахад ажлын мужийг мөн гаргана. Native тал гарчихаад webview нь
    /// нэвтэрсэн хэвээр үлдэх нь дараагийн хүнд өмнөх хүний мужийг үзүүлнэ.
    /// The session is ended on the server first (best effort), then the cookie goes.
    static func clear() {
        Task { @MainActor in
            let store = WKWebsiteDataStore.default().httpCookieStore
            for cookie in await store.allCookies() where cookie.name == cookieName {
                await store.deleteCookie(cookie)
                await APIClient.shared.endSession(token: cookie.value)
            }
        }
    }
}
