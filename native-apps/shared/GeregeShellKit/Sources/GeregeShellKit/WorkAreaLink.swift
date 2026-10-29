import Foundation

/// An https link to this deployment (Universal Link, App Link, a push payload)
/// turned into a path for the work area.
///
/// Only the path and query survive: the work area always loads them on the
/// shell's own base URL, so a link can choose *where* in the app to go but
/// never *which origin* to load (SHELL_CONTRACT §8.5 stays the only allowlist).
public enum WorkAreaLink {
    /// `"/units/?project=a&unit=B-1"` for `https://<host in hosts>/units/?project=a&unit=B-1`, else nil.
    public static func path(_ url: URL, hosts: [String]) -> String? {
        guard let c = URLComponents(url: url, resolvingAgainstBaseURL: false),
              c.scheme?.lowercased() == "https",
              let host = c.host?.lowercased(), hosts.contains(where: { $0.lowercased() == host }),
              c.user == nil, c.password == nil, c.port == nil || c.port == 443
        else { return nil }
        let path = c.percentEncodedPath.isEmpty ? "/" : c.percentEncodedPath
        // "//evil" would be read as a host by URL(string:relativeTo:); "\" by some parsers.
        guard path.hasPrefix("/"), !path.hasPrefix("//"), !path.contains("\\") else { return nil }
        let out = c.percentEncodedQuery.map { "\(path)?\($0)" } ?? path
        return out.utf8.count <= 2048 ? out : nil
    }
}
