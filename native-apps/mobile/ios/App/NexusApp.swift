import SwiftUI
import GeregeShellKit

/// Nexus — iOS/iPadOS клиент.
///
/// Ширээний аппын хоёр зарчмыг хэвээр барина:
///
/// 1. **Клиентэд secret байхгүй.** Бүх дуудлага өөрийн web backend-ийн нийтийн
///    `/api/*` route-уудаар явна (хөтөчтэй яг ижил зам); RP-ийн нууцыг web
///    сервер л барина. Тиймээс энэ апп-ыг задлан үзсэн хүнд авах юм алга.
/// 2. **Identity нь Keychain дэх snapshot.** Bearer session байхгүй —
///    `documentNumber` нь дараагийн үйлдлийн бариул. Сэргээхэд Face ID хамгаална.
///
/// Ширээнээс ЯЛГААТАЙ нь ганцхан зүйл — нэвтрэлт. Мак дээр QR/РД push-ыг
/// ХӨРШ утас зөвшөөрдөг бол энд тэр утас нь ӨӨРӨӨ: e-ID Mongolia апп руу
/// app-to-app үсэрч, зөвшөөрөөд буцна (`MobileLoginView`).
@main
struct EIDGeregeApp: App {
    @StateObject private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(appState)
                // Хэл солиход бүх модыг дахин барина (араб/RTL-ийн үлдэц
                // хуучин модод үлддэг — ширээний аппад ч ижил дүрэм).
                .id(LocalizationService.shared.language)
                // eID апп зөвшөөрсний дараа `https://<host>/auth/eid/callback`-ээр (Universal Link)
                // буцаж ирнэ. Callback ирэхэд `authCallbackURL`-ээр дамжуулан
                // login дэлгэцэнд мэдэгдэж, түр тасарсан эсвэл хүлээгдэж буй poll-ыг
                // шуурхай дуусгана (нэвтрэлтийн үр дүнг link-ээс биш, серверээс баталгаажуулна).
                // Хэлбэр нь `AuthCallback`-д таарахгүй холбоосыг хаяна.
                // https холбоос (Universal Link) нь ажлын мужийн тэр хуудсыг нээнэ —
                // нэвтрээгүй бол нэвтэрсний дараа (`WorkAreaNavigation.open`).
                // Серверийн route дүрэм — кэш нь шууд, шинэ нь эхлэх бүрд.
                .onOpenURL { open($0) }
                // A Universal Link may arrive as a browsing activity rather
                // than through onOpenURL, depending on the iOS version.
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL { open(url) }
                }
        }
    }

    private func open(_ url: URL) {
        if AuthCallback.parse(url) != nil {
            appState.authCallbackURL = url
        } else if let path = WorkAreaLink.path(url, hosts: AppConfig.linkHosts) {
            WorkAreaNavigation.shared.open(path: path)
        }
    }
}

/// Нэвтэрсэн эсэхээр хоёр төлөв + түгжээ (самбарын 03).
///
/// Keychain-д snapshot байвал хүйтэн эхлэлт нэвтрэх биш түгжээгээр, бүрхүүл
/// арын горимд орвол буцахад түгжээгээр. Түгжээ нь бүрхүүлийн ДЭЭР давхарлана —
/// ажлын мужийн webview устахгүй (§1a). Хаалга унтраастай бол түгжихгүй.
struct RootView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.scenePhase) private var scenePhase
    @State private var locked: StoredIdentity? = StoredIdentity.saved

    var body: some View {
        ZStack {
            Group {
                switch appState.screen {
                case .login:     MobileLoginView()
                case .shell:     MobileShellView()
                }
            }
            // Covered is not enough: VoiceOver still reaches what the lock hides.
            .accessibilityHidden(locked != nil)
            // The app switcher's snapshot is taken as the app leaves the front;
            // Work must not be in it.
            if locked == nil, appState.screen == .shell, scenePhase != .active {
                Color(hex: "0A1030").ignoresSafeArea()
            }
            if let locked {
                MobileLockView(identity: locked) { self.locked = nil }
                    .transition(.opacity)
            }
        }
        .animation(.easeInOut(duration: 0.2), value: appState.screen)
        .animation(.easeInOut(duration: 0.2), value: locked == nil)
        .onChange(of: locked == nil) { appState.locked = !$0 }
        .onAppear { appState.locked = locked != nil }
        .onChange(of: scenePhase) { phase in
            let gate = UserDefaults.standard.object(forKey: AppState.biometricGateKey) as? Bool ?? true
            if phase == .background, appState.screen == .shell, gate { locked = StoredIdentity.saved }
        }
    }
}
