import SwiftUI

// MARK: - Windows Typography.xaml port
//
// Windows builds on WinUI's TitleLarge / Title / Subtitle / Body / Caption.
// SF Pro `largeTitle / title2 / title3 / body / caption` map roughly:
//   TitleLargeTextBlockStyle → 28pt SemiBold  (HeroTitle)
//   TitleTextBlockStyle      → 20pt SemiBold  (PageTitle)
//   SubtitleTextBlockStyle   → 17pt SemiBold  (SectionTitle)
//   BodyTextBlockStyle       → 14pt Regular   (Subtitle subtle)
//   CaptionTextBlockStyle    → 12pt Regular   (Label)
extension Font {
    /// `HeroTitleTextBlock` — 28pt SemiBold (LineHeight 44 — applied via lineSpacing in modifier)
    static let eidHeroTitle    = Font.system(size: 28, weight: .semibold)
    /// `SectionTitleTextBlock` — 17pt SemiBold
    static let eidSectionTitle = Font.system(size: 17, weight: .semibold)
    /// `SubtleSubtitleTextBlock` body / general copy
    static let eidBody         = Font.system(size: 14)
    /// `LabelTextBlock` — small caption (12pt)
    static let eidLabel        = Font.system(size: 12)
    /// Verification-code digit (CodeDigitText)
    static let eidCodeDigit    = Font.system(size: 28, weight: .bold, design: .monospaced)
    /// Small mono (serial, hex)
    static let eidMonoSmall    = Font.system(size: 11, design: .monospaced)
}

// MARK: - Typography modifiers — apply Windows line-height/color rules

extension View {
    /// `HeroTitleTextBlock` Windows-тэй ижил
    func heroTitleStyle() -> some View {
        self.font(.eidHeroTitle)
            .foregroundStyle(Color.textPrimary)
            .lineSpacing(6)
    }
}
