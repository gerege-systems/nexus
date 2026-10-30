import SwiftUI
import WebKit
import LocalAuthentication
import GeregeShellKit
import Network
import UserNotifications

/// Платформын ажлын муж — гар дээрх `PlatformView`.
///
/// Нэвтэрсний дараах аппын бүх агуулга (`docs/SHELL_CONTRACT.md` §1): дэлгэц
/// бүр вэб дээр нэг удаа бичигдэж гурван клиентэд зэрэг гарна. Бүрхүүл зөвхөн
/// дээд мөр, тохиргоо, хадгалсан жагсаалт, төхөөрөмжийн чадварыг эзэмшинэ.
///
/// Хаяг нь `AppConfig.baseURL` — хөтөчтэй ижил `https://nexus.gerege.net`,
/// native дуудлагууд явдаг ЯГ ТЭР гарал. Ингэснээр webview доторх `/api/v1`
/// дуудлага same-origin хэвээр үлдэж, `WorkAreaSession`-ий суулгасан
/// session cookie илгээгдэнэ. Өөр гарал ашигласан бол тэр cookie хэзээ ч
/// явахгүй байх байв.
///
/// `window.GeregeShell`-ийг ширээнийхтэй НЭГ скриптээр (`GeregeShellKit`)
/// inject хийнэ; зарлах жагсаалт нь `ShellManifest.iOS` — энэ клиентийн
/// үнэхээр барьдаг method-ууд л.
/// Ажлын мужийн навигаци — бүрхүүлийн товч руу.
///
/// Webview нь `UIViewRepresentable`-ийн дотор амьдардаг тул бүрхүүлд (доод таб,
/// скан, сүлжээгүй дэлгэц) түүн рүү хүрэх зам хэрэгтэй: энэ нь тэр зам. Шугамын
/// дэлгэц өөрийн толгойг зурдаг тул дээд мөр алга; буцах нь swipe-аар.
///
/// Таб ↔ `?v=` (mobile-spec): идэвхтэй табыг webview-ийн `url`-аас (KVO —
/// `pushState` дээр ч асна) уншина, таб дарахад `/` дээр байвал
/// `gerege:line-view` event, эс бөгөөс `/?v=<v>` ачаална.
@MainActor
final class WorkAreaNavigation: ObservableObject {
    static let shared = WorkAreaNavigation()

    /// Ажлын мужийн одоогийн хаяг — доод табын тодруулга үүнээс.
    @Published private(set) var currentURL: URL?
    /// `badge.set`-ийн тоо — Баримт таб дээрх улаан тэмдэг.
    @Published private(set) var badge = 0
    /// Ажлын муж сүлжээгүйгээс ачаалагдсангүй — сүлжээгүй дэлгэц (12) харагдана.
    @Published private(set) var offline = false
    /// Холбоос ирэх бүрд өснө — `MobileShellView` нээлттэй дэлгэцийг хааж ажлын муж руу буцна.
    @Published private(set) var linkRequests = 0
    /// Ажлын муж хараахан үүсээгүй үед (нэвтрэхээс өмнө) ирсэн холбоосын зам.
    private(set) var pendingPath: String?

    private weak var webView: WKWebView?
    private var observation: NSKeyValueObservation?
    private let pathMonitor = NWPathMonitor()
    private var networkUp = true
    private var failedURL: URL?

    private init() {
        // Сүлжээ сэргэмэгц сүлжээгүй дэлгэцтэй байсан бол өөрөө дахин ачаална.
        pathMonitor.pathUpdateHandler = { [weak self] path in
            let up = path.status == .satisfied
            Task { @MainActor in
                guard let self else { return }
                let recovered = up && !self.networkUp
                self.networkUp = up
                if recovered, self.offline { self.retry() }
            }
        }
        pathMonitor.start(queue: .main)
    }

    /// Серверийн route дүрэм native дэлгэц нэрлэсэн үед (`native:settings`, `native:saved`).
    @Published private(set) var nativeRequests = 0
    private(set) var nativeTab: String?

