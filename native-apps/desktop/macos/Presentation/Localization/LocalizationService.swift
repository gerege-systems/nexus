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
/// selection, and resolves string keys against its own table. `@Published language`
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

    /// Resolve a localization key: the table below in the current language,
    /// then Mongolian, then the raw key.
    func string(_ key: String) -> String {
        if let value = Self.extras(for: language)[key] { return value }
        if let fallback = Self.extraMn[key] { return fallback }
        return key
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

    // The keyed strings of the Apple clients, kept by hand; everything else is an
    // inline `pick("mn", "en")`. Until 2026-11-12 a generated `L10nCatalog` (from
    // the Windows .resw, by scripts/gen_l10n.py) was looked up first — it had been
    // empty since the native pages were removed, so it and its generator are gone.
    private static let extraEn: [String: String] = [
        "Settings_Startup_LaunchAtLogin": "Open automatically at login",
        "Settings_Startup_BackgroundMode": "Menu bar mode (hide Dock icon)",
        "MenuBar_Open": "Open window",
        "MenuBar_Logout": "Log out",
        "MenuBar_Quit": "Quit Nexus Work",
        "MenuBar_SignedIn": "Signed in",
        "MenuBar_SignedOut": "Not signed in",
        "Nav_Support": "Support",
        "Nav_Platform": "Platform",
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
        "Nav_Platform": "Платформ",
    ]
}
