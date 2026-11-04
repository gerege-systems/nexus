import SwiftUI
import LocalAuthentication

/// Утаснаас нэвтрэх — ширээний `LoginView`-ийн гар дээрх хувилбар.
///
/// Нэвтрэлт нь ширээнийхтэй НЭГ widget (`EIDLoginWidget.swift`, вэбийн
/// `eid-login.js`-ийн native хувилбар). Утсан дээр зөвшөөрөгч нь өөрөө тэр утас
/// тул QR-ийн оронд session-ийг e-ID Mongolia апп руу шууд шилжүүлнэ
/// (app-to-app); апп суугаагүй бол регистрийн дугаараар хүсэлт илгээнэ.
/// iPad нь хоёр дахь дэлгэц — ширээ шиг QR авна.
///
/// Түгжээ ч мөн энэ дэлгэц: Keychain-д нэвтэрсэн хүн байхад (`locked`) товчны
/// оронд ганц Face ID дүрс гарна. Тайлах нь `AppState.restoreSessionFromKeychain()`
/// — тэр амжилтад л `screen`-ийг онооно, тиймээс `$screen`-ийн дараагийн
/// ялгаруулалт бол тайлагдсан (эсвэл гарсан) гэсэн үг.
struct MobileLoginView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    @Environment(\.scenePhase) private var scenePhase

    /// Нэвтэрсэн хүн (түгжээ); nil бол e-ID-аар нэвтрэх.
    var locked: StoredIdentity? = nil
    var unlocked: () -> Void = {}

    @State private var showSignIn = false
    /// Автомат асуулт нэг л удаа: цуцалсны дараах `active` дахин асуувал гогцоо болно.
    @State private var prompted = false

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
            }
        }
        .sheet(isPresented: $showSignIn) {
            EIDLoginSheet(onSuccess: signedIn, onClose: { showSignIn = false })
                .presentationDragIndicator(.visible)
        }
        // Апп идэвхтэй болмогц нэг удаа асууна (арын горимд LAContext бүтэлгүйтдэг);
        // цуцалбал дүрсийг дарна.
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

    /// The one control when someone is already signed in: Face ID (or Touch ID).
    private var unlockButton: some View {
        let touch = LAContext().biometryType == .touchID
        return Button { appState.restoreSessionFromKeychain() } label: {
            Image(systemName: touch ? "touchid" : "faceid")
                .font(.system(size: 34, weight: .light))
                .foregroundStyle(Theme.Brand.primary)
                .frame(width: 72, height: 72)
                .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1))
                .opacity(appState.unlocking ? 0.5 : 1)
        }
        .buttonStyle(.plain)
        .disabled(appState.unlocking)
        .frame(maxWidth: .infinity)
        .accessibilityLabel(touch ? "Touch ID" : "Face ID")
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
            Group {
                if locked != nil { unlockButton } else { EIDLoginButton { showSignIn = true } }
            }
            .padding(.top, 22)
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
}

extension StoredIdentity {
    /// Keychain дэх snapshot — түгжээ ба сүлжээгүй дэлгэц уншина.
    static var saved: StoredIdentity? {
        guard let data = try? KeychainManager.shared.load(.identity) else { return nil }
        return try? JSONDecoder().decode(StoredIdentity.self, from: data)
    }
}