    /// `WorkAreaLink`-ийн өгсөн зам (`/units/?…`) — үргэлж өөрийн `baseURL` дээр,
    /// серверийн route дүрмийн дагуу (`RouteRules`).
    func open(path: String) {
        if perform(RouteRules.current.action(for: path), path: path) { return }
        linkRequests += 1
        if let webView, let url = Self.url(path) { webView.load(URLRequest(url: url)) } else { pendingPath = path }
    }

    /// Ажлын мужаас өөр газар нээх дүрэм бол гүйцэтгээд true.
    func perform(_ action: RouteConfig.Action, path: String) -> Bool {
        switch action {
        case .web:
            return false
        case .external:
            if let url = Self.url(path) { UIApplication.shared.open(url) }
            return true
        case .native(let tab):
            nativeTab = tab
            nativeRequests += 1
            return true
        }
    }

    /// Ажлын муж анх үүсэхэд эхлэх хаяг: хүлээгдэж буй холбоос эсвэл шугамын нүүр.
    func takeStartURL(default base: URL) -> URL {
        defer { pendingPath = nil }
        return pendingPath.flatMap(Self.url) ?? base
    }

    private static func url(_ path: String) -> URL? {
        guard let base = URL(string: AppConfig.baseURL) else { return nil }
        return URL(string: path, relativeTo: base)?.absoluteURL
    }

    func attach(_ webView: WKWebView) {
        self.webView = webView
        observation = webView.observe(\.url, options: [.initial, .new]) { [weak self] view, _ in
            Task { @MainActor in self?.currentURL = view.url }
        }
    }

    // MARK: Доод таб

    /// Шугамын дэлгэцийн `v` → таб (mobile-spec). Өөр зам бол nil — таб тодрохгүй.
    var lineView: String? {
        guard onLineScreen, let url = currentURL else { return nil }
        let v = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first { $0.name == "v" }?.value ?? "home"
        switch v {
        case "home", "notifications", "profile": return "home"
        case "documents", "doc": return "documents"
        case "wallet", "apps": return v
        default: return nil
        }
    }

    /// Ажлын муж өөрийн гарлын `/` дээр — шугамын дэлгэц.
    private var onLineScreen: Bool {
        guard let url = currentURL, let base = URL(string: AppConfig.baseURL) else { return false }
        return WebOrigin(url: url) == WebOrigin(url: base) && (url.path.isEmpty || url.path == "/")
    }

    /// Таб дарсан: шугамын дэлгэц дээр байвал event, эс бөгөөс `/?v=<v>`.
    func show(view v: String) {
        guard let webView else { pendingPath = "/?v=\(v)"; return }
        if onLineScreen {
            webView.evaluateJavaScript(
                "window.dispatchEvent(new CustomEvent(\"gerege:line-view\",{detail:\"\(v)\"}))")
        } else if let url = Self.url("/?v=\(v)") {
            webView.load(URLRequest(url: url))
        }
    }

    /// `badge.set` — Баримт таб ба апп дүрсний тоолуур. Дүрсний тоолуур нь
    /// мэдэгдлийн зөвшөөрөлгүй бол систем чимээгүй үл тоомсорлоно — энд асуухгүй.
    func setBadge(_ count: Int) {
        badge = max(0, count)
        if #available(iOS 17, *) {
            UNUserNotificationCenter.current().setBadgeCount(badge)
        } else {
            UIApplication.shared.applicationIconBadgeNumber = badge
        }
    }

    // MARK: Сүлжээгүй

    /// Ачаалал бүтэлгүйтсэн. Сүлжээгүйн алдаа, эсвэл зам унасан үед л сүлжээгүй
    /// дэлгэц — серверийн алдаа (5xx, TLS) нь WebKit-ийн өөрийн хуудсаар үлдэнэ.
    func loadFailed(_ error: Error) {
        let e = error as NSError
        guard e.domain == NSURLErrorDomain else { return }
        let networkCodes = [NSURLErrorNotConnectedToInternet, NSURLErrorNetworkConnectionLost,
                            NSURLErrorDataNotAllowed, NSURLErrorInternationalRoamingOff,
                            NSURLErrorCannotFindHost, NSURLErrorTimedOut]
        guard networkCodes.contains(e.code) || !networkUp else { return }
        failedURL = e.userInfo[NSURLErrorFailingURLErrorKey] as? URL
        offline = true
    }

    func loaded() { offline = false; failedURL = nil }

    /// «Дахин» — бүтэлгүйтсэн хаягийг (эсвэл шугамын нүүрийг) дахин ачаална.
    func retry() {
        guard let webView else { return }
        if let url = failedURL ?? webView.url ?? URL(string: AppConfig.baseURL) {
            webView.load(URLRequest(url: url))
        }
    }
}

