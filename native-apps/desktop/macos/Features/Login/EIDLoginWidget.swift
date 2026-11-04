import SwiftUI
import CoreImage.CIFilterBuiltins
#if os(iOS)
import UIKit
#endif

/// e-ID Mongolia's sign-in widget, native: the web's `frontend/public/eid-login.js`
/// drawn in SwiftUI — the same button, the same dialog (QR with its code and a
/// draining timer, the steps, a registration number instead, «Dev нэвтрэх» on
/// the mock rail), on the same `/api/v1/auth/eid/*` routes. Keep the two alike:
/// a change to the widget's look or flow belongs in both.
///
/// Shared with iOS (`mobile/ios/project.yml`). As on the web, only a PHONE holds
/// the eID app: there the QR gives way to «e-ID Mongolia апп-аар нээх» and the
/// session is handed to the app at once; an iPad gets the QR like a desktop.

// MARK: - Palette (the widget's --w-* variables, light and dark)

private extension Color {
    static let wA = Color(hex: "1557C0")
    static let wA2 = Color(hex: "4F93FF")
    static let wFg = Color.dynamic(light: "0F2A3D", dark: "EEF2F8")
    static let wInk2 = Color.dynamic(light: "2B3B55", dark: "CDD6E6")
    static let wMu = Color.dynamic(light: "4A5872", dark: "A3AFC6")
    static let wSub = Color.dynamic(light: "7A85A0", dark: "7F8AA3")
    static let wS = Color.dynamic(light: "FFFFFF", dark: "0F1A2A")
    static let wS2 = Color.dynamic(light: "F4F7FC", dark: "0B1422")
    static let wB = Color.dynamic(light: "E6EBF4", dark: "1F2C42")
    static let wB3 = Color.dynamic(light: "DCE3F0", dark: "2A3A55")
    static let wTint = Color.dynamic(light: "E3EEFF", dark: "13284D")
    static let wCodeB = Color.dynamic(light: "D3E1FB", dark: "24406E")
    static let wDigitB = Color.dynamic(light: "CFDDF5", dark: "2A4677")
    static let wTrack = Color.dynamic(light: "E6ECF7", dark: "1F2C42")
    static let wRail = Color.dynamic(light: "DCE6F7", dark: "24344F")
    static let wOk = Color(hex: "0B7A53")
    static let wOkBg = Color.dynamic(light: "E5F6EE", dark: "0B3324")
    static let wWarn = Color(hex: "B4570A")
    static let wWarnBg = Color.dynamic(light: "FFF1E3", dark: "3A2108")
    static let wWarnFg = Color.dynamic(light: "8A3F05", dark: "F6B26B")
    static let wErr = Color.dynamic(light: "B42318", dark: "FDA29B")
    static let wErrBg = Color.dynamic(light: "FEF3F2", dark: "3B1210")
    static let wGradient = LinearGradient(colors: [.wA2, .wA], startPoint: .top, endPoint: .bottom)
}

// MARK: - The button: the wordmark, a rule, «Нэвтрэх», an arrow

struct EIDLoginButton: View {
    @ObservedObject private var loc = LocalizationService.shared
    var height: CGFloat = 56
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 12) {
                Image("EIDWordmark").renderingMode(.template).resizable().scaledToFit().frame(width: 42, height: 15)
                Rectangle().fill(.white.opacity(0.35)).frame(width: 1, height: 20)
                Text(loc.pick("Нэвтрэх", "Sign in")).font(.system(size: 16, weight: .heavy))
                Image(systemName: "arrow.right").font(.system(size: 14, weight: .bold))
            }
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: height)
            .background(Capsule().fill(Color.wGradient))
            .shadow(color: Color.wA.opacity(0.45), radius: 14, y: 10)
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
    }
}

// MARK: - «Байгууллага»

/// What the sign-in was for besides signing in. The widget's «Байгууллага» chip
/// (not on a phone: the organisation is registered where the QR is scanned)
/// asks the work area to open «register an organisation» once signed in —
/// the web's own dialog (/work?found=1), the same one the web widget's chip
/// leads to.
@MainActor
enum SignInIntent {
    static var foundOrganisation = false

