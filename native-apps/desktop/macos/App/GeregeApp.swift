import SwiftUI

@main
struct GeregeApp: App {

    /// Stable identifier for the main WindowGroup so the menu-bar extra can
    /// re-open it via `openWindow(id:)` even after it was closed.
    static let mainWindowID = "main"

    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var appState = AppState()
    @StateObject private var localization = LocalizationService.shared

    init() {
        // SEC-2: launch-time anti-tamper. Denies debugger attach and, in
        // Release, terminates if the binary is debugged / injected / modified /
        // run as root. No-op in DEBUG so the Xcode dev loop is unaffected.
        SecurityGuard.enforce()
    }

    var body: some Scene {
        WindowGroup(id: Self.mainWindowID) {
            ContentView()
                .environmentObject(appState)
                .environmentObject(localization)
                .frame(minWidth: 560, minHeight: 520)
                // A reopened window over an open session needs no restore: the
                // prompt there was only for show (cancelling it left Work open).
                .onAppear { if appState.screen == .login { appState.restoreSessionFromKeychain() } }
        }
        // No title bar: the traffic lights sit on Work's sidebar, as in the design
        // (ShellView draws the window's drag strip; the web leaves room for it).
        .windowStyle(.hiddenTitleBar)
        .defaultSize(width: 1450, height: 800)   // дэлгэцийн эталон зураг 1436×782 → 50px сүлжээнд
        .commands {
            CommandGroup(replacing: .newItem) {}
            // ⌘, opens the Settings tab in the window, not a separate window.
            CommandGroup(replacing: .appSettings) {
                Button(localization.pick("Тохиргоо…", "Settings…")) { ShellTabs.shared.tab = .settings }
                    .keyboardShortcut(",")
                    .disabled(appState.screen != .shell)
            }
        }

        // Menu-bar (status bar) presence — keeps the app alive in the
        // background and lets the user re-open the window or quit from there.
        MenuBarExtra(AppConfig.brandName, systemImage: "checkmark.shield.fill") {
            MenuBarContent()
                .environmentObject(appState)
                .environmentObject(localization)
        }
    }
}
