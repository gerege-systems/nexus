import SwiftUI

/// Нэвтэрсэн үеийн бүрхүүл — `docs/SHELL_CONTRACT.md` §1.
///
/// «Nexus Work» нь вэб дээр бүтэн (`/work`, `frontend/src/shell/work-shell.tsx`) бөгөөд
/// цонхыг дүүргэнэ. Хулгана цонхны дээд ирмэгт хүрэхэд тунгалаг native таб мөр
/// буугаад «Work» ба «Тохиргоо»-г өгнө; Тохиргоо нь зүүн цэстэй native дэлгэц.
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
                SettingsScreen()
                    .padding(.top, ShellTopBar.height)
                    .transition(.opacity)
            }

            // The top edge: touching it brings the bar down.
            Color.clear
                .frame(height: 5)
                .contentShape(Rectangle())
                .onHover { if $0 { show() } }

            if barShown || onSettings {
                ShellTopBar(tab: $tabs.tab)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .onHover { inside in inside ? show() : scheduleHide() }
            }
        }
        .animation(.easeOut(duration: 0.18), value: barShown)
        .animation(.easeInOut(duration: 0.2), value: tabs.tab)
        .ignoresSafeArea(.container, edges: .top)
        .onChange(of: tabs.tab) { _, tab in if tab == .work { scheduleHide() } }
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

/// The translucent bar that comes down from the top edge: Work and Settings.
private struct ShellTopBar: View {
    static let height: CGFloat = 46
    @Binding var tab: ShellTabs.Tab
    @ObservedObject private var loc = LocalizationService.shared

    var body: some View {
        ZStack {
            WindowDragArea()
            HStack(spacing: 6) {
                item(.work, "Work", "square.grid.2x2")
                item(.settings, loc.pick("Тохиргоо", "Settings"), "gearshape")
            }
        }
        .frame(height: Self.height)
        .frame(maxWidth: .infinity)
        .background(.ultraThinMaterial)
        .overlay(alignment: .bottom) { Divider() }
    }

    private func item(_ value: ShellTabs.Tab, _ title: String, _ symbol: String) -> some View {
        let on = tab == value
        return Button { tab = value } label: {
            Label(title, systemImage: symbol)
                .font(.system(size: 13, weight: on ? .semibold : .regular))
                .padding(.horizontal, 14)
                .frame(height: 30)
                .foregroundStyle(on ? Color(hex: "2F4FE0") : Color.primary)
                .background(on ? Color(hex: "2F4FE0").opacity(0.12) : .clear, in: Capsule())
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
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
