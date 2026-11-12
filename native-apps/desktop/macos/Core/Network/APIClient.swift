import Foundation
import os

/// First-party HTTP client — web backend-ийн нийтийн `/api/*` route-ууд руу.
///
/// iOS app шиг клиентэд ямар ч secret байхгүй: web сервер л Go RP-API-ийн
/// secret-ийг барьдаг. Desktop нь browser-тэй ижил нийтийн route-уудыг
/// дууддаг (rate limit тэдэн дээрээ адилхан үйлчилнэ).
actor APIClient {

    static let shared = APIClient()

    private let session: URLSession
    private let logger = Logger(subsystem: "mn.gerege.nexus.desktop", category: "APIClient")

    init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 30
        config.timeoutIntervalForResource = 180
        config.httpCookieAcceptPolicy = .never
        config.httpShouldSetCookies = false
        config.waitsForConnectivity = true
        #if os(iOS)
        config.shouldUseExtendedBackgroundIdleMode = true
        #endif
        // SEC-1: SPKI pinning (Release-д үргэлж асаалттай, Debug-д алгасна).
        self.session = URLSession(configuration: config,
                                  delegate: PinnedSessionDelegate(),
                                  delegateQueue: nil)
    }

    // MARK: - Transient error helper

    static func isTransientNetworkError(_ error: Error) -> Bool {
        if let urlError = error as? URLError {
            switch urlError.code {
            case .networkConnectionLost,
                 .timedOut,
                 .cannotConnectToHost,
                 .notConnectedToInternet,
                 .dnsLookupFailed,
                 .dataNotAllowed,
                 .internationalRoamingOff:
                return true
            default:
                return false
            }
        }
        let nsError = error as NSError
        if nsError.domain == NSURLErrorDomain {
            switch nsError.code {
            case NSURLErrorNetworkConnectionLost,
                 NSURLErrorTimedOut,
                 NSURLErrorCannotConnectToHost,
                 NSURLErrorNotConnectedToInternet,
                 NSURLErrorDNSLookupFailed,
                 NSURLErrorDataNotAllowed,
                 NSURLErrorInternationalRoamingOff:
                return true
            default:
                return false
            }
        }
        return false
    }

    // MARK: - Request

    /// `session.data(for:)`, with a refused server certificate given a name.
    ///
    /// `PinnedSessionDelegate` refuses a connection by cancelling its
    /// authentication challenge, which surfaces as `URLError.cancelled` — the same
    /// error as a task somebody cancelled, and the sign-in widget rightly ignores
    /// that one. So a pin mismatch used to end in nothing at all: no message, a
    /// widget that never left its first frame. A cancellation nobody asked for is
    /// the delegate's refusal, and is reported as one.
    private func transfer(_ request: URLRequest) async throws -> (Data, URLResponse) {
        do {
            return try await session.data(for: request)
        } catch let refused as URLError where refused.code == .cancelled && !Task.isCancelled {
            logger.error("TLS refused: the server's certificate chain was not accepted (pinning)")
            throw APIError.untrustedServer
        }
    }

    func request<T: Decodable>(_ endpoint: Endpoint) async throws -> T {
        let request = try buildRequest(endpoint)

        logger.info("→ \(endpoint.method) \(endpoint.path)")
        let (data, response) = try await transfer(request)
        guard let http = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }
        logger.info("← \(http.statusCode) \(endpoint.path)")
        // Нэвтрэлт амжилттай болоход энд `session_token` ирнэ — ажлын мужийн
        // цорын ганц нэвтрэлт. Дуудагч бүрт биш ЭНД байгаа нь санаатай: аль
        // endpoint session өгөхийг клиент шийдэх ёсгүй, сервер өөрөө хэлнэ.
        WorkAreaSession.capture(from: http, for: request.url)

        if http.statusCode >= 400 {
            throw Self.serverError(status: http.statusCode, data: data)
        }

        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            logger.error("Decode алдаа: \(error.localizedDescription)")
            throw APIError.invalidResponse
        }
    }

    /// A call whose answer is only its status (204): an error above 400, nothing otherwise.
    func send(_ endpoint: Endpoint) async throws {
        let request = try buildRequest(endpoint)
        logger.info("→ \(endpoint.method) \(endpoint.path)")
        let (data, response) = try await transfer(request)
        guard let http = response as? HTTPURLResponse else { throw APIError.invalidResponse }
        logger.info("← \(http.statusCode) \(endpoint.path)")
        if http.statusCode >= 400 { throw Self.serverError(status: http.statusCode, data: data) }
    }

    /// Ends a work-area session on the server, best effort: signing out must not
    /// leave a working `session_token` behind until it expires. The token goes
    /// as a Bearer header — the CSRF guard refuses a cookie from a non-browser.
    func endSession(token: String) async {
        guard var request = try? buildRequest(.logout) else { return }
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.timeoutInterval = 5
        _ = try? await session.data(for: request)
    }

    // MARK: - Session poll (платформын өөрийн RP)

    /// `/api/v1/auth/eid/poll`-ыг терминал төлөв хүртэл давтана.
    ///
    /// Сервер тал хүсэлтийг 25 секунд хүртэл барьдаг (`eid.PollWindow`) тул энд
    /// богино завсарлага хэрэггүй — RUNNING буцаж ирэх нь тэр цонх дүүрсэн гэсэн
    /// үг. COMPLETE боловч баталгаажаагүй бол сервер 401 өгнө: тэр нь энд
    /// `APIError.server` болж шидэгдэнэ, дуудагч түүнийг л харуулна.
    ///
    /// Хэрэв app background руу шилжих үед эсвэл буцаж сэргэхэд сүлжээ түр
    /// тасарсан (`networkConnectionLost` / timeout) бол шууд уналгүйгээр
    /// дахин оролдоно — хүн e-ID апп дээр зөвшөөрөөд буцахад poll тасраагүй байна.
    func waitForPlatformAuth(
        sessionID: String,
        flowToken: String,
        timeout: Duration = .seconds(300)
    ) async throws -> AuthPollResponse {
        let deadline = ContinuousClock.now + timeout
        var transientErrorCount = 0
        while ContinuousClock.now < deadline {
            try Task.checkCancellation()
            do {
                let poll: AuthPollResponse = try await request(.authPoll(sessionID: sessionID, flowToken: flowToken))
                transientErrorCount = 0
                if !poll.isRunning { return poll }
            } catch is CancellationError {
                throw CancellationError()
            } catch let error as APIError {
                if case .server(let status, _) = error, (status == 502 || status == 503 || status == 504) {
                    transientErrorCount += 1
                    logger.warning("Platform poll transient gateway error (\(status)), retrying in 1s...")
                    try await Task.sleep(for: .seconds(1))
                    continue
                }
                throw error
            } catch {
                if Self.isTransientNetworkError(error) {
                    transientErrorCount += 1
                    logger.warning("Platform poll transient network error (\(transientErrorCount)): \(error.localizedDescription), retrying in 1s...")
                    try await Task.sleep(for: .seconds(1))
                    continue
                }
                throw error
            }
        }
        throw APIError.timeout
    }

    // MARK: - Build Request

    private func buildRequest(_ endpoint: Endpoint) throws -> URLRequest {
        guard let url = URL(string: AppConfig.baseURL + endpoint.path) else { throw APIError.invalidResponse }
        #if !DEBUG
        // A Release build talks to its server over TLS only. Its address comes
        // from the build (Info.plist `BrandHost`, always https) — this guard is
        // what holds if that ever changes: http would send the sign-in, and a
        // sign-out's Bearer token, in the clear.
        guard url.scheme == "https" else { throw APIError.invalidResponse }
        #endif

        var request = URLRequest(url: url)
        request.httpMethod = endpoint.method

        if let body = try endpoint.body(), !body.isEmpty {
            request.httpBody = body
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("Gerege-Desktop/1.0", forHTTPHeaderField: "User-Agent")
        // Платформын poll нь урт: сервер тал хүсэлтийг 25 секунд хүртэл барина
        // (`eid.PollWindow`) бөгөөд бодит хэмжилтээр 26с ирдэг. Session-ий
        // анхдагч 30с нь тэр цонхны ирмэг дээр — RUNNING бүрийг заримдаа
        // timeout болгож, нэвтрэлт «сүлжээ тасарлаа» гэж унана.
        if case .authPoll = endpoint { request.timeoutInterval = 60 }
        return request
    }

    private static func serverError(status: Int, data: Data) -> APIError {
        if let err = try? JSONDecoder().decode(ErrorResponse.self, from: data),
           let msg = err.error, !msg.isEmpty {
            if msg == "rate_limited" {
                return .server(status, "Хэт олон оролдлого — 1 минут хүлээгээд дахин оролдоно уу.")
            }
            return .server(status, msg)
        }
        let text = String(data: data.prefix(300), encoding: .utf8) ?? ""
        return .server(status, text.isEmpty ? "Unknown error" : text)
    }
}

// MARK: - Error Models

/// Web route-ууд алдаанд `{"error": "message"}` буцаана.
struct ErrorResponse: Decodable {
    let error: String?
}

enum APIError: LocalizedError {
    case invalidResponse
    case server(Int, String)
    case timeout
    /// The server's certificate was refused (`PinnedSessionDelegate`): nothing was sent.
    case untrustedServer

    var errorDescription: String? {
        switch self {
        case .invalidResponse:           return "Серверийн хариу буруу байна."
        case .server(let code, let msg): return "Сервер алдаа (\(code)): \(msg)"
        case .timeout:                   return "Хүлээх хугацаа дууслаа."
        case .untrustedServer:
            return "Серверийн гэрчилгээг баталгаажуулж чадсангүй. Сүлжээгээ шалгаад, аппаа шинэчилнэ үү."
        }
    }
}
