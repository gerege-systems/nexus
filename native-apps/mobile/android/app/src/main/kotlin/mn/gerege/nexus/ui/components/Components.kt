package mn.gerege.nexus.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import mn.gerege.nexus.ui.theme.GwBrandDeep
import mn.gerege.nexus.ui.theme.GwBrandHi
import mn.gerege.nexus.ui.theme.LocalGw
import mn.gerege.nexus.ui.theme.Radius
import mn.gerege.nexus.ui.theme.Space

/**
 * Утасны дүрсийн сан — iOS-ийн `Design/BrandComponents.swift`-ийн ХОСОЛ.
 *
 * Gerege Wallet-ийн брэндийн примитивүүдийн порт: дэлгэцийн суурь, карт,
 * оролтын сав, баталгаажуулах капсул, мэдээллийн самбар, аюулгүйн хөл,
 * ачаалалтай CTA. Геометр (52dp оролтын мөр, 56dp CTA, 26dp брэндийн
 * дөрвөлжин, 14dp радиус) нь эх дизайнаас яг тэр чигээрээ — тоог солихын
 * өмнө эх сурвалжаас шинэ хэмжээс аваарай.
 *
 * Өнгө нь `LocalGw`-гээс (`ui/theme/Gw.kt`). Хуучин нэрс (`EidCard`,
 * `StatusPill`, `EidField`, `PrimaryButton`, …) ХЭВЭЭР үлдсэн нь санаатай:
 * харагдац солих ажил дуудлагын бүх талбарыг гар хүрэх шалтгаан болох ёсгүй.
 */

// ── Дэлгэцийн суурь ────────────────────────────────────────────────────

/** Дэлгэц бүрийн нийтлэг хүрээ — гарчиг + гүйлгэх муж + ижил дэвсгэр. */
@Composable
fun EidScreen(title: String, subtitle: String? = null, content: @Composable ColumnScope.() -> Unit) {
    val gw = LocalGw.current
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(gw.bg)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = Space.lg, vertical = Space.lg),
        verticalArrangement = Arrangement.spacedBy(Space.md),
        horizontalAlignment = Alignment.Start,
    ) {
        Text(title, style = MaterialTheme.typography.headlineLarge, color = gw.fg1)
        if (!subtitle.isNullOrEmpty()) {
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = gw.fg3)
        }
        content()
        Spacer(Modifier.height(Space.sm))
    }
}

/** Цагаан (харанхуйд өргөгдсөн) бүлэг карт — 1dp хүрээ, зөөлөн сүүдэр. */
@Composable
fun EidCard(
    modifier: Modifier = Modifier,
    padding: Dp = Space.lg,
    spacing: Dp = Space.md,
    content: @Composable ColumnScope.() -> Unit,
) {
    val gw = LocalGw.current
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(2.dp, RoundedCornerShape(Radius.lg), clip = false)
            .background(gw.surface1, RoundedCornerShape(Radius.lg))
            .border(1.dp, gw.border, RoundedCornerShape(Radius.lg))
            .padding(padding),
        verticalArrangement = Arrangement.spacedBy(spacing),
        content = content,
    )
}

/** Брэндийн градиент hero — самбарын дээд карт. */
@Composable
fun BrandHeroCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    val gw = LocalGw.current
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(6.dp, RoundedCornerShape(Radius.lg), clip = false)
            .clip(RoundedCornerShape(Radius.lg))
            .background(Brush.linearGradient(listOf(gw.brand, gw.brandDeep)))
            .padding(Space.lg),
        verticalArrangement = Arrangement.spacedBy(Space.lg),
        content = content,
    )
}

// ── Бичвэрийн жижиг дүрсүүд ────────────────────────────────────────────

/** Том үсгээр, зай нэмсэн хэсгийн шошго. */
@Composable
fun BrandSectionLabel(text: String, modifier: Modifier = Modifier) {
    val gw = LocalGw.current
    Text(
        text = text.uppercase(),
        modifier = modifier,
        style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 0.9.sp),
        color = gw.fg3,
    )
}

