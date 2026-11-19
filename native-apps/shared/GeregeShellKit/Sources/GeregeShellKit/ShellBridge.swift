import Foundation

/// What a shell advertises: exactly the cases its native switch handles.
///
/// `scripts/check-shell-contract.mjs` reads the lists between the
/// `shell-manifest` markers, checks every name against `frontends/classic/src/shell/shell.ts`
/// and renders the per-client table in `docs/SHELL_CONTRACT.md` §9 from them.
public struct ShellManifest: Sendable {
    public let platform: String
    public let methods: [String]
    public let events: [String]
    public let capabilities: [String]

    public func handles(_ method: String) -> Bool { methods.contains(method) }

    // `print.system` is not here: `window.print()` does nothing in a WKWebView on
    // macOS (there is no print UI delegate), and the sandbox carries no print
    // entitlement. Advertising it made the bridge answer "printed" for nothing.
    // shell-manifest:begin macos
    public static let macOS = ShellManifest(
        platform: "macos",
        methods: ["auth.reLogin", "auth.lock", "biometric.authenticate", "external.open", "menu.changed", "device.identity", "fs.saveAs"],
        events: [],
        capabilities: ["biometric", "external.open", "device.identity", "fs.save"]
    )
    // shell-manifest:end

    // shell-manifest:begin ios
    public static let iOS = ShellManifest(
        platform: "ios",
        methods: ["auth.reLogin", "auth.lock", "biometric.authenticate", "external.open", "menu.changed", "device.identity", "fs.saveAs", "document.scan", "badge.set"],
        events: [],
        capabilities: ["biometric", "external.open", "device.identity", "fs.save", "document.scan", "badge"]
    )
    // shell-manifest:end
}

public enum ShellContract {
    /// `window.GeregeShell.version` — the contract, not the app version.
    public static let version = "1.6"
    /// The `WKScriptMessageHandler` name the bridge script posts to.
    public static let messageHandlerName = "geregeShell"
}

/// One `{id, method, params}` envelope from the page, validated.
public struct ShellRequest {
    public let id: String
    public let method: String
    public let params: [String: Any]

    static let maxIdLength = 128
    static let maxMethodLength = 64

    /// `nil` for anything that is not exactly the envelope `gerege-shell-bridge.js`
    /// sends. The caller drops it without a reply: without a valid id there is
    /// nobody to answer.
    public static func parse(_ body: Any) -> ShellRequest? {
        guard let object = body as? [String: Any],
              let id = object["id"] as? String, isToken(id, max: maxIdLength, allowDot: false),
              let method = object["method"] as? String, isToken(method, max: maxMethodLength, allowDot: true)
        else { return nil }
        let params: [String: Any]
        switch object["params"] {
        case nil, is NSNull: params = [:]
        case let dict as [String: Any]: params = dict
        default: return nil
        }
        return ShellRequest(id: id, method: method, params: params)
    }

    private static func isToken(_ value: String, max: Int, allowDot: Bool) -> Bool {
        guard !value.isEmpty, value.utf8.count <= max else { return false }
        return value.unicodeScalars.allSatisfy { scalar in
            switch scalar {
            case "a"..."z", "A"..."Z", "0"..."9", "_", "-": return true
            case ".": return allowDot
            default: return false
            }
        }
    }
}

public enum ShellScript {
    static let configMarker = "/*__GEREGE_SHELL_CONFIG__*/ null"

    /// The document-start script with this shell's configuration inlined as JSON.
    public static func source(manifest: ShellManifest, formFactor: String, origin: WebOrigin) -> String {
        let config: [String: Any] = [
            "version": ShellContract.version,
            "platform": manifest.platform,
            "formFactor": formFactor,
            "origin": origin.description,
            "methods": manifest.methods,
            "events": manifest.events,
            "capabilities": manifest.capabilities,
        ]
        let json = (try? JSONSerialization.data(withJSONObject: config, options: [.sortedKeys]))
            .flatMap { String(data: $0, encoding: .utf8) } ?? "null"
        return GeneratedShell.bridgeScript.replacingOccurrences(of: configMarker, with: json)
    }

    /// `window.__geregeShellResolve(id, ok, value)` with every argument
    /// JSON-encoded (§8.3). A value that cannot be encoded becomes a rejection.
    public static func resolveCall(id: String, ok: Bool, value: Any) -> String {
        guard let idJSON = encode(id) else { return "" }
        if let valueJSON = encode(value) {
            return "window.__geregeShellResolve(\(idJSON),\(ok ? "true" : "false"),\(valueJSON));"
        }
        return "window.__geregeShellResolve(\(idJSON),false,\"Shell reply could not be encoded\");"
    }

    private static func encode(_ value: Any) -> String? {
        guard JSONSerialization.isValidJSONObject([value]),
              let data = try? JSONSerialization.data(withJSONObject: value, options: [.fragmentsAllowed])
        else { return nil }
        return String(data: data, encoding: .utf8)
    }
}
