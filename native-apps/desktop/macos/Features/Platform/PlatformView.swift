import SwiftUI
import WebKit
import AppKit
import LocalAuthentication
import GeregeShellKit

/// Nexus Template-ийн ажлын муж — энэ аппын нэг дэлгэц.
///
/// Цөмийн `docs/SHELL_CONTRACT.md` §1a: клиент бүр НЭГ хүрээтэй. Платформын
/// вэб апп нь тэр хүрээн доторх дэлгэц болохоос хоёр дахь цонх биш — тиймээс
/// энэ нь sidebar-ын бусад route-той яг ижил байдлаар солигдоно.
///
/// Хаяг нь `AppConfig.baseURL` — native дуудлагууд явдаг ЯГ ТЭР гарал.
/// Ингэснээр webview доторх `/api/v1` дуудлага same-origin хэвээр үлдэж,
/// session cookie нь `SameSite=Strict` байхад ажиллана. Хоёр өөр гарал
/// ашигласан бол тэр cookie хэзээ ч илгээгдэхгүй байх байв.
/// Ажлын мужийн навигаци — бүрхүүлийн толгой хэсэг руу.
///
/// Гэрээний §1: бүрхүүл толгой хэсэг, цэс, навигацийг ЭЗЭМШИНЭ. Тиймээс
/// «буцах» нь вэб хуудасны дотор зурагдах ёсгүй — тэр нь бүрхүүлийн товч.
/// Webview нь `NSViewRepresentable`-ийн дотор амьдардаг тул толгой хэсэг
/// түүн рүү хүрэх зам хэрэгтэй: энэ нь тэр зам, өөр юу ч биш.
///
/// `canGoBack`-ыг KVO-оор дагана — товч нь буцах түүхгүй үед ОГТ гарахгүй.
/// Идэвхгүй саарал товч нь хүнд «энд ямар нэг зүйл байх ёстой» гэж хэлдэг
/// бөгөөд ажлын мужийн эхний хуудсан дээр тэр нь худал.
@MainActor
final class WorkAreaNavigation: ObservableObject {
    static let shared = WorkAreaNavigation()

    @Published private(set) var canGoBack = false
    /// The page's own title and path — the «Work» sidebar marks the row it is on.
    @Published private(set) var title = ""
    @Published private(set) var path = "/"

    private weak var webView: WKWebView?
    private var observations: [NSKeyValueObservation] = []

    func attach(_ webView: WKWebView) {
        self.webView = webView
        observations = [
            webView.observe(\.canGoBack, options: [.initial, .new]) { [weak self] view, _ in
                Task { @MainActor in self?.canGoBack = view.canGoBack }
            },
            webView.observe(\.title, options: [.initial, .new]) { [weak self] view, _ in
                Task { @MainActor in self?.title = view.title ?? "" }
            },
            webView.observe(\.url, options: [.initial, .new]) { [weak self] view, _ in
                Task { @MainActor in self?.path = view.url?.path ?? "/" }
            },
        ]
    }

    func goBack() { webView?.goBack() }
    func reload() { webView?.reload() }

    /// Opens one of the platform's own paths in the work area. Only a path:
    /// the page stays on the app's own origin (SHELL_CONTRACT §8.5), whatever
    /// the caller passes.
    func open(path: String) {
        guard path.hasPrefix("/"), !path.hasPrefix("//"),
              let base = URL(string: AppConfig.baseURL),
              let url = URL(string: path, relativeTo: base)?.absoluteURL,
              url.host == base.host else { return }
        webView?.load(URLRequest(url: url))
    }
}

struct PlatformView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared

    var body: some View {
        // `URL(string:)!` БИШ: суурь хаяг нь Settings-ээс дарагддаг хэрэглэгчийн
        // утга (`AppConfig.baseURLKey`). Буруу бичсэн хаяг нь аппыг унагах
        // ёсгүй — уншигдах мессеж өгөх ёстой. `WorkAreaPolicy` нь `https`, эсвэл
        // зөвхөн loopback дээрх `http`-г л хүлээн авна (SHELL_CONTRACT §8.5).
        if let url = URL(string: AppConfig.baseURL), let policy = WorkAreaPolicy(baseURL: url) {
            PlatformWebView(url: url, policy: policy, appState: appState)
                .background(Color.eidSurface)
        } else {
            VStack(spacing: 8) {
                Image(systemName: "exclamationmark.triangle")
                    .font(.system(size: 28))
                    .foregroundStyle(Color.eidWarning)
                Text(loc.pick("Серверийн хаяг буруу байна.",
                              "The server address is not valid.",
                              "Неверный адрес сервера.",
                              "服务器地址无效。"))
                Text(AppConfig.baseURL)
                    .font(.system(.caption, design: .monospaced))
                    .foregroundStyle(Color.eidMuted)
                    .textSelection(.enabled)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color.eidSurface)
        }
    }
}

