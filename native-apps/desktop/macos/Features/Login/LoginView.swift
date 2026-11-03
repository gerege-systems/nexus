import SwiftUI
import AppKit
import CoreImage.CIFilterBuiltins

/// Нэвтрэх дэлгэц — split layout (2026-11 «Work»: цагаан нэвтрэлт зүүн, бараан брэнд самбар баруун).
/// First-party урсгал (browser-тэй яг ижил, web-ийн нийтийн route-ууд):
///   • QR: `POST /api/start` → QR = sessionId, `vc` кодыг дэлгэцэнд харуулна
///     → утсаараа скан → PIN1.
///   • РД push: `POST /api/login-notify {register}` → `vc` харуулна →
///     утсанд push → PIN1.
/// Хоёулаа `GET /api/status?sessionId=` poll-оор дуусна; web сервер гарын
/// үсгийг криптограф баталгаажуулаад нэр + иргэний дугаар + documentNumber-ийг
/// задалж өгнө — тэр нь identity болно.
struct LoginView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared

    @State private var mode: LoginTab = .nationalID
    @State private var phase: AuthPhase = .idle

    // Inputs
    @State private var nationalID = ""

    // Auth display
    @State private var verificationCode = ""
    @State private var errorMessage = ""
    @State private var countdown = 300
    @State private var pollTask: Task<Void, Never>?
    @State private var countdownTask: Task<Void, Never>?

    // QR
    @State private var qrImage: NSImage?

    // Signed-in identity (success state)
    @State private var signedInName = ""
    @State private var signedInNationalId = ""
    @State private var signedInKycLevel = ""

    var body: some View {
        GeometryReader { proxy in
            let wide = proxy.size.width >= 820
            // QwenWork-ийн нэвтрэх цонх шиг: зүүн талд цагаан — мэндчилгээ ба
            // нэвтрэлт; баруун талд бараан брэнд самбар (2026-11 «Work»).
            HStack(spacing: 0) {
                formPanel
                    .frame(maxWidth: .infinity)
                if wide {
                    brandPanel
                        .frame(width: proxy.size.width * 2 / 5)
                }
            }
            .animation(.easeInOut(duration: 0.2), value: wide)
        }
        // The window's title bar is hidden: run both panels up to the top edge,
        // as ShellView does, so no white band sits above the brand panel.
        .ignoresSafeArea(.container, edges: .top)
        .frame(minWidth: 480, minHeight: 560)
        .onDisappear {
            pollTask?.cancel()
            countdownTask?.cancel()
        }
    }

    // MARK: - Brand panel — the dark half, the mark and the name

    private var brandPanel: some View {
        ZStack(alignment: .bottom) {
            Color.workBrandPanel.ignoresSafeArea()
            VStack(spacing: 18) {
                Image("Logo")
                    .resizable()
                    .aspectRatio(contentMode: .fill)
                    .frame(width: 76, height: 76)
                    .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                Text(AppConfig.brandName)
                    .font(.system(size: 30, weight: .semibold))
                    .foregroundStyle(.white)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            Text("Gerege Eco System")
                .font(.system(size: 12))
                .foregroundStyle(Color(hex: "AAB4D8"))
                .padding(.bottom, 24)
        }
        .clipped()
    }

    // MARK: - Form panel — welcome, the sign-in itself, language at the foot

    private var formPanel: some View {
        VStack(alignment: .leading, spacing: 0) {
            if phase == .idle || phase == .error {
                VStack(alignment: .leading, spacing: 14) {
                    Text(loc.pick("\(AppConfig.brandName)-д тавтай морил", "Welcome to \(AppConfig.brandName)"))
                        .font(.system(size: 26, weight: .bold))
                        .foregroundStyle(Color.workInk)
                    Text(loc.pick("Байгууллага, хүн бүрийн ажлын туслах",
                                  "A work assistant for people and organisations"))
                        .font(.system(size: 15))
                        .foregroundStyle(Color.workInkMuted)
                    Text(loc.pick("Юу хэрэгтэйгээ хэлээрэй — Nexus төлөвлөж, гүйцэтгэж, үр дүнг нь хүргэнэ. Чухал алхам бүрийг таны eID батална.",
                                  "Say what you need — Nexus plans it, does it and delivers. Your eID confirms every step that matters."))
                        .font(.system(size: 14))
                        .foregroundStyle(Color.workInkMuted)
                        .lineSpacing(3)
                        .frame(maxWidth: 420, alignment: .leading)
                }
                .padding(.bottom, 28)
            }

            cardContent
                .frame(maxWidth: 440, alignment: .leading)

            Spacer(minLength: 24)

            HStack(spacing: 14) {
                Menu {
                    ForEach(AppLanguage.allCases) { lang in
                        Button(lang.displayName) { loc.setLanguage(lang) }
                    }
                } label: {
                    Label(loc.language.displayName, systemImage: "globe")
                        .font(.system(size: 13))
                }
                .menuStyle(.borderlessButton)
                .fixedSize()
                SettingsLink {
                    Text(loc.pick("Сүлжээний тохиргоо", "Network settings"))
                        .font(.system(size: 13))
                }
                .buttonStyle(.link)
                Spacer()
                footer
            }
            .foregroundStyle(Color.workInkMuted)
        }
        .padding(.horizontal, 48)
        .padding(.top, 52)
        .padding(.bottom, 24)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Color.eidCardBackground.ignoresSafeArea())
    }

    @ViewBuilder
    private var cardContent: some View {
        switch phase {
        case .idle, .error:
            idleOrErrorContent
        case .loading:
            loadingContent
        case .waiting:
            waitingContent
        case .success:
            successContent
        }
    }

    // MARK: - Idle/error content (2 tabs + form + footer links)

    private var idleOrErrorContent: some View {
        VStack(spacing: 16) {
            VStack(alignment: .leading, spacing: 4) {
                Text(loc.t("Login_Title"))
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(Color.textPrimary)
                Text(loc.t("Login_Subtitle"))
                    .font(.eidLabel)
                    .foregroundStyle(Color.eidMuted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            tabSwitcher

            if !errorMessage.isEmpty {
                InlineBanner(text: errorMessage, variant: .error)
            }

            switch mode {
            case .nationalID: nationalIDSection
            case .qr:         qrSection
            }

            Divider().padding(.vertical, 6)

            HStack(spacing: 16) {
                Button(loc.t("Login_Footer_NewAccount")) {
                    if let url = URL(string: AppConfig.baseURL) { NSWorkspace.shared.open(url) }
                }
                .buttonStyle(.link)
                .foregroundStyle(Color.eidAccent)

                Button(loc.t("Login_Footer_Help")) {
                    if let url = URL(string: AppConfig.baseURL) { NSWorkspace.shared.open(url) }
                }
                .buttonStyle(.link)
                .foregroundStyle(Color.eidAccent)
            }
            .font(.eidLabel)
            .padding(.top, 4)
        }
    }

    private var tabSwitcher: some View {
        HStack(spacing: 4) {
            tabButton(loc.t("Login_Tab_NationalId"), isActive: mode == .nationalID) { selectMode(.nationalID) }
            tabButton(loc.t("Login_Tab_Qr"),         isActive: mode == .qr)         { selectMode(.qr) }
        }
        .padding(4)
        .background(Color.eidMuted.opacity(0.12))
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private func tabButton(_ label: String, isActive: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(isActive ? Color.textPrimary : Color.eidMuted)
                .padding(.vertical, 8)
                .frame(maxWidth: .infinity)
                .background(
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .fill(isActive ? Color.eidCardBackground : Color.clear)
                        .shadow(color: isActive ? .black.opacity(0.10) : .clear, radius: 3, y: 1)
                )
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    // MARK: - National ID input

    private var nationalIDSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(loc.t("Login_NationalId_PushHint"))
                .font(.eidLabel)
                .foregroundStyle(Color.eidMuted)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)

            VStack(alignment: .leading, spacing: 6) {
                Text(loc.t("Login_NationalId"))
                    .font(.eidLabel)
                    .foregroundStyle(Color.eidMuted)
                TextField(loc.t("Login_NationalId_Placeholder"), text: $nationalID)
                    .textFieldStyle(.plain)
                    .font(.system(size: 18, weight: .medium, design: .monospaced))
                    .padding(.horizontal, 14)
                    .padding(.vertical, 13)
                    .background(Color.eidMuted.opacity(0.08))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .strokeBorder(Color.eidCardStroke, lineWidth: 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .onSubmit { initiateLogin() }
            }

            Button(action: initiateLogin) {
                Text(loc.t("Login_Initiate"))
                    .font(.system(size: 16, weight: .semibold))
            }
            .buttonStyle(.primary(fullWidth: true, height: 50))
            .disabled(nationalID.trimmingCharacters(in: .whitespaces).isEmpty)

            #if DEBUG
            // The web's «Dev sign in as AA90010111»: a local server on the mock
            // eID rail signs the test citizen in at once. Debug builds only.
            Button(action: devLogin) {
                Label("Dev нэвтрэх · \(Self.devCitizen)", systemImage: "hammer")
                    .font(.system(size: 14, weight: .semibold))
                    .frame(maxWidth: .infinity, minHeight: 40)
            }
            .buttonStyle(.bordered)
            #endif
        }
    }

    #if DEBUG
    private static let devCitizen = "AA90010111"

    /// Starts a sign-in and approves it on the mock rail, as the test citizen.
    private func devLogin() {
        phase = .loading
        errorMessage = ""
        pollTask = Task {
            do {
                // The QR start, not the by-number one, as the web's dev sign-in does:
                // a push is budgeted at three per ten minutes per number, which
                // signing in and out runs into at once. The mock rail signs the
                // test citizen in either way.
                let response: AuthStartResponse = try await APIClient.shared.request(
                    .authStart(callbackURL: AppConfig.appToAppCallback)
                )
                try await APIClient.shared.send(.authMockApprove(sessionID: response.sessionID))
                let poll = try await APIClient.shared.waitForPlatformAuth(
                    sessionID: response.sessionID, flowToken: response.flowToken ?? "")
                await handleAuthResult(poll, typedID: Self.devCitizen)
            } catch is CancellationError {
            } catch {
                await MainActor.run {
                    errorMessage = "Dev нэвтрэлт: \(error.localizedDescription) — сервер mock eID горимд байх ёстой."
                    phase = .error
                }
            }
        }
    }
    #endif

    // MARK: - Verification code block (digit boxes + countdown)

    @ViewBuilder
    private var verificationCodeBlock: some View {
        if !verificationCode.isEmpty {
            VStack(spacing: 10) {
                Text(loc.t("Login_VerificationCode"))
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(Color.eidMuted)
                    .kerning(0.8)
                VerificationCodeRow(code: verificationCode, size: CGSize(width: 44, height: 52))
                HStack(spacing: 6) {
                    Image(systemName: "clock")
                    Text(String(format: "%d:%02d", countdown / 60, countdown % 60))
                        .font(.system(.callout, design: .monospaced).weight(.semibold))
                    Text("·")
                    ProgressView().controlSize(.small)
                    Text(loc.t("Login_Waiting_Countdown"))
                }
                .font(.eidLabel)
                .foregroundStyle(countdown < 60 ? Color.eidDanger : Color.eidMuted)
            }
            .padding(.top, 4)
        }
    }

    // MARK: - QR section

    private var qrSection: some View {
        VStack(spacing: 14) {
            if let qrImage {
                Image(nsImage: qrImage)
                    .interpolation(.none)
                    .resizable()
                    .scaledToFit()
                    .frame(width: 220, height: 220)
                    .padding(10)
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .strokeBorder(Color.eidCardStroke, lineWidth: 1)
                    )

                Text(loc.t("Login_Qr_Hint"))
                    .font(.eidLabel)
                    .foregroundStyle(Color.eidMuted)
                    .multilineTextAlignment(.center)

                verificationCodeBlock
            } else if phase == .error {
                // Алдаа гарсан үед spinner эргүүлэх нь худал — QR хэзээ ч гарахгүй. Дахин
                // оролдох зам өгнө (эс бөгөөс хэрэглэгч аппаа хаахаас өөр аргагүй болно).
                Button(action: initQR) {
                    Label("Дахин оролдох", systemImage: "arrow.clockwise")
                }
                .buttonStyle(.borderedProminent)
                .frame(height: 220)
            } else {
                ProgressView()
                    .controlSize(.large)
                    .frame(height: 220)
            }
        }
    }

    // MARK: - Loading

    private var loadingContent: some View {
        VStack(spacing: 16) {
            ProgressView().controlSize(.large)
            Text(loc.t("Login_Initiate_Loading"))
                .font(.eidBody)
                .foregroundStyle(Color.textPrimary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 32)
    }

    // MARK: - Waiting (verification code + countdown)

    private var waitingContent: some View {
        VStack(spacing: 20) {
            VStack(spacing: 12) {
                Image(systemName: "iphone.and.arrow.forward")
                    .font(.system(size: 36))
                    .foregroundStyle(Color.eidAccent)
                Text(loc.t("Login_Waiting_Title"))
                    .font(.eidSectionTitle)
                    .foregroundStyle(Color.textPrimary)
                Text(loc.t("Login_Waiting_Subtitle"))
                    .font(.eidLabel)
                    .foregroundStyle(Color.eidMuted)
                    .multilineTextAlignment(.center)
            }

            if !verificationCode.isEmpty {
                VStack(spacing: 8) {
                    Text(loc.t("Login_VerificationCode"))
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Color.eidMuted)
                        .kerning(0.8)
                    VerificationCodeRow(code: verificationCode, size: CGSize(width: 48, height: 56))
                }
            }

            HStack(spacing: 6) {
                Image(systemName: "clock")
                Text(String(format: "%d:%02d", countdown / 60, countdown % 60))
                    .font(.system(.body, design: .monospaced).weight(.semibold))
            }
            .foregroundStyle(countdown < 60 ? Color.eidDanger : Color.eidMuted)

            HStack(spacing: 6) {
                ProgressView().controlSize(.small)
                Text("Хүлээж байна...")
                    .font(.eidLabel)
                    .foregroundStyle(Color.eidMuted)
            }

            Button(loc.t("Login_Cancel")) {
                cancelWaiting()
            }
            .buttonStyle(.secondary(fullWidth: true, height: 38))
        }
        .padding(.vertical, 8)
    }

    // MARK: - Success

    private var successContent: some View {
        VStack(spacing: 16) {
            ZStack {
                Circle()
                    .fill(Color.bannerSuccessBG)
                    .frame(width: 80, height: 80)
                Image(systemName: "checkmark")
                    .font(.system(size: 32, weight: .bold))
                    .foregroundStyle(Color.bannerSuccessIcon)
            }

            Text(loc.t("Login_Success_Title"))
                .heroTitleStyle()

            ProgressView().controlSize(.small)

            Text(loc.t("Login_Success_Subtitle"))
                .font(.eidLabel)
                .foregroundStyle(Color.eidMuted)

            if !signedInName.isEmpty || !signedInNationalId.isEmpty {
                Divider().padding(.vertical, 4)
                VStack(spacing: 6) {
                    if !signedInName.isEmpty {
                        Text(signedInName)
                            .font(.eidSectionTitle)
                            .foregroundStyle(Color.textPrimary)
                    }
                    if !signedInNationalId.isEmpty {
                        Text("\(loc.t("Login_Result_NationalId")): \(signedInNationalId)")
                            .font(.eidMonoSmall)
                            .foregroundStyle(Color.eidMuted)
                    }
                    if !signedInKycLevel.isEmpty {
                        Text("\(loc.t("Login_Result_KycLabel")): \(signedInKycLevel)")
                            .font(.eidLabel)
                            .foregroundStyle(Color.eidMuted)
                    }
                }
            }
        }
        .padding(.vertical, 8)
    }

    // MARK: - Footer

    private var footer: some View {
        Text("Gerege Systems LLC © 2026")
            .font(.eidLabel)
            .foregroundStyle(Color.eidMuted)
    }

    // MARK: - Mode switch

    private func selectMode(_ newMode: LoginTab) {
        guard newMode != mode else { return }
        cancelWaiting()
        mode = newMode
        errorMessage = ""
        verificationCode = ""

        switch newMode {
        case .qr:
            initQR()
        case .nationalID:
            qrImage = nil
        }
    }

    // MARK: - Push flow (`POST /api/v1/auth/eid/start-id`)

    private func initiateLogin() {
        let id = nationalID.trimmingCharacters(in: .whitespaces).uppercased()
        guard !id.isEmpty else { return }

        phase = .loading
        errorMessage = ""

        pollTask = Task {
            do {
                let response: AuthStartResponse = try await APIClient.shared.request(
                    .authStartByID(nationalID: id, callbackURL: AppConfig.appToAppCallback)
                )
                await MainActor.run {
                    verificationCode = response.verificationCode ?? ""
                    appState.sessionID = response.sessionID
                    countdown = 300
                    phase = .waiting
                    startCountdown()
                }
                let poll = try await APIClient.shared.waitForPlatformAuth(
                    sessionID: response.sessionID, flowToken: response.flowToken ?? "")
                await handleAuthResult(poll, typedID: id)
            } catch is CancellationError {
                // Cancelled by tab switch — ignore.
            } catch let e as URLError where e.code == .cancelled {
                // URLSession request cancelled by the same task cancel.
            } catch {
                await MainActor.run {
                    errorMessage = error.localizedDescription
                    phase = .error
                }
            }
        }
    }

    // MARK: - QR flow (`POST /api/v1/auth/eid/start`)

    private func initQR() {
        pollTask?.cancel()
        qrImage = nil
        errorMessage = ""

        pollTask = Task {
            do {
                let response: AuthStartResponse = try await APIClient.shared
                    .request(.authStart(callbackURL: AppConfig.appToAppCallback))
                // Хөтөчтэй ижил (`EIDLogin.tsx`): QR-д цөмийн `device_link_url`-ийг
                // зурна. v3 үед тэр нь эхний кадр л — доорх refresh секунд тутам солино.
                let image = generateQRCode(from: response.deviceLinkURL ?? response.sessionID)
                await MainActor.run {
                    appState.sessionID = response.sessionID
                    verificationCode = response.verificationCode ?? ""
                    qrImage = image
                    countdown = 300
                    startCountdown()
                }
                let refresh = response.qrRefresh == true
                    ? Task { await refreshQR(sessionID: response.sessionID, flowToken: response.flowToken ?? "") }
                    : nil
                defer { refresh?.cancel() }
                let poll = try await APIClient.shared.waitForPlatformAuth(
                    sessionID: response.sessionID, flowToken: response.flowToken ?? "")
                await handleAuthResult(poll, typedID: "")
            } catch is CancellationError {
                // Tab switch / re-init cancelled the in-flight task.
            } catch let e as URLError where e.code == .cancelled {
                // URLSession request cancelled by the same task cancel.
            } catch {
                await MainActor.run {
                    errorMessage = "QR код үүсгэхэд алдаа: \(error.localizedDescription)"
                    phase = .error
                }
            }
        }
    }

    /// v3 QR: CA-ийн цонхонд хуучирдаг тул секунд тутам шинэ кадр татна.
    /// Алдаа (404 — шинэчлэх QR алга, сүлжээ) гарвал байгаа кодоо үлдээнэ.
    private func refreshQR(sessionID: String, flowToken: String) async {
        while !Task.isCancelled {
            try? await Task.sleep(for: .seconds(1))
            guard !Task.isCancelled,
                  let frame: AuthQRResponse = try? await APIClient.shared
                    .request(.authQR(sessionID: sessionID, flowToken: flowToken)),
                  let image = generateQRCode(from: frame.deviceLinkURL) else { continue }
            await MainActor.run { if appState.sessionID == sessionID { qrImage = image } }
        }
    }

    // MARK: - Shared

    private func handleAuthResult(_ poll: AuthPollResponse, typedID: String) async {
        guard poll.isComplete, let person = poll.identity, person.verifiedStatus != false else {
            await MainActor.run {
                errorMessage = Self.failureMessage(poll.state)
                phase = .error
            }
            return
        }

        // Нэр нь платформын `identity`-гээс МОНГОЛООР ирнэ. Өмнө нь гэрчилгээн
        // дэх ЛАТИН галигийг `/api/dashboard`-ийн хураангуйгаар нөхдөг
        // байсан — тэр route нь eidmongolia.mn-ийх бөгөөд түүний session
        // бидэнд байхгүй болсон.
        let name = person.mongolianName ?? ""
        let civil = person.civilID ?? ""
        // Нэвтрэлтийн доод хязгаар нь ADVANCED (`EID_CERT_LEVEL`); QUALIFIED гэж
        // бичих нь баталгаагүй зүйлийг батласан болно.
        let level = "ADVANCED"

        await MainActor.run {
            signedInName = name
            signedInNationalId = civil.isEmpty ? typedID : civil
            signedInKycLevel = level
            phase = .success

            let identity = StoredIdentity(
                // Платформ нь eID-ийн `documentNumber`-ыг дээшээ гаргадаггүй;
                // гэрчилгээний сериал нь иргэн ЯМАР гэрчилгээгээр зөвшөөрснийг
                // заадаг цорын ганц бариул.
                documentNumber: person.certificateSerial ?? "",
                fullName: name,
                civilID: civil,
                nationalID: person.regNumber ?? typedID,
                certificateLevel: level,
                loginAt: ISO8601DateFormatter().string(from: Date())
            )
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
                appState.didLogin(identity: identity)
            }
        }
    }

    private static func failureMessage(_ state: String?) -> String {
        switch state {
        case "REFUSED":
            return "Хэрэглэгч татгалзсан байна."
        case "EXPIRED":
            return "Хугацаа дууслаа."
        default:
            return "Баталгаажуулалт амжилтгүй."
        }
    }

    private func startCountdown() {
        countdownTask?.cancel()
        countdownTask = Task {
            while !Task.isCancelled, countdown > 0, phase == .waiting || mode == .qr {
                try? await Task.sleep(for: .seconds(1))
                await MainActor.run { countdown = max(countdown - 1, 0) }
            }
        }
    }

    private func cancelWaiting() {
        pollTask?.cancel()
        countdownTask?.cancel()
        phase = .idle
        verificationCode = ""
        if mode == .qr { initQR() }
    }

    // MARK: - QR Code Generation (CoreImage)

    private func generateQRCode(from string: String) -> NSImage? {
        guard let data = string.data(using: .utf8) else { return nil }
        let filter = CIFilter.qrCodeGenerator()
        filter.setValue(data, forKey: "inputMessage")
        filter.setValue("M", forKey: "inputCorrectionLevel")
        guard let ciImage = filter.outputImage else { return nil }

        let scale: CGFloat = 10
        let scaled = ciImage.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
        let rep = NSCIImageRep(ciImage: scaled)
        let nsImage = NSImage(size: rep.size)
        nsImage.addRepresentation(rep)
        return nsImage
    }
}

// MARK: - Mode + Phase

private enum LoginTab {
    case nationalID, qr
}

private enum AuthPhase {
    case idle, loading, waiting, success, error
}
