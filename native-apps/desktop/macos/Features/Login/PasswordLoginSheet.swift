import SwiftUI

/// Email + password sign-in, beside e-ID: for accounts that hold a password —
/// the App Store review account among them, since a reviewer cannot hold a
/// Mongolian e-ID. The server answers 403 when the deployment has it switched
/// off (`auth.username_login`), and the sheet says so.
struct PasswordLoginSheet: View {
    let onSuccess: (String) -> Void
    let onClose: () -> Void

    @State private var email = ""
    @State private var password = ""
    @State private var busy = false
    @State private var failure: String?

    private struct Answer: Decodable {
        struct User: Decodable { let name: String? }
        let user: User?
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Text("Sign in with email").font(.system(size: 20, weight: .bold))
                Spacer()
                Button("Close", action: onClose).buttonStyle(.plain).foregroundStyle(.secondary)
            }
            TextField("Email", text: $email)
                .textContentType(.username)
                #if os(iOS)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                #endif
                .autocorrectionDisabled()
                .textFieldStyle(.roundedBorder)
            SecureField("Password", text: $password)
                .textContentType(.password)
                .textFieldStyle(.roundedBorder)
                .onSubmit(signIn)
            if let failure {
                Text(failure).font(.system(size: 13)).foregroundStyle(.red)
            }
            Button(action: signIn) {
                Text(busy ? "Signing in…" : "Sign in")
                    .font(.system(size: 16, weight: .bold))
                    .frame(maxWidth: .infinity, minHeight: 48)
            }
            .buttonStyle(.borderedProminent)
            .disabled(busy || email.isEmpty || password.isEmpty)
        }
        .padding(24)
        .frame(minWidth: 320)
    }

    private func signIn() {
        guard !busy, !email.isEmpty, !password.isEmpty else { return }
        busy = true
        failure = nil
        Task { @MainActor in
            defer { busy = false }
            do {
                let answer: Answer = try await APIClient.shared.request(
                    .passwordLogin(email: email.trimmingCharacters(in: .whitespaces), password: password))
                onSuccess(answer.user?.name ?? email)
            } catch {
                failure = "The email or password is not right."
            }
        }
    }
}
