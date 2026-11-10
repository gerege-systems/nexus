import SwiftUI
import LocalAuthentication

/// «Тохиргоо» таб — native талд л хийж болох зүйлс: хэн нэвтэрсэн, нээхэд
/// Face ID асуух эсэх, хэл, хувилбар, гарах. Ажлын агуулга бүгд Work таб дээр.
struct MobileSettingsView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    @AppStorage(AppState.biometricGateKey) private var biometricGate = true
    @State private var confirmLogout = false

    private let docs = URL(string: "https://docs.nexus.gerege.net")!
    private let biometry: String = {
        let ctx = LAContext()
        _ = ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        switch ctx.biometryType {
        case .touchID: return "Touch ID"
        case .faceID: return "Face ID"
        default: return ""
        }
    }()

    var body: some View {
        NavigationStack {
            List {
                Section {
                    HStack(spacing: 14) {
                        Text(LineText.initials(appState.fullName))
                            .font(.system(size: 17, weight: .bold))
                            .foregroundStyle(.white)
                            .frame(width: 52, height: 52)
                            .background(Color(hex: "2F4FE0"), in: Circle())
                            .accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 3) {
                            Text(appState.fullName.isEmpty ? loc.pick("Нэвтэрсэн", "Signed in") : appState.fullName)
                                .font(.system(size: 17, weight: .semibold))
                            let tail = LineText.tail(appState.civilID)
                            if !tail.isEmpty {
                                Text(loc.pick("Иргэний үнэмлэх", "Civil ID") + " " + tail)
                                    .font(.system(size: 13, design: .monospaced))
                                    .foregroundStyle(.secondary)
                            }
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "checkmark.shield.fill")
                            .foregroundStyle(Color(hex: "1F9D6B"))
                            .accessibilityLabel(loc.pick("e-ID баталгаажсан", "e-ID verified"))
                    }
                    .padding(.vertical, 4)
                }

                Section {
                    Toggle(isOn: $biometricGate) {
                        Label(loc.pick("Нээхэд \(biometry.isEmpty ? "нууц код" : biometry) асуух",
                                       "Ask for \(biometry.isEmpty ? "the passcode" : biometry) on open"),
                              systemImage: biometry == "Touch ID" ? "touchid" : "faceid")
                    }
                } header: {
                    Text(loc.pick("Аюулгүй байдал", "Security"))
                } footer: {
                    Text(loc.pick("Унтраавал апп нээгдэхдээ түгжээгүйгээр шууд ажлын хэсгээ харуулна.",
                                  "Off, the app opens straight to Work without the lock."))
                }

                Section(loc.pick("Хэл", "Language")) {
                    Picker(selection: Binding(get: { loc.language }, set: { loc.setLanguage($0) })) {
                        ForEach(AppLanguage.allCases) { Text($0.displayName).tag($0) }
                    } label: {
                        Label(loc.pick("Аппын хэл", "App language"), systemImage: "globe")
                    }
                }

                Section(loc.pick("Тухай", "About")) {
                    LabeledContent(loc.pick("Хувилбар", "Version"), value: version)
                    LabeledContent(loc.pick("Сервер", "Server"), value: URL(string: AppConfig.baseURL)?.host ?? AppConfig.baseURL)
                    Link(destination: docs) { Label(loc.pick("Тусламж", "Help"), systemImage: "questionmark.circle") }
                    Link(destination: docs) { Label(loc.pick("Үйлчилгээний нөхцөл", "Terms of Service"), systemImage: "doc.text") }
                    Link(destination: docs) { Label(loc.pick("Нууцлалын бодлого", "Privacy Policy"), systemImage: "hand.raised") }
                }

                Section {
                    Button(role: .destructive) { confirmLogout = true } label: {
                        Label(loc.pick("Гарах", "Sign out"), systemImage: "rectangle.portrait.and.arrow.right")
                    }
                } footer: {
                    Text("Gerege Systems LLC © 2026")
                        .frame(maxWidth: .infinity)
                        .padding(.top, 12)
                }
            }
            .navigationTitle(loc.pick("Тохиргоо", "Settings"))
            .confirmationDialog(loc.pick("Энэ төхөөрөмжөөс гарах уу?", "Sign out of this device?"),
                                isPresented: $confirmLogout, titleVisibility: .visible) {
                Button(loc.pick("Гарах", "Sign out"), role: .destructive) { appState.logout() }
                Button(loc.pick("Болих", "Cancel"), role: .cancel) {}
            }
        }
    }

    private var version: String {
        let info = Bundle.main.infoDictionary
        let short = info?["CFBundleShortVersionString"] as? String ?? "1.0"
        let build = info?["CFBundleVersion"] as? String ?? ""
        return build.isEmpty ? short : "\(short) (\(build))"
    }
}
