import SwiftUI
import LocalAuthentication

/// Түгжээ (самбарын 03) — Keychain-д identity snapshot байхад апп хүйтнээр
/// эхлэх, эсвэл арын горимоос буцах үед.
///
/// Шинэ биометрийн механизм БИШ: тайлах нь `AppState.restoreSessionFromKeychain()`
/// (snapshot унших → `biometricGateKey`-ийн хаалга → `screen = .shell`). Тэр нь
/// амжилтад л `screen`-ийг онооно — `$screen`-ийн дараагийн ялгаруулалт бол
/// тайлагдсан (эсвэл гарсан) гэсэн үг.
struct MobileLockView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    @Environment(\.scenePhase) private var scenePhase
    /// Автомат асуулт нэг л удаа: цуцалсны дараах `active` дахин асуувал гогцоо болно.
    @State private var prompted = false
    let identity: StoredIdentity
    let unlocked: () -> Void

    private let biometry: LABiometryType = {
        let ctx = LAContext()
        _ = ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        return ctx.biometryType
    }()

    var body: some View {
        VStack(spacing: 0) {
            // The sign-in's brand panel: the 3D mark and the name.
            HStack(spacing: 10) {
                Image("Logo").resizable().interpolation(.high).frame(width: 32, height: 32)
                Text(AppConfig.brandName).font(.system(size: 18, weight: .semibold))
            }
            .accessibilityElement(children: .combine)
            .padding(.bottom, 40)
            Text(LineText.initials(identity.fullName))
                .font(.custom("Montserrat-Bold", size: 26))
                .frame(width: 76, height: 76)
                .background(Color.white.opacity(0.10), in: Circle())
                .overlay(Circle().strokeBorder(Color.white.opacity(0.4), lineWidth: 2))
                .accessibilityHidden(true)
            if !identity.fullName.isEmpty {
                Text(identity.fullName)
                    .font(.custom("Montserrat-Bold", size: 20))
                    .multilineTextAlignment(.center)
                    .padding(.top, 12)
            }
            let tail = LineText.tail(identity.civilID)
            if !tail.isEmpty {
                Text(loc.pick("Иргэний үнэмлэх", "Civil ID") + " " + tail)
                    .font(.system(size: 12, design: .monospaced))
                    .opacity(0.82)
                    .padding(.top, 4)
            }
            Image(systemName: symbol)
                .font(.system(size: 54, weight: .ultraLight))
                .frame(width: 104, height: 104)
                .background(Color.white.opacity(0.12), in: RoundedRectangle(cornerRadius: 30, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 30, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.22), lineWidth: 1))
                .padding(.top, 40)
            Text(loc.pick("\(biometryName)-аар түгжээ тайлах", "Unlock with \(biometryName)"))
                .font(.custom("Montserrat-Bold", size: 15))
                .padding(.top, 16)
            Text(loc.pick("Үргэлжлүүлэхийн тулд өөрийгөө баталгаажуулна уу",
                          "Confirm it is you to continue"))
                .font(Theme.TypeScale.caption)
                .opacity(0.78)
                .multilineTextAlignment(.center)
                .padding(.top, 5)
            Spacer(minLength: Theme.Space.xl)
            Button { appState.restoreSessionFromKeychain() } label: {
                HStack(spacing: 9) {
                    Image(systemName: symbol).font(.system(size: 16, weight: .semibold))
                    Text(loc.pick("Дахин оролдох", "Try again")).font(Theme.TypeScale.bodyBold)
                }
                .frame(maxWidth: .infinity, minHeight: 56)
                .foregroundStyle(Color(hex: "0A1030"))
                .background(Color.white, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .opacity(appState.unlocking ? 0.6 : 1)
            }
            .buttonStyle(.plain)
            .disabled(appState.unlocking)
            Button { appState.logout() } label: {
                Text(loc.pick("eID-аар дахин нэвтрэх", "Sign in again with eID"))
                    .font(Theme.TypeScale.calloutBold)
                    .foregroundStyle(Color.white.opacity(0.85))
                    .frame(maxWidth: .infinity)
                    .padding(.top, 12).padding(.bottom, 4)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            HStack(spacing: 5) {
                Image(systemName: "lock").font(.system(size: 10, weight: .semibold))
                Text(loc.pick("Танилт энэ төхөөрөмжийн Keychain-д хадгалагдсан",
                              "Your identity is kept in this device's Keychain"))
            }
            .font(Theme.TypeScale.caption2)
            .opacity(0.7)
            .padding(.top, 8)
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 22)
        .padding(.top, 26)
        .padding(.bottom, 12)
        .frame(maxWidth: 520)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: "0A1030").ignoresSafeArea())
        .preferredColorScheme(.dark)
        // Апп идэвхтэй болмогц нэг удаа асууна (арын горимд LAContext бүтэлгүйтдэг);
        // цуцалбал «Дахин оролдох».
        .onAppear { autoPrompt() }
        .onChange(of: scenePhase) { phase in
            // Back from the background with the lock still up: ask again on return.
            if phase == .background { prompted = false }
            autoPrompt()
        }
        .onReceive(appState.$screen.dropFirst()) { _ in unlocked() }
    }

    private func autoPrompt() {
        guard !prompted, scenePhase == .active else { return }
        prompted = true
        appState.restoreSessionFromKeychain()
    }

    private var symbol: String { biometry == .touchID ? "touchid" : "faceid" }
    private var biometryName: String {
        switch biometry {
        case .touchID: return "Touch ID"
        case .faceID: return "Face ID"
        default: return loc.pick("Нууц код", "Passcode")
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
