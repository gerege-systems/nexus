import SwiftUI
import AppKit

/// Нэвтрэх дэлгэц — «21 · Desktop апп — нэвтрэх (шинэ загвар)»: цагаан нэвтрэлт
/// зүүн (56%), бараан брэнд самбар баруун (44%). Товч нь вэбийн e-ID widget-ийн
/// native хувилбарыг (`EIDLoginSheet`, `EIDLoginWidget.swift`) нээнэ. Амжилттай
/// бол `identity` нь Keychain-ийн snapshot болно.
struct LoginView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared

    @State private var showSignIn = false
    @State private var showPasswordSignIn = false

    var body: some View {
        GeometryReader { proxy in
            let wide = proxy.size.width >= 820
            HStack(spacing: 0) {
                formPanel
                    .frame(maxWidth: .infinity)
                if wide {
                    BrandPanel()
                        .frame(width: proxy.size.width * 0.44)
                }
            }
            .animation(.easeInOut(duration: 0.2), value: wide)
        }
        // The window's title bar is hidden: run both panels up to the top edge,
        // as ShellView does, so no white band sits above the brand panel.
        .ignoresSafeArea(.container, edges: .top)
        .frame(minWidth: 480, minHeight: 560)
        .sheet(isPresented: $showPasswordSignIn) {
            PasswordLoginSheet(onSuccess: { name in
                showPasswordSignIn = false
                appState.didLogin(identity: StoredIdentity(fullName: name, civilID: "", nationalID: ""))
            }, onClose: { showPasswordSignIn = false })
        }
        .sheet(isPresented: $showSignIn) {
            EIDLoginSheet(onSuccess: signedIn, onClose: { showSignIn = false })
        }
    }

    // MARK: - Form panel

    private var formPanel: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 10) {
                Image("Logo").resizable().interpolation(.high).frame(width: 30, height: 30)
                Text(AppConfig.brandName)
                    .font(.system(size: 17, weight: .bold))
                    .kerning(-0.17)
            }
            .padding(.top, 46)

            Spacer(minLength: 24)
            VStack(alignment: .leading, spacing: 28) {
                VStack(alignment: .leading, spacing: 14) {
                    Text(loc.pick("АЖЛЫН ТУСЛАХ", "WORK ASSISTANT"))
                        .font(.system(size: 13, weight: .bold))
                        .kerning(1.04)
                        .foregroundStyle(Login.accent)
                    Text(loc.pick("\(AppConfig.brandName)-д\nтавтай морил", "Welcome to\n\(AppConfig.brandName)"))
                        .font(.system(size: 42, weight: .heavy))
                        .kerning(-1.26)
                        .lineSpacing(0)
                    Text(loc.pick("Юу хэрэгтэйгээ хэлээрэй — Nexus төлөвлөж, гүйцэтгэж, үр дүнг нь хүргэнэ.",
                                  "Say what you need — Nexus plans it, does it and delivers the result."))
                        .font(.system(size: 17))
                        .lineSpacing(6)
                        .foregroundStyle(Login.text)
                }
                HStack(alignment: .top, spacing: 10) {
                    step(1, loc.pick("Та хэлнэ", "You say"),
                         loc.pick("Бичээд эсвэл дуугаар даалгавар өгнө", "Type or speak the task"))
                    step(2, loc.pick("Nexus хийнэ", "Nexus does it"),
                         loc.pick("Таны аппуудаар алхам алхмаар гүйцэтгэнэ", "Step by step, through your apps"))
                    step(3, loc.pick("Та батална", "You confirm"),
                         loc.pick("Чухал алхам бүрийг e-ID-аар зөвшөөрнө", "Approve every key step with your e-ID"))
                }
                // As tall as the tallest card, no taller.
                .fixedSize(horizontal: false, vertical: true)
                VStack(spacing: 14) {
                    signInButton
                    Button { showPasswordSignIn = true } label: {
                        Text(loc.pick("И-мэйлээр нэвтрэх", "Sign in with email"))
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(.secondary)
                    }
                    .buttonStyle(.plain)
                    fineprint
                }
            }
            .frame(maxWidth: 480, alignment: .leading)
            Spacer(minLength: 24)

            HStack(spacing: 18) {
                Menu {
                    ForEach(AppLanguage.allCases) { lang in
                        Button(lang.displayName) { loc.setLanguage(lang) }
                    }
                } label: {
                    Label(loc.language.displayName, systemImage: "globe").font(.system(size: 13))
                }
                .menuStyle(.borderlessButton)
                .fixedSize()
                Spacer()
                Text("Gerege Systems LLC © 2026").font(.system(size: 13))
            }
            .foregroundStyle(Login.muted)
        }
        .foregroundStyle(Login.ink)
        .padding(.horizontal, 64)
        .padding(.bottom, 28)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Color.white.ignoresSafeArea())
        .environment(\.colorScheme, .light)
    }

    private func step(_ n: Int, _ title: String, _ detail: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("\(n)")
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(.white)
                .frame(width: 24, height: 24)
                .background(Login.ink, in: Circle())
            Text(title).font(.system(size: 14, weight: .semibold))
            Text(detail)
                .font(.system(size: 12.5))
                .lineSpacing(3)
                .foregroundStyle(Login.muted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(14)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Color(hex: "FBFCFF"), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color(hex: "E6EAF4"), lineWidth: 1))
    }

    /// The phone's sign-in button: the e-ID wordmark, a rule, «Нэвтрэх».
    private var signInButton: some View {
        Button { showSignIn = true } label: {
            HStack(spacing: 10) {
                Image("EIDWordmark")
                    .renderingMode(.template)
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .frame(height: 17)
                    .accessibilityLabel("e-ID")
                Rectangle().fill(.white.opacity(0.35)).frame(width: 1, height: 20)
                Text(loc.pick("Нэвтрэх", "Sign in")).font(.system(size: 16, weight: .bold))
            }
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 56)
            .background(Login.accent, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .shadow(color: Login.accent.opacity(0.45), radius: 15, y: 10)
            .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
        .keyboardShortcut(.defaultAction)
    }

    private var fineprint: some View {
        let terms = loc.pick("Үйлчилгээний нөхцөл", "Terms of Service")
        let privacy = loc.pick("Нууцлалын бодлого", "Privacy Policy")
        let docs = "https://docs.nexus.gerege.net"
        let md = loc.pick("Анх удаа бол бүртгэл автоматаар үүснэ. Нэвтэрснээр [\(terms)](\(docs)), [\(privacy)](\(docs))-г зөвшөөрнө.",
                          "A first sign-in creates your account. Signing in accepts the [\(terms)](\(docs)) and [\(privacy)](\(docs)).")
        return Text((try? AttributedString(markdown: md)) ?? AttributedString(md))
            .font(.system(size: 12.5))
            .lineSpacing(6)
            .foregroundStyle(Color(hex: "6B7494"))
            .tint(Login.accent)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
    }

    // MARK: - Signed in

    /// Нэр нь платформын `identity`-гээс МОНГОЛООР ирнэ; sheet «Амжилттай
    /// нэвтэрлээ»-г харуулж байх хооронд ажлын муж руу шилжинэ.
    private func signedIn(_ person: AuthIdentity) {
        let identity = StoredIdentity(
            fullName: person.mongolianName ?? "",
            civilID: person.civilID ?? "",
            nationalID: person.regNumber ?? ""
        )
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
            showSignIn = false
            appState.didLogin(identity: identity)
        }
    }
}

