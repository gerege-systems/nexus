import SwiftUI
import Sparkle
import Combine

/// One row of the «Work» sidebar: a platform path the work area opens.
///
/// The rows are the web's own screens — the shell draws no page of its own
/// any more. Home is «Work» (`/work`, `frontend/src/features/work`), a
/// dashboard of its own: a task box for the assistant, what is waiting, ideas.
/// The workspace's dashboard is a row beside it.
struct WorkDestination: Identifiable, Hashable {
    let id: String
    let path: String
    let icon: String
    /// Read on the main actor, where `LocalizationService` lives.
    let title: @MainActor (LocalizationService) -> String

    static func == (a: WorkDestination, b: WorkDestination) -> Bool { a.id == b.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }

    func matches(_ current: String) -> Bool {
        path == "/work" ? current == path || current.hasPrefix("/work/") || current == "/" : current.hasPrefix(path)
    }

    static let home = WorkDestination(id: "home", path: "/work", icon: "square.and.pencil") {
        $0.pick("Шинэ ажил", "New task", "Новая задача", "新任务")
    }
    static let main: [WorkDestination] = [
        WorkDestination(id: "dashboard", path: "/account/dashboard", icon: "rectangle.grid.1x2") {
            $0.pick("Хяналтын самбар", "Dashboard", "Панель", "控制台")
        },
        WorkDestination(id: "apps", path: "/apps", icon: "square.grid.2x2") {
            $0.pick("Аппууд", "Apps", "Приложения", "应用")
        },
        WorkDestination(id: "requests", path: "/account/requests", icon: "tray") {
            $0.pick("Ирсэн хүсэлт", "Requests", "Запросы", "请求")
        },
        WorkDestination(id: "eid", path: "/account/eid", icon: "checkmark.shield") {
            $0.pick("eID", "eID", "eID", "eID")
        },
        WorkDestination(id: "settings", path: "/account/settings", icon: "person.crop.circle") {
            $0.pick("Бүртгэл", "Account", "Аккаунт", "账户")
        },
    ]
}

