import Foundation

/// Web backend-ийн нийтийн `/api/*` route-ууд (Next.js, `web/src/app/api/*`).
///
/// Desktop app нь browser-тэй ЯГ ижил урсгалаар эдгээр first-party route-уудыг
/// дууддаг — RP secret/UUID клиентэд байхгүй, тэдгээрийг web сервер өөрөө
/// Go RP-API (`/v3/*`) руу дамжуулахдаа хэрэглэнэ.
enum Endpoint {

    // ─── Нэвтрэлт — ЭНЭ ПЛАТФОРМЫН RP ─────────────────────────────────────
    //
    // Доорх `/api/*` бүлэг нь e-ID Mongolia-гийн ӨӨРИЙН вэб аппын route-ууд:
    // nginx тэдгээрийг `eidmongolia.mn` руу proxy хийдэг тул session нь ТЭДНИЙ
    // RP-ээр («RP Demo Bank») үүсч, иргэн утсан дээрээ тэр нэрийг уншдаг байв.
    // Нэвтрэлт нь эндээс хойш платформын өөрийн RP-ээр явна — вэб (`EIDLogin`)
    // яг эдгээр route-уудыг дууддаг тул апп, хөтөч хоёр НЭГ RP, нэг дүрэм.
    //
    // `callbackUrl` нь `${PUBLIC_ORIGIN}/auth/eid/callback`, ХООСОН, эсвэл
    // цөмийн `EID_APP_CALLBACKS`-д бүртгэгдсэн аппын схем байна — өөр бүхэн 400.
    // Ширээн дээр ХООСОН нь санаатай (`AppConfig.appToAppCallback`): зөвшөөрөгч
    // нь өөр төхөөрөмж тул буцах хаяг өгвөл e-ID апп тэр утсан дээр байхгүй
    // аппыг нээхийг оролдоно. Утсан дээр схемээ илгээнэ.
    /// `POST /api/v1/auth/eid/start` → `{session_id, device_link_url, verification_code}`.
    case authStart(callbackURL: String)
    /// `POST /api/v1/auth/eid/start-id` `{national_id, callbackUrl}` — регистрээр push.
    case authStartByID(nationalID: String, callbackURL: String)
    /// `POST /api/v1/auth/eid/poll` `{session_id, flow_token}` → `{state, identity}`.
    /// Сервер тал хүсэлтийг 25 секунд хүртэл барина (`eid.PollWindow`).
    /// `flow_token` нь start-ийн хариунаас ирнэ — session_id нь QR-д ил тул
    /// дангаараа нэвтрэлтийг дуусгах эрх олгохгүй (backend `platform/eid/flow`).
    /// Энэ апп cookie хадгалдаггүй тул токеныг заавал буцааж илгээнэ.
    case authPoll(sessionID: String, flowToken: String)
    /// `POST /api/v1/auth/eid/qr` `{session_id, flow_token}` → `{device_link_url}`.
    /// v3 (`qr_refresh`) QR-ийн энэ секундын кадр; хөтөч ч мөн секунд тутам асууна.
    /// 404 = энэ session-д шинэчлэх QR алга — байгаа кодоо үлдээнэ.
    case authQR(sessionID: String, flowToken: String)
    /// `POST /api/v1/auth/eid/mock-approve` `{session_id}` — the mock e-ID rail's
    /// «Dev нэвтрэх»: approves the session as a phone would. The widget offers it
    /// whenever the start answer says `mock: true` — in a Release build too, not
    /// only Debug: the server decides, and off the mock rail (production always)
    /// it neither sets the flag nor answers this route (404).
    case authMockApprove(sessionID: String)
    /// `POST /api/v1/auth/logout` — ends the work area's session on the server.
    /// The token goes as `Authorization: Bearer` (`APIClient.endSession`).
    case logout
    /// `POST /api/v1/auth/login` `{email, password}` — email + password sign-in,
    /// for accounts that have a password (the App Store review account). The
    /// session comes back as `Set-Cookie`, captured like every other sign-in.
    case passwordLogin(email: String, password: String)

    /// Бүгд POST.
    var method: String { "POST" }

    var path: String {
        switch self {
        case .authStart:      return "/api/v1/auth/eid/start"
        case .authStartByID:  return "/api/v1/auth/eid/start-id"
        case .authPoll:       return "/api/v1/auth/eid/poll"
        case .authQR:         return "/api/v1/auth/eid/qr"
        case .authMockApprove: return "/api/v1/auth/eid/mock-approve"
        case .logout:         return "/api/v1/auth/logout"
        case .passwordLogin:  return "/api/v1/auth/login"
        }
    }