/// The design's palette, kept to this screen.
private enum Login {
    static let ink = Color(hex: "0F1A4A")
    static let text = Color(hex: "3C4670")
    static let muted = Color(hex: "5A6488")
    static let accent = Color(hex: "2F4FE0")
    static let night = Color(hex: "070B22")
}

// MARK: - Brand panel — night sky, horizon grid, orbits, the mark

private struct BrandPanel: View {
    @ObservedObject private var loc = LocalizationService.shared

    var body: some View {
        ZStack {
            Canvas { ctx, size in Self.draw(&ctx, size) }
            VStack(spacing: 22) {
                Image("Logo")
                    .resizable()
                    .interpolation(.high)
                    .frame(width: 124, height: 124)
                    .shadow(color: Color(red: 80 / 255, green: 110 / 255, blue: 1).opacity(0.75), radius: 14)
                Text(AppConfig.brandName)
                    .font(.system(size: 56, weight: .heavy))
                    .kerning(-1.96)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                (Text(loc.pick("Ажлаа даатга.\n", "Hand over the work.\n")).foregroundColor(Color(hex: "C7D0FF"))
                 + Text(loc.pick("Шийдвэр таны гарт.", "The decisions stay yours.")).foregroundColor(Color(hex: "7F90E8")))
                    .font(.system(size: 22, weight: .semibold))
                    .lineSpacing(8)
                    .multilineTextAlignment(.center)
            }
            .padding(.bottom, 120)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            VStack {
                Spacer()
                Text("GEREGE ECO SYSTEM")
                    .font(.system(size: 13))
                    .kerning(0.78)
                    .foregroundStyle(Color(hex: "8F9BD6"))
                    .padding(.bottom, 28)
            }
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 0)
        .background(Login.night)
        .clipped()
    }

