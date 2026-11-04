import SwiftUI

/// Тохиргооны цонх (⌘,) — утасны «Тохиргоо» табтай ижил агуулга: хэн нэвтэрсэн,
/// нээхэд Touch ID асуух эсэх, эхлүүлэлт, хэл, хувилбар, тусламж, гарах.
/// Серверийн хаяг энд БАЙХГҮЙ — локал сервер рүү зөвхөн `API_BASE_URL`.
struct SettingsView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    @ObservedObject private var loginItem = LoginItemManager.shared
    @AppStorage(AppState.biometricGateKey) private var biometricGate = true
    @AppStorage(AppActivation.backgroundModeKey) private var backgroundMode = false

    private let docs = URL(string: "https://docs.nexus.gerege.net")!

    var body: some View {
        Form {
            if appState.screen == .shell {
                Section {
                    HStack(spacing: 12) {
                        Text(initials)
                            .font(.system(size: 15, weight: .bold))
                            .foregroundStyle(.white)
                            .frame(width: 44, height: 44)
                            .background(Color(hex: "2F4FE0"), in: Circle())
                            .accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(appState.fullName.isEmpty ? loc.pick("Нэвтэрсэн", "Signed in") : appState.fullName)
                                .font(.system(size: 14, weight: .semibold))
                            if appState.civilID.count > 4 {
                                Text(loc.pick("Иргэний үнэмлэх", "Civil ID") + " ···· " + appState.civilID.suffix(4))
                                    .font(.system(size: 12, design: .monospaced))
                                    .foregroundStyle(.secondary)
                            }
                        }
                        Spacer()
                        Button(loc.pick("Гарах", "Sign out"), role: .destructive) { appState.logout() }
                    }
                }
            }

            Section(loc.pick("Аюулгүй байдал", "Security")) {
                Toggle(loc.pick("Нээхэд Touch ID асуух", "Ask for Touch ID on open"), isOn: $biometricGate)
            }

            Section(loc.pick("Эхлүүлэлт", "Startup")) {
                Toggle(loc.t("Settings_Startup_LaunchAtLogin"), isOn: Binding(
                    get: { loginItem.launchAtLogin },
                    set: { loginItem.setLaunchAtLogin($0) }
                ))
                Toggle(loc.t("Settings_Startup_BackgroundMode"), isOn: $backgroundMode)
                    .onChange(of: backgroundMode) { _, on in AppActivation.apply(background: on) }
            }

            Section(loc.pick("Хэл", "Language")) {
                Picker(loc.pick("Аппын хэл", "App language"),
                       selection: Binding(get: { loc.language }, set: { loc.setLanguage($0) })) {
                    ForEach(AppLanguage.allCases) { Text($0.displayName).tag($0) }
                }
            }

            Section(loc.pick("Тухай", "About")) {
                LabeledContent(loc.pick("Хувилбар", "Version"), value: version)
                LabeledContent(loc.pick("Сервер", "Server"), value: URL(string: AppConfig.baseURL)?.host ?? AppConfig.baseURL)
                Link(loc.pick("Тусламж", "Help"), destination: docs)
                Link(loc.pick("Үйлчилгээний нөхцөл", "Terms of Service"), destination: docs)
                Link(loc.pick("Нууцлалын бодлого", "Privacy Policy"), destination: docs)
            }
        }
        .formStyle(.grouped)
        .frame(width: 480, height: 560)
    }

    private var initials: String {
        appState.fullName.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
    }

    private var version: String {
        let info = Bundle.main.infoDictionary
        let short = info?["CFBundleShortVersionString"] as? String ?? "1.0"
        let build = info?["CFBundleVersion"] as? String ?? ""
        return build.isEmpty ? short : "\(short) (\(build))"
    }
}
