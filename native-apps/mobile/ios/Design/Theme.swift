import SwiftUI
import UIKit

// MARK: - Утасны дизайны токенууд
//
// Эх сурвалж: Gerege Wallet-ийн «Real App Mirror» токен багц
// (`wallet-gerege-mn/android/.../ui/theme/Color.kt`). Тэр репод iOS ба
// Android хоёр бага зэрэг зөрсөн (accent emerald vs монгол тугны ногоон,
// tab улбар шар vs …) — энд ЗӨВХӨН Android талын багцыг авав: тэр нь
// прототипээс шууд гаралтай, гурван гэр бүл (neutral / brand / semantic)
// бүрэн дүүрэн. Хоёр утас нэг палитраас уншина.
//
// **Яагаад энэ файл ширээнийхээс ТУСДАА вэ.** `desktop/macos/Design/` нь
// macOS апптай ХУВААЛЦСАН (`project.yml` шууд эх файлаар оруулна) бөгөөд
// Android-ын `EidColors.kt` нь түүнээс ҮҮСГЭГДДЭГ. Тэнд гар хүрвэл ширээний
// апп болон Windows-той нийцлийн CI шалгалт хоёулаа хөдөлнө. Утасны
// харагдацыг солих ажил ширээний апп руу давлагаа явуулах ёсгүй тул
// токенууд энд, `Theme.` нэрийн зайд амьдарна.
//
// Ширээнийх глобал `Radius` нэрийг аль хэдийн эзэмшсэн (Styles.swift)
// тул энд бүх зүйл `Theme` дотор нэрлэгдэнэ — мөргөлдөхгүй.

enum Theme {

    // MARK: Neutral — суурь давхарга (--bg, --surface-1..3, --fg-1..4)

    /// Хуудасны дэвсгэр.
    static let bg = dyn(Color(hex: "F3F6F8"), Color(hex: "0B0E11"))
    /// Картын гадаргуу — гол сав.
    static let surface1 = dyn(Color(hex: "FFFFFF"), Color(hex: "12161C"))
    /// Хамгийн гүн үүр — оролтын талбар, дүрсний тойрог.
    static let surface3 = dyn(Color(hex: "DDE3EC"), Color(hex: "232A34"))

    /// Үндсэн бичвэр.
    static let fg1 = dyn(Color(hex: "141A3A"), Color(hex: "EAECEF"))
    /// Хоёрдогч бичвэр.
    static let fg2 = dyn(Color(hex: "3B4569"), Color(hex: "B7BDC6"))
    /// Шошго, тайлбар.
    static let fg3 = dyn(Color(hex: "6B7494"), Color(hex: "707A8A"))
    /// Идэвхгүй.
    static let fg4 = dyn(Color(hex: "9AA2BC"), Color(hex: "4B5563"))

    // MARK: Brand — горимоос үл хамаарна

    /// Брэндийн хоёр өнгө Info.plist-ийн `BrandColor`/`BrandDeepColor`-оос
    /// (Brand.xcconfig; анхдагч 0E9AA7/0B7F89 — самбарын alloy).
    enum Brand {
        static let primary = Color(hex: hex("BrandColor", "0E9AA7"))
        static let deep    = Color(hex: hex("BrandDeepColor", "0B7F89"))
        /// Самбарын `--brs` (#E3F5F6) — оролтын фокусын цагираг, идэвхтэй алхам.
        static let ring = dyn(Color(hex: "E3F5F6"), primary.opacity(0.20))
        static let onBrand = Color.white
        static let gradient = LinearGradient(
            colors: [primary, deep],
            startPoint: .topLeading, endPoint: .bottomTrailing
        )

        private static func hex(_ key: String, _ fallback: String) -> String {
            let v = Bundle.main.object(forInfoDictionaryKey: key) as? String ?? ""
            return v.range(of: "^[0-9A-Fa-f]{6}$", options: .regularExpression) != nil ? v : fallback
        }
    }

    // MARK: Semantic — амжилт / алдаа / анхаарал

