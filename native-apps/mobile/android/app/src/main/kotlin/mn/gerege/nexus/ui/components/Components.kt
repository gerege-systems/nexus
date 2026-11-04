package mn.gerege.nexus.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mn.gerege.nexus.ui.theme.GwBrandDeep
import mn.gerege.nexus.ui.theme.GwBrandHi
import mn.gerege.nexus.ui.theme.LocalGw

/**
 * Утасны дүрсийн сан — түгжээ, сүлжээгүй дэлгэцийн примитивүүд.
 * Өнгө нь `LocalGw`-гээс (`ui/theme/Gw.kt`).
 */

// ── Mobile шугамын примитивүүд (самбарын `.ib`, `.av`) ──────────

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

/** «Цэнддорж Эрдэнэбат» → «ЦЭ». */
fun initials(name: String): String =
    name.split(' ').filter { it.isNotEmpty() }.take(2).map { it.first() }.joinToString("").uppercase()

/** «АА00112233» → «АА••••2233»; богино утгыг бүтнээр нь нуухгүй, хоосон бол хоосон. */
fun maskMiddle(value: String): String =
    if (value.length <= 6) value else value.take(2) + "••••" + value.takeLast(4)

