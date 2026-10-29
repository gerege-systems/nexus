// Утасны дизайны токенууд — iOS-ийн `mobile/ios/Design/Theme.swift`-ийн ХОСОЛ.
//
// Эх сурвалж: Gerege Wallet-ийн «Real App Mirror» токен багц. Гурван гэр бүл:
//   • neutral:  bg, surface1..3, fg1..4, border, borderStrong, divider
//   • brand:    brand, brandSoft, brandLine, brandDeep, brandGlow
//   • semantic: credit (монгол тугны ногоон), debit, accent (улбар шар), gold
//
// **Энэ файл ҮҮСГЭГДДЭГГҮЙ.** Хажуугийн `EidColors.kt` нь ширээний
// `Design/Colors.swift`-ээс `scripts/gen_from_swift.py`-ээр үүсдэг бөгөөд тэр
// гинж ХЭВЭЭР — CI нь ширээ↔Android нийцлийг тэрүүгээр шалгадаг. Утасны
// харагдац тэр шалгалтыг эвдэх ёсгүй тул шинэ палитр энд, гараар амьдарна.
//
// Токены нэрс нь iOS талын `Theme.*`-тэй 1:1: дизайны утга нүүлгэх нь
// механик ажил байх ёстой, орчуулга биш.

package mn.gerege.nexus.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.Typography
import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mn.gerege.nexus.BuildConfig
import mn.gerege.nexus.R

// MARK: - Брэнд ба семантик (горимоос үл хамаарна) ------------------------

// Брэндийн хоёр өнгө Gradle-ийн `brandColor`/`brandDeepColor`-оос (анхдагч 0E9AA7/0B7F89 — Mobile шугамын alloy).
val GwBrand     = Color(BuildConfig.BRAND_COLOR)
val GwBrandDeep = Color(BuildConfig.BRAND_DEEP_COLOR)
val GwBrandGlow = GwBrand.copy(alpha = 0.35f)

val GwCredit    = Color(0xFF12965A)   // «болсон» — Mobile шугамын самбар (board D: credit)
val GwDebitDark = Color(0xFFF6465D)
val GwDebitLite = Color(0xFFD0402B)   // board D: debit
val GwAccent    = Color(0xFFFE6401)   // анхааруулга
val GwGold      = Color(0xFFC99A2E)   // board D: gold

val GwPlatform  = Color(0xFF2453E0)   // board D: platform (QR, платформын дүрс)
val GwViolet    = Color(0xFF6D4AE0)   // board `.q4` / `.ti.vi`

// Mobile шугамын харанхуй гадаргуу (түгжээ, скан) — горимоос үл хамаарна.
val GwNavy      = Color(0xFF141A3A)
val GwNavyLift  = Color(0xFF1E2440)

// Брэндээс гаргасан тодруулга: board-ийн #0E9AA7 → #14AFBD (градиентийн гэрэл тал),
// #2FD0DD (скан хүрээ, шугам). Тогтмол hex биш — брэнд солигдвол дагаж солигдоно.
val GwBrandHi   = brighten(GwBrand, value = 1.13f, saturation = 0.98f)
val GwScanLine  = brighten(GwBrand, value = 1.32f, saturation = 0.86f)

private fun brighten(c: Color, value: Float, saturation: Float): Color {
    val hsv = FloatArray(3)
    android.graphics.Color.colorToHSV(c.toArgb(), hsv)
    hsv[1] = (hsv[1] * saturation).coerceIn(0f, 1f)
    hsv[2] = (hsv[2] * value).coerceIn(0f, 1f)
    return Color(android.graphics.Color.HSVToColor(hsv))
}

// Сүлжээгүй мөрийн шар (board 12 `.offbar`).
val GwOfflineBg     = Color(0xFFFBF3E0)
val GwOfflineBorder = Color(0xFFF0D9A6)
val GwOfflineFg     = Color(0xFF8A600A)

// MARK: - Горим бүрийн палитр ---------------------------------------------

data class GwPalette(
    val bg: Color,
    val surface1: Color,
    val surface2: Color,
    val surface3: Color,
    val fg1: Color,
    val fg2: Color,
    val fg3: Color,
    val fg4: Color,
    val border: Color,
    val borderStrong: Color,
    val divider: Color,
    val brandSoft: Color,
    val brandLine: Color,
    val credit: Color = GwCredit,
    val creditSoft: Color,
    val debit: Color,
    val debitSoft: Color,
    val accent: Color = GwAccent,
    val accentSoft: Color,
    val gold: Color = GwGold,
    val goldSoft: Color,
    val brand: Color = GwBrand,
    val brandDeep: Color = GwBrandDeep,
    val onBrand: Color = Color.White,
)

