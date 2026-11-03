import SwiftUI

// MARK: - Corner radius (Windows RadiusMd)
enum Radius {
    static let md: CGFloat = 8
}

// MARK: - Accent button (Windows AccentButtonStyle)
struct PrimaryButtonStyle: ButtonStyle {
    var fullWidth: Bool = false
    var height: CGFloat = 38

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, 18)
            .frame(height: height)
            .frame(maxWidth: fullWidth ? .infinity : nil)
            .background(
                configuration.isPressed ? Color.eidAccentStrong : Color.eidAccent
            )
            .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
            .opacity(configuration.isPressed ? 0.92 : 1)
    }
}

extension ButtonStyle where Self == PrimaryButtonStyle {
    static var primary: PrimaryButtonStyle { PrimaryButtonStyle() }
    static func primary(fullWidth: Bool, height: CGFloat = 38) -> PrimaryButtonStyle {
        PrimaryButtonStyle(fullWidth: fullWidth, height: height)
    }
}

// MARK: - Secondary button (outline)
struct SecondaryButtonStyle: ButtonStyle {
    var fullWidth: Bool = false
    var height: CGFloat = 38

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(Color.textPrimary)
            .padding(.horizontal, 18)
            .frame(height: height)
            .frame(maxWidth: fullWidth ? .infinity : nil)
            .background(
                configuration.isPressed
                ? Color.backgroundSecondary
                : Color.eidCardBackground
            )
            .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                    .strokeBorder(Color.eidCardStroke, lineWidth: 1)
            )
    }
}

extension ButtonStyle where Self == SecondaryButtonStyle {
    static var secondary: SecondaryButtonStyle { SecondaryButtonStyle() }
    static func secondary(fullWidth: Bool, height: CGFloat = 38) -> SecondaryButtonStyle {
        SecondaryButtonStyle(fullWidth: fullWidth, height: height)
    }
}

// MARK: - CodeDigitBox (Windows LoginPage/OrgPage verification-code box)
// 56x64, 2px border, 12 corner, EidAccentSubtle bg, EidAccent text
struct CodeDigitBox: View {
    let digit: Character
    var size: CGSize = CGSize(width: 56, height: 64)

    var body: some View {
        Text(String(digit))
            .font(.eidCodeDigit)
            .foregroundStyle(Color.eidAccent)
            .frame(width: size.width, height: size.height)
            .background(Color.eidAccentSubtle)
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(Color.eidAccent, lineWidth: 2)
            )
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}

// MARK: - Verification code row helper
struct VerificationCodeRow: View {
    let code: String
    var size: CGSize = CGSize(width: 56, height: 64)

    var body: some View {
        HStack(spacing: 12) {
            ForEach(Array(code.enumerated()), id: \.offset) { _, digit in
                CodeDigitBox(digit: digit, size: size)
            }
        }
    }
}

// MARK: - Inline banner (Windows error banner pattern)
struct InlineBanner: View {
    enum Variant { case error, success, info }
    let text: String
    let variant: Variant
    var icon: String?

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: icon ?? defaultIcon)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(iconColor)
            Text(text)
                .font(.eidBody)
                .foregroundStyle(textColor)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(background)
        .overlay(
            RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                .strokeBorder(borderColor, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
    }

    private var defaultIcon: String {
        switch variant {
        case .error:   return "exclamationmark.triangle.fill"
        case .success: return "checkmark.circle.fill"
        case .info:    return "info.circle.fill"
        }
    }

    private var background: Color {
        switch variant {
        case .error:   return Color.bannerErrorBG
        case .success: return Color.bannerSuccessBG
        case .info:    return Color.eidAccentSubtle
        }
    }

    private var borderColor: Color {
        switch variant {
        case .error:   return Color.bannerErrorBorder
        case .success: return Color.eidSuccess.opacity(0.35)
        case .info:    return Color.eidAccent.opacity(0.35)
        }
    }

    private var iconColor: Color {
        switch variant {
        case .error:   return Color.bannerErrorIcon
        case .success: return Color.bannerSuccessIcon
        case .info:    return Color.eidAccent
        }
    }

    private var textColor: Color {
        switch variant {
        case .error:   return Color.bannerErrorText
        case .success: return Color.textPrimary
        case .info:    return Color.textPrimary
        }
    }
}
