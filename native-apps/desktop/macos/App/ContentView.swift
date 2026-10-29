import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var appState: AppState

    var body: some View {
        Group {
            switch appState.screen {
            case .login:
                LoginView()
            case .shell:
                ShellView()
            }
        }
        .animation(.easeInOut(duration: 0.3), value: appState.screen)
    }
}
