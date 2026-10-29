import SwiftUI

/// Нэвтэрсний дараах эхний дэлгэц — native самбар.
///
/// Агуулга нь зөвхөн Keychain-ийн identity snapshot (`AppState`): сүлжээ
/// шаардахгүй, шинэ endpoint нэмээгүй. Платформын өгөгдөл ажлын мужид үлдэнэ.
struct DashboardPage: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared
    let openPlatform: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.lg) {
                hero
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 220), spacing: Space.lg)], spacing: Space.lg) {
                    field(loc.t("Login_Result_NationalId"), appState.nationalID, icon: "person.text.rectangle")
                    field(loc.pick("Иргэний бүртгэлийн дугаар", "Civil ID", "Гражданский номер", "公民编号"),
                          appState.civilID, icon: "number")
                    field(loc.t("Login_Result_KycLevel"), appState.kycLevel, icon: "checkmark.seal")
                }
                platformCard
            }
            .padding(.horizontal, Space.pageHoriz)
            .padding(.top, Space.pageTop)
            .padding(.bottom, Space.pageBottom)
            .frame(maxWidth: 960, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .background(Color.eidSurface)
    }

    private var hero: some View {
        HStack(spacing: Space.lg) {
            Text(initials.isEmpty ? "?" : initials)
                .font(.system(size: 20, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 56, height: 56)
                .background(Color.white.opacity(0.22), in: Circle())
            VStack(alignment: .leading, spacing: 4) {
                Text(loc.t("Dashboard_Greeting"))
                    .font(.system(size: 13))
                    .foregroundStyle(.white.opacity(0.8))
                Text(appState.fullName.isEmpty ? loc.t("Common_User") : appState.fullName)
                    .font(.system(size: 22, weight: .bold))
                    .foregroundStyle(.white)
                    .lineLimit(2)
            }
            Spacer(minLength: 0)
        }
        .padding(Space.cardPadding)
        .background(LinearGradient(colors: [.brand500, .brand800], startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
    }

    private func field(_ label: String, _ value: String, icon: String) -> some View {
        AppCard(padding: Space.lg) {
            VStack(alignment: .leading, spacing: Space.sm) {
                Label(label, systemImage: icon)
                    .font(.system(size: 12))
                    .foregroundStyle(Color.textSecondary)
                Text(value.isEmpty ? "—" : value)
                    .font(.system(size: 16, weight: .semibold, design: .monospaced))
                    .foregroundStyle(Color.textPrimary)
                    .textSelection(.enabled)
            }
        }
    }

    private var platformCard: some View {
        AppCard {
            HStack(spacing: Space.lg) {
                Image(systemName: "globe")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(Color.eidAccent)
                    .frame(width: 44, height: 44)
                    .background(Color.eidAccentMuted, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                VStack(alignment: .leading, spacing: 4) {
                    Text(loc.t("Nav_Platform"))
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(Color.textPrimary)
                    Text(AppConfig.baseURL)
                        .font(.system(size: 11, design: .monospaced))
                        .foregroundStyle(Color.textSecondary)
                }
                Spacer(minLength: 0)
                Button(loc.pick("Нээх", "Open", "Открыть", "打开"), action: openPlatform)
                    .buttonStyle(.primary)
            }
        }
    }

    private var initials: String {
        appState.fullName.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
    }
}
