import SwiftUI
import AppKit

/// Нэвтрэх дэлгэц — split layout (2026-11 «Work»: цагаан нэвтрэлт зүүн, бараан брэнд самбар баруун).
/// Нэвтрэлт нь вэбийн e-ID widget-ийн (`eid-login.js`) native хувилбар —
/// `EIDLoginButton` → `EIDLoginSheet` (`EIDLoginWidget.swift`). Амжилттай бол
/// `identity` нь Keychain-ийн snapshot болно.
struct LoginView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared

    @State private var showSignIn = false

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
        .sheet(isPresented: $showSignIn) {
            EIDLoginSheet(onSuccess: signedIn, onClose: { showSignIn = false })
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

            EIDLoginButton { showSignIn = true }
                .frame(maxWidth: 440)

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

    // MARK: - Footer

    private var footer: some View {
        Text("Gerege Systems LLC © 2026")
            .font(.eidLabel)
            .foregroundStyle(Color.eidMuted)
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
