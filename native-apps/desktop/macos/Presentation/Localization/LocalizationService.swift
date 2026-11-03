import Foundation
import SwiftUI

/// App display language: Mongolian and English only. Mirrors the Windows
/// `ILocalizationService` cultures (mn-MN / en-US).
enum AppLanguage: String, CaseIterable, Sendable, Identifiable {
    case mn
    case en

    var id: String { rawValue }

    /// Native display name shown in the Settings picker.
    var displayName: String {
        switch self {
        case .mn: return "Монгол"
        case .en: return "English"
        }
    }
}

/// Windows `ILocalizationService` port — holds the current language, persists the
/// selection, and resolves string keys against `L10nCatalog`. `@Published language`
/// drives live SwiftUI re-render when the user switches in Settings, so the whole
/// UI updates in place without a relaunch (matching the Windows `CultureChanged`
/// behaviour).
@MainActor
final class LocalizationService: ObservableObject {
    static let shared = LocalizationService()

    private static let defaultsKey = "app_language"

    @Published private(set) var language: AppLanguage

    init() {
        if let raw = UserDefaults.standard.string(forKey: Self.defaultsKey),
           let lang = AppLanguage(rawValue: raw) {
            language = lang
        } else {
            // App's primary language is Mongolian — default there.
            language = .mn
        }
    }

    func setLanguage(_ lang: AppLanguage) {
        guard lang != language else { return }
        language = lang
        UserDefaults.standard.set(lang.rawValue, forKey: Self.defaultsKey)
    }

    /// Resolve a localization key. Looks in the generated catalog, then the
    /// macOS-only extras, then falls back to Mongolian, then the raw key.
    func string(_ key: String) -> String {
        if let value = Self.catalog(for: language)[key] { return value }
        if let value = Self.extras(for: language)[key] { return value }
        if let fallback = L10nCatalog.mn[key] ?? Self.extraMn[key] { return fallback }
        return key
    }

    private static func catalog(for language: AppLanguage) -> [String: String] {
        switch language {
        case .mn: return L10nCatalog.mn
        case .en: return L10nCatalog.en
        }
    }

    private static func extras(for language: AppLanguage) -> [String: String] {
        switch language {
        case .mn: return extraMn
        case .en: return extraEn
        }
    }

    /// Short alias for `string(_:)`.
    func t(_ key: String) -> String { string(key) }

    /// Inline two-way literal, for copy that has no catalog key.
    func pick(_ mn: String, _ en: String) -> String {
        language == .mn ? mn : en
    }

    // Strings with no Windows resw counterpart (macOS, iOS, and Android's
    // scripts/gen_from_swift.py read these). Hand-maintained: the generated
    // `L10nCatalog` is overwritten by scripts/gen_l10n.py.
    private static let extraEn: [String: String] = [
        "Settings_Startup_LaunchAtLogin": "Open automatically at login",
        "Settings_Startup_BackgroundMode": "Menu bar mode (hide Dock icon)",
        "MenuBar_Open": "Open window",
        "MenuBar_Logout": "Log out",
        "MenuBar_Quit": "Quit Nexus Work",
        "MenuBar_SignedIn": "Signed in",
        "MenuBar_SignedOut": "Not signed in",
        "Nav_Support": "Support",
        "Login_NationalId_PushHint": "Enter your national or civil registry number. A notification will arrive in the e-ID Mongolia app on your phone.",
        "Login_Result_KycLabel": "KYC level",
        "Login_Waiting_Countdown": "Waiting...",
        "Nav_Platform": "Platform",
        "Common_Back": "Back",
    ]
    private static let extraMn: [String: String] = [
        "Settings_Startup_LaunchAtLogin": "Нэвтрэхэд автоматаар нээх",
        "Settings_Startup_BackgroundMode": "Менюбар горим (Dock-д харагдахгүй)",
        "MenuBar_Open": "Цонх нээх",
        "MenuBar_Logout": "Гарах",
        "MenuBar_Quit": "Nexus Work-аас гарах",
        "MenuBar_SignedIn": "Нэвтэрсэн",
        "MenuBar_SignedOut": "Нэвтрээгүй",
        "Nav_Support": "Тусламж",
        "Login_NationalId_PushHint": "РД эсвэл иргэний бүртгэлийн дугаараа оруулна уу. Утсан дээрх e-ID Mongolia апп-д мэдэгдэл ирнэ.",
        "Login_Result_KycLabel": "KYC түвшин",
        "Login_Waiting_Countdown": "Хүлээж байна...",
        "Nav_Platform": "Платформ",
        "Common_Back": "Буцах",
    ]
}