/** Шошго + утга. iOS-ийн `MobileField`-тэй ижил хэмжээс. */
@Composable
fun EidField(label: String, value: String, mono: Boolean = false) {
    val gw = LocalGw.current
    Column(verticalArrangement = Arrangement.spacedBy(Space.xs)) {
        BrandSectionLabel(label)
        Text(
            value.ifEmpty { "—" },
            style = if (mono) {
                MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace)
            } else {
                MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold)
            },
            color = gw.fg1,
        )
    }
}

// ── Төлөвийн капсул ────────────────────────────────────────────────────

enum class PillVariant { OK, WARN, ACCENT }

@Composable
fun StatusPill(text: String, variant: PillVariant = PillVariant.OK) {
    val gw = LocalGw.current
    val (tint, soft) = when (variant) {
        PillVariant.OK -> gw.credit to gw.creditSoft
        PillVariant.WARN -> gw.accent to gw.accentSoft
        PillVariant.ACCENT -> gw.brand to gw.brandSoft
    }
    Text(
        text = text,
        style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 0.4.sp),
        color = tint,
        modifier = Modifier
            .background(soft, RoundedCornerShape(percent = 50))
            .padding(horizontal = 9.dp, vertical = 4.dp),
    )
}

// ── Оролт ──────────────────────────────────────────────────────────────

data class BrandValidationState(val label: String, val valid: Boolean)

@Composable
fun BrandValidationBadge(label: String, valid: Boolean) {
    val gw = LocalGw.current
    val tint = if (valid) gw.credit else gw.debit
    val soft = if (valid) gw.creditSoft else gw.debitSoft
    Row(
        modifier = Modifier
            .background(soft, RoundedCornerShape(percent = 50))
            .padding(horizontal = 9.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(Space.xs),
    ) {
        Icon(
            imageVector = if (valid) Icons.Filled.Check else Icons.Filled.Close,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(12.dp),
        )
        Text(label, color = tint, style = MaterialTheme.typography.labelSmall)
    }
}

/**
 * Оролтын сав — 52dp өндөр, дүрс + талбар + баталгаажуулалтын капсул.
 * Фокус дээр хүрээ нь брэнд рүү, 1.5dp болж зузаарна.
 */
@Composable
fun BrandInputCard(
    leadingIcon: ImageVector? = null,
    validation: BrandValidationState? = null,
    isFocused: Boolean = false,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    val gw = LocalGw.current
    val borderColor by animateColorAsState(
        targetValue = if (isFocused) gw.brand else gw.border,
        label = "input-border",
    )
    Row(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .background(gw.surface1, RoundedCornerShape(14.dp))
            .border(if (isFocused) 1.5.dp else 1.dp, borderColor, RoundedCornerShape(14.dp))
            .padding(horizontal = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (leadingIcon != null) {
            Icon(leadingIcon, contentDescription = null, tint = gw.fg3, modifier = Modifier.size(19.dp))
        }
        Box(Modifier.weight(1f)) { content() }
        if (validation != null) BrandValidationBadge(validation.label, validation.valid)
    }
}

// ── Самбарууд ──────────────────────────────────────────────────────────

/** Мэдээллийн самбар — 26dp брэндийн дөрвөлжин дотор цагаан хонх. */
@Composable
fun BrandInfoBanner(text: String, modifier: Modifier = Modifier) {
    val gw = LocalGw.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(gw.brandSoft, RoundedCornerShape(Radius.md))
            .border(1.dp, gw.brandLine, RoundedCornerShape(Radius.md))
            .padding(Space.md),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = Modifier.size(26.dp).background(gw.brand, RoundedCornerShape(Radius.sm)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Filled.Notifications, null, tint = Color.White, modifier = Modifier.size(14.dp))
        }
        Text(
            text = text,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = FontWeight.Normal, lineHeight = 17.sp,
            ),
            color = gw.fg2,
        )
    }
}

/** Алдаа/амжилтын мөр. */
@Composable
fun InlineBanner(text: String, isError: Boolean = true) {
    val gw = LocalGw.current
    val tint = if (isError) gw.debit else gw.credit
    val soft = if (isError) gw.debitSoft else gw.creditSoft
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(soft, RoundedCornerShape(Radius.md))
            .border(1.dp, tint.copy(alpha = 0.35f), RoundedCornerShape(Radius.md))
            .padding(Space.md),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(Space.sm),
    ) {
        Icon(
            if (isError) Icons.Filled.Warning else Icons.Filled.Check,
            contentDescription = null, tint = tint, modifier = Modifier.size(15.dp),
        )
        Text(
            text = text,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = FontWeight.Normal, lineHeight = 17.sp,
            ),
            color = gw.fg2,
        )
    }
}