val GwLight = GwPalette(
    // Mobile шугамын самбарын `.scr` токенууд (--bg, --s1..s3, --f1..f4).
    bg           = Color(0xFFF3F6F8),
    surface1     = Color(0xFFFFFFFF),
    surface2     = Color(0xFFEEF2F6),
    surface3     = Color(0xFFDDE3EC),
    fg1          = Color(0xFF141A3A),
    fg2          = Color(0xFF3B4569),
    fg3          = Color(0xFF6B7494),
    fg4          = Color(0xFF9AA2BC),
    border       = Color(0xFFDDE3EC),   // --s3: самбар карт, оролтын хүрээ
    borderStrong = Color(0x29141A3A),   // 16%
    divider      = Color(0xFFEEF2F6),   // --s2
    brandSoft    = GwBrand.copy(alpha = 0.12f),   // #0E9AA7 дээр ≈ --brs #E3F5F6
    brandLine    = GwBrand.copy(alpha = 0.40f),
    creditSoft   = Color(0xFFE6F5EC),
    debit        = GwDebitLite,
    debitSoft    = Color(0xFFFDEDEA),
    accentSoft   = Color(0x1AFE6401),
    goldSoft     = Color(0xFFFBF3E0),
)

val GwDark = GwPalette(
    bg           = Color(0xFF0B0E11),
    surface1     = Color(0xFF12161C),
    surface2     = Color(0xFF1A1F27),
    surface3     = Color(0xFF232A34),
    fg1          = Color(0xFFEAECEF),
    fg2          = Color(0xFFB7BDC6),
    fg3          = Color(0xFF707A8A),
    fg4          = Color(0xFF4B5563),
    border       = Color(0x0FFFFFFF),   // 6%
    borderStrong = Color(0x1FFFFFFF),   // 12%
    divider      = Color(0x0AFFFFFF),   // 4%
    brandSoft    = GwBrand.copy(alpha = 0.14f),
    brandLine    = GwBrand.copy(alpha = 0.40f),
    creditSoft   = Color(0x24119D52),
    debit        = GwDebitDark,
    debitSoft    = Color(0x1FF6465D),
    accentSoft   = Color(0x24FE6401),
    goldSoft     = Color(0x24E0A82E),
)

val LocalGw = staticCompositionLocalOf { GwLight }

@Composable
fun gwPalette(dark: Boolean = isSystemInDarkTheme()): GwPalette = if (dark) GwDark else GwLight

// MARK: - Зай, радиус ------------------------------------------------------
//
// iOS-ийн `Theme.Space` / `Theme.Radius`-тай ижил утга. 4dp суурь, ~25% алхам.

object Space {
    val xxs  = 2.dp
    val xs   = 4.dp
    val sm   = 8.dp
    val md   = 12.dp
    val lg   = 16.dp
    val xl   = 24.dp
    val xxl  = 32.dp
    val xxxl = 48.dp
}

object Radius {
    val sm  = 8.dp
    val md  = 12.dp
    val lg  = 16.dp
    val xl  = 20.dp
    val xxl = 24.dp
}

// MARK: - Фонт -------------------------------------------------------------
//
// Montserrat нь `res/font/`-д — iOS-ийн багцалсан ЯГ ТЭР дөрвөн .ttf. Тоо
// (регистр, баримтын дугаар, код) нь `FontFamily.Monospace` хэвээр: Montserrat
// tabular figure-гүй тул баганаар эгнэхгүй.

val Montserrat = FontFamily(
    Font(R.font.montserrat_regular,  FontWeight.Normal),
    Font(R.font.montserrat_medium,   FontWeight.Medium),
    Font(R.font.montserrat_semibold, FontWeight.SemiBold),
    Font(R.font.montserrat_bold,     FontWeight.Bold),
)

/** iOS-ийн `Theme.TypeScale`-тай ижил хэмжээс, ижил жин. */
val GwTypography = Typography(
    displayLarge   = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.Bold,     fontSize = 34.sp),
    headlineLarge  = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.Bold,     fontSize = 28.sp),
    headlineMedium = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.Bold,     fontSize = 22.sp),
    headlineSmall  = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.SemiBold, fontSize = 20.sp),
    titleLarge     = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.SemiBold, fontSize = 20.sp),
    titleMedium    = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.SemiBold, fontSize = 17.sp),
    bodyLarge      = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.Normal,   fontSize = 15.sp),
    bodyMedium     = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.Normal,   fontSize = 14.sp),
    bodySmall      = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.Normal,   fontSize = 13.sp),
    labelLarge     = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.SemiBold, fontSize = 15.sp),
    labelMedium    = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.SemiBold, fontSize = 12.sp),
    labelSmall     = TextStyle(fontFamily = Montserrat, fontWeight = FontWeight.SemiBold, fontSize = 11.sp),
)
