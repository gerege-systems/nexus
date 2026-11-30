import SwiftUI
import LocalAuthentication

/// Утаснаас нэвтрэх — «22 · Утас — нэвтрэх»: шөнийн тэнгэр, тойрог зам, лого;
/// доор нь нэвтрэх товчнууд.
///
/// Нэвтрэлт нь ширээнийхтэй НЭГ widget (`EIDLoginWidget.swift`, вэбийн
/// `eid-login.js`-ийн native хувилбар). Утсан дээр зөвшөөрөгч нь өөрөө тэр утас
/// тул QR-ийн оронд session-ийг e-ID Mongolia апп руу шууд шилжүүлнэ
/// (app-to-app); апп суугаагүй бол регистрийн дугаараар хүсэлт илгээнэ.
///
/// Түгжээ ч мөн энэ дэлгэц: Keychain-д нэвтэрсэн хүн байхад (`locked`) нэр нь,
/// «Face ID-аар нэвтрэх», e-ID, «Өөр бүртгэлээр нэвтрэх» гарна. Тайлах нь
/// `AppState.restoreSessionFromKeychain()` — тэр амжилтад л `screen`-ийг онооно,
/// тиймээс `$screen`-ийн дараагийн ялгаруулалт бол тайлагдсан (эсвэл гарсан).
struct MobileLoginView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    @Environment(\.scenePhase) private var scenePhase

    /// Нэвтэрсэн хүн (түгжээ); nil бол e-ID-аар нэвтрэх.
    var locked: StoredIdentity? = nil
    var unlocked: () -> Void = {}

    @State private var showSignIn = false
    @State private var showPasswordSignIn = false
    /// Автомат асуулт нэг л удаа: цуцалсны дараах `active` дахин асуувал гогцоо болно.
    @State private var prompted = false

    private let touchID = LAContext().biometryType == .touchID

    var body: some View {
        ZStack(alignment: .top) {
            Night.sky.ignoresSafeArea()
            GeometryReader { proxy in
                let w = proxy.size.width
                Canvas { ctx, size in Self.draw(&ctx, size) }
                    .frame(width: w, height: w * 560 / 390)
            }
            .ignoresSafeArea()
            VStack(spacing: 12) {
                header
                    .padding(.top, 4)
                hero
                    .padding(.top, 24)
                    .frame(maxHeight: .infinity)
                // The design's lower block: at least 300pt, its content at the bottom.
                VStack(spacing: 12) {
                    Spacer(minLength: 0)
                    Group { if let locked { returning(locked) } else { fresh } }
                        // Lift the sign-in off the bottom. A first sign-in's fine print is
                        // the screen's foot, apart from the button.
                        .padding(.bottom, locked == nil ? 120 : 24)
                    if locked == nil {
                        fineprint.padding(.bottom, 8)
                    }
                }
                .frame(minHeight: 300)
                .fixedSize(horizontal: false, vertical: true)
                // The text and buttons sit over the picture: the grid fades out behind them.
                .background(alignment: .top) {
                    VStack(spacing: 0) {
                        LinearGradient(colors: [Night.sky.opacity(0), Night.sky], startPoint: .top, endPoint: .bottom)
                            .frame(height: 60)
                        Night.sky
                    }
                        .padding(.horizontal, -24)
                        .padding(.top, -60)
                        .ignoresSafeArea(edges: .bottom)
                }
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 8)
            .frame(maxWidth: 520)
            .frame(maxWidth: .infinity)
        }
        .foregroundStyle(.white)
        .preferredColorScheme(.dark)
        .sheet(isPresented: $showPasswordSignIn) {
            PasswordLoginSheet(onSuccess: { name in
                showPasswordSignIn = false
                appState.didLogin(identity: StoredIdentity(fullName: name, civilID: "", nationalID: ""))
            }, onClose: { showPasswordSignIn = false })
        }
        .sheet(isPresented: $showSignIn) {
            EIDLoginSheet(onSuccess: signedIn, onClose: { showSignIn = false })
                .presentationDragIndicator(.visible)
        }
        // Апп идэвхтэй болмогц нэг удаа асууна (арын горимд LAContext бүтэлгүйтдэг);
        // цуцалбал «Face ID-аар нэвтрэх».
        .onAppear { autoPrompt() }
        .onChange(of: scenePhase) { phase in
            if phase == .background { prompted = false }
            autoPrompt()
        }
        .onReceive(appState.$screen.dropFirst()) { _ in if locked != nil { unlocked() } }
    }

    private func autoPrompt() {
        guard locked != nil, !prompted, scenePhase == .active else { return }
        prompted = true
        appState.restoreSessionFromKeychain()
    }

    // MARK: - Hero

    private var hero: some View {
        VStack(spacing: 14) {
            Image(AppConfig.logoImage)
                .resizable()
                .interpolation(.high)
                .frame(width: 84, height: 84)
                .shadow(color: Color(red: 80 / 255, green: 110 / 255, blue: 1).opacity(0.75), radius: 11)
                .accessibilityHidden(true)
            Text(AppConfig.brandName)
                .font(.system(size: 40, weight: .heavy))
                .kerning(-1.4)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            (Text(loc.pick(AppConfig.tagline.mn.0, AppConfig.tagline.en.0)).foregroundColor(Color(hex: "C7D0FF"))
             + Text(loc.pick(AppConfig.tagline.mn.1, AppConfig.tagline.en.1)).foregroundColor(Color(hex: "7F90E8")))
                .font(.system(size: 18, weight: .semibold))
                .lineSpacing(7)
                .multilineTextAlignment(.center)
        }
    }

    // MARK: - Someone already signed in

    private func returning(_ identity: StoredIdentity) -> some View {
        VStack(spacing: 12) {
            HStack(spacing: 12) {
                Text(LineText.initials(identity.fullName))
                    .font(.system(size: 14, weight: .bold))
                    .frame(width: 42, height: 42)
                    .background(Night.accent, in: Circle())
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(loc.pick("Тавтай морил", "Welcome back"))
                        .font(.system(size: 13))
                        .foregroundStyle(Color(hex: "9AA7E6"))
                    Text(identity.fullName)
                        .font(.system(size: 16, weight: .bold))
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "checkmark.shield")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(Color(hex: "4CD29A"))
                    .frame(width: 26, height: 26)
                    .background(Color(hex: "173A2F"), in: Circle())
                    .accessibilityLabel(loc.pick("e-ID баталгаажсан", "e-ID verified"))
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .background(Color(hex: "10173A").opacity(0.75), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Night.line.opacity(0.2), lineWidth: 1))
            .padding(.bottom, 4)

            Button { appState.restoreSessionFromKeychain() } label: {
                HStack(spacing: 10) {
                    Image(systemName: touchID ? "touchid" : "faceid").font(.system(size: 20, weight: .medium))
                    Text(touchID ? loc.pick("Touch ID-аар нэвтрэх", "Sign in with Touch ID")
                                 : loc.pick("Face ID-аар нэвтрэх", "Sign in with Face ID"))
                }
                .primary()
                .opacity(appState.unlocking ? 0.6 : 1)
            }
            .buttonStyle(.plain)
            .disabled(appState.unlocking)

            Button { showSignIn = true } label: { eIDLabel(height: 15).secondary() }
                .buttonStyle(.plain)

            Button { appState.logout() } label: {
                Text(loc.pick("Өөр бүртгэлээр нэвтрэх", "Sign in with another account"))
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(Color(hex: "9AA7E6"))
                    .frame(maxWidth: .infinity, minHeight: 36)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
    }

    // MARK: - First sign-in

    private var fresh: some View {
        VStack(spacing: 14) {
            Button { showSignIn = true } label: { eIDLabel(height: 17).primary() }
                .buttonStyle(.plain)
            Button { showPasswordSignIn = true } label: {
                Text(loc.pick("И-мэйлээр нэвтрэх", "Sign in with email"))
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.7))
            }
            .buttonStyle(.plain)
        }
    }

    private func eIDLabel(height: CGFloat) -> some View {
        HStack(spacing: 10) {
            Image("EIDWordmark")
                .renderingMode(.template)
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(height: height)
                .accessibilityLabel("e-ID")
            Rectangle().fill(.white.opacity(0.32)).frame(width: 1, height: height + 3)
            Text(loc.pick("Нэвтрэх", "Sign in"))
        }
    }

    private var fineprint: some View {
        let docs = "https://docs.nexus.gerege.net"
        let md = loc.pick("Анх удаа бол бүртгэл автоматаар үүснэ. Дараагийн удаа Face ID-аар нэвтэрнэ. [Нөхцөл](\(docs)) · [Нууцлал](\(docs))",
                          "A first sign-in creates your account; next time it is Face ID. [Terms](\(docs)) · [Privacy](\(docs))")
        return Text((try? AttributedString(markdown: md)) ?? AttributedString(md))
            .font(.system(size: 12))
            .lineSpacing(6)
            .foregroundStyle(Color(hex: "7F8BC4"))
            .tint(Night.line)
            .multilineTextAlignment(.center)
    }

    // MARK: - Header

    /// The screen's top row: the brand on the left, the language as a two-segment switch on the right.
    private var header: some View {
        HStack {
            Text("GEREGE ECO SYSTEM")
                .font(.system(size: 12.5))
                .kerning(0.75)
                .foregroundStyle(Color(hex: "7F8BC4"))
            Spacer()
            languageSwitch
        }
        .frame(minHeight: 36)
    }

    private var languageSwitch: some View {
        HStack(spacing: 2) {
            ForEach(AppLanguage.allCases) { lang in
                let on = loc.language == lang
                Button { loc.setLanguage(lang) } label: {
                    Text(lang == .mn ? "МН" : "EN")
                        .font(.system(size: 12, weight: .bold))
                        .kerning(0.5)
                        .foregroundStyle(on ? Color.white : Color(hex: "A9B3E0"))
                        .frame(width: 40, height: 28)
                        .background(on ? Night.accent : Color.clear, in: Capsule())
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(lang.displayName)
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(3)
        .background(Color.white.opacity(0.05), in: Capsule())
        .overlay(Capsule().strokeBorder(Night.line.opacity(0.22), lineWidth: 1))
    }

    /// Нэр нь платформын `identity`-гээс МОНГОЛООР ирнэ; sheet «Амжилттай
    /// нэвтэрлээ»-г харуулж байх хооронд ажлын муж руу шилжинэ.
    private func signedIn(_ person: AuthIdentity) {
        let identity = StoredIdentity(
            fullName: person.mongolianName ?? "",
            civilID: person.civilID ?? "",
            nationalID: person.regNumber ?? ""
        )
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
            showSignIn = false
            appState.didLogin(identity: identity)
        }
    }

    // MARK: - The sky

    /// The design's 390×560 artwork, scaled to the screen's width.
    private static func draw(_ ctx: inout GraphicsContext, _ size: CGSize) {
        let w: CGFloat = 390, h: CGFloat = 560
        let s = size.width / w
        ctx.scaleBy(x: s, y: s)
        let blue = Color(hex: "5F7BFF")

        for (x, y, r, o) in stars {
            ctx.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: .color(.white.opacity(o)))
        }

        var glow = ctx
        glow.scaleBy(x: w, y: h)
        glow.fill(Path(CGRect(x: 0, y: 0, width: 1, height: 1)), with: .radialGradient(
            Gradient(stops: [
                .init(color: Color(hex: "3A56FF").opacity(0.55), location: 0),
                .init(color: Color(hex: "2335B8").opacity(0.18), location: 0.45),
                .init(color: Night.sky.opacity(0), location: 1),
            ]),
            center: CGPoint(x: 0.5, y: 0.45), startRadius: 0, endRadius: 0.55))

        var floor = Path()
        for i in 0...20 {
            floor.move(to: CGPoint(x: 145 + 5 * CGFloat(i), y: 430))
            floor.addLine(to: CGPoint(x: -355 + 55 * CGFloat(i), y: 560))
        }
        for y: CGFloat in [430, 437, 446.8, 460.5, 479.7, 506.6, 544.3] {
            floor.move(to: CGPoint(x: 0, y: y))
            floor.addLine(to: CGPoint(x: w, y: y))
        }
        ctx.stroke(floor, with: .linearGradient(
            Gradient(colors: [blue.opacity(0), blue.opacity(0.45)]),
            startPoint: CGPoint(x: 0, y: 430), endPoint: CGPoint(x: 0, y: 560)), lineWidth: 1)
        var horizon = Path()
        horizon.move(to: CGPoint(x: 0, y: 430))
        horizon.addLine(to: CGPoint(x: w, y: 430))
        ctx.stroke(horizon, with: .color(Color(hex: "7D93FF").opacity(0.5)), lineWidth: 1)

        for (rx, ry, o) in [(105.0, 39.9, 0.55), (150.0, 57.0, 0.38), (200.0, 76.0, 0.24)] as [(CGFloat, CGFloat, Double)] {
            var orbit = ctx
            orbit.translateBy(x: 195, y: 250)
            orbit.rotate(by: .degrees(-14))
            orbit.stroke(Path(ellipseIn: CGRect(x: -rx, y: -ry, width: rx * 2, height: ry * 2)), with: .color(blue.opacity(o)), lineWidth: 1)
        }
        let node = Color(hex: "9FB0FF")
        for (x, y) in [(288.1, 247.4), (53.5, 265.2), (113.9, 338.1)] as [(CGFloat, CGFloat)] {
            ctx.fill(Path(ellipseIn: CGRect(x: x - 3, y: y - 3, width: 6, height: 6)), with: .color(node))
            ctx.stroke(Path(ellipseIn: CGRect(x: x - 8, y: y - 8, width: 16, height: 16)), with: .color(node.opacity(0.35)), lineWidth: 1)
        }
    }

    /// x, y, radius, opacity — the design's stars, in its 390×560 space.
    private static let stars: [(CGFloat, CGFloat, CGFloat, Double)] = [
        (92.8, 228.6, 1.0, 0.75), (184.9, 244.0, 0.6, 0.75), (183.0, 231.3, 0.8, 0.80), (183.4, 351.3, 1.2, 0.44), (335.8, 97.4, 0.8, 0.72), (204.0, 311.3, 0.6, 0.30),
        (373.4, 18.0, 0.6, 0.69), (105.1, 249.8, 1.2, 0.63), (359.2, 165.9, 1.2, 0.78), (52.3, 153.5, 0.6, 0.28), (84.6, 405.5, 1.2, 0.67), (333.5, 176.9, 1.2, 0.54),
        (208.3, 171.2, 0.8, 0.74), (266.0, 390.2, 1.0, 0.79), (261.8, 68.5, 1.0, 0.78), (352.8, 239.0, 0.8, 0.58), (385.3, 112.2, 0.6, 0.24), (333.0, 415.7, 0.6, 0.41),
        (26.0, 376.8, 0.6, 0.38), (299.8, 366.6, 0.6, 0.56), (297.0, 158.7, 1.0, 0.53), (359.5, 117.2, 0.8, 0.80), (120.8, 32.3, 0.6, 0.77), (378.9, 122.5, 1.0, 0.29),
        (16.5, 364.5, 1.0, 0.42), (53.9, 361.9, 1.2, 0.48), (202.8, 270.4, 0.6, 0.57), (366.8, 213.0, 1.2, 0.58), (279.1, 393.3, 1.2, 0.79), (203.2, 230.3, 0.6, 0.67),
        (385.1, 132.2, 1.2, 0.57), (246.6, 25.2, 1.0, 0.48), (264.9, 148.1, 1.0, 0.64), (8.7, 25.4, 0.6, 0.78), (97.9, 191.7, 1.0, 0.31), (72.2, 318.4, 1.0, 0.38),
        (147.1, 324.4, 0.6, 0.78), (266.7, 55.2, 0.8, 0.59), (105.1, 137.7, 1.2, 0.59), (37.8, 252.3, 1.0, 0.60), (87.5, 340.1, 0.8, 0.25), (289.4, 91.6, 1.2, 0.36),
        (306.9, 14.2, 0.8, 0.39), (326.1, 241.4, 1.0, 0.40), (322.9, 35.9, 1.0, 0.55), (164.3, 217.7, 1.0, 0.48), (247.3, 122.0, 1.2, 0.22), (161.2, 83.8, 1.2, 0.77),
        (343.2, 414.5, 1.2, 0.54), (384.4, 301.2, 0.6, 0.65), (326.3, 278.5, 1.0, 0.53), (347.0, 361.8, 1.0, 0.27), (95.4, 14.8, 0.8, 0.74), (350.9, 242.3, 0.6, 0.49),
        (47.1, 211.3, 0.8, 0.60), (204.7, 173.8, 0.6, 0.40), (98.5, 361.9, 1.2, 0.69), (23.9, 92.7, 0.6, 0.52), (318.6, 71.9, 1.0, 0.75), (314.4, 345.9, 0.6, 0.49),
    ]
}

/// The design's palette, kept to this screen.
private enum Night {
    static let sky = Color(hex: "070B22")
    static let accent = Color(hex: "2F4FE0")
    static let line = Color(hex: "9FB0FF")
}

private extension View {
    /// The design's main button: 56pt, 16pt corners, a blue glow.
    func primary() -> some View {
        font(.system(size: 16, weight: .bold))
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 56)
            .background(Night.accent, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .shadow(color: Night.accent.opacity(0.45), radius: 15, y: 10)
            .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    /// The outlined one beneath it: 52pt.
    func secondary() -> some View {
        font(.system(size: 15, weight: .semibold))
            .foregroundStyle(Color(hex: "DFE4FF"))
            .frame(maxWidth: .infinity, minHeight: 52)
            .background(Color.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Night.line.opacity(0.28), lineWidth: 1))
            .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

extension StoredIdentity {
    /// Keychain дэх snapshot — түгжээ ба сүлжээгүй дэлгэц уншина.
    static var saved: StoredIdentity? {
        guard let data = try? KeychainManager.shared.load(.identity) else { return nil }
        return try? JSONDecoder().decode(StoredIdentity.self, from: data)
    }
}