private struct PlatformWebView: NSViewRepresentable {
    let url: URL
    let policy: WorkAreaPolicy
    /// Гүүр нь route-ыг хөдөлгөх ёстой тул төлөвийг ЗААВАЛ дамжуулна —
    /// singleton биш: энэ аппын AppState нь `@StateObject`-оор эзэмшигддэг
    /// бөгөөд хоёр дахь хуулбар үүсгэх нь хоёр өөр үнэн болно.
    let appState: AppState

    func makeCoordinator() -> ShellBridge { ShellBridge(policy: policy) }

    func makeNSView(context: Context) -> WKWebView {
        let controller = WKUserContentController()
        // `window.GeregeShell` — document start, зөвхөн гол frame (§2). Скрипт
        // өөрөө ч `window.top` ба `location.origin`-оо шалгана.
        controller.addUserScript(WKUserScript(
            source: ShellScript.source(manifest: .macOS, formFactor: "desktop", origin: policy.ownOrigin),
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true))
        controller.add(context.coordinator, name: ShellContract.messageHandlerName)

        let config = WKWebViewConfiguration()
        config.userContentController = controller
        // No `GeregeShell/…` line token: the desktop app is no device line, it is
        // «Nexus Work», the web app in full. The web knows it by the bridge's
        // formFactor (`window.GeregeShell`), not by the user agent.
        // Ажлын муж нь тусдаа цонх нээхийг оролдвол систем браузарт өгнө —
        // §1a: хүрээнээс гарч болох цорын ганц зүйл нь popup, вэб хуудас биш.
        config.preferences.javaScriptCanOpenWindowsAutomatically = false

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        context.coordinator.webView = webView
        context.coordinator.appState = appState
        WorkAreaNavigation.shared.attach(webView)
        // «Work» (/work) is where this app starts — the platform's own path, on its own origin.
        webView.load(URLRequest(url: URL(string: "/work", relativeTo: url)?.absoluteURL ?? url))
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {
        context.coordinator.appState = appState
    }
}

/// `window.GeregeShell` гүүр.
///
/// Скриптийг `GeregeShellKit` (`native-apps/shared/gerege-shell-bridge.js`-ээс
/// үүсгэсэн) өгнө; энд зөвхөн native үйлдлүүд. Зарлах method/capability-ийн
/// жагсаалт нь `ShellManifest.macOS` — доорх switch-тэй ЯГ таарах ёстой.
final class ShellBridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    weak var webView: WKWebView? {
        didSet { watchForSignOut() }
    }
    weak var appState: AppState?
    private var urlObservation: NSKeyValueObservation?

    /// The app is Work: the web's public home (`/`) and its `/login` are never
    /// shown inside it. Landing on either means the person is signed out, so
    /// the app's own sign-in takes over. Watched on the URL rather than in
    /// `decidePolicyFor`, because the web's own router moves without a
    /// navigation the delegate would see.
    private func watchForSignOut() {
        urlObservation = webView?.observe(\.url, options: [.new]) { [weak self] view, _ in
            guard let url = view.url, url.host != nil, url.path == "/" || url.path == "/login" else { return }
            DispatchQueue.main.async { self?.appState?.logout() }
        }
    }
    private let policy: WorkAreaPolicy
    private var reloadsAfterTermination = 0

