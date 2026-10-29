import SwiftUI

/// Бүрхүүлийн эзэмшдэг native дэлгэцүүд — бусад бүхэн ажлын муж.
enum ShellPane: String {
    case saved, settings
}

/// Нэвтэрсэн үеийн бүрхүүл — доод таб + ганц ажлын муж (mobile-spec).
///
/// Дөрвөн таб нь нэг webview-ийн шугамын дэлгэцийг (`/?v=`) солино; webview нь
/// модноос ХЭЗЭЭ Ч хасагдахгүй (§1a) — скан, сүлжээгүй дэлгэц, тохиргоо нь
/// түүний ДЭЭР давхарлана. Идэвхтэй таб нь webview-ийн хаягаас уншигдана.
struct MobileShellView: View {
    @ObservedObject private var loc = LocalizationService.shared
    @ObservedObject private var nav = WorkAreaNavigation.shared
    @Environment(\.colorScheme) private var scheme
    @Environment(\.scenePhase) private var scenePhase
    @State private var pane: ShellPane?
    @State private var scanning = false

    var body: some View {
        ZStack {
            VStack(spacing: 0) {
                ZStack {
                    MobilePlatformPage()
                    if nav.offline { MobileOfflineView().transition(.opacity) }
                }
                MobileTabBar(selected: nav.lineView, scanning: false, badge: nav.badge, select: select)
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
                        .accessibilityLabel(loc.pick("Хаах", "Close", "Закрыть", "关闭"))
                    }
                    .padding(.horizontal, Theme.Space.sm)
                    switch pane {
                    case .saved:
                        MobilePage(title: loc.pick("Хадгалсан", "Saved", "Сохранённые", "已保存"), subtitle: nil) {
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
        // Скан нь бүтэн дэлгэцийн бараан давхарга (status bar цагаан) — доод таб нь
        // самбар дээрх шиг доор нь хэвээр, гаднах горимоороо.
        .fullScreenCover(isPresented: $scanning) {
            VStack(spacing: 0) {
                MobileScannerView { scanning = false }
                MobileTabBar(selected: nil, scanning: true, badge: nav.badge) { tab in
                    scanning = false
                    if tab != .scan { select(tab) }
                }
                .environment(\.colorScheme, scheme)
            }
            .background(Theme.surface1.environment(\.colorScheme, scheme).ignoresSafeArea())
            .preferredColorScheme(.dark)
        }
        // Түгжээ нь RootView-д, энэ cover-оос ДООР — арын горимд скан хаагдана.
        .onChange(of: scenePhase) { if $0 == .background { scanning = false } }
        // Холбоос (Universal Link, хадгалсан мөр, скан) ажлын мужийн хуудсыг нээнэ.
        .onChange(of: nav.linkRequests) { _ in pane = nil; scanning = false }
        // Серверийн route дүрэм эсвэл `shell.openPane`; `work` нь давхаргыг хаана.
        .onChange(of: nav.nativeRequests) { _ in
            if nav.nativeTab == "work" { pane = nil }
            else if let t = nav.nativeTab, let p = ShellPane(rawValue: t) { pane = p }
        }
    }

    private func select(_ tab: MobileTab) {
        pane = nil
        if let v = tab.lineView { nav.show(view: v) } else { scanning = true }
    }
}

/// Доод табын таван зүйл; `lineView` нь шугамын дэлгэцийн `?v=` утга.
enum MobileTab: CaseIterable {
    case home, documents, scan, wallet, apps

    var lineView: String? {
        switch self {
        case .home: return "home"
        case .documents: return "documents"
        case .scan: return nil
        case .wallet: return "wallet"
        case .apps: return "apps"
        }
    }
}

/// Самбарын `.tb` — 64pt + safe area, төвд өргөгдсөн «Скан».
struct MobileTabBar: View {
    @ObservedObject private var loc = LocalizationService.shared
    let selected: String?
    let scanning: Bool
    let badge: Int
    let select: (MobileTab) -> Void

    var body: some View {
        HStack(spacing: 0) {
            ForEach(MobileTab.allCases, id: \.self) { tab in
                Button { select(tab) } label: { item(tab).frame(maxWidth: .infinity) }
                    .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 6)
        .frame(height: 64)
        .background(Theme.surface1.ignoresSafeArea(edges: .bottom))
        .overlay(alignment: .top) { Rectangle().fill(Theme.surface3).frame(height: 1) }
    }

    @ViewBuilder private func item(_ tab: MobileTab) -> some View {
        if tab == .scan {
            VStack(spacing: 3) {
                Image(systemName: "qrcode")
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(width: 52, height: 52)
                    .background(LinearGradient(colors: [Theme.Brand.primary.opacity(0.85), Theme.Brand.primary],
                                               startPoint: .top, endPoint: .bottom),
                                in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                    .shadow(color: Theme.Brand.primary.opacity(0.35), radius: 9, y: 8)
                    .padding(4)
                    .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
                    .padding(-4)
                Text(title(tab)).font(Theme.TypeScale.caption2Bold)
                    .foregroundStyle(scanning ? Theme.Brand.primary : Theme.fg3)
            }
            .offset(y: -11)
            .accessibilityElement(children: .combine)
        } else {
            let on = selected == tab.lineView
            VStack(spacing: 3) {
                Image(systemName: symbol(tab))
                    .font(.system(size: 20, weight: .regular))
                    .frame(height: 23)
                    .overlay(alignment: .topLeading) {
                        if tab == .documents && badge > 0 {
                            Text(badge > 99 ? "99+" : "\(badge)")
                                .font(.system(size: 10, weight: .heavy))
                                .foregroundStyle(.white)
                                .padding(.horizontal, 4)
                                .frame(minWidth: 16, minHeight: 16)
                                .background(Theme.debit, in: Capsule())
                                .overlay(Capsule().strokeBorder(Theme.surface1, lineWidth: 2).padding(-2))
                                .offset(x: 18, y: -4)
                        }
                    }
                Text(title(tab)).font(Theme.TypeScale.caption2Bold)
            }
            .foregroundStyle(on ? Theme.Brand.primary : Theme.fg4)
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(on ? .isSelected : [])
            .accessibilityValue(tab == .documents && badge > 0 ? "\(badge)" : "")
        }
    }

    private func symbol(_ tab: MobileTab) -> String {
        switch tab {
        case .home: return "house"
        case .documents: return "doc.text"
        case .scan: return "qrcode"
        case .wallet: return "wallet.pass"
        case .apps: return "square.grid.2x2"
        }
    }

    private func title(_ tab: MobileTab) -> String {
        switch tab {
        case .home: return loc.pick("Нүүр", "Home", "Главная", "首页")
        case .documents: return loc.pick("Баримт", "Documents", "Документы", "文件")
        case .scan: return loc.pick("Скан", "Scan", "Скан", "扫描")
        case .wallet: return loc.pick("Хэтэвч", "Wallet", "Кошелёк", "钱包")
        case .apps: return loc.pick("Апп", "Apps", "Приложения", "应用")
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