    func body() throws -> Data? {
        switch self {
        case .authStart(let callback):
            return try JSONEncoder().encode(["callbackUrl": callback])
        case .authStartByID(let nationalID, let callback):
            return try JSONEncoder().encode(["national_id": nationalID, "callbackUrl": callback])
        case .authPoll(let sessionID, let flowToken), .authQR(let sessionID, let flowToken):
            return try JSONEncoder().encode(["session_id": sessionID, "flow_token": flowToken])
        case .authMockApprove(let sessionID):
            return try JSONEncoder().encode(["session_id": sessionID])
        case .logout:
            return nil
        case .passwordLogin(let email, let password):
            return try JSONEncoder().encode(["email": email, "password": password])
        }
    }
}

// MARK: - Response Models (web route-уудын яг JSON нэрс)

/// `POST /api/v1/auth/eid/start`, `…/start-id` — платформын өөрийн RP-ийн session.
///
/// Талбарууд snake_case: эдгээр нь Go цөмийн `eid.StartResult`-ынх, харин
/// доорх `/api/*` загварууд Next.js аппынх — хоёр өөр сервер, хоёр өөр хэв маяг.
struct AuthStartResponse: Decodable {
    let sessionID: String
    /// Баталгаажуулах код (5 орон) — утсан дээрхтэй НҮДЭЭР тулгана.
    let verificationCode: String?
    /// Энэ session-ийг ЗӨВХӨН энэ клиент дуусгах токен — poll дээр буцааж илгээнэ.
    let flowToken: String?
    /// QR-д зурах утга (хөтөчтэй ижил). v3 үед энэ нь эхний кадр л.
    let deviceLinkURL: String?
    /// Энэ утсан дээрх e-ID аппыг нээх https холбоос (Web2App/App2App) —
    /// зөвхөн callback-тай эхлүүлсэн session-д ирнэ. Push-д хоосон.
    let deviceLink: String?
    /// `true` бол QR-ийг секунд тутам `.authQR`-аар дахин зурна.
    let qrRefresh: Bool?
    /// The mock e-ID rail (never production): the widget offers «Dev нэвтрэх».
    let mock: Bool?
    /// RFC 3339 — when the session runs out; the widget's countdown.
    let expiresAt: String?

    var expiry: Date? {
        guard let expiresAt else { return nil }
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f.date(from: expiresAt) { return d }
        f.formatOptions = [.withInternetDateTime]
        return f.date(from: expiresAt)
    }

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id"
        case verificationCode = "verification_code"
        case flowToken = "flow_token"
        case deviceLinkURL = "device_link_url"
        case deviceLink = "device_link"
        case qrRefresh = "qr_refresh"
        case mock
        case expiresAt = "expires_at"
    }
}

/// `POST /api/v1/auth/eid/qr` → QR-ийн энэ секундын кадр.
struct AuthQRResponse: Decodable {
    let deviceLinkURL: String

    enum CodingKeys: String, CodingKey {
        case deviceLinkURL = "device_link_url"
    }
}

/// `POST /api/v1/auth/eid/poll` → `{state, identity}`.
///
/// `state` нь COMPLETE | RUNNING | EXPIRED | REFUSED. COMPLETE үед сервер нь
/// иргэнийг платформ дээр аль хэдийн бүртгэж, session cookie тавьсан байна —
/// энэ апп cookie хүлээж авдаггүй (`APIClient` дээр зориуд унтраасан) тул
/// зөвхөн `identity`-г л авч Keychain-д snapshot болгоно.
struct AuthPollResponse: Decodable {
    let state: String?
    let identity: AuthIdentity?

    var isComplete: Bool { state == "COMPLETE" }
    var isRunning: Bool { state == "RUNNING" }
}

/// Цөмийн `eid.EIDIdentity` — нэр нь МОНГОЛООР ирдэг тул латин галигийг
/// нөхөх нэмэлт дуудлага (`/api/dashboard`) хэрэггүй.
struct AuthIdentity: Decodable {
    let civilID: String?
    let regNumber: String?
    let firstName: String?
    let lastName: String?
    let verifiedStatus: Bool?

    enum CodingKeys: String, CodingKey {
        case civilID = "civil_id"
        case regNumber = "reg_number"
        case firstName = "first_name"
        case lastName = "last_name"
        case verifiedStatus = "verified_status"
    }

    /// «Эцгийн нэр Нэр» (ж: «Цэнддорж Эрдэнэбат»).
    var mongolianName: String? {
        let parts = [lastName, firstName]
            .compactMap { $0?.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
        return parts.isEmpty ? nil : parts.joined(separator: " ")
    }
}