    /// Монгол тугны ногоон — баталгаажсан, «болсон».
    static let credit     = Color(hex: "12965A")
    static let creditSoft = dyn(Color(hex: "E6F5EC"), Color(hex: "12965A").opacity(0.14))
    static let debit      = dyn(Color(hex: "D0402B"), Color(hex: "F6465D"))
    static let debitSoft  = dyn(Color(hex: "FDEDEA"), Color(hex: "F6465D").opacity(0.12))
    /// Дулаан улбар шар — сонгогдсон таб, анхааруулга.
    static let accent     = Color(hex: "FE6401")

    // MARK: Шугамын самбар (Mobile шугам 1:1) — горимоос үл хамаарна

    /// Сүлжээгүй самбар — шар дэвсгэр, бараан бичвэр, хүрээ.
    static let warnBg     = Color(hex: "FBF3E0")
    static let warnFg     = Color(hex: "8A600A")
    static let warnBorder = Color(hex: "F0D9A6")
    /// Хурдан үйлдлийн дүрсний өнгө (самбарын `.q1/.q3/.q4`, `.ti.bl`).
    static let tintAmber  = Color(hex: "B7830E")
    static let tintBlue   = Color(hex: "2453E0")
    static let tintViolet = Color(hex: "6D4AE0")

    // MARK: Зай, радиус
    //
    // 4pt суурь, ~25% алхам (Refactoring UI). Цэснээс сонгоно, шинийг
    // зохиохгүй — тэр нь 8/10/12/14/16 хольсон одоогийн байдлыг давтна.

    enum Space {
        static let xxs: CGFloat = 2
        static let sm:  CGFloat = 8
        static let md:  CGFloat = 12
        static let lg:  CGFloat = 16
        static let xl:  CGFloat = 24
    }

    enum Radius {
        static let md:  CGFloat = 12
    }

    // MARK: Фонт
    //
    // Montserrat нь `Resources/Fonts/`-оос багцлагдаж `project.yml`-ийн
    // `UIAppFonts`-д бүртгэгдсэн. `Font.custom` нь ФАЙЛЫН нэрээр биш
    // PostScript нэрээр хайдаг тул тэр буулгалт энд ганц газар байна.
    //
    // Тоо (регистр, баримтын дугаар, код) нь системийн `.monospaced`
    // хэвээр — Montserrat-д tabular figure байхгүй тул баганаар
    // эгнэхгүй, харьцуулах ёстой 6 оронтой код бүдгэрнэ.

    enum TypeScale {
        static let title       = Font.custom("Montserrat-Bold",     size: 28, relativeTo: .title)
        static let body        = Font.custom("Montserrat-Regular",  size: 15, relativeTo: .body)
        static let bodyBold    = Font.custom("Montserrat-SemiBold", size: 15, relativeTo: .body)
        static let calloutBold = Font.custom("Montserrat-SemiBold", size: 14, relativeTo: .callout)

        static let footnote     = Font.custom("Montserrat-Regular",  size: 13, relativeTo: .footnote)
        static let footnoteBold = Font.custom("Montserrat-SemiBold", size: 13, relativeTo: .footnote)
        static let caption      = Font.custom("Montserrat-Regular",  size: 12, relativeTo: .caption)
        static let captionBold  = Font.custom("Montserrat-SemiBold", size: 12, relativeTo: .caption)
        static let caption2     = Font.custom("Montserrat-Regular",  size: 11, relativeTo: .caption2)
        static let caption2Bold = Font.custom("Montserrat-SemiBold", size: 11, relativeTo: .caption2)
        static let monoSm       = Font.system(.caption2, design: .monospaced)
    }

    // MARK: Дотоод

    /// Гэрэл/харанхуйд өөр өөр Color. Ширээний `Color.dynamic(light:dark:)`
    /// нь ЗӨВХӨН hex мөр авдаг тул alpha-тай токенуудад хүрэлцэхгүй —
    /// энэ нь бэлэн `Color` хоёрыг авна.
    fileprivate static func dyn(_ light: Color, _ dark: Color) -> Color {
        Color(uiColor: UIColor { trait in
            UIColor(trait.userInterfaceStyle == .dark ? dark : light)
        })
    }
}
