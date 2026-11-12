import Foundation

/// A web origin: scheme, host and effective port — nothing else.
public struct WebOrigin: Hashable, Sendable, CustomStringConvertible {
    public let scheme: String
    public let host: String
    public let port: Int

    /// Hosts where plain `http` is acceptable: a developer's own machine.
    static let loopbackHosts: Set<String> = ["localhost", "127.0.0.1", "::1"]

    public init?(url: URL) {
        guard let scheme = url.scheme?.lowercased(),
              let host = url.host?.lowercased(), !host.isEmpty else { return nil }
        let defaultPort: Int? = scheme == "https" ? 443 : (scheme == "http" ? 80 : nil)
        guard let port = url.port ?? defaultPort else { return nil }
        self.scheme = scheme
        self.host = host
        self.port = port
    }

    /// From the parts WebKit reports (`WKSecurityOrigin`): port `0` means the
    /// scheme's default.
    public init?(scheme: String, host: String, port: Int) {
        var components = URLComponents()
        components.scheme = scheme
        components.host = host.contains(":") && !host.hasPrefix("[") ? "[\(host)]" : host
        if port > 0 { components.port = port }
        guard let url = components.url else { return nil }
        self.init(url: url)
    }

    public init?(string: String) {
        guard let url = URL(string: string) else { return nil }
        self.init(url: url)
    }

    /// `https` anywhere, `http` only on loopback — `*.localhost` included, as
    /// browsers count it (a local tenant host such as `nexus.localhost`).
    public var isTrustworthy: Bool {
        scheme == "https" || (scheme == "http" && (Self.loopbackHosts.contains(host) || host.hasSuffix(".localhost")))
    }

    /// The same serialization `window.location.origin` produces.
    public var description: String {
        let defaultPort = scheme == "https" ? 443 : 80
        let host = self.host.contains(":") ? "[\(self.host)]" : self.host
        return port == defaultPort ? "\(scheme)://\(host)" : "\(scheme)://\(host):\(port)"
    }
}

/// Where a navigation is headed.
public enum NavigationKind: Sendable {
    case mainFrame
    case subFrame
    /// `target="_blank"`, `window.open` — a request for a second web view.
    case newWindow
}

public enum NavigationDecision: Equatable, Sendable {
    case allow
    /// Cancel in the work area, hand the URL to the system.
    case openExternally
    /// Cancel and do nothing.
    case drop
}

/// The work area's navigation rules — `docs/SHELL_CONTRACT.md` §8.5–§8.6.
///
/// * Main frame: stays inside only for the shell's own origin and the named
///   `workArea.authOrigins` of `device_lines.json`, compared on scheme, host
///   and port.
/// * Anything else, and every new-window request: opened by the system when the
///   scheme is `http`, `https`, `mailto` or `tel`; any other scheme is dropped.
/// * Subframes: `https` (or loopback `http`), `about:` and `blob:` load; nothing
///   is ever launched from a subframe.
public struct WorkAreaPolicy: Sendable {
    public static let externalSchemes: Set<String> = ["http", "https", "mailto", "tel"]

    /// The only origin the bridge answers.
    public let ownOrigin: WebOrigin
    public let allowedOrigins: Set<WebOrigin>

    /// `nil` when the base URL is not a trustworthy origin (plain `http` to a
    /// non-loopback host, a custom scheme, no host).
    public init?(baseURL: URL, authOrigins: [String] = GeneratedShell.authOrigins) {
        guard let own = WebOrigin(url: baseURL), own.isTrustworthy else { return nil }
        ownOrigin = own
        allowedOrigins = Set([own] + authOrigins.compactMap(WebOrigin.init(string:)).filter(\.isTrustworthy))
    }

    public func decide(_ url: URL, kind: NavigationKind) -> NavigationDecision {
        let scheme = url.scheme?.lowercased() ?? ""
        switch kind {
        case .subFrame:
            if scheme == "about" || scheme == "blob" { return .allow }
            if let origin = WebOrigin(url: url), origin.isTrustworthy { return .allow }
            return .drop
        case .mainFrame:
            if let origin = WebOrigin(url: url), origin.isTrustworthy, allowedOrigins.contains(origin) {
                return .allow
            }
            return Self.canOpenExternally(url) ? .openExternally : .drop
        case .newWindow:
            return Self.canOpenExternally(url) ? .openExternally : .drop
        }
    }

    /// Bridge messages are accepted from the own origin only — never from an
    /// allowed identity-provider page the main frame navigated to.
    public func acceptsBridgeMessage(isMainFrame: Bool, origin: WebOrigin?) -> Bool {
        isMainFrame && origin == ownOrigin
    }

    /// `<input type="file">` opens the system's file picker only while the page
    /// in the main frame is the own origin — never for an allowed
    /// identity-provider page. `pageOrigin` is the main frame's, whichever
    /// frame asked: Android's WebView does not say which one did.
    public func acceptsFileChooser(pageOrigin: WebOrigin?) -> Bool {
        pageOrigin == ownOrigin
    }

    public static func canOpenExternally(_ url: URL) -> Bool {
        guard let scheme = url.scheme?.lowercased(), externalSchemes.contains(scheme) else { return false }
        if scheme == "http" || scheme == "https" {
            return !(url.host ?? "").isEmpty
        }
        return true
    }
}
