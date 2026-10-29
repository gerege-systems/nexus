import SwiftUI
import Sparkle
import Combine

/// Бүрхүүлийн зүүн цэсний хоёр дэлгэц.
enum ShellTab: CaseIterable {
    case dashboard, platform

    var labelKey: String { self == .dashboard ? "Nav_Dashboard" : "Nav_Platform" }
    var icon: String { self == .dashboard ? "square.grid.2x2" : "globe" }
}

/// Нэвтэрсэн үеийн бүрхүүл — `docs/SHELL_CONTRACT.md` §1.
///
/// Зүүн цэс: native самбар (нэвтэрсний дараах эхний дэлгэц) ба платформ
/// (ажлын муж, `PlatformView`). Webview нь самбар нээлттэй үед ч модноос
/// хасагдахгүй — доор нь амьд үлдэж, хүний байсан хуудас, маягт хэвээр (§1a).
struct ShellView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    @ObservedObject private var workArea = WorkAreaNavigation.shared
    @State private var tab: ShellTab = .dashboard

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                sidebar.frame(width: 220)
                VStack(spacing: 0) {
                    header.frame(height: 52)
                    ZStack {
                        PlatformView()
                        if tab == .dashboard {
                            DashboardPage(openPlatform: { tab = .platform })
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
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

    private var sidebar: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 10) {
                Image("Logo")
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .frame(width: 30, height: 30)
                    .clipShape(RoundedRectangle(cornerRadius: 7, style: .continuous))
                Text(AppConfig.brandName)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(.white)
                    .lineLimit(1)
            }
            .padding(.horizontal, 8)
            .padding(.top, 18)
            .padding(.bottom, 20)

            ForEach(ShellTab.allCases, id: \.self) { item in
                let selected = tab == item
                Button { tab = item } label: {
                    HStack(spacing: 12) {
                        Image(systemName: item.icon)
                            .font(.system(size: 15))
                            .frame(width: 20)
                        Text(loc.t(item.labelKey))
                            .font(.system(size: 14, weight: selected ? .semibold : .medium))
                        Spacer(minLength: 0)
                    }
                    .foregroundStyle(selected ? .white : Color.sidebarMutedText)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 9)
                    .background(selected ? Color.sidebarHover : .clear,
                                in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
            Spacer()
        }
        .padding(.horizontal, 10)
        .frame(maxHeight: .infinity, alignment: .top)
        .background(Color.sidebarBackground)
    }

    private var header: some View {
        HStack(spacing: 12) {
            // Буцах нь бүрхүүлийнх (§1) — зөвхөн платформ дээр, буцах түүх байх үед.
            if tab == .platform && workArea.canGoBack {
                Button {
                    workArea.goBack()
                } label: {
                    Image(systemName: "chevron.backward")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(Color.textSecondary)
                        .frame(width: 28, height: 28)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .help("Буцах")
                .keyboardShortcut("[", modifiers: .command)
            }
            Text(loc.t(tab.labelKey))
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(Color.textPrimary)
                .lineLimit(1)

            Spacer()

            Menu {
                Button {
                    appState.settingsPresented = true
                } label: {
                    Label(loc.t("Nav_Settings"), systemImage: "gearshape")
                }
                Divider()
                Button(role: .destructive) {
                    appState.logout()
                } label: {
                    Label(loc.t("Nav_Logout"), systemImage: "rectangle.portrait.and.arrow.right")
                }
            } label: {
                HStack(spacing: 10) {
                    VStack(alignment: .trailing, spacing: 2) {
                        Text(appState.fullName.isEmpty ? loc.t("Common_User") : appState.fullName)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(Color.textPrimary)
                        Text(appState.nationalID)
                            .font(.system(size: 11, design: .monospaced))
                            .foregroundStyle(Color.textSecondary)
                    }
                    Image(systemName: "chevron.down")
                        .font(.system(size: 10))
                        .foregroundStyle(Color.textSecondary)
                }
            }
            .menuStyle(.borderlessButton)
            .fixedSize()
        }
        .padding(.horizontal, 18)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.eidCardBackground)
        .overlay(alignment: .bottom) {
            Rectangle().fill(Color.eidCardStroke).frame(height: 1)
        }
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
