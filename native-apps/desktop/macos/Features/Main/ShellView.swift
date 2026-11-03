import SwiftUI
import Sparkle
import Combine

/// Нэвтэрсэн үеийн бүрхүүл — `docs/SHELL_CONTRACT.md` §1.
///
/// «Nexus Work» нь вэб дээр бүтэн (`/work`, `frontend/src/shell/work-shell.tsx`):
/// хажуу цэс, ажлууд, хэрэглэгчийн цэс бүгд тэнд. Апп нь түүнийг цонхоор дүүрэн
/// харуулна — native хажуу цэс, толгой нь вэбийнхтэй давхардаж, загвараас өөр
/// дүр гаргаж байсан тул хасагдсан. Ажлын муж `/work`-ээс эхэлнэ.
struct ShellView: View {
    @EnvironmentObject private var appState: AppState

    var body: some View {
        PlatformView()
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color.eidSurface)
            .sheet(isPresented: $appState.settingsPresented) {
                SettingsSheetView()
            }
            // SEC-3: re-check integrity after login (scattered guard — a single
            // patched launch check should not be enough to defeat protection).
            .onAppear { SecurityGuard.enforce() }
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
