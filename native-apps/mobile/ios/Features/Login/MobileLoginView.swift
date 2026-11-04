import SwiftUI
import UIKit
import GeregeShellKit

/// Утаснаас нэвтрэх — ширээний `LoginView`-ийн гар дээрх хувилбар.
///
/// **Яагаад ширээнийхээс өөр вэ.** Мак дээр QR/РД push-ыг ХӨРШ утас
/// зөвшөөрдөг. Утсан дээр тэр зөвшөөрөгч нь өөрөө байгаа тул QR харуулах нь
/// утгагүй — өөрийгөө скан хийх боломжгүй. Оронд нь ижил session-ийг
/// **app-to-app**-аар e-ID Mongolia апп руу шилжүүлнэ:
///
///   1. `POST /api/v1/auth/eid/start` → `{session_id, verification_code}`
///   2. `eidmongolia://approve?sessionId=<sid>` нээнэ — eID апп зөвшөөрөл асууна
///   3. Энэ апп нь `/api/v1/auth/eid/poll`-ыг цаанаа барьж, хүн буцаж ирэхэд бэлэн
///
/// Session нь ЭНЭ ПЛАТФОРМЫН RP-ээр үүснэ — хөтөч дээрх нэвтрэлт яг эдгээр
/// route-уудыг дууддаг. Өмнө нь `/api/start` рүү явдаг байсан бөгөөд nginx
/// түүнийг eidmongolia.mn руу proxy хийдэг тул иргэн утсан дээрээ ТЭДНИЙ demo
/// RP-ийн нэрийг («RP Demo Bank») уншдаг байв — өөр бүтээгдэхүүн зөвшөөрүүлж
/// байгаа мэт.
///
/// eID апп суугаагүй бол РД push руу шилжинэ — тэр үед хүн өөр төхөөрөмж
/// дээрээ зөвшөөрнө.
struct MobileLoginView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.scenePhase) private var scenePhase
    @ObservedObject private var loc = LocalizationService.shared

    private enum Phase: Equatable { case idle, starting, waiting, success, error }

    @State private var phase: Phase = .idle
    @State private var register = ""
    @State private var verificationCode = ""
    @State private var errorMessage = ""
    @State private var signedInName = ""
    @State private var task: Task<Void, Never>?
    /// РД push-ээр эхэлсэн (eID апп энэ утсан дээр нээгдээгүй) — алхмын шошго, «дахин нээх» товч.
    @State private var viaPush = false
    /// eID аппаас буцаж ирсэн (callback эсвэл апп идэвхжсэн) — «буцаж ирлээ» шошго.
    @State private var returned = false
    /// «eID аппыг дахин нээх»-д — `/auth/eid/start`-ийн `device_link`.
    @State private var deviceLink: String?
    @State private var sessionTerminated = false
    #if os(iOS)
    @State private var backgroundTaskID: UIBackgroundTaskIdentifier = .invalid
    #endif
    @FocusState private var registerFocused: Bool

    /// e-ID Mongolia аппын deep link. Схемийг Info.plist-ийн
    /// `LSApplicationQueriesSchemes`-д мөн бүртгэсэн байх ёстой.
    private static let appSchemes = ["eidmongolia", "geregesmartid"]

    var body: some View {
        // Богино агуулгыг ДҮҮРГЭЖ (хөл доод ирмэгт), гар гарч ирэхэд ГҮЙЛГЭНЭ.
        BrandScreen {
            GeometryReader { proxy in
                ScrollView {
                    welcome
                    .padding(.horizontal, 18)
                    .frame(maxWidth: 520)
                    .frame(maxWidth: .infinity, minHeight: proxy.size.height)
                }
                .scrollDismissesKeyboard(.interactively)
            }
        }
        .onDisappear {
            task?.cancel()
            #if os(iOS)
            endBackgroundTask()
            #endif
        }
        .onOpenURL { url in
            handleCallbackURL(url)
        }
        .onChange(of: appState.authCallbackURL) { url in
            if let url = url {
                handleCallbackURL(url)
            }
        }
        .onChange(of: scenePhase) { newPhase in
            if newPhase == .active {
                handleAppBecameActive()
            }
        }
    }

    // MARK: - 01 Нэвтрэх

    private var welcome: some View {
        VStack(alignment: .leading, spacing: 0) {
            brandPanel
            // The desktop sign-in's welcome, word for word.
            Text(loc.pick("\(AppConfig.brandName)-д тавтай морил", "Welcome to \(AppConfig.brandName)"))
                .font(.system(size: 26, weight: .bold))
                .foregroundStyle(Theme.fg1)
                .padding(.top, 26)
            Text(loc.pick("Байгууллага, хүн бүрийн ажлын туслах",
                          "A work assistant for people and organisations"))
                .font(.system(size: 15))
                .foregroundStyle(Theme.fg3)
                .padding(.top, 10)
            Text(loc.pick("Юу хэрэгтэйгээ хэлээрэй — Nexus төлөвлөж, гүйцэтгэж, үр дүнг нь хүргэнэ. Чухал алхам бүрийг таны eID батална.",
                          "Say what you need — Nexus plans it, does it and delivers. Your eID confirms every step that matters."))
                .font(.system(size: 14))
                .foregroundStyle(Theme.fg3)
                .lineSpacing(3)
                .padding(.top, 10)
            if phase == .waiting || phase == .success {
                verification.padding(.top, 22)
            } else {
                if !errorMessage.isEmpty {
                    BrandBanner(text: errorMessage).padding(.top, Theme.Space.lg)
                }
                LineButton(title: loc.pick("e-ID Mongolia-аар нэвтрэх", "Sign in with e-ID Mongolia"),
                           systemImage: "arrow.up.forward.app",
                           isEnabled: phase != .starting) { startAppToApp() }
                    .overlay { if phase == .starting && !viaPush { ProgressView().tint(.white) } }
                    .padding(.top, 22)
                HStack(spacing: 6) {
                    Image(systemName: "iphone").font(.system(size: 12, weight: .semibold))
                    Text(loc.pick("eID апп нээгдэж, зөвшөөрөөд энд буцна",
                                  "The eID app opens; approve and you come back here"))
                }
                .font(Theme.TypeScale.caption.weight(.semibold))
                .foregroundStyle(Theme.fg3)
                .frame(maxWidth: .infinity)
                .multilineTextAlignment(.center)
                .padding(.top, 10)
                HStack(spacing: 10) {
                    Rectangle().fill(Theme.surface3).frame(height: 1)
                    Text(loc.pick("эсвэл push-ээр", "or by push"))
                        .font(Theme.TypeScale.captionBold)
                        .foregroundStyle(Theme.fg4)
                        .fixedSize()
                    Rectangle().fill(Theme.surface3).frame(height: 1)
                }
                .padding(.top, 22)
                .padding(.bottom, 14)
                Text(loc.pick("Регистрийн дугаар", "Registration number"))
                    .font(Theme.TypeScale.captionBold)
                    .foregroundStyle(Theme.fg3)
                    .padding(.leading, 2)
                    .padding(.bottom, 6)
                TextField(loc.t("Login_NationalId_Placeholder"), text: $register)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .font(.system(size: 16, weight: .semibold, design: .monospaced))
                    .tracking(0.6)
                    .foregroundStyle(Theme.fg1)
                    .tint(Theme.Brand.primary)
                    .focused($registerFocused)
                    .submitLabel(.send)
                    .onSubmit { if isRegisterValid { startPush() } }
                    .padding(.horizontal, 16)
                    .frame(height: 52)
                    .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .strokeBorder(registerFocused ? Theme.Brand.primary : Theme.surface3, lineWidth: 1.5))
                    .background(RoundedRectangle(cornerRadius: 18, style: .continuous)
                        .fill(registerFocused ? Theme.Brand.ring : .clear).padding(-4))
                    .padding(.bottom, 12)
                LineButton(title: loc.pick("Push мэдэгдэл илгээх", "Send a push notification"),
                           systemImage: "bell", secondary: true,
                           isEnabled: isRegisterValid && phase != .starting) { startPush() }
                    .overlay { if phase == .starting && viaPush { ProgressView() } }
                #if DEBUG
                // The web's «Dev sign in as AA90010111»: a local server on the mock
                // eID rail signs the test citizen in at once. Debug builds only.
                LineButton(title: "Dev нэвтрэх · \(Self.devCitizen)", systemImage: "hammer", secondary: true,
                           isEnabled: phase != .starting) { devLogin() }
                    .padding(.top, 12)
                #endif
            }
            Spacer(minLength: Theme.Space.xl)
            HStack {
                Menu {
                    ForEach(AppLanguage.allCases) { lang in
                        Button(lang.displayName) { loc.setLanguage(lang) }
                    }
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: "globe").font(.system(size: 12, weight: .semibold))
                        Text(loc.language.displayName).font(Theme.TypeScale.captionBold)
                        Image(systemName: "chevron.down").font(.system(size: 9, weight: .bold))
                    }
                    .foregroundStyle(Theme.fg1)
                    .padding(.horizontal, 10)
                    .frame(height: 32)
                    .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1))
                }
                Spacer()
                Link(destination: URL(string: "mailto:support@eidmongol.mn")!) {
                    Text(loc.t("Nav_Support")).font(Theme.TypeScale.footnoteBold).foregroundStyle(Theme.Brand.primary)
                }
            }
            Text("Gerege Systems LLC © 2026")
                .font(Theme.TypeScale.caption)
                .foregroundStyle(Theme.fg3)
                .frame(maxWidth: .infinity)
                .padding(.top, 14)
                .padding(.bottom, 12)
        }
        .padding(.top, 12)
    }

    /// The desktop sign-in's dark brand panel — beside the form there, above it here.
    private var brandPanel: some View {
        ZStack(alignment: .bottom) {
            VStack(spacing: 12) {
                Image("Logo")
                    .resizable()
                    .interpolation(.high)
                    .frame(width: 64, height: 64)
                    .accessibilityHidden(true)
                Text(AppConfig.brandName)
                    .font(.system(size: 24, weight: .semibold))
                    .foregroundStyle(.white)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            Text("Gerege Eco System")
                .font(.system(size: 11))
                .foregroundStyle(Color(hex: "AAB4D8"))
                .padding(.bottom, 12)
        }
        .frame(height: 190)
        .background(Color(hex: "0A1030"), in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }

    private var isRegisterValid: Bool {
        register.trimmingCharacters(in: .whitespaces).count >= 8
    }

    // MARK: - 02 Баталгаажуулах (хүлээлтийн үе)

    /// Waiting for the eID approval — in place of the form, on the same screen.
    private var verification: some View {
        VStack(spacing: 0) {
            VStack(spacing: 0) {
                if returned && !viaPush {
                    HStack(spacing: 5) {
                        Image(systemName: "arrow.uturn.backward").font(.system(size: 10, weight: .bold))
                        Text(loc.pick("e-ID Mongolia-аас буцаж ирлээ", "Back from e-ID Mongolia"))
                    }
                    .font(Theme.TypeScale.caption2Bold)
                    .foregroundStyle(Theme.Brand.primary)
                    .padding(.horizontal, 8).padding(.vertical, 4)
                    .background(Theme.Brand.ring, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .padding(.bottom, 10)
                }
                if !verificationCode.isEmpty {
                    Text(loc.pick("eID апп дээр харагдаж буй код энэ кодтой таарч байгаа эсэхийг шалгана уу",
                                  "Check that the code shown in the eID app matches this one"))
                        .font(Theme.TypeScale.footnote.weight(.medium))
                        .foregroundStyle(Theme.fg3)
                        .multilineTextAlignment(.center)
                        .lineSpacing(3)
                    HStack(spacing: 10) {
                        ForEach(Array(verificationCode.enumerated()), id: \.offset) { _, ch in
                            Text(String(ch))
                                .font(.system(size: 30, weight: .bold, design: .monospaced))
                                .foregroundStyle(Theme.fg1)
                                .frame(maxWidth: 50, minHeight: 60)
                                .background(Theme.bg, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .strokeBorder(Theme.surface3, lineWidth: 1.5))
                        }
                    }
                    .padding(.top, 14).padding(.bottom, 12)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(loc.t("Login_VerificationCode") + " " + verificationCode.map(String.init).joined(separator: " "))
                }
                HStack(spacing: 8) {
                    if phase == .success {
                        Image(systemName: "checkmark.circle.fill").foregroundStyle(Theme.credit)
                        Text(loc.t("Login_Success_Title"))
                    } else {
                        ProgressView().controlSize(.small).tint(Theme.Brand.primary)
                        Text(loc.pick("Зөвшөөрлийг хүлээж байна", "Waiting for approval"))
                    }
                }
                .font(Theme.TypeScale.footnoteBold)
                .foregroundStyle(Theme.fg2)
            }
            .padding(16)
            .frame(maxWidth: .infinity)
            .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1))
            if !signedInName.isEmpty { personCard.padding(.top, 12) }
            if phase == .waiting {
                if !viaPush {
                    LineButton(title: loc.pick("eID аппыг дахин нээх", "Open the eID app again"),
                               systemImage: "arrow.up.forward.app", secondary: true) {
                        let sid = appState.sessionID, link = deviceLink
                        Task { await openEidApp(sessionID: sid, deviceLink: link) }
                    }
                    .padding(.top, 16)
                }
                Button(action: cancel) {
                    Text(loc.t("Login_Cancel"))
                        .font(Theme.TypeScale.calloutBold)
                        .foregroundStyle(Theme.fg3)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 14).padding(.bottom, 8)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.bottom, 12)
    }

    private var personCard: some View {
        HStack(spacing: 10) {
            LineAvatar(name: signedInName, size: 38)
            VStack(alignment: .leading, spacing: 1) {
                Text(signedInName).font(Theme.TypeScale.calloutBold).foregroundStyle(Theme.fg1)
                let reg = LineText.register(appState.nationalID.isEmpty ? register : appState.nationalID)
                if !reg.isEmpty {
                    Text(reg).font(.system(size: 12, design: .monospaced)).foregroundStyle(Theme.fg3)
                }
            }
            Spacer(minLength: 0)
            HStack(spacing: 4) {
                Image(systemName: "checkmark.shield").font(.system(size: 10, weight: .bold))
                Text("eID").font(Theme.TypeScale.caption2Bold)
            }
            .foregroundStyle(Theme.credit)
            .padding(.horizontal, 7).padding(.vertical, 3)
            .background(Theme.creditSoft, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
        }
        .padding(12)
        .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1))
    }

    private func cancel() {
        task?.cancel()
        #if os(iOS)
        endBackgroundTask()
        #endif
        sessionTerminated = true
        appState.sessionID = ""
        phase = .idle
    }

    // MARK: - Урсгалууд

    #if os(iOS)
    private func beginBackgroundTask() {
        endBackgroundTask()
        backgroundTaskID = UIApplication.shared.beginBackgroundTask(withName: "mn.gerege.nexus.eid_poll") {
            DispatchQueue.main.async {
                self.endBackgroundTask()
            }
        }
    }

    private func endBackgroundTask() {
        if backgroundTaskID != .invalid {
            let current = backgroundTaskID
            backgroundTaskID = .invalid
            UIApplication.shared.endBackgroundTask(current)
        }
    }
    #endif

    private func startAppToApp() {
        sessionTerminated = false
        viaPush = false
        returned = false
        #if os(iOS)
        beginBackgroundTask()
        #endif
        run { () -> (String, String, String)? in
            let response: AuthStartResponse = try await APIClient.shared
                .request(.authStart(callbackURL: AppConfig.appToAppCallback))
            let sid = response.sessionID
            let flowToken = response.flowToken ?? ""
            await MainActor.run {
                appState.sessionID = sid
                appState.eidFlowToken = flowToken
                verificationCode = response.verificationCode ?? ""
                deviceLink = response.deviceLink
                phase = .waiting
            }
            await openEidApp(sessionID: sid, deviceLink: response.deviceLink)
            return (sid, flowToken, "")
        }
    }

    private func startPush() {
        sessionTerminated = false
        viaPush = true
        returned = false
        registerFocused = false
        let typed = register.trimmingCharacters(in: .whitespaces).uppercased()
        run { () -> (String, String, String)? in
            let response: AuthStartResponse = try await APIClient.shared
                .request(.authStartByID(nationalID: typed, callbackURL: AppConfig.appToAppCallback))
            let flowToken = response.flowToken ?? ""
            await MainActor.run {
                appState.sessionID = response.sessionID
                appState.eidFlowToken = flowToken
                verificationCode = response.verificationCode ?? ""
                phase = .waiting
            }
            return (response.sessionID, flowToken, typed)
        }
    }

    #if DEBUG
    private static let devCitizen = "AA90010111"

    /// Starts a sign-in and approves it on the mock rail, as the test citizen.
    /// The QR start, not the by-number one, as the web's dev sign-in does: a push
    /// is budgeted at three per ten minutes per number.
    private func devLogin() {
        sessionTerminated = false
        viaPush = true
        returned = false
        run { () -> (String, String, String)? in
            let response: AuthStartResponse = try await APIClient.shared
                .request(.authStart(callbackURL: AppConfig.appToAppCallback))
            try await APIClient.shared.send(.authMockApprove(sessionID: response.sessionID))
            let flowToken = response.flowToken ?? ""
            await MainActor.run {
                appState.sessionID = response.sessionID
                appState.eidFlowToken = flowToken
                phase = .waiting
            }
            return (response.sessionID, flowToken, Self.devCitizen)
        }
    }
    #endif

    /// Session эхлүүлээд poll хийх нийтлэг бүрхүүл — хоёр зам ижил төгсгөлтэй.
    private func run(_ start: @escaping () async throws -> (String, String, String)?) {
        task?.cancel()
        errorMessage = ""
        phase = .starting
        task = Task {
            #if os(iOS)
            defer { endBackgroundTask() }
            #endif
            do {
                guard let (sessionID, flowToken, typedID) = try await start() else { return }
                let poll = try await APIClient.shared.waitForPlatformAuth(sessionID: sessionID, flowToken: flowToken)
                await finish(poll, typedID: typedID)
            } catch is CancellationError {
                // Хүн цуцаллаа.
            } catch let urlErr as URLError where urlErr.code == .cancelled {
                // Цуцлагдсан.
            } catch {
                await MainActor.run {
                    errorMessage = error.localizedDescription
                    phase = .error
                    if let apiErr = error as? APIError, case .server = apiErr {
                        sessionTerminated = true
                    }
                }
            }
        }
    }

    /// Callback deep link эсвэл app active болоход poll-ыг сэргээж шалгана.
    private func resumeOrVerify(sessionID: String) {
        guard phase != .success else { return }
        // Токен нь зөвхөн энэ апп эхлүүлсэн session-д таарна; өөр sessionId-тай
        // deep link-ийг сервер 403-аар татгалзана.
        let flowToken = sessionID == appState.sessionID ? appState.eidFlowToken : ""
        task?.cancel()
        errorMessage = ""
        phase = .waiting
        let typed = register.trimmingCharacters(in: .whitespaces).uppercased()
        task = Task {
            #if os(iOS)
            beginBackgroundTask()
            defer { endBackgroundTask() }
            #endif
            do {
                let poll = try await APIClient.shared.waitForPlatformAuth(sessionID: sessionID, flowToken: flowToken)
                await finish(poll, typedID: typed)
            } catch is CancellationError {
                // Superseded
            } catch let urlErr as URLError where urlErr.code == .cancelled {
                // Цуцлагдсан
            } catch {
                await MainActor.run {
                    errorMessage = error.localizedDescription
                    phase = .error
                    if let apiErr = error as? APIError, case .server = apiErr {
                        sessionTerminated = true
                    }
                }
            }
        }
    }

    private func handleCallbackURL(_ url: URL) {
        // Хатуу шалгалт: scheme, host `auth`, зөвхөн `sessionId`/`session_id`.
        guard let callback = AuthCallback.parse(url) else { return }
        // Only the sign-in this app started: a link naming another session (any
        // page can open one) would otherwise cancel the real poll for one the
        // server refuses, and the person's sign-in would end in an error.
        let sid = appState.sessionID
        guard !sid.isEmpty, callback.sessionID == nil || callback.sessionID == sid else { return }
        sessionTerminated = false
        returned = true
        resumeOrVerify(sessionID: sid)
    }

    private func handleAppBecameActive() {
        // Хүн eID аппаас гараараа (дэлгэцийн зүүн дээд «‹ e-ID Mongolia» товчоор эсвэл app switcher-ээр)
        // буцаж ирэхэд deep link өдөөгдөхгүй байж болно. Хэрэв түр сүлжээ тасарсан (.error) эсвэл
        // хүлээгдэж буй (.waiting) төлөвтэй бөгөөд sessionID байгаа бол шалгалтыг сэргээнэ.
        guard phase != .success, !sessionTerminated, !appState.sessionID.isEmpty else { return }
        if phase == .waiting || phase == .error {
            returned = true
            resumeOrVerify(sessionID: appState.sessionID)
        }
    }

    /// e-ID Mongolia апп руу шилжүүлнэ. Аль схем нээгдэхийг iOS шийднэ —
    /// `geregesmartid` нь backend-ийн хуучин схем, `eidmongolia` нь rebrand.
    ///
    /// Цөм `device_link` (Web2App/App2App https холбоос) өгвөл түүнийг ЭХЭЛЖ
    /// нээнэ — хөтөч ч яг тэрийг нээдэг. `universalLinksOnly` тул eID апп
    /// суугаагүй бол Safari нээгдэхгүй, хуучин схем рүү буцна.
    @MainActor
    private func openEidApp(sessionID: String, deviceLink: String?) async {
        if let link = deviceLink.flatMap(URL.init(string:)),
           await UIApplication.shared.open(link, options: [.universalLinksOnly: true]) {
            return
        }
        for scheme in Self.appSchemes {
            guard let url = URL(string: "\(scheme)://approve?sessionId=\(sessionID)"),
                  UIApplication.shared.canOpenURL(url) else { continue }
            await UIApplication.shared.open(url)
            return
        }
        // Апп олдсонгүй — хүн өөр төхөөрөмж дээрээ зөвшөөрөх зам руу.
        task?.cancel()
        sessionTerminated = true
        phase = .error
        registerFocused = true
        errorMessage = loc.pick(
            "e-ID Mongolia апп олдсонгүй. Регистрийн дугаараар мэдэгдэл илгээж, өөр төхөөрөмж дээрээ зөвшөөрнө үү.",
            "The e-ID Mongolia app was not found. Send a push by registration number and approve on another device.")
    }

    /// Нэвтрэлтийн төгсгөл: платформын буцаасан identity-г Keychain-д snapshot
    /// болгож хадгална.
    ///
    /// Нэр нь МОНГОЛООР ирдэг тул латин галигийг нөхөх нэмэлт дуудлага
    /// (`/api/dashboard`) хэрэггүй болов — тэр route нь eidmongolia.mn-ийх
    /// бөгөөд түүний session бидэнд байхгүй.
    private func finish(_ poll: AuthPollResponse, typedID: String) async {
        guard poll.isComplete, let identity = poll.identity, identity.verifiedStatus != false else {
            await MainActor.run {
                errorMessage = Self.stateMessage(poll.state, loc: loc)
                phase = .error
                sessionTerminated = true
            }
            return
        }
        let name = identity.mongolianName ?? ""
        let stored = StoredIdentity(
            fullName: name,
            civilID: identity.civilID ?? "",
            nationalID: identity.regNumber ?? (typedID.isEmpty ? register : typedID)
        )
        await MainActor.run {
            signedInName = name
            phase = .success
            sessionTerminated = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
                appState.didLogin(identity: stored)
            }
        }
    }

    /// COMPLETE биш терминал төлөвүүд. eID-ийн үгсийг иргэний хэлээр.
    private static func stateMessage(_ state: String?, loc: LocalizationService) -> String {
        switch state {
        case "EXPIRED":
            return loc.pick("Хугацаа дууслаа. Дахин оролдоно уу.",
                            "The request expired. Please try again.")
        case "REFUSED":
            return loc.pick("Утсан дээр татгалзсан байна.",
                            "The request was refused on the phone.")
        default:
            return loc.pick("Баталгаажуулалт амжилтгүй.", "Verification failed.")
        }
    }
}
