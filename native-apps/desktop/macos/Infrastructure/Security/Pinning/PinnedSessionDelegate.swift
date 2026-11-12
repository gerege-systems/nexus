import Foundation
import Security
import os

/// SPKI-SHA256 certificate pinning for the native HTTP client (`APIClient`).
///
/// NOT the work area: WKWebView has no supported hook for pinning its own
/// connections, so the web view relies on system trust (SHELL_CONTRACT §8a).
///
/// The pin set is `native-apps/shared/tls_pins.json` — ISRG roots X1, X2 and YE,
/// the same set Windows (`appsettings.json`) and Android (`Generated.kt`) use.
/// Roots, not Let's Encrypt intermediates: those rotate (E7/E8 → YE2) and a
/// pinned intermediate locked this client out once. A connection passes when
/// any certificate of the system-validated chain matches.
///
/// DEBUG builds bypass pin verification (still requires a valid system trust)
/// so the dev loop works against staging / a local server.
final class PinnedSessionDelegate: NSObject, URLSessionDelegate {

    private let pinnedHashes: Set<String>
    private let logger = Logger(subsystem: "mn.gerege.nexus.desktop", category: "Pinning")

    override init() {
        self.pinnedHashes = Set(SecurityPins.rootPins)
    }

    func urlSession(
        _ session: URLSession,
        didReceive challenge: URLAuthenticationChallenge,
        completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void
    ) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = challenge.protectionSpace.serverTrust else {
            completionHandler(.performDefaultHandling, nil)
            return
        }

        #if DEBUG
        // Dev loop: accept system trust, skip pin verification.
        completionHandler(.useCredential, URLCredential(trust: trust))
        #else
        // On by default, as on Windows and Android; `security.tlsPinning = false`
        // turns it off (e.g. behind a TLS-inspecting proxy). Rotation order: §8a.
        guard UserDefaults.standard.object(forKey: "security.tlsPinning") as? Bool ?? true else {
            if SecTrustEvaluateWithError(trust, nil) {
                completionHandler(.useCredential, URLCredential(trust: trust))
            } else {
                completionHandler(.cancelAuthenticationChallenge, nil)
            }
            return
        }
        guard SecTrustEvaluateWithError(trust, nil),
              let chain = SecTrustCopyCertificateChain(trust) as? [SecCertificate] else {
            logger.error("Pinning: system trust evaluation failed")
            completionHandler(.cancelAuthenticationChallenge, nil)
            return
        }
        // Walk the full chain — match the leaf or any issuer pin.
        for cert in chain {
            if let pin = SPKIHash.sha256Base64(of: cert), pinnedHashes.contains(pin) {
                completionHandler(.useCredential, URLCredential(trust: trust))
                return
            }
        }
        logger.error("Pinning: no pinned key in chain — refusing connection (possible MITM)")
        completionHandler(.cancelAuthenticationChallenge, nil)
        #endif
    }
}

/// Pinned SPKI-SHA256 values — `native-apps/shared/tls_pins.json`.
/// XOR-obfuscated (SEC-3) so they don't appear verbatim in `strings <binary>`;
/// assembled at runtime.
enum SecurityPins {
    /// ISRG roots X1, X2 and YE. Named `intermediatePins` from the time the set
    /// held Let's Encrypt intermediates; it has held roots only since.
    static var rootPins: [String] {
        Obfuscated.pins.map { $0.reveal() }
    }
}
