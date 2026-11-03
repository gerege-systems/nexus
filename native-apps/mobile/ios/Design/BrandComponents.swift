import SwiftUI

// MARK: - Утасны дүрсийн сан
//
// Нэвтрэх, түгжээ, сүлжээгүй дэлгэцийн жижиг хэсгүүд — `Theme.` токен дээр.
// Ширээний `Styles.swift` нь macOS апптай ХУВААЛЦСАН тул утасны дүйцлүүд энд амьдарна.

// MARK: - Дэлгэцийн суурь

/// Бүх дэлгэцийн гадна давхарга — токены `bg`-ээр дүүргэсэн зотон.
struct BrandScreen<Content: View>: View {
    @ViewBuilder var content: () -> Content
    var body: some View {
        ZStack {
            Theme.bg.ignoresSafeArea()
            content()
        }
    }
}

/// Алдааны мөр — ширээний `InlineBanner`-ийн утасны дүйцэл.
struct BrandBanner: View {
    let text: String

    private var tint: Color { Theme.debit }

    var body: some View {
        HStack(alignment: .top, spacing: Theme.Space.sm) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 13))
                .foregroundStyle(tint)
            Text(text)
                .font(Theme.TypeScale.caption)
                .lineSpacing(3)
                .foregroundStyle(Theme.fg2)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(Theme.Space.md)
        .background(Theme.debitSoft)
        .clipShape(RoundedRectangle(cornerRadius: Theme.Radius.md, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Theme.Radius.md, style: .continuous)
                .strokeBorder(tint.opacity(0.35), lineWidth: 1)
        )
    }
}

// MARK: - Шугамын самбарын жижиг хэсгүүд (Mobile шугам 1:1)

enum LineText {
    /// «Бат-Эрдэнэ Дорж» → «БД». Хоосон нэрэнд хоосон.
    static func initials(_ name: String) -> String {
        name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
    }

    /// Регистр «АА00112233» → «АА••••2233». Богино утгыг бүтнээр нь нуухгүй — хоосон.
    static func register(_ value: String) -> String {
        let v = Array(value)
        guard v.count >= 8 else { return "" }
        return String(v.prefix(2)) + "••••" + String(v.suffix(4))
    }

    /// Сүүлийн 4 орон «···· 4521»; 4-өөс богино бол хоосон.
    static func tail(_ value: String) -> String {
        value.count > 4 ? "···· " + String(value.suffix(4)) : ""
    }
}

/// Самбарын `.av` — брэндийн градиенттай дугуй, нэрийн эхний үсгүүд.
struct LineAvatar: View {
    let name: String
    var size: CGFloat = 44

    var body: some View {
        Text(LineText.initials(name))
            .font(.custom("Montserrat-Bold", size: size * 0.34))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(Theme.Brand.gradient, in: Circle())
            .accessibilityHidden(true)
    }
}

/// Самбарын `.cta` — 56pt, 14pt радиус. `secondary` нь цагаан, хүрээтэй.
struct LineButton: View {
    let title: String
    var systemImage: String? = nil
    var secondary = false
    var isEnabled = true
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 9) {
                if let systemImage { Image(systemName: systemImage).font(.system(size: 16, weight: .semibold)) }
                Text(title).font(Theme.TypeScale.bodyBold)
            }
            .frame(maxWidth: .infinity, minHeight: 56)
            .foregroundStyle(secondary ? Theme.fg1 : Theme.Brand.onBrand)
            .background(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .fill(secondary ? Theme.surface1 : Theme.Brand.primary)
            )
            .overlay {
                if secondary {
                    RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1)
                }
            }
            .shadow(color: secondary ? .clear : Theme.Brand.primary.opacity(0.28), radius: 9, y: 8)
            .opacity(isEnabled ? 1 : 0.45)
        }
        .buttonStyle(.plain)
        .disabled(!isEnabled)
    }
}