    init(policy: WorkAreaPolicy) {
        self.policy = policy
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        // Гуравдагч этгээдийн iframe, эсвэл зөвшөөрөгдсөн танилтын хуудас руу
        // шилжсэн гол frame нь бүрхүүлийн API руу хүрэх ёсгүй (§8.1–8.2).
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
        let params = request.params
        guard ShellManifest.macOS.handles(request.method) else {
            resolve(id, ok: false, value: "Unsupported method: \(request.method)")
            return
        }

        switch request.method {
        case "external.open":
            guard let raw = params["url"] as? String, let url = URL(string: raw),
                  WorkAreaPolicy.canOpenExternally(url) else {
                resolve(id, ok: false, value: "URL scheme not allowed"); return
            }
            NSWorkspace.shared.open(url)
            resolve(id, ok: true, value: NSNull())

        case "print.system":
            webView?.evaluateJavaScript("window.print()") { _, error in
                self.resolve(id, ok: error == nil, value: error == nil ? NSNull() : "Print failed")
            }

        case "menu.changed":
            resolve(id, ok: true, value: NSNull())

        case "shell.openPane":
            // Ажлын муж бүрхүүлийн эзэмшдэг дэлгэц рүү шилжихийг хүсэж байна.
            // Шинэ цонх нээгдэхгүй — ижил хүрээн дотор дэлгэц солигдоно (§1a).
            switch params["pane"] as? String {
            case "settings":
                // Тохиргоо нь route биш ХУУДАС (sheet). Өмнө нь энд `.privacy`
                // руу заадаг байсан нь тэр цэс хасагдахад мөхөс болов.
                DispatchQueue.main.async { self.appState?.settingsPresented = true }
                resolve(id, ok: true, value: NSNull())
            case "work":
                // Ажлын муж үргэлж харагдана — нээлттэй тохиргоог л хаана.
                DispatchQueue.main.async { self.appState?.settingsPresented = false }
                resolve(id, ok: true, value: NSNull())
            default:
                resolve(id, ok: false, value: "Unknown pane")
            }

        case "auth.reLogin":
            DispatchQueue.main.async { self.appState?.logout() }
            resolve(id, ok: true, value: NSNull())

        case "auth.lock", "biometric.authenticate":
            authenticate(id)

        case "device.identity":
            resolve(id, ok: true, value: [
                "platform": "macos",
                "form_factor": "desktop",
                "app": AppConfig.serviceName,
            ])

        default:
            // Manifest-д байгаа ч switch-д байхгүй method — хоёрыг зэрэг засах ёстой.
            resolve(id, ok: false, value: "Unsupported method: \(request.method)")
        }
    }

    private func authenticate(_ id: String) {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            resolve(id, ok: false, value: error?.localizedDescription ?? "Touch ID тохируулаагүй байна")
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
    /// үлддэг — өөрөө сэргэдэггүй. Санах ойн дарамт, жинхэнэ эвдрэл, эсвэл
    /// хостын процесс эхлэхгүй байх нь бүгд ижил байдлаар харагдана: хүн
    /// «Платформ дарахад юу ч гарахгүй» гэж хэлнэ.
    ///
    /// Нэг л удаа дахин ачаална. Давталтад ороход хамгаалалт хэрэгтэй:
    /// процесс нь тогтмол унаж байвал дахин ачаалах бүр түүнийг дахин
    /// унагана.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard reloadsAfterTermination < 3 else {
            NSLog("PlatformView: контентын процесс дахин дахин үхэж байна — дахин ачаалахаа болилоо")
            return
        }
        reloadsAfterTermination += 1
        NSLog("PlatformView: контентын процесс үхлээ — дахин ачаалж байна (\(reloadsAfterTermination))")
        webView.reload()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Амжилттай ачаалсан нь тоолуурыг тэглэнэ — «гурван удаа» гэдэг нь
        // дараалсан бүтэлгүйтэл байх ёстой, аппын насан туршийн нийлбэр биш.
        reloadsAfterTermination = 0
    }

    // MARK: - Навигаци

    /// Navigation allowlist (§8.5): гол frame зөвхөн өөрийн origin ба
    /// `device_lines.json`-ын `workArea.authOrigins` дотор үлдэнэ; бусад нь
    /// http/https/mailto/tel бол систем рүү, үлдсэн scheme хаягдана.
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
            decisionHandler(.allow)
        case .openExternally:
            decisionHandler(.cancel)
            NSWorkspace.shared.open(url)
        case .drop:
            decisionHandler(.cancel)
        }
    }

    /// `window.open` нь хоёр дахь webview нээхгүй — зөвшөөрөгдсөн scheme бол
    /// систем браузарт өгнө (§1a). `target="_blank"` холбоос нь дээрх
    /// `decidePolicyFor`-оор (`targetFrame == nil`) аль хэдийн шийдэгдсэн.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, policy.decide(url, kind: .newWindow) == .openExternally {
            NSWorkspace.shared.open(url)
        }
        return nil
    }
}