struct MobilePlatformPage: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared

    var body: some View {
        // `URL(string:)!` БИШ: суурь хаяг нь Тохиргооноос дарагддаг хэрэглэгчийн
        // утга. Буруу бичсэн хаяг аппыг унагах ёсгүй, уншигдах мессеж өгөх ёстой.
        // `WorkAreaPolicy` нь `https`, эсвэл зөвхөн loopback дээрх `http`-г л
        // хүлээн авна (SHELL_CONTRACT §8.5).
        if let url = URL(string: AppConfig.baseURL), let policy = WorkAreaPolicy(baseURL: url) {
            // Safe area-г ҮЛ ТООХГҮЙ: хуудасны сүүлийн мөрүүд home indicator-ын
            // ард орж, хүрч болохгүй болно. Дээд мөр алга — шугамын дэлгэц өөрийн
            // толгойг зурна (mobile-spec).
            WorkAreaWebView(url: url, policy: policy, appState: appState)
        } else {
            MobilePage(title: loc.t("Nav_Platform"), subtitle: nil) {
                VStack(alignment: .leading, spacing: Theme.Space.sm) {
                    Image(systemName: "exclamationmark.triangle")
                        .font(.system(size: 24))
                        .foregroundStyle(Theme.accent)
                    Text(loc.pick("Серверийн хаяг буруу байна.",
                                  "The server address is not valid.",
                                  "Неверный адрес сервера.",
                                  "服务器地址无效。"))
                        .font(Theme.TypeScale.body)
                        .foregroundStyle(Theme.fg1)
                    Text(AppConfig.baseURL)
                        .font(Theme.TypeScale.monoSm)
                        .foregroundStyle(Theme.fg3)
                        .textSelection(.enabled)
                }
            }
        }
    }
}

private struct WorkAreaWebView: UIViewRepresentable {
    let url: URL
    let policy: WorkAreaPolicy
    let appState: AppState

    func makeCoordinator() -> WorkAreaWebViewCoordinator { WorkAreaWebViewCoordinator(policy: policy) }

    func makeUIView(context: Context) -> WKWebView {
        let controller = WKUserContentController()
        // `window.GeregeShell` — document start, зөвхөн гол frame (§2).
        controller.addUserScript(WKUserScript(
            source: ShellScript.source(manifest: .iOS, formFactor: WorkAreaWebViewCoordinator.formFactor,
                                       origin: policy.ownOrigin),
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true))
        controller.add(context.coordinator, name: ShellContract.messageHandlerName)

        let config = WKWebViewConfiguration()
        config.userContentController = controller
        // Шугамыг вэб host-оос биш UA-гаас уншина (`frontend/src/shell/device-line.ts`):
        // бүх клиент нэг гарал дээр. Системийн утгыг (`Mobile/…`) ДАРАХГҮЙ, нэмнэ.
        config.applicationNameForUserAgent = [config.applicationNameForUserAgent, "GeregeShell/mobile"]
            .compactMap { $0 }.joined(separator: " ")
        // Ажлын муж тусдаа цонх нээхийг оролдвол систем браузарт очно — §1a:
        // хүрээнээс гарч болох цорын ганц зүйл нь popup, вэб хуудас биш.
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        // ЗААВАЛ `.default()`: `WorkAreaSession` нь session cookie-г яг тэр
        // санд суулгадаг. Non-persistent сан ашигласан бол нэвтрэлт webview
        // рүү хэзээ ч хүрэхгүй.
        config.websiteDataStore = .default()

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        context.coordinator.webView = webView
        context.coordinator.appState = appState
        WorkAreaNavigation.shared.attach(webView)
        webView.load(URLRequest(url: WorkAreaNavigation.shared.takeStartURL(default: url)))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.appState = appState
    }
}

