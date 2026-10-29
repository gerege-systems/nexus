import AppKit
import GeregeShellKit

/// Owns the AppKit-level lifecycle bits SwiftUI's `App` can't express:
/// applying the menu-bar (accessory) activation policy at launch, and bringing
/// the main window back when the Dock icon is clicked.
final class AppDelegate: NSObject, NSApplicationDelegate {

    /// Set the policy before the first window is created so a background launch
    /// (e.g. at login) never flashes a Dock icon.
    func applicationWillFinishLaunching(_ notification: Notification) {
        if UserDefaults.standard.bool(forKey: AppActivation.backgroundModeKey) {
            NSApp.setActivationPolicy(.accessory)
        }
    }

    /// In background mode, start hidden in the menu bar instead of popping the
    /// auto-opened WindowGroup window.
    func applicationDidFinishLaunching(_ notification: Notification) {
        guard UserDefaults.standard.bool(forKey: AppActivation.backgroundModeKey) else { return }
        DispatchQueue.main.async {
            NSApp.windows.filter { $0.canBecomeMain }.forEach { $0.close() }
        }
    }

    /// Receives validated `gerege-nexus://auth` links; set by `GeregeApp` once
    /// its state exists. A link that arrives earlier (cold launch) waits here.
    var onAuthCallback: ((URL) -> Void)? {
        didSet {
            guard let handler = onAuthCallback, let url = pendingAuthCallback else { return }
            pendingAuthCallback = nil
            handler(url)
        }
    }
    private var pendingAuthCallback: URL?

    /// App2App return link (`Info.plist` → `CFBundleURLTypes`).
    ///
    /// Handled HERE, not with SwiftUI's `onOpenURL`: a `WindowGroup` that
    /// receives an external URL opens a second window for it, which the
    /// single-frame rule forbids (SHELL_CONTRACT §1a). Implementing this
    /// delegate method takes the event away from SwiftUI.
    ///
    /// The link only says "the approval happened" — the session result still
    /// comes from the server poll. So anything that is not exactly the shape
    /// `AuthCallback` accepts is dropped, and the URL is never logged (it can
    /// carry a session id).
    func application(_ application: NSApplication, open urls: [URL]) {
        for url in urls {
            guard AuthCallback.parse(url) != nil else {
                NSLog("Deep link rejected: not a gerege-nexus://auth callback")
                continue
            }
            NSApp.activate(ignoringOtherApps: true)
            if let handler = onAuthCallback {
                handler(url)
            } else {
                pendingAuthCallback = url
            }
        }
    }

    /// Dock-icon click with no visible window → let AppKit reopen the window.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag {
            NSApp.activate(ignoringOtherApps: true)
        }
        return true
    }
}