/// Нэвтэрсэн үеийн бүрхүүл — `docs/SHELL_CONTRACT.md` §1, the 2026-11 «Work» layout.
///
/// QwenWork / Claude-ийн ажлын апп шиг: зүүн талд цайвар цэс (брэнд, «Шинэ
/// ажил», платформын дэлгэцүүд, доор нь хүн ба түүний цэс), баруун талд ажлын
/// муж. Native самбар хасагдсан — нэвтэрсний дараа ажлын муж `/work` («Work»,
/// даалгаврын талбар) руу очно. Webview нь модноос хасагдахгүй
/// тул хүний байсан хуудас, маягт хэвээр (§1a). ⌘\ цэсийг хураана.
struct ShellView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    @ObservedObject private var workArea = WorkAreaNavigation.shared
    @State private var collapsed = false

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                if !collapsed {
                    sidebar
                        .frame(width: 264)
                        .transition(.move(edge: .leading))
                }
                VStack(spacing: 0) {
                    header.frame(height: 44)
                    PlatformView()
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .animation(.easeInOut(duration: 0.18), value: collapsed)
            AppStatusFooter()
        }
        .background(Color.eidSurface)
        .sheet(isPresented: $appState.settingsPresented) {
            SettingsSheetView()
        }
        // SEC-3: re-check integrity after login (scattered guard — a single
        // patched launch check should not be enough to defeat protection).
        .onAppear { SecurityGuard.enforce() }
    }

    // MARK: Sidebar

    private var sidebar: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 10) {
                Image("Logo")
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .frame(width: 28, height: 28)
                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                Text(AppConfig.brandName)
                    .font(.system(size: 17, weight: .bold))
                    .foregroundStyle(Color.workInk)
                    .lineLimit(1)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 8)
            .padding(.top, 14)
            .padding(.bottom, 14)

            row(.home, prominent: true)
            ForEach(WorkDestination.main) { row($0) }

            sectionLabel(loc.pick("Тусламж", "Help", "Помощь", "帮助"))
            externalRow(icon: "book", title: loc.pick("Гарын авлага", "Documentation", "Документация", "文档"),
                        url: AppConfig.docsURL)

            Spacer(minLength: 12)
            profileMenu
        }
        .padding(.horizontal, 12)
        .padding(.bottom, 10)
        .frame(maxHeight: .infinity, alignment: .top)
        .background(Color.workSidebar)
        .overlay(alignment: .trailing) {
            Rectangle().fill(Color.workSidebarLine).frame(width: 1)
        }
    }

    private func row(_ destination: WorkDestination, prominent: Bool = false) -> some View {
        let selected = destination.matches(workArea.path)
        return Button { workArea.open(path: destination.path) } label: {
            HStack(spacing: 10) {
                Image(systemName: destination.icon)
                    .font(.system(size: 14))
                    .frame(width: 18)
                Text(destination.title(loc))
                    .font(.system(size: 14, weight: selected || prominent ? .semibold : .regular))
                Spacer(minLength: 0)
            }
            .foregroundStyle(Color.workInk)
            .padding(.horizontal, 10)
            .frame(height: 36)
            .background(selected ? Color.workSidebarSelected : .clear,
                        in: RoundedRectangle(cornerRadius: 8, style: .continuous))
            .shadow(color: selected ? .black.opacity(0.06) : .clear, radius: 1, y: 1)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .keyboardShortcut(prominent ? KeyboardShortcut("n", modifiers: .command) : nil)
    }

    private func externalRow(icon: String, title: String, url: String) -> some View {
        Button {
            if let link = URL(string: url) { NSWorkspace.shared.open(link) }
        } label: {
            HStack(spacing: 10) {
                Image(systemName: icon).font(.system(size: 14)).frame(width: 18)
                Text(title).font(.system(size: 14))
                Spacer(minLength: 0)
                Image(systemName: "arrow.up.right").font(.system(size: 10, weight: .semibold))
                    .foregroundStyle(Color.workInkMuted)
            }
            .foregroundStyle(Color.workInk)
            .padding(.horizontal, 10)
            .frame(height: 36)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func sectionLabel(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(Color.workInkMuted)
            .padding(.horizontal, 10)
            .padding(.top, 16)
            .padding(.bottom, 4)
    }

    /// The person and their menu, at the sidebar's foot — it opens upward.
    private var profileMenu: some View {
        Menu {
            Section {
                Text(appState.fullName.isEmpty ? loc.t("Common_User") : appState.fullName)
                Text("eID · \(appState.nationalID)")
            }
            Button { workArea.open(path: "/account/eid") } label: {
                Label("eID", systemImage: "checkmark.shield")
            }
            Button { workArea.open(path: "/account/settings") } label: {
                Label(loc.pick("Бүртгэлийн тохиргоо", "Account settings", "Настройки аккаунта", "账户设置"),
                      systemImage: "person.crop.circle")
            }
            Button { appState.settingsPresented = true } label: {
                Label(loc.t("Nav_Settings"), systemImage: "gearshape")
            }
            .keyboardShortcut(",", modifiers: .command)
            Menu {
                ForEach(AppLanguage.allCases) { lang in
                    Button {
                        loc.setLanguage(lang)
                    } label: {
                        if lang == loc.language { Label(lang.displayName, systemImage: "checkmark") } else { Text(lang.displayName) }
                    }
                }
            } label: {
                Label(loc.pick("Хэл", "Language", "Язык", "语言"), systemImage: "globe")
            }
            Divider()
            Button(role: .destructive) {
                appState.logout()
            } label: {
                Label(loc.t("Nav_Logout"), systemImage: "rectangle.portrait.and.arrow.right")
            }
        } label: {
            HStack(spacing: 10) {
                Text(initials.isEmpty ? "?" : initials)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.workSidebar)
                    .frame(width: 32, height: 32)
                    .background(Color.workInk, in: Circle())
                VStack(alignment: .leading, spacing: 1) {
                    Text(appState.fullName.isEmpty ? loc.t("Common_User") : appState.fullName)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(Color.workInk)
                        .lineLimit(1)
                    Text("eID · \(appState.kycLevel.isEmpty ? appState.nationalID : appState.kycLevel)")
                        .font(.system(size: 11))
                        .foregroundStyle(Color.eidSuccess)
                        .lineLimit(1)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.up")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundStyle(Color.workInkMuted)
            }
            .padding(8)
            .contentShape(Rectangle())
        }
        .menuStyle(.borderlessButton)
        .menuIndicator(.hidden)
    }

    // MARK: Header

    private var header: some View {
        HStack(spacing: 6) {
            Button { collapsed.toggle() } label: {
                Image(systemName: "sidebar.left")
                    .font(.system(size: 14))
                    .foregroundStyle(Color.workInkMuted)
                    .frame(width: 28, height: 28)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .help(loc.pick("Цэс хураах", "Toggle sidebar", "Скрыть меню", "切换侧栏"))
            .keyboardShortcut("\\", modifiers: .command)

            // Буцах нь бүрхүүлийнх (§1) — зөвхөн буцах түүх байх үед.
            if workArea.canGoBack {
                Button { workArea.goBack() } label: {
                    Image(systemName: "chevron.backward")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(Color.workInkMuted)
                        .frame(width: 28, height: 28)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .help(loc.pick("Буцах", "Back", "Назад", "返回"))
                .keyboardShortcut("[", modifiers: .command)
            }
            Text(workArea.title.isEmpty ? AppConfig.brandName : workArea.title)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(Color.workInk)
                .lineLimit(1)
                .truncationMode(.tail)
            Spacer()
            Button { workArea.reload() } label: {
                Image(systemName: "arrow.clockwise")
                    .font(.system(size: 13))
                    .foregroundStyle(Color.workInkMuted)
                    .frame(width: 28, height: 28)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .help(loc.pick("Дахин ачаалах", "Reload", "Обновить", "重新加载"))
            .keyboardShortcut("r", modifiers: .command)
        }
        .padding(.horizontal, 12)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.eidCardBackground)
        .overlay(alignment: .bottom) {
            Rectangle().fill(Color.eidCardStroke).frame(height: 1)
        }
    }

    private var initials: String {
        appState.fullName.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
    }
}

// MARK: - App status footer

/// Цонхны ёроолын статус мөр — хажуугийн цэс, контент ХОЁУЛАНГИЙН доогуур.
///
/// Өмнө нь энд «Тусламж / Нууцлал / Бүртгэл түгжих» гэсэн гурван цэс байв.
/// Гурвуулаа хасагдсан: түгжих нь «Гарах»-ийн давхардал, нөгөө хоёр нь нэг
/// уншаад дахин нээхгүй хуудсууд байсан бөгөөд цэсний мөр бүр өдөр бүр
/// хэрэглэдэг зүйлсийг доош түлхэж байв.
///
/// Оронд нь хүн ҮНЭНДЭЭ хардаг зүйлс: хувилбар, шинэчлэлтийн төлөв, аль
/// сервертэй ярьж байгаа, тусламжийн хаяг. Хажуугийн цэсний дотор биш ЭНД
/// байгаа шалтгаан: эдгээр нь тухайн цэсийнх биш, АППЫНХ — цэс хураагдсан ч,
/// платформын webview дүүрэн дэлгэц эзэлсэн ч ижил хэвээр харагдана.
struct AppStatusFooter: View {
    @ObservedObject private var vm = UpdateViewModel.shared
    @ObservedObject private var loc = LocalizationService.shared

    private static let supportEmail = "support@eidmongol.mn"

    var body: some View {
        HStack(spacing: 10) {
            Text(AppConfig.brandName)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(Color.textSecondary)

            Text("v\(version)")
                .font(.system(size: 10, weight: .medium, design: .monospaced))
                .foregroundStyle(Color.textSecondary.opacity(0.9))
                .padding(.horizontal, 6).padding(.vertical, 2)
                .background(Color.eidCardStroke.opacity(0.45), in: Capsule())

            divider

            // Аль сервертэй ярьж байгаа нь ширээний клиентэд чухал: Тохиргооноос
            // хаяг сольсон хүн юу ч болоогүй мэт харагддаг байв.
            Label(host, systemImage: "network")
                .font(.system(size: 10, design: .monospaced))
                .foregroundStyle(Color.textSecondary.opacity(0.75))
                .lineLimit(1).truncationMode(.middle)
                .help(AppConfig.baseURL)

            Spacer(minLength: 8)

            updateStatus

            divider

            Link(destination: URL(string: "mailto:\(Self.supportEmail)")!) {
                Label(loc.t("Nav_Support"), systemImage: "headphones")
                    .font(.system(size: 10))
                    .foregroundStyle(Color.textSecondary.opacity(0.8))
            }
            .buttonStyle(.plain)
            .help(Self.supportEmail)
        }
        .padding(.horizontal, 14)
        .frame(height: 28)
        .frame(maxWidth: .infinity)
        .background(alignment: .top) {
            // Дээд талын үсэн зураас — контентын ирмэгийг заана.
            Color.eidCardStroke.frame(height: 1)
        }
        .background(Color.eidSurface)
    }

    private var divider: some View {
        Color.eidCardStroke.frame(width: 1, height: 12)
    }

    /// Шинэчлэлт байвал ТОВЧ, байхгүй бол сүүлд шалгасан хугацаа.
    @ViewBuilder private var updateStatus: some View {
        if vm.updateAvailable {
            Button { vm.checkForUpdates() } label: {
                Label(loc.t("Update_Available"), systemImage: "arrow.down.circle.fill")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundStyle(Color.eidAccent)
            }
            .buttonStyle(.plain)
        } else if let last = vm.lastCheckDate {
            Text("\(loc.t("Update_LastChecked")): \(last)")
                .font(.system(size: 10))
                .foregroundStyle(Color.textSecondary.opacity(0.6))
        }
    }

    private var version: String {
        let short = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0.0"
        let build = Bundle.main.infoDictionary?["CFBundleVersion"] as? String
        // Build дугаар нь short-оос ЯЛГААТАЙ үед л утгатай.
        return (build.map { $0 != short ? "\(short) (\($0))" : short }) ?? short
    }

    private var host: String {
        URL(string: AppConfig.baseURL)?.host ?? AppConfig.baseURL
    }
}

/// Sparkle update state tracking.
final class UpdateViewModel: ObservableObject {
    static let shared = UpdateViewModel()

    @Published var updateAvailable = false
    @Published var lastCheckDate: String?

    private var updater: SPUUpdater?
    private var cancellables = Set<AnyCancellable>()

    private init() { loadLastCheckDate() }

    func configure(updater: SPUUpdater) {
        self.updater = updater
        updater.publisher(for: \.canCheckForUpdates)
            .sink { [weak self] _ in self?.checkUpdateState() }
            .store(in: &cancellables)
    }

    func checkForUpdates() {
        updater?.checkForUpdates()
        saveCheckDate()
    }

    func checkUpdateState() {
        if let lastUpdate = updater?.lastUpdateCheckDate {
            let formatter = DateFormatter()
            formatter.dateFormat = "MM/dd HH:mm"
            lastCheckDate = formatter.string(from: lastUpdate)
        }
    }

    private func saveCheckDate() {
        let formatter = DateFormatter()
        formatter.dateFormat = "MM/dd HH:mm"
        lastCheckDate = formatter.string(from: Date())
        UserDefaults.standard.set(lastCheckDate, forKey: "lastUpdateCheck")
    }

    private func loadLastCheckDate() {
        lastCheckDate = UserDefaults.standard.string(forKey: "lastUpdateCheck")
    }
}