    /// The design's 634×900 artwork, scaled to fill (SVG `slice`).
    private static func draw(_ ctx: inout GraphicsContext, _ size: CGSize) {
        let w: CGFloat = 634, h: CGFloat = 900
        let s = max(size.width / w, size.height / h)
        ctx.translateBy(x: (size.width - w * s) / 2, y: (size.height - h * s) / 2)
        ctx.scaleBy(x: s, y: s)
        let full = CGRect(x: 0, y: 0, width: w, height: h)
        let blue = Color(hex: "5F7BFF")

        for (x, y, r, o) in stars {
            ctx.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: .color(.white.opacity(o)))
        }

        // The glow: an ellipse 45% of the width and height, centred at 50% / 42%.
        var glow = ctx
        glow.scaleBy(x: w, y: h)
        glow.fill(Path(CGRect(x: 0, y: 0, width: 1, height: 1)), with: .radialGradient(
            Gradient(stops: [
                .init(color: Color(hex: "3A56FF").opacity(0.55), location: 0),
                .init(color: Color(hex: "2335B8").opacity(0.18), location: 0.45),
                .init(color: Login.night.opacity(0), location: 1),
            ]),
            center: CGPoint(x: 0.5, y: 0.42), startRadius: 0, endRadius: 0.45))

        // The floor: lines run to the horizon at y 640, fading in towards the viewer.
        var floor = Path()
        for i in 0...28 {
            floor.move(to: CGPoint(x: 233 + 6 * CGFloat(i), y: 640))
            floor.addLine(to: CGPoint(x: -663 + 70 * CGFloat(i), y: 900))
        }
        for y: CGFloat in [640, 648.1, 659, 673.8, 693.7, 720.6, 757, 806, 872.2] {
            floor.move(to: CGPoint(x: 0, y: y))
            floor.addLine(to: CGPoint(x: w, y: y))
        }
        ctx.stroke(floor, with: .linearGradient(
            Gradient(colors: [blue.opacity(0), blue.opacity(0.45)]),
            startPoint: CGPoint(x: 0, y: 640), endPoint: CGPoint(x: 0, y: 900)), lineWidth: 1)
        var horizon = Path()
        horizon.move(to: CGPoint(x: 0, y: 640))
        horizon.addLine(to: CGPoint(x: w, y: 640))
        ctx.stroke(horizon, with: .color(Color(hex: "7D93FF").opacity(0.5)), lineWidth: 1)

        // Three orbits tilted -14°, a node on each.
        for (rx, ry, o) in [(150.0, 57.0, 0.55), (215.0, 81.7, 0.38), (290.0, 110.2, 0.24)] as [(CGFloat, CGFloat, Double)] {
            var orbit = ctx
            orbit.translateBy(x: 317, y: 380)
            orbit.rotate(by: .degrees(-14))
            orbit.stroke(Path(ellipseIn: CGRect(x: -rx, y: -ry, width: rx * 2, height: ry * 2)), with: .color(blue.opacity(o)), lineWidth: 1)
        }
        let node = Color(hex: "9FB0FF")
        for (x, y) in [(449.9, 376.2), (114.2, 401.8), (199.4, 507.7)] as [(CGFloat, CGFloat)] {
            ctx.fill(Path(ellipseIn: CGRect(x: x - 3.5, y: y - 3.5, width: 7, height: 7)), with: .color(node))
            ctx.stroke(Path(ellipseIn: CGRect(x: x - 9, y: y - 9, width: 18, height: 18)), with: .color(node.opacity(0.35)), lineWidth: 1)
        }

