package mn.gerege.nexus.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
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
 * Утасны дүрсийн сан — нэвтрэх, түгжээ, сүлжээгүй дэлгэцийн примитивүүд.
 * Өнгө нь `LocalGw`-гээс (`ui/theme/Gw.kt`).
 */

/** Алдаа/амжилтын мөр. */
@Composable
fun InlineBanner(text: String) {
    val gw = LocalGw.current
    val tint = gw.debit
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(gw.debitSoft, RoundedCornerShape(Radius.md))
            .border(1.dp, tint.copy(alpha = 0.35f), RoundedCornerShape(Radius.md))
            .padding(Space.md),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(Space.sm),
    ) {
        Icon(
            Icons.Filled.Warning,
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

// ── Mobile шугамын примитивүүд (самбарын `.cta`, `.ib`, `.av`) ──────────

enum class LineButtonStyle { PRIMARY, SECONDARY, LIGHT }

/** `.cta`: 56dp, 14dp радиус. PRIMARY = брэнд + сүүдэр, SECONDARY = цагаан + --s3 хүрээ, LIGHT = харанхуй дэвсгэр дээрх цагаан. */
@Composable
fun LineButton(
    text: String,
    icon: ImageVector? = null,
    style: LineButtonStyle = LineButtonStyle.PRIMARY,
    enabled: Boolean = true,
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
            .height(56.dp)
            .then(if (style == LineButtonStyle.PRIMARY && enabled) Modifier.shadow(8.dp, shape, ambientColor = gw.brand, spotColor = gw.brand) else Modifier)
            .clip(shape)
            .background(bg)
            .then(if (style == LineButtonStyle.SECONDARY) Modifier.border(1.dp, gw.surface3, shape) else Modifier)
            .alpha(if (enabled) 1f else 0.45f)
            .then(if (enabled) Modifier.clickable(onClick = onClick) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalAlignment = Alignment.CenterVertically) {
            if (icon != null) Icon(icon, null, tint = fg, modifier = Modifier.size(18.dp))
            Text(text, fontFamily = MaterialTheme.typography.labelLarge.fontFamily, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = fg)
        }
    }
}

/** `.ib`: 38dp, 12dp радиус. */
@Composable
fun LineIconButton(icon: ImageVector, contentDescription: String?, enabled: Boolean = true, onClick: () -> Unit) {
    val gw = LocalGw.current
    val shape = RoundedCornerShape(12.dp)
    Box(
        Modifier
            .size(38.dp)
            .clip(shape)
            .background(gw.surface1)
            .border(1.dp, gw.surface3, shape)
            .then(if (enabled) Modifier.clickable(onClick = onClick) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription, tint = if (enabled) gw.fg1 else gw.fg4, modifier = Modifier.size(20.dp))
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

/** Харанхуй дэлгэцийн (түгжээ) үед системийн мөрийн дүрсийг цагаан болгоно; гарахад сэргээнэ. */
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

