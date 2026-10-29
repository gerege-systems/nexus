import SwiftUI
import LocalAuthentication

/// App-ийн 2 төлөв: `.login` (native eID) ба `.shell` (ажлын муж + тохиргоо).
enum AppScreen: Equatable {
    case login
    case shell
}

/// v3 auth ceremony-ийн үр дүнгээс хадгалагдах identity snapshot.
/// v3-д bearer session байхгүй — `documentNumber` нь дараагийн гарын үсгийн
/// хүсэлтүүдийн identity handle.
struct StoredIdentity: Codable {
    let documentNumber: String
    /// Монгол нэр (платформын нэвтрэлтийн `identity`-гээс). Гэрчилгээн дээрх латин галиг БИШ.
    let fullName: String
    let civilID: String
    /// Push нэвтрэлтэд бичсэн РД (QR-д хоосон байж болно).
    let nationalID: String
    /// cert.certificateLevel (жишээ нь QUALIFIED).
    let certificateLevel: String
    /// ISO8601 — нэвтэрсэн огноо.
    let loginAt: String
}

@MainActor
final class AppState: ObservableObject {

    /// `EID_DEBUG_SHELL=1` — нэвтрэлтгүйгээр бүрхүүлийг нээх, ЗӨВХӨН DEBUG
    /// (нэвтрэлт нь иргэний утсанд push илгээдэг тул дэлгэц шалгахад саад).
    /// Release build-д энэ код байхгүй — тойрох зам ч байхгүй.
    @Published var screen: AppScreen = {
        #if DEBUG
        if ProcessInfo.processInfo.environment["EID_DEBUG_SHELL"] != nil { return .shell }
        #endif
        return .login
    }()

    @Published var nationalID: String = ""
    @Published var fullName: String = ""
    @Published var civilID: String = ""
    @Published var kycLevel: String = ""
    @Published var sessionID: String = ""
    /// `sessionID`-ийг эхлүүлсэн энэ клиентийн flow токен (`/auth/eid/start`-ийн
    /// `flow_token`). Deep link-ээр буцаж ирээд poll-ыг сэргээхэд хэрэгтэй.
    @Published var eidFlowToken: String = ""
    /// eID app-to-app-аас буцаж ирэх deep link URL (жишээ нь `gerege-nexus://auth?sessionId=...`).
    @Published var authCallbackURL: URL?
    /// v3 identity handle — гарын үсэг зурахад ашиглана.
    @Published var documentNumber: String = ""

    /// Тохиргооны хуудас нээлттэй эсэх. `@State` биш ЭНД байгаа шалтгаан нь
    /// платформын бүрхүүл `shell.openPane("settings")`-ээр үүнийг нээдэг —
    /// дэлгэцийн дотоод төлөв байсан бол гаднаас хүрэх зам байхгүй.
    @Published var settingsPresented = false

    /// User-toggleable Touch ID gate on session restore.
    static let biometricGateKey = "auth.biometricGateEnabled"

    // MARK: - Session restore

    /// Keychain-д хадгалсан identity snapshot-оор login төлөвийг сэргээнэ.
    /// v3-д сервер талын session байхгүй тул энэ нь зөвхөн локал "сануулах"
    /// төлөв — дараагийн гарын үсэг бүр утсан дээр PIN2-оор баталгаажна.
    func restoreSessionFromKeychain() {
        Task {
            guard let data = try? KeychainManager.shared.load(.identity),
                  let identity = try? JSONDecoder().decode(StoredIdentity.self, from: data) else {
                return
            }
            if !(await passBiometricGate()) { return }
            apply(identity: identity)
            screen = .shell
        }
    }

    private func passBiometricGate() async -> Bool {
        let defaults = UserDefaults.standard
        let enabledRaw = defaults.object(forKey: Self.biometricGateKey) as? Bool
        let enabled = enabledRaw ?? true
        guard enabled else { return true }
        let ctx = LAContext()
        var err: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &err) else {
            return true
        }
        return await withCheckedContinuation { cont in
            ctx.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,
                               localizedReason: "Гэрэгэ нэвтрэлтийг сэргээх") { ok, _ in
                cont.resume(returning: ok)
            }
        }
    }

    // MARK: - Login / logout

    /// v3 auth ceremony (`/v3/session/{id}` → COMPLETE + OK) дууссаны дараа
    /// дуудагдана. Cert subject-оос нэр/civil ID-г аль хэдийн задалсан байна.
    func didLogin(identity: StoredIdentity) {
        if let data = try? JSONEncoder().encode(identity) {
            try? KeychainManager.shared.save(data, key: .identity)
        }
        apply(identity: identity)
        screen = .shell
    }

    func logout() {
        try? KeychainManager.shared.delete(.identity)
        #if os(iOS)
        // Хадгалсан хуудсууд нь хүнийх — дараагийн нэвтрэгч харах ёсгүй.
        SavedStore.shared.clear()
        #endif
        // Ажлын мужийн session нь Keychain-д биш webview-ийн санд байдаг тул
        // дээрх устгалд ОРДОГГҮЙ — тусад нь гаргана.
        WorkAreaSession.clear()
        // Хуучин хувилбарын локал үйл ажиллагааны лог — хуудас нь хасагдсан.
        UserDefaults.standard.removeObject(forKey: "activity.sessions")
        nationalID = ""
        fullName = ""
        civilID = ""
        kycLevel = ""
        sessionID = ""
        authCallbackURL = nil
        documentNumber = ""
        screen = .login
    }

    private func apply(identity: StoredIdentity) {
        nationalID = identity.nationalID.isEmpty ? identity.civilID : identity.nationalID
        fullName = identity.fullName
        civilID = identity.civilID
        kycLevel = identity.certificateLevel
        documentNumber = identity.documentNumber
    }
}