/** Дэлгэцийн доод аюулгүйн мөр. */
@Composable
fun BrandSecurityFooter(text: String, modifier: Modifier = Modifier) {
    val gw = LocalGw.current
    Row(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Filled.Lock, null, tint = gw.fg3, modifier = Modifier.size(13.dp))
        Text(text, style = MaterialTheme.typography.labelSmall, color = gw.fg3, textAlign = TextAlign.Center)
    }
}

// ── Баталгаажуулах код ─────────────────────────────────────────────────
//
// Хоёр аппын хооронд ТУЛГАХ ёстой тоо тул тоо бүр өөрийн нүдэнд, monospace.

@Composable
fun BrandCodeRow(code: String, modifier: Modifier = Modifier) {
    val gw = LocalGw.current
    // Mobile шугамын `.code span`: 50×60, 14dp радиус, --bg дэвсгэр, 1.5dp --s3 хүрээ.
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        code.forEach { digit ->
            Box(
                modifier = Modifier
                    .size(width = 50.dp, height = 60.dp)
                    .background(gw.bg, RoundedCornerShape(14.dp))
                    .border(1.5.dp, gw.surface3, RoundedCornerShape(14.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    digit.toString(),
                    fontSize = 30.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = gw.fg1,
                )
            }
        }
    }
}

// ── Товчнууд ───────────────────────────────────────────────────────────

/**
 * Үндсэн CTA — 56dp өндөр брэндийн блок. Ачаалж байх үед шошгыг спиннер
 * СОЛИНО: сүлжээний эргэлтийн дунд хоёр дахь даралт давхар session үүсгэхгүй.
 */
@Composable
fun LoadingPrimaryButton(
    label: String,
    isLoading: Boolean = false,
    enabled: Boolean = true,
    leadingIcon: ImageVector? = Icons.AutoMirrored.Filled.ArrowForward,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val gw = LocalGw.current
    val active = enabled && !isLoading
    Box(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(if (enabled) gw.brand else gw.brand.copy(alpha = 0.4f))
            .then(if (active) Modifier.clickableRow(onClick) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        if (isLoading) {
            CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
        } else {
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (leadingIcon != null) {
                    Icon(leadingIcon, null, tint = Color.White, modifier = Modifier.size(20.dp))
                }
                Text(label, style = MaterialTheme.typography.titleMedium, color = Color.White)
            }
        }
    }
}

/** Хуучин нэр — дуудлагын талбарууд хэвээр ажиллана. */
@Composable
fun PrimaryButton(text: String, enabled: Boolean = true, onClick: () -> Unit) =
    LoadingPrimaryButton(label = text, enabled = enabled, onClick = onClick)

/** Хоёрдогч товч — хүрээтэй, дэвсгэргүй. */
@Composable
fun SecondaryButton(
    text: String,
    enabled: Boolean = true,
    tone: Color? = null,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val gw = LocalGw.current
    val fg = if (enabled) (tone ?: gw.fg1) else gw.fg4
    Box(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(14.dp))
            .border(1.dp, if (enabled) gw.borderStrong else gw.border, RoundedCornerShape(14.dp))
            .then(if (enabled) Modifier.clickableRow(onClick) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge, color = fg)
    }
}

/** Тексттэй холбоос маягийн товч. */
@Composable
fun BrandLinkButton(text: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    val gw = LocalGw.current
    Text(
        text = text,
        style = MaterialTheme.typography.labelMedium,
        color = gw.brand,
        modifier = modifier.clickableRow(onClick).padding(vertical = Space.sm, horizontal = Space.xs),
    )
}

private fun Modifier.clickableRow(onClick: () -> Unit): Modifier = this.clickable(onClick = onClick)

// ── Mobile шугамын примитивүүд (самбарын `.cta`, `.ib`, `.av`) ──────────

