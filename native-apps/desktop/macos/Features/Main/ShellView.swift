import SwiftUI

/// Нэвтэрсэн үеийн бүрхүүл — `docs/SHELL_CONTRACT.md` §1.
///
/// «Nexus Work» нь вэб дээр бүтэн (`/work`, `frontends/classic/src/shell/work-shell.tsx`) бөгөөд
/// цонхыг дүүргэнэ. Хулгана цонхны дээд ирмэгт хүрэхэд тунгалаг native таб мөр
/// буугаад «Work» ба «Тохиргоо»-г өгнө; Тохиргоо нь зүүн цэстэй native дэлгэц,
/// мөн цонхыг дүүргэх ба мөр түүн дээр ч яг ижил буугаад нуугдана.
/// Webview Тохиргооны ард амьд үлдэнэ (§1a) — хуудас, маягт хэвээр.
struct ShellView: View {
    @ObservedObject private var tabs = ShellTabs.shared
    @State private var barShown = false
    @State private var hideTask: Task<Void, Never>?

    private var onSettings: Bool { tabs.tab == .settings }

    var body: some View {
        ZStack(alignment: .top) {
            PlatformView()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color.eidSurface)
                .opacity(onSettings ? 0 : 1)
                .allowsHitTesting(!onSettings)
                .accessibilityHidden(onSettings)
                // The window's handle while the bar is away: a 38px strip along the top,
                // from past the traffic lights and the web's sidebar button (140px) to the edge.
                .overlay(alignment: .top) {
                    WindowDragArea().frame(height: 38).padding(.leading, 140)
                }

            if onSettings {
                // The whole window, as Work: the bar comes down over it the same way.
                SettingsScreen()
                    .transition(.opacity)
            }

            // The top edge: touching it brings the bar down.
            Color.clear
                .frame(height: 5)
                .contentShape(Rectangle())
                .onHover { if $0 { show() } }

            if barShown {
                ShellTopBar(tab: $tabs.tab)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .onHover { inside in inside ? show() : scheduleHide() }
            }
        }
        .animation(.easeOut(duration: 0.18), value: barShown)
        .animation(.easeInOut(duration: 0.2), value: tabs.tab)
        .ignoresSafeArea(.container, edges: .top)
        .onChange(of: tabs.tab) { _, _ in scheduleHide() }
        // SEC-3: re-check integrity after login (scattered guard — a single
        // patched launch check should not be enough to defeat protection).
        .onAppear { SecurityGuard.enforce() }
    }

    private func show() {
        hideTask?.cancel()
        barShown = true
    }

    /// Off the bar: it goes back up after a moment, unless the pointer returns.
    private func scheduleHide() {
        hideTask?.cancel()
        hideTask = Task {
            try? await Task.sleep(nanoseconds: 600_000_000)
            if !Task.isCancelled { barShown = false }
        }
    }
}

/// Which of the shell's two tabs is showing. Shared so ⌘, and the menu bar can open Settings.
@MainActor
final class ShellTabs: ObservableObject {
    enum Tab: Hashable { case work, settings }
    static let shared = ShellTabs()
    @Published var tab: Tab = .work
}

/// The translucent bar that comes down from the top edge: Work and Settings, as ribbon tiles.
private struct ShellTopBar: View {
    static let height: CGFloat = 92
    @Binding var tab: ShellTabs.Tab
    @ObservedObject private var loc = LocalizationService.shared

    var body: some View {
        ZStack {
            WindowDragArea()
            HStack(spacing: 10) {
                RibbonTile(title: "Work", symbol: "square.grid.2x2", selected: tab == .work) { tab = .work }
                RibbonTile(title: loc.pick("Тохиргоо", "Settings"), symbol: "gearshape", selected: tab == .settings) { tab = .settings }
            }
        }
        .frame(height: Self.height)
        .frame(maxWidth: .infinity)
        // See-through: the page behind shows, softened just enough to read the tiles.
        .background(.ultraThinMaterial.opacity(0.55))
        .overlay(alignment: .bottom) { Rectangle().fill(Color.primary.opacity(0.06)).frame(height: 1) }
    }
}

/// A ribbon tile: a framed icon over its name. Lights up under the pointer,
/// gives a little under the press, and springs back.
private struct RibbonTile: View {
    let title: String
    let symbol: String
    let selected: Bool
    let action: () -> Void
    @State private var hovering = false

    private let accent = Color(hex: "2F4FE0")

    var body: some View {
        Button(action: action) {
            VStack(spacing: 6) {
                Image(systemName: symbol)
                    .font(.system(size: 20, weight: .medium))
                    .frame(width: 44, height: 36)
                    .foregroundStyle(selected ? .white : accent)
                    .background(selected ? accent : accent.opacity(hovering ? 0.10 : 0.05),
                                in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(selected ? accent : accent.opacity(hovering ? 0.45 : 0.25), lineWidth: 1))
                Text(title)
                    .font(.system(size: 12, weight: selected ? .semibold : .medium))
                    .foregroundStyle(selected ? accent : Color.primary.opacity(0.8))
            }
            .frame(width: 92, height: 72)
            .background(hovering && !selected ? Color.primary.opacity(0.04) : .clear,
                        in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .contentShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(Press())
        .onHover { hovering = $0 }
        .animation(.easeOut(duration: 0.15), value: hovering)
        .animation(.easeOut(duration: 0.15), value: selected)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    /// Gives a little under the press and springs back.
    private struct Press: ButtonStyle {
        func makeBody(configuration: Configuration) -> some View {
            configuration.label
                .scaleEffect(configuration.isPressed ? 0.93 : 1)
                .opacity(configuration.isPressed ? 0.85 : 1)
                .animation(.spring(response: 0.25, dampingFraction: 0.6), value: configuration.isPressed)
        }
    }
}

/// Drags the window by its strip, and zooms it on a double click, as a title bar would.
private struct WindowDragArea: NSViewRepresentable {
    final class Strip: NSView {
        override var mouseDownCanMoveWindow: Bool { true }
        override func mouseDown(with event: NSEvent) {
            if event.clickCount == 2 { window?.performZoom(nil) } else { window?.performDrag(with: event) }
        }
    }
    func makeNSView(context: Context) -> NSView { Strip() }
    func updateNSView(_ nsView: NSView, context: Context) {}
}
