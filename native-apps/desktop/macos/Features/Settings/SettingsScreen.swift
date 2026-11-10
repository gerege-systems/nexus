import SwiftUI

/// The Settings tab: a menu on the left, its page on the right — what the phone's
/// Settings tab has, room to spare. The server address is NOT here: a local
/// backend is reached with `API_BASE_URL` only.
struct SettingsScreen: View {
    enum Page: String, CaseIterable, Identifiable {
        case account, security, startup, language, about
        var id: String { rawValue }
        var symbol: String {
            switch self {
            case .account: "person.crop.circle"
            case .security: "touchid"
            case .startup: "power"
            case .language: "globe"
            case .about: "info.circle"
            }
        }
    }

    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    @ObservedObject private var loginItem = LoginItemManager.shared
    @AppStorage(AppState.biometricGateKey) private var biometricGate = true
    @AppStorage(AppActivation.backgroundModeKey) private var backgroundMode = false
    @State private var page: Page = .account
    @State private var confirmLogout = false

    private let docs = URL(string: "https://docs.nexus.gerege.net")!

    var body: some View {
        HStack(spacing: 0) {
            List(Page.allCases, selection: $page) { p in
                Label(title(p), systemImage: p.symbol).tag(p)
            }
            .listStyle(.sidebar)
            // Clear of the traffic lights: the window has no title bar.
            .safeAreaInset(edge: .top) { Color.clear.frame(height: 28) }
            .frame(width: 230)

            Divider()

            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Text(title(page)).font(.system(size: 26, weight: .bold))
                    content(page)
                }
                .frame(maxWidth: 640, alignment: .leading)
                .padding(.horizontal, 40)
                .padding(.top, 44)
                .padding(.bottom, 28)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .background(Color(nsColor: .windowBackgroundColor))
        }
        .confirmationDialog(loc.pick("Энэ төхөөрөмжөөс гарах уу?", "Sign out of this device?"),
                            isPresented: $confirmLogout) {
            Button(loc.pick("Гарах", "Sign out"), role: .destructive) {
                ShellTabs.shared.tab = .work
                appState.logout()
            }
        }
    }

    private func title(_ p: Page) -> String {
        switch p {
        case .account: loc.pick("Бүртгэл", "Account")
        case .security: loc.pick("Аюулгүй байдал", "Security")
        case .startup: loc.pick("Эхлүүлэлт", "Startup")
        case .language: loc.pick("Хэл", "Language")
        case .about: loc.pick("Тухай", "About")
        }
    }

    @ViewBuilder private func content(_ p: Page) -> some View {
        switch p {
        case .account:
            card {
                HStack(spacing: 16) {
                    Text(initials)
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 60, height: 60)
                        .background(Color(hex: "2F4FE0"), in: Circle())
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(appState.fullName.isEmpty ? loc.pick("Нэвтэрсэн", "Signed in") : appState.fullName)
                            .font(.system(size: 17, weight: .semibold))
                        if appState.civilID.count > 4 {
                            Text(loc.pick("Иргэний үнэмлэх", "Civil ID") + " ···· " + appState.civilID.suffix(4))
                                .font(.system(size: 13, design: .monospaced))
                                .foregroundStyle(.secondary)
                        }
                        Label(loc.pick("e-ID баталгаажсан", "e-ID verified"), systemImage: "checkmark.shield.fill")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(Color(hex: "1F9D6B"))
                    }
                    Spacer()
                }
            }
            Button { confirmLogout = true } label: {
                Label(loc.pick("Гарах", "Sign out"), systemImage: "rectangle.portrait.and.arrow.right")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(Color(hex: "D92D20"))
                    .frame(width: 220, height: 44)
                    .background(Color(hex: "D92D20").opacity(0.08), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Color(hex: "D92D20").opacity(0.35), lineWidth: 1))
                    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .buttonStyle(.plain)
        case .security:
            card {
                Toggle(loc.pick("Нээхэд Touch ID асуух", "Ask for Touch ID on open"), isOn: $biometricGate)
                note(loc.pick("Унтраавал апп нээгдэхдээ түгжээгүйгээр шууд ажлын хэсгээ харуулна.",
                              "Off, the app opens straight to Work without the lock."))
            }
        case .startup:
            card {
                Toggle(loc.t("Settings_Startup_LaunchAtLogin"), isOn: Binding(
                    get: { loginItem.launchAtLogin },
                    set: { loginItem.setLaunchAtLogin($0) }
                ))
                Divider()
                Toggle(loc.t("Settings_Startup_BackgroundMode"), isOn: $backgroundMode)
                    .onChange(of: backgroundMode) { _, on in AppActivation.apply(background: on) }
                note(loc.pick("Менюбар горимд апп зөвхөн дээд менюбарт ажиллана — цонхыг хаасан ч тэндээ ажилласаар байна.",
                              "In menu bar mode the app lives in the menu bar and keeps running with the window closed."))
            }
        case .language:
            card {
                Picker(loc.pick("Аппын хэл", "App language"),
                       selection: Binding(get: { loc.language }, set: { loc.setLanguage($0) })) {
                    ForEach(AppLanguage.allCases) { Text($0.displayName).tag($0) }
                }
                .pickerStyle(.radioGroup)
            }
        case .about:
            card {
                LabeledContent(loc.pick("Хувилбар", "Version"), value: version)
                Divider()
                LabeledContent(loc.pick("Сервер", "Server"), value: URL(string: AppConfig.baseURL)?.host ?? AppConfig.baseURL)
            }
            card {
                Link(loc.pick("Тусламж", "Help"), destination: docs)
                Divider()
                Link(loc.pick("Үйлчилгээний нөхцөл", "Terms of Service"), destination: docs)
                Divider()
                Link(loc.pick("Нууцлалын бодлого", "Privacy Policy"), destination: docs)
            }
            Text("Gerege Systems LLC © 2026").font(.system(size: 12)).foregroundStyle(.secondary)
        }
    }

    private func card<C: View>(@ViewBuilder _ content: () -> C) -> some View {
        VStack(alignment: .leading, spacing: 12, content: content)
            .padding(18)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color.primary.opacity(0.08), lineWidth: 1))
    }

    private func note(_ text: String) -> some View {
        Text(text).font(.system(size: 12)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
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