/// Гүүр, навигаци ба процессын төгсгөл — ширээний `ShellBridge`-тэй ижил дүрмүүд.
final class WorkAreaWebViewCoordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    weak var webView: WKWebView?
    weak var appState: AppState?
    private let policy: WorkAreaPolicy
    private var reloadsAfterTermination = 0

    static var formFactor: String {
        UIDevice.current.userInterfaceIdiom == .pad ? "tablet" : "mobile"
    }

    init(policy: WorkAreaPolicy) {
        self.policy = policy
    }

    // MARK: - Гүүр

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.name == ShellContract.messageHandlerName,
              policy.acceptsBridgeMessage(
                isMainFrame: message.frameInfo.isMainFrame,
                origin: WebOrigin(scheme: origin.protocol, host: origin.host, port: origin.port)),
              let request = ShellRequest.parse(message.body) else { return }
        handle(request)
    }

    private func handle(_ request: ShellRequest) {
        let id = request.id
        guard ShellManifest.iOS.handles(request.method) else {
            resolve(id, ok: false, value: "Unsupported method: \(request.method)")
            return
        }
        switch request.method {
        case "external.open":
            guard let raw = request.params["url"] as? String, let url = URL(string: raw),
                  WorkAreaPolicy.canOpenExternally(url) else {
                resolve(id, ok: false, value: "URL scheme not allowed"); return
            }
            DispatchQueue.main.async { UIApplication.shared.open(url) }
            resolve(id, ok: true, value: NSNull())

        case "badge.set":
            let count = (request.params["count"] as? NSNumber)?.intValue ?? 0
            DispatchQueue.main.async { WorkAreaNavigation.shared.setBadge(count) }
            resolve(id, ok: true, value: NSNull())

        case "shell.openPane":
            // `work` — нээлттэй дэлгэцийг хааж ажлын муж руу; бусад нь `ShellPane`.
            let pane = request.params["pane"] as? String ?? ""
            guard pane == "work" || ShellPane(rawValue: pane) != nil else {
                resolve(id, ok: false, value: "Unknown pane: \(pane)"); return
            }
            DispatchQueue.main.async { _ = WorkAreaNavigation.shared.perform(.native(pane), path: "") }
            resolve(id, ok: true, value: NSNull())

        case "menu.changed":
            // Цэсийг ажлын муж өөрөө зурдаг; бүрхүүлд дахин барих native цэс алга.
            resolve(id, ok: true, value: NSNull())

        case "auth.reLogin":
            DispatchQueue.main.async { self.appState?.logout() }
            resolve(id, ok: true, value: NSNull())

        case "auth.lock", "biometric.authenticate":
            authenticate(id)

        case "saved.put":
            guard let item = SavedItem.parse(request.params) else {
                resolve(id, ok: false, value: "Invalid saved item"); return
            }
            DispatchQueue.main.async {
                let ok = SavedStore.shared.put(item)
                self.resolve(id, ok: ok, value: ok ? NSNull() : "Saved list is full" as Any)
            }

        case "saved.remove":
            guard let key = request.params["id"] as? String, SavedItem.isID(key) else {
                resolve(id, ok: false, value: "Invalid id"); return
            }
            DispatchQueue.main.async {
                SavedStore.shared.remove(id: key)
                self.resolve(id, ok: true, value: NSNull())
            }

        case "saved.list":
            DispatchQueue.main.async { self.resolve(id, ok: true, value: SavedStore.shared.listValue) }

        case "document.scan":
            let maxPages = min(max((request.params["maxPages"] as? Int) ?? 20, 1), 20)
            Task { @MainActor in
                do {
                    let (pdf, pages) = try await DocumentTools.scan(maxPages: maxPages)
                    self.resolve(id, ok: true, value: ["base64": pdf.base64EncodedString(), "mime": "application/pdf", "pages": pages])
                } catch { self.resolve(id, ok: false, value: error.localizedDescription) }
            }

        case "fs.saveAs":
            let data: Data?
            if let b64 = request.params["base64"] as? String { data = Data(base64Encoded: b64) }
            else if let text = request.params["text"] as? String { data = Data(text.utf8) }
            else { data = nil }
            guard let data, data.count <= 15 << 20 else {
                resolve(id, ok: false, value: "Content missing or invalid"); return
            }
            let name = request.params["filename"] as? String ?? "document"
            Task { @MainActor in
                do { self.resolve(id, ok: true, value: ["path": try await DocumentTools.saveAs(data: data, filename: name)]) }
                catch { self.resolve(id, ok: false, value: error.localizedDescription) }
            }

        case "device.identity":
            resolve(id, ok: true, value: [
                "platform": "ios",
                "form_factor": Self.formFactor,
                "app": AppConfig.serviceName,
            ])

        default:
            resolve(id, ok: false, value: "Unsupported method: \(request.method)")
        }
    }

    private func authenticate(_ id: String) {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            resolve(id, ok: false, value: error?.localizedDescription ?? "Face ID тохируулаагүй байна")
            return
        }
        context.evaluatePolicy(.deviceOwnerAuthentication,
                               localizedReason: "Ажлын хэсгийг дахин нээх") { ok, failure in
            self.resolve(id, ok: ok,
                         value: ok ? ["authenticated": true]
                                   : (failure?.localizedDescription ?? "Баталгаажуулалт цуцлагдсан"))
        }
    }

    private func resolve(_ id: String, ok: Bool, value: Any) {
        let js = ShellScript.resolveCall(id: id, ok: ok, value: value)
        DispatchQueue.main.async { self.webView?.evaluateJavaScript(js, completionHandler: nil) }
    }

    // MARK: - Процессын төгсгөл

    /// WebKit-ийн контентын процесс үхэхэд webview нь ХООСОН цагаан хэвээр
    /// үлддэг — өөрөө сэргэдэггүй. Гар утсан дээр энэ нь ховор биш: систем
    /// далд байгаа табын процессыг санах ойн дарамтад устгадаг.
    ///
    /// Гурван удаагийн дараа зогсоно: тогтмол унаж байгаа процессыг дахин
    /// ачаалах бүр дахин унагана.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard reloadsAfterTermination < 3 else { return }
        reloadsAfterTermination += 1
        webView.reload()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Амжилттай ачаалал тоолуурыг тэглэнэ — «гурван удаа» гэдэг нь
        // дараалсан бүтэлгүйтэл байх ёстой, аппын насан туршийн нийлбэр биш.
        reloadsAfterTermination = 0
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        Task { @MainActor in WorkAreaNavigation.shared.loaded() }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        Task { @MainActor in WorkAreaNavigation.shared.loadFailed(error) }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        Task { @MainActor in WorkAreaNavigation.shared.loadFailed(error) }
    }

    // MARK: - Навигаци

    /// Navigation allowlist (§8.5) — гол frame, дэд frame, шинэ цонх гурвуулаа.
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        let kind: NavigationKind
        if let frame = navigationAction.targetFrame {
            kind = frame.isMainFrame ? .mainFrame : .subFrame
        } else {
            kind = .newWindow
        }
        switch policy.decide(url, kind: kind) {
        case .allow:
            // Өөрийн гарал дээрх гол frame-ийн шилжилт серверийн route дүрмийг дагана.
            if kind == .mainFrame, let c = URLComponents(url: url, resolvingAgainstBaseURL: false),
               WebOrigin(url: url) == policy.ownOrigin {
                let path = (c.percentEncodedPath.isEmpty ? "/" : c.percentEncodedPath)
                    + (c.percentEncodedQuery.map { "?\($0)" } ?? "")
                if MainActor.assumeIsolated({ WorkAreaNavigation.shared.perform(RouteRules.current.action(for: path), path: path) }) {
                    decisionHandler(.cancel); return
                }
            }
            decisionHandler(.allow)
        case .openExternally:
            decisionHandler(.cancel)
            UIApplication.shared.open(url)
        case .drop:
            decisionHandler(.cancel)
        }
    }

    /// `window.open` нь хоёр дахь webview нээхгүй — зөвшөөрөгдсөн scheme бол
    /// систем браузарт өгнө (§1a).
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, policy.decide(url, kind: .newWindow) == .openExternally {
            UIApplication.shared.open(url)
        }
        return nil
    }
}
