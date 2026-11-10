import Foundation

/// `gerege-nexus://auth[?sessionId=…]` — the e-ID app's App2App return — or
/// `https://<BrandAppLinksHost>/auth/eid/callback…`, the same return as a
/// Universal Link. The e-ID app does not open custom schemes (its
/// `LSApplicationQueriesSchemes` would have to list ours), but it opens https,
/// and the associated domain hands that link to this app instead of Safari.
///
/// The link carries no authority: the session result always comes from the
/// server's poll. It only says "the approval happened, check now". So the parser
/// is strict about shape and lets exactly one optional value through.
public struct AuthCallback: Equatable, Sendable {
    /// App's own scheme: Info.plist `BrandURLScheme` (iOS Brand.xcconfig), else `gerege-nexus`.
    public static let scheme = (Bundle.main.object(forInfoDictionaryKey: "BrandURLScheme") as? String)
        .map { $0.lowercased() }.flatMap { $0.isEmpty ? nil : $0 } ?? "gerege-nexus"
    public static let host = "auth"
    static let sessionKeys: Set<String> = ["sessionId", "session_id"]
    public static let webPath = "/auth/eid/callback"
    /// Info.plist `BrandAppLinksHost` (iOS Brand.xcconfig); none on macOS.
    public static let webHosts = [(Bundle.main.object(forInfoDictionaryKey: "BrandAppLinksHost") as? String)?
        .lowercased()].compactMap { $0 }.filter { !$0.isEmpty }

    /// `nil` when the link names no session; the caller falls back to the one
    /// it is already polling.
    public let sessionID: String?

    public static func parse(_ url: URL, webHosts: [String] = webHosts) -> AuthCallback? {
        // The https return's query is e-ID's (state, verifier …), not ours: the
        // poll still decides, so it only says "check the session now".
        if let c = URLComponents(url: url, resolvingAgainstBaseURL: false),
           c.scheme?.lowercased() == "https", let host = c.host?.lowercased(),
           webHosts.contains(host), c.user == nil, c.port == nil, c.path == webPath {
            return AuthCallback(sessionID: nil)
        }
        guard let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
              components.scheme?.lowercased() == scheme,
              components.host?.lowercased() == host,
              components.user == nil, components.password == nil,
              components.port == nil, components.fragment == nil,
              components.path.isEmpty || components.path == "/"
        else { return nil }

        let items = components.queryItems ?? []
        guard items.allSatisfy({ sessionKeys.contains($0.name) }), items.count <= 1 else { return nil }
        guard let item = items.first else { return AuthCallback(sessionID: nil) }
        guard let value = item.value, isSessionID(value) else { return nil }
        return AuthCallback(sessionID: value)
    }

    private static func isSessionID(_ value: String) -> Bool {
        guard !value.isEmpty, value.utf8.count <= 128 else { return false }
        return value.unicodeScalars.allSatisfy { scalar in
            switch scalar {
            case "a"..."z", "A"..."Z", "0"..."9", "_", "-": return true
            default: return false
            }
        }
    }
}
