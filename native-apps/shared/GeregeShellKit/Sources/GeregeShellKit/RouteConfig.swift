import Foundation

/// Server-driven routing for the work area: which of the deployment's own paths
/// stay in the webview, open a native screen, or go to the system browser.
///
/// Served as `<base>/.well-known/gerege-shell-routes.json` and fetched by the
/// shell's own (pinned) HTTP client, so a rule can only come from the origin the
/// shell already trusts. It changes *where* an own-origin path opens, never
/// *which origins* load — SHELL_CONTRACT §8.5 stays the only allowlist.
///
///     {"version": 1, "rules": [{"prefix": "/units/", "open": "web"},
///                              {"prefix": "/saved", "open": "native:saved"}]}
public struct RouteConfig: Equatable, Sendable {
    public enum Action: Equatable, Sendable {
        case web
        case external
        case native(String)
    }

    public let rules: [(prefix: String, action: Action)]

    public static let empty = RouteConfig(rules: [])

    /// nil when the document is not version 1 or any rule is malformed — a bad
    /// file keeps the previous rules rather than half-applying.
    public static func parse(_ data: Data) -> RouteConfig? {
        guard let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              root["version"] as? Int == 1,
              let raw = root["rules"] as? [[String: Any]], raw.count <= 100
        else { return nil }
        var rules: [(String, Action)] = []
        for r in raw {
            guard let prefix = r["prefix"] as? String, SavedItem.isPath(prefix), prefix.utf8.count <= 256,
                  let open = r["open"] as? String, let action = action(open)
            else { return nil }
            rules.append((prefix, action))
        }
        return RouteConfig(rules: rules)
    }

    /// Longest matching prefix wins; no match is `.web`.
    public func action(for path: String) -> Action {
        rules.filter { path.hasPrefix($0.prefix) }.max { $0.prefix.count < $1.prefix.count }?.action ?? .web
    }

    private static func action(_ s: String) -> Action? {
        switch s {
        case "web": return .web
        case "external": return .external
        default:
            guard s.hasPrefix("native:") else { return nil }
            let name = String(s.dropFirst("native:".count))
            guard (1...32).contains(name.count), name.allSatisfy({ ("a"..."z").contains($0) }) else { return nil }
            return .native(name)
        }
    }

    public static func == (a: RouteConfig, b: RouteConfig) -> Bool {
        a.rules.map(\.prefix) == b.rules.map(\.prefix) && a.rules.map(\.action) == b.rules.map(\.action)
    }
}
