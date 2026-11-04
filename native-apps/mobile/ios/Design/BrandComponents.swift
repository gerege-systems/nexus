import SwiftUI

// MARK: - Утасны дүрсийн сан
//
// Түгжээ, сүлжээгүй дэлгэцийн жижиг хэсгүүд — `Theme.` токен дээр.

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
