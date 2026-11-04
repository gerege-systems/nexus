import SwiftUI
import LocalAuthentication

/// App-ийн 2 төлөв: `.login` (native eID) ба `.shell` (ажлын муж + тохиргоо).
enum AppScreen: Equatable {
    case login
    case shell
}

/// Нэвтрэлтийн үр дүнгээс Keychain-д хадгалагдах identity snapshot.
struct StoredIdentity: Codable {
    /// Монгол нэр (платформын нэвтрэлтийн `identity`-гээс). Гэрчилгээн дээрх латин галиг БИШ.
    let fullName: String
    let civilID: String
    /// Push нэвтрэлтэд бичсэн РД (QR-д хоосон байж болно).
    let nationalID: String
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
    @Published var sessionID: String = ""
    /// `sessionID`-ийг эхлүүлсэн энэ клиентийн flow токен (`/auth/eid/start`-ийн
    /// `flow_token`). Deep link-ээр буцаж ирээд poll-ыг сэргээхэд хэрэгтэй.
    @Published var eidFlowToken: String = ""
    /// eID app-to-app-аас буцаж ирэх холбоос (iOS: `https://<host>/auth/eid/callback`).
    @Published var authCallbackURL: URL?

    /// User-toggleable Touch ID gate on session restore.
    static let biometricGateKey = "auth.biometricGateEnabled"

    // MARK: - Session restore

    /// Keychain-д хадгалсан identity snapshot-оор login төлөвийг сэргээнэ.
    /// v3-д сервер талын session байхгүй тул энэ нь зөвхөн локал "сануулах"
    /// төлөв — дараагийн гарын үсэг бүр утсан дээр PIN2-оор баталгаажна.
    /// A gate prompt is on screen. A second prompt would cancel the first, so the
    /// lock's «Try again» waits for it (and is disabled while it runs).
    @Published private(set) var unlocking = false

    #if os(iOS)
    /// The lock is up (RootView). Device features the work area asks for —
    /// a document scan, a file export — present above it, so they wait.
    var locked = false
    #endif

    func restoreSessionFromKeychain() {
        guard !unlocking else { return }
        guard let data = try? KeychainManager.shared.load(.identity),
              let identity = try? JSONDecoder().decode(StoredIdentity.self, from: data) else {
            return
        }
        unlocking = true
        Task {
            defer { unlocking = false }
            if !(await passBiometricGate()) { return }
            apply(identity: identity)
            screen = .shell
        }
    }

    /// Face ID / Touch ID, falling back to the device passcode.
    ///
    /// The policy is `.deviceOwnerAuthentication`, not biometrics alone: with
    /// biometrics alone a face the camera misses leaves only «Try again», and a
    /// lockout (five misses) made `canEvaluatePolicy` false — which this gate used
    /// to read as «nothing to ask» and open. Now only a device with no passcode at
    /// all has nothing to ask; every other failure keeps the lock shut.
    private func passBiometricGate() async -> Bool {
        let enabled = UserDefaults.standard.object(forKey: Self.biometricGateKey) as? Bool ?? true
        guard enabled else { return true }
        for attempt in 0..<2 {
            let ctx = LAContext()
            var err: NSError?
            guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &err) else {
                return (err as? LAError)?.code == .passcodeNotSet
            }
            do {
                return try await ctx.evaluatePolicy(.deviceOwnerAuthentication,
                                                    localizedReason: "Nexus-ийн түгжээг тайлах")
            } catch let e as LAError where attempt == 0 && (e.code == .systemCancel || e.code == .notInteractive) {
                // Asked while the app was still coming to the front: the system
                // cancels at once. Ask again once it has settled.
                try? await Task.sleep(nanoseconds: 400_000_000)
            } catch {
                return false
            }
        }
        return false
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
        // The saved-pages list of earlier versions: a person's own, gone with them.
        try? KeychainManager.shared.delete(.saved)
        #endif
        // Ажлын мужийн session нь Keychain-д биш webview-ийн санд байдаг тул
        // дээрх устгалд ОРДОГГҮЙ — тусад нь гаргана.
        WorkAreaSession.clear()
        // Хуучин хувилбарын локал үйл ажиллагааны лог — хуудас нь хасагдсан.
        UserDefaults.standard.removeObject(forKey: "activity.sessions")
        nationalID = ""
        fullName = ""
        civilID = ""
        sessionID = ""
        authCallbackURL = nil
        screen = .login
    }

    private func apply(identity: StoredIdentity) {
        nationalID = identity.nationalID.isEmpty ? identity.civilID : identity.nationalID
        fullName = identity.fullName
        civilID = identity.civilID
    }
}
