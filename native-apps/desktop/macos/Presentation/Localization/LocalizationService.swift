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

    /// Windows culture this language maps to (the .resw folder it was generated from).
    var culture: String {
        switch self {
        case .mn: return "mn-MN"
        case .en: return "en-US"
        }
    }

    /// `Locale` identifier for date/number formatting (DateFormatter etc.).
    var localeIdentifier: String {
        switch self {
        case .mn: return "mn_MN"
        case .en: return "en_US"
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

    /// Inline two-way literal. The web-parity dashboard pages and SignView keep
    /// their copy inline (mirroring the Next.js pages' own inline strings) rather
    /// than in the generated catalog — this is the switch those call sites use.
    func pick(_ mn: String, _ en: String) -> String {
        language == .mn ? mn : en
    }

    // macOS-only strings that have no Windows resw counterpart. Hand-maintained
    // (the generated `L10nCatalog` is overwritten by scripts/gen_l10n.py).
    private static let extraEn: [String: String] = [
        "Settings_Language_Hint": "The language switches immediately.",
        "Settings_Startup_Title": "Startup",
        "Settings_Startup_LaunchAtLogin": "Open automatically at login",
        "Settings_Startup_BackgroundMode": "Menu bar mode (hide Dock icon)",
        "Settings_Startup_Hint": "In menu bar mode the app runs only in the top menu bar — close the window and it keeps running there.",
        "MenuBar_Open": "Open window",
        "MenuBar_Logout": "Log out",
        "MenuBar_Quit": "Quit Nexus Template",
        "MenuBar_SignedIn": "Signed in",
        "MenuBar_SignedOut": "Not signed in",
        "Settings_Api_Title": "Server",
        "Settings_Api_Hint": "API URL (leave empty for the default server):",
        "Settings_About_Title": "About",
        "Settings_About_Build": "Build",
        "Settings_About_Publisher": "Publisher",
        "Settings_About_Platform": "Platform",
        "Settings_Close": "Close",
        "Nav_Verifier": "QR verification",
        // Web dashboard menu parity (Sidebar.tsx nav.* keys).
        "Nav_MyId": "My ID",
        "Nav_Logs": "Log history",
        "Nav_Devices": "Trusted devices",
        "Nav_Security": "Security",
        "Nav_TokenReader": "Token reader",
        "Nav_MyOrganizations": "My organizations",
        "Nav_Children": "My children",
        "Nav_Sign": "Signature",
        "Nav_Support": "Support",
        "Common_User": "User",
        "Update_LastChecked": "Checked",
        "Update_Available": "Update available",
        "Home_Hero_Title": "Nexus Template — Mongolian Electronic ID",
        "Dashboard_Device_Registered": "Registered",
        "Dashboard_Wordmark": "NATIONAL ID",
        "Common_Loading": "Loading...",
        "Common_Checking": "Checking...",
        "Org_RegNumber_Hint": "Enter the organization's registry number.",
        "Org_List_Empty_Hint": "Register your organization and add digital signers.",
        "Org_Members_Empty": "No members",
        "Org_Reg_Short": "Reg",
        "Org_Sign_Waiting": "A confirmation request was sent to the e-ID Mongolia app on your phone",
        "Login_Left_Subtitle": "Digital citizen ID system",
        "Login_Left_Safe": "Safe",
        "Login_Left_Reliable": "Reliable",
        "Login_Left_Description": "Mongolia's unified sign-in system for the citizen digital ID.",
        "Login_NationalId_PushHint": "Enter your national or civil registry number. A notification will arrive in the e-ID Mongolia app on your phone.",
        "Login_Token_Connected": "Connected token",
        "Login_Result_KycLabel": "KYC level",
        "Common_Refresh": "Refresh",
        "Common_Details": "Details",
        "Common_Cancel": "Cancel",
        "Tokens_Connected_Header": "Connected tokens",
        "Tokens_Empty_Title": "No token found.",
        "Tokens_Empty_Hint": "Plug in your USB token and press \"Refresh\".",
        "Tokens_Default_Name": "FEITIAN token",
        "Tokens_Connected": "Connected",
        "Tokens_Disconnected": "Disconnected",
        "Tokens_Ready": "USB token ready",
        "Tokens_PlugIn": "Plug in a USB token",
        "Tokens_Disconnected_Notice": "The token was disconnected. Plug your USB token back in.",
        "Tokens_Info": "Information",
        "Tokens_Info_Name": "Name",
        "Tokens_Info_Fips": "FIPS mode",
        "Tokens_Info_Atr": "ATR",
        "Tokens_Yes": "Yes",
        "Tokens_No": "No",
        "Tokens_Section_Provision": "Configure token",
        "Tokens_Section_Csr": "CSR → Certificate (submit to backend)",
        "Tokens_Section_SignTest": "Signature test",
        "Tokens_Section_ChangePin": "Change PIN",
        "Tokens_Section_UnlockPin": "Unlock PIN (SO PIN required)",
        "Tokens_Section_ChangeSoPin": "Change admin (SO) PIN",
        "Tokens_ChangePin_Current": "Current PIN",
        "Tokens_ChangePin_New": "New PIN",
        "Tokens_ChangePin_Confirm": "Confirm new PIN",
        "Tokens_SoPin_Current": "Current SO PIN",
        "Tokens_SoPin_New": "New SO PIN",
        "Tokens_SoPin_Confirm": "Confirm new SO PIN",
        "Tokens_Unlock_SoPin": "Admin (SO) PIN",
        "Tokens_Unlock_New": "New user PIN",
        "Tokens_Unlock_Confirm": "Confirm new user PIN",
        "Tokens_ChangePin_Hint": "Update the PIN that unlocks the token's keys.",
        "Tokens_UnlockPin_Hint": "If the user PIN is locked by too many wrong attempts, unlock it with the admin (SO) PIN and set a new PIN.",
        "Tokens_ChangeSoPin_Hint": "Update the admin PIN used to configure the token and unlock PINs.",
        "Tokens_ChangePin_Action": "Change PIN",
        "Tokens_UnlockPin_Action": "Unlock PIN",
        "Tokens_ChangeSoPin_Action": "Change SO PIN",
        "Verifier_Subtitle": "Plug in your USB QR reader and scan the citizen's \"My QR\" in the app. After scanning, the citizen confirms with a PIN on their phone.",
        "Verifier_ScanField_Label": "Scan field",
        "Verifier_ScanField_Placeholder": "Focus here and scan the QR…",
        "Verifier_Sending": "Sending…",
        "Verifier_Running": "The citizen is confirming on their phone…",
        "Verifier_Code": "Verification code:",
        "Verifier_Verified": "Verified",
        "Verifier_Row_FullName": "Full name",
        "Verifier_Row_Surname": "Surname",
        "Verifier_Row_GivenName": "Given name",
        "Verifier_Row_CivilId": "Civil ID",
        "Verifier_Next": "Next",
        "Verifier_Rescan": "Scan again",
        "Verifier_Error_Expired": "Session expired. Please scan again.",
        "Verifier_Error_Refused": "The citizen declined.",
        "Verifier_Error_Timeout": "Timed out waiting for a response.",
        "Verifier_Error_Generic": "Error: invalid QR code or network failure.",
        "Sign_Field_NationalId": "Registry number",
        "Sign_Field_DocName": "Document name",
        "Sign_PickFile": "Choose file…",
        "Sign_HashReady": "Hash ready",
        "Sign_Action": "Sign",
        "Sign_Success": "Success",
        "Sign_Copy": "Copy",
        "Sign_KeyLabel": "Key label",
        "Tokens_Objects_Section": "Token objects",
        "Tokens_Objects_Pin": "Token PIN",
        "Tokens_Objects_Load": "Load objects",
        "Tokens_Objects_Import": "Import certificate",
        "Tokens_Objects_Delete": "Delete",
        "Tokens_Objects_Empty": "No objects on the token (or not loaded yet).",
        "Tokens_GenKey_Section": "Generate signing key",
        "Tokens_GenKey_Hint": "Create an EC P-256 keypair on the token (the signing key for CSR / enrollment).",
        "Tokens_GenKey_Action": "Generate key",
    ]
    private static let extraMn: [String: String] = [
        "Settings_Language_Hint": "Хэл шилжүүлснээр UI шууд солигдоно.",
        "Settings_Startup_Title": "Эхлүүлэлт",
        "Settings_Startup_LaunchAtLogin": "Нэвтрэхэд автоматаар нээх",
        "Settings_Startup_BackgroundMode": "Менюбар горим (Dock-д харагдахгүй)",
        "Settings_Startup_Hint": "Менюбар горимд апп зөвхөн дэлгэцийн дээд менюбарт ажиллана — цонхыг хаасан ч тэндээ ажилласаар байна.",
        "MenuBar_Open": "Цонх нээх",
        "MenuBar_Logout": "Гарах",
        "MenuBar_Quit": "Nexus Template-аас гарах",
        "MenuBar_SignedIn": "Нэвтэрсэн",
        "MenuBar_SignedOut": "Нэвтрээгүй",
        "Settings_Api_Title": "Сервер",
        "Settings_Api_Hint": "API URL (хоосон бол үндсэн сервер):",
        "Settings_About_Title": "Тухай",
        "Settings_About_Build": "Build",
        "Settings_About_Publisher": "Гаргагч",
        "Settings_About_Platform": "Платформ",
        "Settings_Close": "Хаах",
        "Nav_Verifier": "QR баталгаажуулалт",
        // Web dashboard menu parity (Sidebar.tsx nav.* keys).
        "Nav_MyId": "Миний ID",
        "Nav_Logs": "Лог түүх",
        "Nav_Devices": "Итгэмжит төхөөрөмж",
        "Nav_Security": "Аюулгүй байдал",
        "Nav_TokenReader": "Токен уншигч",
        "Nav_MyOrganizations": "Миний байгууллага",
        "Nav_Children": "Миний хүүхдүүд",
        "Nav_Sign": "Гарын үсэг",
        "Nav_Support": "Тусламж",
        "Common_User": "Хэрэглэгч",
        "Update_LastChecked": "Шалгасан",
        "Update_Available": "Шинэчлэлт бий",
        "Home_Hero_Title": "Nexus Template — Монголын цахим иргэний үнэмлэх",
        "Dashboard_Device_Registered": "Бүртгэсэн",
        "Dashboard_Wordmark": "NATIONAL ID",
        "Common_Loading": "Уншиж байна...",
        "Common_Checking": "Шалгаж байна...",
        "Org_RegNumber_Hint": "ААН-ийн регистрийн дугаар оруулна уу.",
        "Org_List_Empty_Hint": "Байгууллагаа бүртгүүлж, тоон гарын үсэг зурагч нэмнэ.",
        "Org_Members_Empty": "Гишүүд байхгүй",
        "Org_Reg_Short": "Регистр",
        "Org_Sign_Waiting": "Утсан дээрх e-ID Mongolia апп-д баталгаажуулах хүсэлт илгээгдлээ",
        "Login_Left_Subtitle": "Цахим иргэний үнэмлэх систем",
        "Login_Left_Safe": "Аюулгүй",
        "Login_Left_Reliable": "Найдвартай",
        "Login_Left_Description": "Монгол улсын иргэний цахим үнэмлэхийн нэгдсэн нэвтрэлтийн систем.",
        "Login_NationalId_PushHint": "РД эсвэл иргэний бүртгэлийн дугаараа оруулна уу. Утсан дээрх e-ID Mongolia апп-д мэдэгдэл ирнэ.",
        "Login_Token_Connected": "Холбогдсон токен",
        "Login_Result_KycLabel": "KYC түвшин",
        "Common_Refresh": "Шинэчлэх",
        "Common_Details": "Дэлгэрэнгүй",
        "Common_Cancel": "Цуцлах",
        "Tokens_Connected_Header": "Холбогдсон токенууд",
        "Tokens_Empty_Title": "Токен олдсонгүй.",
        "Tokens_Empty_Hint": "USB токенээ залгаад «Шинэчлэх» товчийг дарна уу.",
        "Tokens_Default_Name": "FEITIAN токен",
        "Tokens_Connected": "Холбогдсон",
        "Tokens_Disconnected": "Холбогдоогүй",
        "Tokens_Ready": "USB токен бэлэн",
        "Tokens_PlugIn": "USB токен залгана уу",
        "Tokens_Disconnected_Notice": "Токен салгагдсан байна. USB токенээ дахин залгана уу.",
        "Tokens_Info": "Мэдээлэл",
        "Tokens_Info_Name": "Нэр",
        "Tokens_Info_Fips": "FIPS горим",
        "Tokens_Info_Atr": "ATR",
        "Tokens_Yes": "Тийм",
        "Tokens_No": "Үгүй",
        "Tokens_Section_Provision": "Токен тохируулах",
        "Tokens_Section_Csr": "CSR → Сертификат (backend-д илгээх)",
        "Tokens_Section_SignTest": "Гарын үсэг туршилт",
        "Tokens_Section_ChangePin": "PIN солих",
        "Tokens_Section_UnlockPin": "PIN тайлах (SO PIN шаардлагатай)",
        "Tokens_Section_ChangeSoPin": "Админ (SO) PIN солих",
        "Tokens_ChangePin_Current": "Одоогийн PIN",
        "Tokens_ChangePin_New": "Шинэ PIN",
        "Tokens_ChangePin_Confirm": "Шинэ PIN давтах",
        "Tokens_SoPin_Current": "Одоогийн SO PIN",
        "Tokens_SoPin_New": "Шинэ SO PIN",
        "Tokens_SoPin_Confirm": "Шинэ SO PIN давтах",
        "Tokens_Unlock_SoPin": "Админ (SO) PIN",
        "Tokens_Unlock_New": "Шинэ User PIN",
        "Tokens_Unlock_Confirm": "Шинэ User PIN давтах",
        "Tokens_ChangePin_Hint": "Токены түлхүүрийг нээх PIN кодыг шинэчилнэ.",
        "Tokens_UnlockPin_Hint": "User PIN буруу олон удаа оруулсны улмаас түгжигдсэн бол админ (SO) PIN-ээр тайлж, шинэ PIN тогтооно.",
        "Tokens_ChangeSoPin_Hint": "Токеныг тохируулах, PIN тайлахад ашигладаг админ PIN кодыг шинэчилнэ.",
        "Tokens_ChangePin_Action": "PIN солих",
        "Tokens_UnlockPin_Action": "PIN тайлах",
        "Tokens_ChangeSoPin_Action": "SO PIN солих",
        "Verifier_Subtitle": "USB QR уншигчаа залгаад иргэний апп дахь «Миний QR»-ийг уншуулна уу. Уншсаны дараа иргэн утсан дээрээ PIN-ээр баталгаажуулна.",
        "Verifier_ScanField_Label": "Уншуулах талбар",
        "Verifier_ScanField_Placeholder": "Энд фокус тавиад QR уншуулна уу…",
        "Verifier_Sending": "Илгээж байна…",
        "Verifier_Running": "Иргэн утсан дээрээ баталгаажуулж байна…",
        "Verifier_Code": "Баталгаажуулах код:",
        "Verifier_Verified": "Баталгаажлаа",
        "Verifier_Row_FullName": "Бүтэн нэр",
        "Verifier_Row_Surname": "Овог",
        "Verifier_Row_GivenName": "Нэр",
        "Verifier_Row_CivilId": "Иргэний дугаар",
        "Verifier_Next": "Дараагийнх",
        "Verifier_Rescan": "Дахин уншуулах",
        "Verifier_Error_Expired": "Хугацаа дууссан. Дахин уншуулна уу.",
        "Verifier_Error_Refused": "Иргэн татгалзсан байна.",
        "Verifier_Error_Timeout": "Хариу хүлээх хугацаа дууслаа.",
        "Verifier_Error_Generic": "Алдаа: QR код хүчингүй эсвэл сүлжээний алдаа.",
        "Sign_Field_NationalId": "Регистрийн дугаар",
        "Sign_Field_DocName": "Баримтын нэр",
        "Sign_PickFile": "Файл сонгох…",
        "Sign_HashReady": "Hash бэлэн",
        "Sign_Action": "Гарын үсэг зурах",
        "Sign_Success": "Амжилттай",
        "Sign_Copy": "Хуулах",
        "Sign_KeyLabel": "Key label",
        "Tokens_Objects_Section": "Токены доторх объектууд",
        "Tokens_Objects_Pin": "Токен PIN",
        "Tokens_Objects_Load": "Объект ачаалах",
        "Tokens_Objects_Import": "Сертификат импортлох",
        "Tokens_Objects_Delete": "Устгах",
        "Tokens_Objects_Empty": "Токен дээр объект алга (эсвэл хараахан ачаалаагүй).",
        "Tokens_GenKey_Section": "Гарын үсгийн түлхүүр үүсгэх",
        "Tokens_GenKey_Hint": "Токен дээр EC P-256 түлхүүр хос үүсгэнэ (CSR / enrollment-д ашиглах гарын үсгийн түлхүүр).",
        "Tokens_GenKey_Action": "Түлхүүр үүсгэх",
    ]
}
