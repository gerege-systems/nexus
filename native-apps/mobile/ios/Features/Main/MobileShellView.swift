import SwiftUI

/// Бүрхүүлийн эзэмшдэг native дэлгэцүүд — бусад бүхэн ажлын муж.
enum ShellPane: String {
    case saved, settings
}

/// Нэвтэрсэн үеийн бүрхүүл — апп нь «Nexus» буюу вэбийн Work (`/work`), бүтэн дэлгэцээр.
///
/// Доод таб мөр, шугамын харагдац алга (2026-11-03): ажлын муж бүх зүйлийг
/// зурна. Webview нь модноос ХЭЗЭЭ Ч хасагдахгүй (§1a) — сүлжээгүй дэлгэц,
/// хадгалсан, тохиргоо, QR скан нь түүний ДЭЭР давхарлана; сүүлийн гурав нь
/// зөвхөн гүүрээр (`shell.openPane`) эсвэл серверийн route дүрмээр (`native:…`) нээгдэнэ.
struct MobileShellView: View {
    @ObservedObject private var loc = LocalizationService.shared
    @ObservedObject private var nav = WorkAreaNavigation.shared
    @Environment(\.scenePhase) private var scenePhase
    @State private var pane: ShellPane?
    @State private var scanning = false

    var body: some View {
        ZStack {
            ZStack {
                MobilePlatformPage()
                if nav.offline { MobileOfflineView().transition(.opacity) }
            }
            .background(Theme.surface1.ignoresSafeArea())
            if let pane {
                VStack(spacing: 0) {
                    HStack {
                        Spacer()
                        Button { self.pane = nil } label: {
                            Image(systemName: "xmark")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundStyle(Theme.fg2)
                                .frame(width: 44, height: 44)
                                .contentShape(Rectangle())
                        }
                        .accessibilityLabel(loc.pick("Хаах", "Close"))
                    }
                    .padding(.horizontal, Theme.Space.sm)
                    switch pane {
                    case .saved:
                        MobilePage(title: loc.pick("Хадгалсан", "Saved"), subtitle: nil) {
                            SavedSection()
                        }
                    case .settings:
                        MobileSettingsPage(openSaved: { self.pane = .saved })
                    }
                }
                .background(Theme.bg.ignoresSafeArea())
                .transition(.move(edge: .bottom))
            }
        }
        .animation(.easeInOut(duration: 0.2), value: pane)
        .animation(.easeInOut(duration: 0.2), value: nav.offline)
        // Скан нь бүтэн дэлгэцийн бараан давхарга (status bar цагаан).
        .fullScreenCover(isPresented: $scanning) {
            MobileScannerView { scanning = false }
                .preferredColorScheme(.dark)
        }
        // Түгжээ нь RootView-д, энэ cover-оос ДООР — арын горимд скан хаагдана.
        .onChange(of: scenePhase) { if $0 == .background { scanning = false } }
        // Холбоос (Universal Link, хадгалсан мөр, скан) ажлын мужийн хуудсыг нээнэ.
        .onChange(of: nav.linkRequests) { _ in pane = nil; scanning = false }
        // Серверийн route дүрэм эсвэл `shell.openPane`; `work` нь давхаргыг хаана, `scan` нь QR скан.
        .onChange(of: nav.nativeRequests) { _ in
            switch nav.nativeTab {
            case "work": pane = nil
            case "scan": pane = nil; scanning = true
            case let t?: if let p = ShellPane(rawValue: t) { pane = p }
            case nil: break
            }
        }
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