    /// Where the work area starts: /work, or /work?found=1 once, after the chip.
    static func takeWorkPath() -> String {
        defer { foundOrganisation = false }
        return foundOrganisation ? "/work?found=1" : "/work"
    }
}

// MARK: - The dialog

struct EIDLoginSheet: View {
    /// A completed, verified sign-in; the sheet shows «Амжилттай нэвтэрлээ» meanwhile.
    let onSuccess: (AuthIdentity) -> Void
    let onClose: () -> Void

    @ObservedObject private var loc = LocalizationService.shared

    private enum Mode { case qr, id }
    private enum Stage {
        case starting
        case waiting(AuthStartResponse)
        case expiredQR(AuthStartResponse)
        case registration
        case failed(String)
        case done
    }

    @State private var mode: Mode = .qr
    @State private var stage: Stage = .starting
    @State private var qrImage: CGImage?
    @State private var deadline = Date()
    @State private var remaining: TimeInterval = 0
    @State private var total: TimeInterval = 1
    @State private var nationalID = ""
    @State private var devSent = false
    @State private var flow: Task<Void, Never>?
    /// Above the registration form: why it is there (no eID app on this phone).
    @State private var notice: String?
    @State private var organisation = false
    #if os(iOS)
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.horizontalSizeClass) private var sizeClass
    @State private var backgroundTask: UIBackgroundTaskIdentifier = .invalid
    private var phone: Bool { UIDevice.current.userInterfaceIdiom == .phone }
    private var compact: Bool { sizeClass == .compact }
    #else
    private let phone = false
    private let compact = false
    #endif

    /// Side by side, or one under the other on a narrow screen.
    private func row<Content: View>(spacing: CGFloat, top: Bool = false, @ViewBuilder _ content: () -> Content) -> some View {
        let layout = compact ? AnyLayout(VStackLayout(alignment: .leading, spacing: spacing))
                             : AnyLayout(HStackLayout(alignment: top ? .top : .center, spacing: spacing))
        return layout(content)
    }

    var body: some View {
        VStack(spacing: 0) {
            head
            Divider().overlay(Color.wB)
            #if os(iOS)
            ScrollView {
                content.padding(20).frame(maxWidth: .infinity, alignment: .leading)
            }
            #else
            content
                .padding(20)
                .frame(maxWidth: .infinity, alignment: .leading)
            #endif
            foot
        }
        #if os(macOS)
        .frame(width: 680)
        #else
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        #endif
        .background(Color.wS)
        .foregroundStyle(Color.wFg)
        .onAppear(perform: startQR)
        .onDisappear(perform: stop)
        #if os(iOS)
        // Back from the eID app (its callback link, or by hand): the poll may
        // have been cut while this app was away — take it up again.
        .onChange(of: scenePhase) { phase in
            if phase == .active, case .waiting(let session) = stage { wait(session) }
        }
        #endif
    }

    // MARK: Head — the wordmark, «Нэвтрэх» and the host, a status pill, close

    private var head: some View {
        HStack(spacing: 12) {
            Image("EIDWordmark").renderingMode(.template).resizable().scaledToFit()
                .frame(height: 16)
                .foregroundStyle(Color(hex: "0F2A3D"))
                .padding(.horizontal, 14).padding(.vertical, 12)
                .background(Capsule().fill(Color.dynamic(light: "E3EEFF", dark: "FFFFFF")))
            VStack(alignment: .leading, spacing: 2) {
                Text(loc.pick("Нэвтрэх", "Sign in")).font(.system(size: 18, weight: .heavy))
                Text(URL(string: AppConfig.baseURL)?.host ?? "")
                    .font(.system(size: 12, weight: .semibold, design: .monospaced))
                    .foregroundStyle(Color.wSub).lineLimit(1)
            }
            Spacer()
            if !phone { organisationChip }
            // Narrow (a phone): no pill, as the web hides it under 560px.
            if !compact { statePill }
            Button(action: onClose) {
                Image(systemName: "xmark").font(.system(size: 13, weight: .semibold))
                    .frame(width: 38, height: 38)
                    .background(Circle().fill(Color.wS))
                    .overlay(Circle().strokeBorder(Color.wB))
                    .contentShape(Circle())
            }
            .buttonStyle(.plain)
            .keyboardShortcut(.cancelAction)
            .accessibilityLabel(loc.pick("Хаах", "Close"))
        }
        .padding(.leading, 20).padding(.trailing, 18).padding(.vertical, 16)
        .background(LinearGradient(colors: [Color.dynamic(light: "F5F9FF", dark: "132036"), .wS],
                                   startPoint: .top, endPoint: .bottom))
    }

    /// «Байгууллага»: pressed, the work area opens «register an organisation»
    /// after the sign-in (SignInIntent).
    // «Хувь хүн | Байгууллага»: on the second, the sign-in ends by choosing an
    // organisation the person represents and registering it (the web widget's switch).
    private var organisationChip: some View {
        HStack(spacing: 2) {
            segment(false, loc.pick("Хувь хүн", "Personal"), "person")
            segment(true, loc.pick("Байгууллага", "Organisation"), "building.2")
        }
        .padding(3)
        .background(Capsule().fill(Color.wS2))
        .overlay(Capsule().strokeBorder(Color.wB))
        .help(loc.pick("Нэвтэрсний дараа төлөөлдөг байгууллагаа сонгож бүртгэнэ",
                       "After signing in, choose an organisation you represent and register it"))
        .onAppear { SignInIntent.foundOrganisation = false }
    }

    private func segment(_ value: Bool, _ title: String, _ symbol: String) -> some View {
        let on = organisation == value
        return Button {
            organisation = value
            SignInIntent.foundOrganisation = value
        } label: {
            Label(title, systemImage: symbol)
                .font(.system(size: 12.5, weight: .bold))
                .padding(.horizontal, 12).frame(height: 30)
                .foregroundStyle(on ? Color.wA : Color.wMu)
                .background(Capsule().fill(on ? Color.wS : .clear).shadow(color: .black.opacity(on ? 0.12 : 0), radius: 2, y: 1))
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }

    @ViewBuilder
    private var statePill: some View {
        let pill: (String, Color, Color)? = switch stage {
        case .starting, .waiting: (loc.pick("Хүлээж байна", "Waiting"), .wTint, .wA)
        case .expiredQR, .failed: (loc.pick("Хугацаа дууссан", "Expired"), .wWarnBg, .wWarnFg)
        case .done: (loc.pick("Баталгаажсан", "Verified"), .wOkBg, .wOk)
        case .registration: nil
        }
        if let (text, bg, fg) = pill {
            HStack(spacing: 8) {
                Circle().fill(fg).frame(width: 8, height: 8)
                Text(text).font(.system(size: 12.5, weight: .heavy))
            }
            .foregroundStyle(fg)
            .padding(.horizontal, 12).padding(.vertical, 6)
            .background(Capsule().fill(bg))
        }
    }

    // MARK: Body

    @ViewBuilder
    private var content: some View {
        switch stage {
        case .starting:
            HStack(spacing: 8) {
                ProgressView().controlSize(.small)
                Text(loc.pick("Хүсэлт үүсгэж байна…", "Starting…"))
            }
            .foregroundStyle(Color.wMu)
            .frame(maxWidth: .infinity).padding(.vertical, 40)
        case .waiting(let session), .expiredQR(let session):
            waiting(session)
        case .registration:
            registration
        case .failed(let message):
            VStack(alignment: .leading, spacing: 16) {
                alert(message)
                primary(loc.pick("Дахин оролдох", "Try again"), icon: "arrow.clockwise",
                        action: mode == .qr ? startQR : showRegistration)
            }
        case .done:
            VStack(spacing: 8) {
                Image(systemName: "checkmark").font(.system(size: 30, weight: .bold))
                    .foregroundStyle(Color.wOk)
                    .frame(width: 72, height: 72)
                    .background(Circle().fill(Color.wOkBg))
                    .padding(10).background(Circle().fill(Color.wOkBg.opacity(0.5)))
                    .padding(.bottom, 4)
                Text(loc.pick("Амжилттай нэвтэрлээ", "Signed in")).font(.system(size: 18, weight: .heavy))
                Text(loc.pick("Түр хүлээнэ үү…", "One moment…")).font(.system(size: 13.5)).foregroundStyle(Color.wMu)
            }
            .frame(maxWidth: .infinity).padding(.top, 24).padding(.bottom, 12)
        }
    }

    @ViewBuilder
    private func waiting(_ session: AuthStartResponse) -> some View {
        if mode == .qr && phone {
            // The phone that holds the app: hand the session over (again).
            VStack(alignment: .leading, spacing: 14) {
                primary(loc.pick("e-ID Mongolia апп-аар нээх", "Open in the e-ID Mongolia app"), icon: "iphone") {
                    openApp(session)
                }
                .frame(maxWidth: .infinity)
                steps([loc.pick("e-ID Mongolia апп-аа нээгээд хүсэлтийг зөвшөөрнө үү.", "Open the e-ID Mongolia app and approve the request."),
                       loc.pick("Код ижил эсэхийг шалгана", "Check the code matches"),
                       loc.pick("PIN1 оруулж «Зөвшөөрөх» дарна", "Enter PIN1 and press «Approve»")])
                code(session.verificationCode ?? "")
                timer
            }
        } else {
            waitingGrid(session)
        }
    }

    private func waitingGrid(_ session: AuthStartResponse) -> some View {
        row(spacing: 20, top: true) {
            if mode == .qr {
                VStack(spacing: 12) {
                    qrFrame
                    timer
                }
                .frame(maxWidth: .infinity)
                .layoutPriority(2)
                VStack(alignment: .leading, spacing: 14) {
                    code(session.verificationCode ?? "")
                    steps([loc.pick("e-ID Mongolia апп-аар QR уншуулна", "Scan the QR with e-ID Mongolia"),
                           loc.pick("Код ижил эсэхийг шалгана", "Check the code matches"),
                           loc.pick("PIN1 оруулж «Зөвшөөрөх» дарна", "Enter PIN1 and press «Approve»")])
                }
                .frame(maxWidth: .infinity)
                .layoutPriority(3)
            } else {
                VStack(alignment: .leading, spacing: 14) {
                    Label {
                        Text(loc.pick("Апп руу хүсэлт илгээлээ", "Request sent to the app")).font(.system(size: 16, weight: .heavy))
                    } icon: {
                        Image(systemName: "iphone").foregroundStyle(Color.wA)
                            .frame(width: 40, height: 40)
                            .background(RoundedRectangle(cornerRadius: 12).fill(Color.wTint))
                    }
                    Text(loc.pick("e-ID Mongolia апп-аа нээж, кодыг шалгаад PIN1-ээ оруулна уу.",
                                  "Open the e-ID Mongolia app, check the code and enter your PIN1."))
                        .font(.system(size: 13.5)).foregroundStyle(Color.wMu).lineSpacing(3)
                    timer
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                code(session.verificationCode ?? "").frame(maxWidth: .infinity)
            }
        }
    }

    private var qrFrame: some View {
        ZStack {
            if let qrImage {
                Image(decorative: qrImage, scale: 1).interpolation(.none).resizable().scaledToFit()
                    .frame(width: 180, height: 180)
            }
            if case .expiredQR = stage {
                RoundedRectangle(cornerRadius: 22).fill(.white.opacity(0.94))
                VStack(spacing: 10) {
                    Text(loc.pick("Хүсэлтийн хугацаа дууссан", "The request expired"))
                        .font(.system(size: 14, weight: .bold)).foregroundStyle(Color(hex: "0F2A3D"))
                    Button(action: startQR) {
                        Label(loc.pick("Шинэ QR", "New QR"), systemImage: "arrow.clockwise")
                            .font(.system(size: 13.5, weight: .heavy)).foregroundStyle(.white)
                            .padding(.horizontal, 14).frame(minHeight: 38)
                            .background(Capsule().fill(Color.wGradient))
                    }
                    .buttonStyle(.plain)
                }
            } else if qrImage != nil {
                ScanLine()
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity)
        .background(RoundedRectangle(cornerRadius: 22).fill(.white))
        .overlay(RoundedRectangle(cornerRadius: 22).strokeBorder(Color.wB))
        .overlay(alignment: .topLeading) { Corner().stroke(Color.wA2, lineWidth: 3).frame(width: 22, height: 22).padding(8) }
        .overlay(alignment: .bottomTrailing) {
            Corner().stroke(Color.wA2, lineWidth: 3).frame(width: 22, height: 22).rotationEffect(.degrees(180)).padding(8)
        }
    }

    /// «Хүчинтэй 2:58» over a bar that drains, amber for the last half minute.
    private var timer: some View {
        let s = Int(remaining.rounded(.up)), low = s <= 30
        let expired: Bool = if case .expiredQR = stage { true } else { false }
        return VStack(spacing: 6) {
            HStack {
                Text(expired ? loc.pick("Хугацаа дууссан", "Expired") : loc.pick("Хүчинтэй", "Valid for"))
                Spacer()
                Text(String(format: "%d:%02d", s / 60, s % 60)).font(.system(size: 12.5, weight: .bold, design: .monospaced))
            }
            .font(.system(size: 12.5, weight: .bold)).foregroundStyle(Color.wMu)
            GeometryReader { g in
                Capsule().fill(Color.wTrack)
                    .overlay(alignment: .leading) {
                        Capsule().fill(low ? AnyShapeStyle(Color.wWarn) : AnyShapeStyle(LinearGradient(colors: [.wA2, .wA], startPoint: .leading, endPoint: .trailing)))
                            .frame(width: g.size.width * max(0, remaining / total))
                            .animation(.linear(duration: 1), value: remaining)
                    }
            }
            .frame(height: 6)
        }
    }

    /// The code as the app shows it, a box per digit.
    private func code(_ vc: String) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(loc.pick("Баталгаажуулах код", "Verification code").uppercased())
                    .font(.system(size: 11.5, weight: .heavy)).kerning(0.9)
                Spacer()
                Image(systemName: "checkmark.shield")
            }
            .foregroundStyle(Color.wA)
            HStack(spacing: 8) {
                ForEach(Array(vc.enumerated()), id: \.offset) { _, c in
                    Text(String(c)).font(.system(size: 28, weight: .bold, design: .monospaced))
                        .frame(maxWidth: 52, minHeight: 58)
                        .frame(maxWidth: .infinity)
                        .background(RoundedRectangle(cornerRadius: 14).fill(Color.wS))
                        .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.wDigitB))
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(loc.pick("Баталгаажуулах код", "Verification code")): \(vc)")
            (Text(loc.pick("Апп дээрх код ижил биш бол ", "If the code in the app is different, "))
             + Text(loc.pick("татгалзана", "refuse")).bold().foregroundColor(.wFg)
             + Text(loc.pick(" уу.", " it.")))
                .font(.system(size: 12.5)).foregroundStyle(Color.wMu)
        }
        .padding(16)
        .background(RoundedRectangle(cornerRadius: 20).fill(LinearGradient(
            colors: [Color.dynamic(light: "F2F7FF", dark: "12223D"), .wTint], startPoint: .topLeading, endPoint: .bottomTrailing)))
        .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(Color.wCodeB))
    }

    private func steps(_ list: [String]) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(list.enumerated()), id: \.offset) { i, s in
                HStack(spacing: 12) {
                    Text("\(i + 1)").font(.system(size: 12, weight: .bold, design: .monospaced)).foregroundStyle(Color.wA)
                        .frame(width: 26, height: 26).background(Circle().fill(Color.wTint))
                    Text(s).font(.system(size: 13.5, weight: .semibold)).foregroundStyle(Color.wInk2)
                }
            }
        }
    }

    private var registration: some View {
        VStack(alignment: .leading, spacing: 16) {
            if let notice { alert(notice) }
            VStack(alignment: .leading, spacing: 4) {
                Text(loc.pick("Регистрийн дугаараар нэвтрэх", "Sign in with a registration number")).font(.system(size: 18, weight: .bold))
                Text(loc.pick("Таны утсан дээрх e-ID Mongolia апп руу баталгаажуулах хүсэлт очно.",
                              "A confirmation request goes to the e-ID Mongolia app on your phone."))
                    .font(.system(size: 13.5)).foregroundStyle(Color.wMu)
            }
            VStack(alignment: .leading, spacing: 8) {
                Text(loc.pick("Регистрийн дугаар", "Registration number")).font(.system(size: 13, weight: .bold))
                HStack(spacing: 12) {
                    Image(systemName: "person.text.rectangle").foregroundStyle(Color.wFg)
                    TextField(loc.pick("АА12345678", "AA12345678"), text: $nationalID)
                        .textFieldStyle(.plain)
                        .font(.system(size: 16, weight: .medium, design: .monospaced))
                        .autocorrectionDisabled()
                        #if os(iOS)
                        .textInputAutocapitalization(.characters)
                        .submitLabel(.send)
                        #endif
                        .onSubmit(sendRegistration)
                }
                .padding(.horizontal, 16).frame(height: 52)
                .background(Capsule().fill(Color.wS))
                .overlay(Capsule().strokeBorder(Color.wB3))
            }
            row(spacing: 12) {
                primary(loc.pick("Апп руу хүсэлт илгээх", "Send to the app"), icon: nil, action: sendRegistration)
                    .disabled(nationalID.trimmingCharacters(in: .whitespaces).count < 8)
                Text(loc.pick("2 үсэг, 8 тоо", "2 letters, 8 digits")).font(.system(size: 12.5)).foregroundStyle(Color.wSub)
            }
        }
        .padding(.horizontal, 8).padding(.vertical, 4)
    }

    private func alert(_ message: String) -> some View {
        Text(message).font(.system(size: 13)).foregroundStyle(Color.wErr)
            .padding(.horizontal, 14).padding(.vertical, 12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 14).fill(Color.wErrBg))
    }

    private func primary(_ title: String, icon: String?, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                if let icon { Image(systemName: icon) }
                Text(title)
            }
            .font(.system(size: 15, weight: .heavy)).foregroundStyle(.white)
            .padding(.horizontal, 22).frame(minHeight: 50)
            .background(Capsule().fill(Color.wGradient))
            .shadow(color: Color.wA.opacity(0.4), radius: 12, y: 8)
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
    }

    // MARK: Foot — the other way in (and «Dev нэвтрэх»); the PIN line and the app

    private var foot: some View {
        row(spacing: 10) {
            switch stage {
            case .done:
                EmptyView()
            default:
                if mode == .qr {
                    otherButton(loc.pick("Регистрийн дугаараар", "Registration number"), icon: "person.text.rectangle", action: showRegistration)
                } else {
                    otherButton(loc.pick("QR кодоор нэвтрэх", "Sign in with a QR code"), icon: "qrcode", action: startQR)
                }
            }
            if case .waiting(let session) = stage, session.mock == true {
                Button(action: { approveMock(session) }) {
                    Label(loc.pick("Dev нэвтрэх", "Dev sign-in"), systemImage: "checkmark")
                        .font(.system(size: 12, weight: .bold)).foregroundStyle(Color.wA)
                        .padding(.horizontal, 12).padding(.vertical, 6)
                        .background(Capsule().fill(Color.dynamic(light: "F5F9FF", dark: "13284D")))
                        .overlay(Capsule().strokeBorder(Color(hex: "BCD3F7"), style: StrokeStyle(lineWidth: 1, dash: [3])))
                }
                .buttonStyle(.plain)
                .disabled(devSent)
            }
            if !compact { Spacer() }
            HStack(spacing: 6) {
                Image(systemName: "shield").foregroundStyle(Color.wOk)
                Text(loc.pick("PIN зөвхөн апп дотор", "PIN only in the app") + " ·")
                Link(loc.pick("Апп татах", "Get the app"), destination: URL(string: "https://eidmongolia.mn")!)
                    .fontWeight(.bold).foregroundStyle(Color.wA)
                    .help(loc.pick("Апп байхгүй юу?", "No app yet?"))
            }
            .font(.system(size: 12.5, weight: .semibold)).foregroundStyle(Color.wMu)
        }
        .padding(.horizontal, 20).padding(.vertical, 14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.wS2)
        .overlay(alignment: .top) { Divider().overlay(Color.wB) }
    }

    private func otherButton(_ title: String, icon: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: icon)
                .font(.system(size: 13.5, weight: .bold))
                .padding(.horizontal, 16).frame(minHeight: 42)
                .background(Capsule().fill(Color.wS))
                .overlay(Capsule().strokeBorder(Color.wB3))
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
    }

    // MARK: Flow — start, (redraw the QR,) count down, poll

    private func stop() {
        flow?.cancel()
        flow = nil
        endBackgroundTask()
    }

    private func startQR() {
        mode = .qr
        begin { try await APIClient.shared.request(.authStart(callbackURL: AppConfig.appToAppCallback)) }
    }

    private func showRegistration() {
        stop()
        mode = .id
        stage = .registration
    }

    private func sendRegistration() {
        let id = nationalID.trimmingCharacters(in: .whitespaces).uppercased()
        guard id.count >= 8 else { return }
        begin { try await APIClient.shared.request(.authStartByID(nationalID: id, callbackURL: AppConfig.appToAppCallback)) }
    }

    private func approveMock(_ session: AuthStartResponse) {
        devSent = true
        Task {
            do { try await APIClient.shared.send(.authMockApprove(sessionID: session.sessionID)) } catch { devSent = false }
        }
    }

    private func begin(_ request: @escaping () async throws -> AuthStartResponse) {
        stop()
        stage = .starting
        qrImage = nil
        devSent = false
        notice = nil
        flow = Task { @MainActor in
            do {
                let session = try await request()
                deadline = session.expiry ?? Date().addingTimeInterval(180)
                total = max(1, deadline.timeIntervalSinceNow)
                remaining = total
                qrImage = session.deviceLinkURL.flatMap(Self.qr)
                stage = .waiting(session)
                wait(session)
                // On the phone that holds the app, hand the session over straight away.
                if mode == .qr && phone { openApp(session) }
            } catch is CancellationError {
            } catch let e as URLError where e.code == .cancelled {
            } catch {
                guard !Task.isCancelled else { return }
                stage = .failed(error.localizedDescription)
            }
        }
    }

    /// Counts down, redraws a v3 QR, and polls — until one of them ends it.
    private func wait(_ session: AuthStartResponse) {
        flow?.cancel()
        beginBackgroundTask()
        let qr = mode == .qr, token = session.flowToken ?? "", deadline = deadline
        flow = Task { @MainActor in
            defer { endBackgroundTask() }
            do {
                let first: AuthPollResponse? = try await withThrowingTaskGroup(of: AuthPollResponse?.self) { group in
                    // The countdown: a QR that runs out is covered, with a new one a click away.
                    group.addTask { @MainActor in
                        while remaining > 0 {
                            try await Task.sleep(for: .seconds(1))
                            remaining = max(0, deadline.timeIntervalSinceNow)
                        }
                        return nil
                    }
                    // A v3 QR is valid for seconds: redrawn from the backend once a second.
                    if qr && !phone && session.qrRefresh == true {
                        group.addTask { @MainActor in
                            while true {
                                try await Task.sleep(for: .seconds(1))
                                if let f: AuthQRResponse = try? await APIClient.shared.request(.authQR(sessionID: session.sessionID, flowToken: token)),
                                   let img = Self.qr(f.deviceLinkURL) { qrImage = img }
                            }
                        }
                    }
                    group.addTask {
                        try await APIClient.shared.waitForPlatformAuth(sessionID: session.sessionID, flowToken: token)
                    }
                    defer { group.cancelAll() }
                    return try await group.next() ?? nil
                }
                finish(first, session: session, qr: qr)
            } catch is CancellationError {
            } catch let e as URLError where e.code == .cancelled {
            } catch {
                guard !Task.isCancelled else { return }
                stage = .failed(error.localizedDescription)
            }
        }
    }

    /// `poll` is nil when the countdown ran out first.
    private func finish(_ poll: AuthPollResponse?, session: AuthStartResponse, qr: Bool) {
        guard let poll, poll.state != "EXPIRED" else {
            if qr && !phone { stage = .expiredQR(session) } else { stage = .failed(loc.pick("Хүсэлтийн хугацаа дууслаа.", "The request expired.")) }
            return
        }
        guard poll.isComplete, let person = poll.identity, person.verifiedStatus != false else {
            stage = .failed(poll.state == "REFUSED"
                ? loc.pick("Хүсэлтийг татгалзлаа.", "The request was refused.")
                : loc.pick("Нэвтрэлт дуусгаж чадсангүй. Дахин оролдоно уу.", "Sign-in could not be completed. Please try again."))
            return
        }
        stage = .done
        onSuccess(person)
    }

    private static func qr(_ text: String) -> CGImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = "M"
        guard let image = filter.outputImage?.transformed(by: CGAffineTransform(scaleX: 10, y: 10)) else { return nil }
        return CIContext().createCGImage(image, from: image.extent)
    }

    // MARK: Phone — the app-to-app hand-over, and polling while away

    #if os(iOS)
    /// e-ID Mongolia's schemes (`LSApplicationQueriesSchemes` lists them):
    /// `eidmongolia` since the rebrand, `geregesmartid` before it.
    private static let appSchemes = ["eidmongolia", "geregesmartid"]

    /// The core's `device_link` first (the browser opens the same); universal
    /// links only, so no Safari when the app is missing — then the schemes.
    /// No app at all: the registration number, approved on another device.
    private func openApp(_ session: AuthStartResponse) {
        Task { @MainActor in
            if let link = session.deviceLink.flatMap(URL.init(string:)),
               await UIApplication.shared.open(link, options: [.universalLinksOnly: true]) { return }
            for scheme in Self.appSchemes {
                guard let url = URL(string: "\(scheme)://approve?sessionId=\(session.sessionID)"),
                      UIApplication.shared.canOpenURL(url) else { continue }
                await UIApplication.shared.open(url)
                return
            }
            showRegistration()
            notice = loc.pick(
                "e-ID Mongolia апп олдсонгүй. Регистрийн дугаараар хүсэлт илгээж, өөр төхөөрөмж дээрээ зөвшөөрнө үү.",
                "The e-ID Mongolia app was not found. Send a request by registration number and approve on another device.")
        }
    }

    /// Keeps the poll alive for the moments the eID app is in front.
    private func beginBackgroundTask() {
        endBackgroundTask()
        backgroundTask = UIApplication.shared.beginBackgroundTask(withName: "mn.gerege.nexus.eid_poll") {
            endBackgroundTask()
        }
    }

    private func endBackgroundTask() {
        guard backgroundTask != .invalid else { return }
        UIApplication.shared.endBackgroundTask(backgroundTask)
        backgroundTask = .invalid
    }
    #else
    private func openApp(_ session: AuthStartResponse) {}
    private func beginBackgroundTask() {}
    private func endBackgroundTask() {}
    #endif
}

// MARK: - Bits of the QR frame

/// The frame's corner bracket (top-left; rotated for bottom-right).
private struct Corner: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.minX, y: r.maxY))
        p.addLine(to: CGPoint(x: r.minX, y: r.minY + 6))
        p.addQuadCurve(to: CGPoint(x: r.minX + 6, y: r.minY), control: CGPoint(x: r.minX, y: r.minY))
        p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
        return p
    }
}

/// The light that sweeps the QR, still under «reduce motion».
private struct ScanLine: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var down = false

    var body: some View {
        GeometryReader { g in
            Capsule()
                .fill(LinearGradient(colors: [.clear, .wA2, .clear], startPoint: .leading, endPoint: .trailing))
                .frame(height: 2)
                .shadow(color: .wA2, radius: 6)
                .offset(y: down ? g.size.height - 2 : 0)
        }
        .allowsHitTesting(false)
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.easeInOut(duration: 1.3).repeatForever(autoreverses: true)) { down = true }
        }
    }
}
