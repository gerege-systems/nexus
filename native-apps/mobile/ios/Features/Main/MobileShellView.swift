import SwiftUI

/// Нэвтэрсэн үеийн бүрхүүл — хоёр таб: «Work» (вэбийн Work, `/work`) ба «Тохиргоо».
///
/// Ажлын муж бүх ажлыг зурна; бүрхүүл сүлжээгүй дэлгэцийг түүн ДЭЭР давхарлаж,
/// native тохиргоог хажуугийн табад барина. Таб солиход webview модноос
/// хасагдахгүй (§1a) — `TabView` хоёр табыг хоёуланг нь амьд байлгана.
struct MobileShellView: View {
    @ObservedObject private var nav = WorkAreaNavigation.shared
    @ObservedObject private var loc = LocalizationService.shared

    var body: some View {
        TabView {
            ZStack {
                MobilePlatformPage()
                if nav.offline { MobileOfflineView().transition(.opacity) }
            }
            .background(Theme.surface1.ignoresSafeArea())
            .animation(.easeInOut(duration: 0.2), value: nav.offline)
            .tabItem {
                // Nexus Messenger's first tab is its conversations (Info.plist `StartTitle`, `StartSymbol`).
                Label(Bundle.main.object(forInfoDictionaryKey: "StartTitle") as? String ?? "Work",
                      systemImage: Bundle.main.object(forInfoDictionaryKey: "StartSymbol") as? String ?? "square.grid.2x2")
            }

            MobileSettingsView()
                .tabItem { Label(loc.pick("Тохиргоо", "Settings"), systemImage: "gearshape") }
        }
        .tint(Color(hex: "2F4FE0"))
    }
}

/// Дэлгэц бүрийн нийтлэг хүрээ: гарчиг + гүйлгэх муж + ижил дэвсгэр.
///
/// Системийн `navigationTitle` БИШ, гарчгаа өөрөө зурдаг нь санаатай. UIKit-ийн
/// navigation bar нь SwiftUI-аас фонт, өнгө авдаггүй — `UINavigationBarAppearance`
/// гэсэн бүхэл давхаргыг апп даяар тааруулж байж л Montserrat орно. Android-ын
/// `EidScreen` нь гарчгаа ингэж зурдаг тул ийнхүү хоёр платформ ЯГ ижил болж,
/// нэг платформын хачирхалтай зан урсгалаас хасагдана.
struct MobilePage<Content: View>: View {
    let title: String
    let subtitle: String?
    @ViewBuilder var content: () -> Content

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Theme.Space.md) {
                Text(title)
                    .font(Theme.TypeScale.title)
                    .foregroundStyle(Theme.fg1)
                if let subtitle, !subtitle.isEmpty {
                    Text(subtitle)
                        .font(Theme.TypeScale.footnote)
                        .foregroundStyle(Theme.fg3)
                        .padding(.bottom, Theme.Space.xxs)
                }
                content()
            }
            .padding(.horizontal, Theme.Space.lg)
            .padding(.vertical, Theme.Space.lg)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(Theme.bg.ignoresSafeArea())
    }
}
