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
                    Group {
                        switch phase {
                        case .waiting, .success: verification
                        case .idle, .starting, .error: welcome
                        }
                    }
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
            HStack(spacing: 10) {
                Image(systemName: "checkmark.shield")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(width: 44, height: 44)
                    .background(Theme.Brand.gradient, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                Text(AppConfig.brandName)
                    .font(.custom("Montserrat-Bold", size: 17))
                    .foregroundStyle(Theme.fg1)
            }
            Text(loc.pick("Тавтай морил", "Welcome", "Добро пожаловать", "欢迎"))
                .font(Theme.TypeScale.title)
                .foregroundStyle(Theme.fg1)
                .padding(.top, 30)
            Text(loc.pick("Нууц үггүй. e-ID Mongolia аппаараа нэг товшилтоор нэвтэрнэ.",
                          "No password. Sign in with one tap in the e-ID Mongolia app.",
                          "Без пароля. Вход одним касанием через приложение e-ID Mongolia.",
                          "无需密码。在 e-ID Mongolia 应用中一键登录。"))
                .font(Theme.TypeScale.footnote.weight(.medium))
                .foregroundStyle(Theme.fg3)
                .lineSpacing(3)
                .padding(.top, 6)
            if !errorMessage.isEmpty {
                BrandBanner(text: errorMessage).padding(.top, Theme.Space.lg)
            }
            LineButton(title: loc.pick("e-ID Mongolia-аар нэвтрэх", "Sign in with e-ID Mongolia",
                                       "Войти через e-ID Mongolia", "使用 e-ID Mongolia 登录"),
                       systemImage: "arrow.up.forward.app",
                       isEnabled: phase != .starting) { startAppToApp() }
                .overlay { if phase == .starting && !viaPush { ProgressView().tint(.white) } }
                .padding(.top, 22)
            HStack(spacing: 6) {
                Image(systemName: "iphone").font(.system(size: 12, weight: .semibold))
                Text(loc.pick("eID апп нээгдэж, зөвшөөрөөд энд буцна",
                              "The eID app opens; approve and you come back here",
                              "Откроется eID — подтвердите и вернитесь сюда",
                              "将打开 eID 应用，确认后返回此处"))
            }
            .font(Theme.TypeScale.caption.weight(.semibold))
            .foregroundStyle(Theme.fg3)
            .frame(maxWidth: .infinity)
            .multilineTextAlignment(.center)
            .padding(.top, 10)
            HStack(spacing: 10) {
                Rectangle().fill(Theme.surface3).frame(height: 1)
                Text(loc.pick("эсвэл push-ээр", "or by push", "или через push", "或通过推送"))
                    .font(Theme.TypeScale.captionBold)
                    .foregroundStyle(Theme.fg4)
                    .fixedSize()
                Rectangle().fill(Theme.surface3).frame(height: 1)
            }
            .padding(.top, 22)
            .padding(.bottom, 14)
            Text(loc.pick("Регистрийн дугаар", "Registration number", "Регистрационный номер", "登记号"))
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
            LineButton(title: loc.pick("Push мэдэгдэл илгээх", "Send a push notification",
                                       "Отправить push-уведомление", "发送推送通知"),
                       systemImage: "bell", secondary: true,
                       isEnabled: isRegisterValid && phase != .starting) { startPush() }
                .overlay { if phase == .starting && viaPush { ProgressView() } }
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
            .padding(.bottom, 12)
        }
        .padding(.top, 30)
    }

    private var isRegisterValid: Bool {
        register.trimmingCharacters(in: .whitespaces).count >= 8
    }

    // MARK: - 02 Баталгаажуулах (хүлээлтийн үе)

    private var verification: some View {
        VStack(spacing: 0) {
            HStack {
                Button(action: cancel) {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(Theme.fg1)
                        .frame(width: 38, height: 38)
                        .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1))
                }
                .buttonStyle(.plain)
                .accessibilityLabel(loc.t("Login_Cancel"))
                .opacity(phase == .success ? 0 : 1)
                Spacer()
                Text(loc.pick("Баталгаажуулах", "Verify", "Подтверждение", "验证"))
                    .font(.custom("Montserrat-Bold", size: 16))
                    .foregroundStyle(Theme.fg1)
                Spacer()
                Color.clear.frame(width: 38, height: 38)
            }
            .frame(height: 48)
            steps.padding(.top, 4).padding(.bottom, 14)
            VStack(spacing: 0) {
                if returned && !viaPush {
                    HStack(spacing: 5) {
                        Image(systemName: "arrow.uturn.backward").font(.system(size: 10, weight: .bold))
                        Text(loc.pick("e-ID Mongolia-аас буцаж ирлээ", "Back from e-ID Mongolia",
                                      "Возврат из e-ID Mongolia", "已从 e-ID Mongolia 返回"))
                    }
                    .font(Theme.TypeScale.caption2Bold)
                    .foregroundStyle(Theme.Brand.primary)
                    .padding(.horizontal, 8).padding(.vertical, 4)
                    .background(Theme.Brand.ring, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .padding(.bottom, 10)
                }
                if !verificationCode.isEmpty {
                    Text(loc.pick("eID апп дээр харагдаж буй код энэ кодтой таарч байгаа эсэхийг шалгана уу",
                                  "Check that the code shown in the eID app matches this one",
                                  "Убедитесь, что код в приложении eID совпадает с этим",
                                  "请确认 eID 应用中显示的代码与此一致"))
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
                        Text(loc.pick("Зөвшөөрлийг хүлээж байна", "Waiting for approval",
                                      "Ожидание подтверждения", "等待确认"))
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
            Spacer(minLength: Theme.Space.xl)
            if phase == .waiting {
                if !viaPush {
                    LineButton(title: loc.pick("eID аппыг дахин нээх", "Open the eID app again",
                                               "Открыть eID снова", "再次打开 eID 应用"),
                               systemImage: "arrow.up.forward.app", secondary: true) {
                        let sid = appState.sessionID, link = deviceLink
                        Task { await openEidApp(sessionID: sid, deviceLink: link) }
                    }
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

    /// Самбарын `.steps`: eID нээгдсэн ✓ — Код тулгах — Нэвтэрсэн.
    private var steps: some View {
        let done = phase == .success
        return HStack(alignment: .top, spacing: 0) {
            step(1, viaPush ? loc.pick("Push илгээсэн", "Push sent", "Push отправлен", "已发送推送")
                            : loc.pick("eID нээгдсэн", "eID opened", "eID открыт", "已打开 eID"), state: 2)
            Rectangle().fill(Theme.credit).frame(height: 2).padding(.top, 11)
            step(2, loc.pick("Код тулгах", "Match code", "Сверка кода", "核对代码"), state: done ? 2 : 1)
            Rectangle().fill(done ? Theme.credit : Theme.surface3).frame(height: 2).padding(.top, 11)
            step(3, loc.pick("Нэвтэрсэн", "Signed in", "Вход выполнен", "已登录"), state: done ? 2 : 0)
        }
    }

    /// `state`: 0 — ирээгүй, 1 — одоогийн, 2 — болсон.
    private func step(_ n: Int, _ title: String, state: Int) -> some View {
        VStack(spacing: 5) {
            ZStack {
                Circle().fill(state == 2 ? Theme.credit : state == 1 ? Theme.Brand.primary : Theme.surface2)
                if state == 2 {
                    Image(systemName: "checkmark").font(.system(size: 11, weight: .heavy)).foregroundStyle(.white)
                } else {
                    Text("\(n)").font(.custom("Montserrat-Bold", size: 12))
                        .foregroundStyle(state == 1 ? .white : Theme.fg3)
                }
            }
            .frame(width: 24, height: 24)
            .background(Circle().fill(state == 1 ? Theme.Brand.ring : .clear).padding(-4))
            Text(title)
                .font(Theme.TypeScale.caption2Bold)
                .foregroundStyle(state == 1 ? Theme.fg1 : Theme.fg3)
                .lineLimit(1)
                .fixedSize()
        }
        .frame(width: 76)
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
        let sid = callback.sessionID ?? appState.sessionID
        guard !sid.isEmpty else { return }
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
            "The e-ID Mongolia app was not found. Send a push by registration number and approve on another device.",
            "Приложение e-ID Mongolia не найдено. Отправьте push по регистрационному номеру и подтвердите на другом устройстве.",
            "未找到 e-ID Mongolia 应用。请按登记号发送推送，并在其他设备上确认。")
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
            // Платформ нь eID-ийн `documentNumber`-ыг дээшээ гаргадаггүй.
            // Гэрчилгээний сериал нь иргэн ЯМАР гэрчилгээгээр зөвшөөрснийг
            // заадаг цорын ганц бариул тул ID хуудсанд түүнийг харуулна.
            documentNumber: identity.certificateSerial ?? "",
            fullName: name,
            civilID: identity.civilID ?? "",
            nationalID: identity.regNumber ?? (typedID.isEmpty ? register : typedID),
            // Нэвтрэлтийн доод хязгаар нь ADVANCED (`EID_CERT_LEVEL`); QUALIFIED
            // гэж бичих нь баталгаагүй зүйлийг батласан болно.
            certificateLevel: "ADVANCED",
            loginAt: ISO8601DateFormatter().string(from: Date())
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
                            "The request expired. Please try again.",
                            "Срок запроса истёк. Попробуйте снова.",
                            "请求已过期，请重试。")
        case "REFUSED":
            return loc.pick("Утсан дээр татгалзсан байна.",
                            "The request was refused on the phone.",
                            "Запрос отклонён на телефоне.",
                            "已在手机上拒绝该请求。")
        default:
            return loc.pick("Баталгаажуулалт амжилтгүй.", "Verification failed.",
                            "Проверка не удалась.", "验证失败。")
        }
    }

    private var host: String { URL(string: AppConfig.baseURL)?.host ?? AppConfig.baseURL }
    private var appVersion: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0.0"
    }
}