enum class LineButtonStyle { PRIMARY, SECONDARY, LIGHT }

/** `.cta`: 56dp, 14dp радиус. PRIMARY = брэнд + сүүдэр, SECONDARY = цагаан + --s3 хүрээ, LIGHT = харанхуй дэвсгэр дээрх цагаан. */
@Composable
fun LineButton(
    text: String,
    icon: ImageVector? = null,
    style: LineButtonStyle = LineButtonStyle.PRIMARY,
    enabled: Boolean = true,
    loading: Boolean = false,
    height: Dp = 56.dp,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val gw = LocalGw.current
    val shape = RoundedCornerShape(14.dp)
    val (bg, fg) = when (style) {
        LineButtonStyle.PRIMARY -> gw.brand to Color.White
        LineButtonStyle.SECONDARY -> gw.surface1 to gw.fg1
        LineButtonStyle.LIGHT -> Color.White to gw.brandDeep
    }
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .then(if (style == LineButtonStyle.PRIMARY && enabled) Modifier.shadow(8.dp, shape, ambientColor = gw.brand, spotColor = gw.brand) else Modifier)
            .clip(shape)
            .background(bg)
            .then(if (style == LineButtonStyle.SECONDARY) Modifier.border(1.dp, gw.surface3, shape) else Modifier)
            .alpha(if (enabled) 1f else 0.45f)
            .then(if (enabled && !loading) Modifier.clickable(onClick = onClick) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        if (loading) {
            CircularProgressIndicator(color = fg, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalAlignment = Alignment.CenterVertically) {
                if (icon != null) Icon(icon, null, tint = fg, modifier = Modifier.size(18.dp))
                Text(text, fontFamily = MaterialTheme.typography.labelLarge.fontFamily, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = fg)
            }
        }
    }
}

/** `.ib`: 38dp, 12dp радиус. `dark` нь навигийн дэвсгэр дээрх (скан) хувилбар. */
@Composable
fun LineIconButton(icon: ImageVector, contentDescription: String?, dark: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    val gw = LocalGw.current
    val shape = RoundedCornerShape(12.dp)
    Box(
        Modifier
            .size(38.dp)
            .clip(shape)
            .background(if (dark) Color.White.copy(alpha = 0.12f) else gw.surface1)
            .border(1.dp, if (dark) Color.White.copy(alpha = 0.16f) else gw.surface3, shape)
            .then(if (enabled) Modifier.clickable(onClick = onClick) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription, tint = when { dark -> Color.White; enabled -> gw.fg1; else -> gw.fg4 }, modifier = Modifier.size(20.dp))
    }
}

/** `.av`: брэндийн градиент дугуй, нэрийн эхний үсгүүд. */
@Composable
fun Avatar(name: String, size: Dp = 44.dp) {
    Box(
        Modifier.size(size).background(Brush.linearGradient(listOf(GwBrandHi, GwBrandDeep)), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Text(initials(name), color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size.value * 0.34f).sp,
             fontFamily = MaterialTheme.typography.labelLarge.fontFamily)
    }
}

/** Харанхуй дэлгэцийн (түгжээ, скан) үед системийн мөрийн дүрсийг цагаан болгоно; гарахад сэргээнэ. */
@Composable
fun DarkSystemBars() {
    val view = LocalView.current
    DisposableEffect(view) {
        val window = (view.context as? android.app.Activity)?.window
        val controller = window?.let { WindowCompat.getInsetsController(it, view) }
        val before = controller?.isAppearanceLightStatusBars
        controller?.isAppearanceLightStatusBars = false
        onDispose { if (before != null) controller.isAppearanceLightStatusBars = before }
    }
}

/** «Цэнддорж Эрдэнэбат» → «ЦЭ». */
fun initials(name: String): String =
    name.split(' ').filter { it.isNotEmpty() }.take(2).map { it.first() }.joinToString("").uppercase()

/** «АА00112233» → «АА••••2233»; богино утгыг бүтнээр нь нуухгүй, хоосон бол хоосон. */
fun maskMiddle(value: String): String =
    if (value.length <= 6) value else value.take(2) + "••••" + value.takeLast(4)