        ctx.fill(Path(full), with: .linearGradient(
            Gradient(stops: [.init(color: Login.night.opacity(0), location: 0.6), .init(color: Login.night.opacity(0.7), location: 1)]),
            startPoint: .zero, endPoint: CGPoint(x: 0, y: h)))
    }

    /// x, y, radius, opacity — the design's stars, in its 634×900 space.
    private static let stars: [(CGFloat, CGFloat, CGFloat, Double)] = [
        (150.9, 352.7, 1.0, 0.75), (300.5, 376.4, 0.6, 0.75), (297.5, 356.9, 0.8, 0.80), (298.1, 542.0, 1.3, 0.44), (545.9, 150.3, 0.8, 0.72), (331.7, 480.3, 0.6, 0.30),
        (607.1, 27.7, 0.6, 0.69), (170.8, 385.4, 1.3, 0.63), (584.0, 255.9, 1.3, 0.78), (85.1, 236.9, 0.6, 0.28), (137.6, 625.6, 1.3, 0.67), (542.2, 272.9, 1.3, 0.54),
        (338.6, 264.1, 0.8, 0.74), (432.4, 602.0, 1.0, 0.79), (425.6, 105.7, 1.0, 0.78), (573.6, 368.8, 0.8, 0.58), (626.4, 173.1, 0.6, 0.24), (541.4, 641.4, 0.6, 0.41),
        (42.2, 581.3, 0.6, 0.38), (487.4, 565.6, 0.6, 0.56), (482.9, 244.8, 1.0, 0.53), (584.5, 180.8, 0.8, 0.80), (196.3, 49.9, 0.6, 0.77), (615.9, 189.0, 1.0, 0.29),
        (26.9, 562.3, 1.0, 0.42), (87.7, 558.4, 1.3, 0.48), (329.7, 417.2, 0.6, 0.57), (596.4, 328.6, 1.3, 0.58), (453.7, 606.8, 1.3, 0.79), (330.4, 355.4, 0.6, 0.67),
        (626.0, 204.0, 1.3, 0.57), (400.8, 38.9, 1.0, 0.48), (430.7, 228.5, 1.0, 0.64), (14.1, 39.3, 0.6, 0.78), (159.2, 295.7, 1.0, 0.31), (117.4, 491.3, 1.0, 0.38),
        (239.1, 500.4, 0.6, 0.78), (433.5, 85.2, 0.8, 0.59), (170.8, 212.4, 1.3, 0.59), (61.5, 389.3, 1.0, 0.60), (142.3, 524.7, 0.8, 0.25), (470.5, 141.3, 1.3, 0.36),
        (499.0, 22.0, 0.8, 0.39), (530.2, 372.5, 1.0, 0.40), (524.9, 55.4, 1.0, 0.55), (267.1, 335.9, 1.0, 0.48), (402.1, 188.2, 1.3, 0.22), (262.0, 129.3, 1.3, 0.77),
        (557.9, 639.5, 1.3, 0.54), (625.0, 464.8, 0.6, 0.65), (530.5, 429.6, 1.0, 0.53), (564.1, 558.3, 1.0, 0.27), (155.0, 22.8, 0.8, 0.74), (570.4, 373.9, 0.6, 0.49),
        (76.6, 326.1, 0.8, 0.60), (332.8, 268.1, 0.6, 0.40), (160.1, 558.4, 1.3, 0.69), (38.9, 143.1, 0.6, 0.52), (517.9, 111.0, 1.0, 0.75), (511.0, 533.6, 0.6, 0.49),
        (361.9, 259.4, 1.0, 0.35), (391.9, 336.7, 0.6, 0.48), (492.3, 1.2, 0.6, 0.67), (29.3, 32.3, 1.3, 0.78), (541.7, 55.8, 1.3, 0.39), (199.4, 227.6, 1.3, 0.55),
        (228.8, 123.8, 1.0, 0.46), (80.9, 2.3, 1.3, 0.68), (359.3, 27.8, 1.3, 0.56), (496.2, 246.4, 0.6, 0.57), (273.6, 241.3, 1.3, 0.66), (199.7, 615.8, 1.3, 0.48),
        (155.4, 347.2, 0.6, 0.68), (142.3, 84.5, 0.6, 0.76), (237.3, 581.8, 1.0, 0.27), (437.8, 608.5, 1.3, 0.60), (465.2, 365.4, 0.6, 0.69), (454.3, 306.9, 0.8, 0.66),
        (28.1, 59.5, 0.6, 0.60), (238.2, 531.0, 1.0, 0.70), (76.9, 546.9, 1.3, 0.70), (603.8, 375.2, 0.6, 0.22), (486.5, 331.3, 0.8, 0.26), (474.8, 605.6, 0.6, 0.53),
        (551.2, 116.9, 0.6, 0.35), (114.0, 162.0, 1.3, 0.35), (380.1, 608.3, 1.3, 0.78), (238.0, 152.5, 1.3, 0.71), (613.1, 269.1, 1.3, 0.29), (254.3, 575.1, 0.8, 0.26),
    ]
}
