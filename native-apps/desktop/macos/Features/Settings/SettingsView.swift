import SwiftUI

struct SettingsView: View {
    @AppStorage(AppConfig.baseURLKey) private var apiURL: String = ""
    @AppStorage(AppState.biometricGateKey) private var biometricGate: Bool = true
    @ObservedObject private var loginItem = LoginItemManager.shared
    @AppStorage(AppActivation.backgroundModeKey) private var backgroundMode: Bool = false

    var body: some View {
        Form {
            Section("Эхлүүлэлт") {
                Toggle("Нэвтрэхэд автоматаар нээх", isOn: Binding(
                    get: { loginItem.launchAtLogin },
                    set: { loginItem.setLaunchAtLogin($0) }
                ))
                Toggle("Менюбар горим (Dock-д харагдахгүй)", isOn: $backgroundMode)
                    .onChange(of: backgroundMode) { _, on in AppActivation.apply(background: on) }
                Text("Менюбар горимд апп зөвхөн дэлгэцийн дээд менюбарт ажиллана — цонхыг хаасан ч тэндээ ажилласаар байна.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }

            Section("Аюулгүй байдал") {
                Toggle("App нээхэд Touch ID асуух", isOn: $biometricGate)
            }

            Section("Сервер") {
                TextField("Сервер URL:", text: $apiURL, prompt: Text(AppConfig.baseURL))
                    .textFieldStyle(.roundedBorder)
                Text("e-ID web үйлчилгээний хаяг. App нь browser-тэй ижил нийтийн /api route-уудыг ашигладаг — нууц түлхүүр шаардахгүй.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }

            Section("Тухай") {
                LabeledContent("Хувилбар:") {
                    Text(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0.0")
                }
                LabeledContent("Баг:") {
                    Text("Gerege Systems LLC")
                }
            }
        }
        .formStyle(.grouped)
        .frame(width: 460, height: 480)
    }
}
