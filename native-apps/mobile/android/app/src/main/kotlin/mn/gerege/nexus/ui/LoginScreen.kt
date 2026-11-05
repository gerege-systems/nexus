package mn.gerege.nexus.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.ClickableText
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import mn.gerege.nexus.R
import mn.gerege.nexus.net.StoredIdentity
import mn.gerege.nexus.ui.components.initials
import mn.gerege.nexus.ui.theme.Montserrat

// «22 · Утас — нэвтрэх» загварын өнгө — зөвхөн энэ дэлгэцэд.
private val Sky = Color(0xFF070B22)
private val Accent = Color(0xFF2F4FE0)
private val Line = Color(0xFF9FB0FF)
private val Pale = Color(0xFFC7D0FF)
private val Dim = Color(0xFF7F8BC4)
private const val DOCS = "https://docs.nexus.gerege.net"

/**
 * Нэвтрэх дэлгэц — iOS-ийн `MobileLoginView`-тэй ижил («22 · Утас — нэвтрэх»):
 * шөнийн тэнгэр, тойрог зам, лого; доор нь e-ID товч → `EidLoginSheet` (вэбийн
 * `eid-login.js`-ийн native хувилбар). Утсан дээр session-ийг e-ID Mongolia апп
 * руу шууд шилжүүлнэ (app-to-app); апп байхгүй бол регистрийн дугаараар.
 *
 * Түгжээ ч мөн энэ дэлгэц: `onUnlock` өгөгдвөл (нэвтэрсэн хүн байна) нэр нь,
 * «Биометрээр нэвтрэх», e-ID, «Өөр бүртгэлээр нэвтрэх» гарч, нээгдмэгц нэг удаа асууна.
 */
@Composable
fun LoginScreen(state: AppState, onUnlock: (() -> Unit)? = null) {
    var showSignIn by remember { mutableStateOf(false) }
    if (onUnlock != null) LaunchedEffect(Unit) { onUnlock() }

    BoxWithConstraints(
        Modifier.fillMaxSize()
            // As the lock it lies over the shell: hit here so nothing reaches it.
            .pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }
            .background(Sky),
    ) {
        Sky(Modifier.width(maxWidth).height(maxWidth * 560f / 390f))
        Column(
            Modifier.fillMaxSize().systemBarsPadding().padding(start = 24.dp, end = 24.dp, bottom = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Header(Modifier.padding(top = 4.dp))
            Hero(Modifier.weight(1f).padding(top = 24.dp))
            Column(
                Modifier.fillMaxWidth().heightIn(min = 300.dp)
                    // The text and buttons sit over the picture: the grid fades out behind them.
                    .drawBehind {
                        val top = -60.dp.toPx(); val side = 24.dp.toPx()
                        drawRect(Brush.verticalGradient(listOf(Sky.copy(alpha = 0f), Sky), startY = top, endY = 0f),
                                 topLeft = Offset(-side, top), size = Size(size.width + 2 * side, -top))
                        drawRect(Sky, topLeft = Offset(-side, 0f), size = Size(size.width + 2 * side, size.height + 200.dp.toPx()))
                    },
                verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.Bottom),
            ) {
                val identity = state.identity
                if (onUnlock != null && identity != null) {
                    Returning(identity, onUnlock, onEid = { showSignIn = true }, onOther = state::logout)
                    Spacer(Modifier.height(12.dp))
                } else {
                    // The e-ID button, lifted well off the screen's foot: the fine print.
                    Primary({ showSignIn = true }) { EidLabel(Color.White, 17.dp, 16.sp, FontWeight.Bold) }
                    Spacer(Modifier.height(108.dp))
                    FinePrint(Modifier.padding(bottom = 8.dp))
                }
            }
        }
    }

    if (showSignIn) {
        EidLoginSheet(
            onSuccess = { person ->
                // Нэр нь платформоос МОНГОЛООР ирнэ.
                state.didLogin(StoredIdentity(
                    fullName = person.mongolianName.orEmpty(),
                    civilId = person.civilId.orEmpty(),
                    nationalId = person.regNumber.orEmpty(),
                ))
            },
            onDismiss = { showSignIn = false },
        )
    }
}

@Composable
private fun Hero(modifier: Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically)) {
        Image(painterResource(R.drawable.nexus_mark), null,
              Modifier.size(84.dp).shadow(22.dp, CircleShape, ambientColor = Color(0xFF506EFF), spotColor = Color(0xFF506EFF)))
        Text(AppConfig.BRAND_NAME, color = Color.White, fontSize = 40.sp, fontWeight = FontWeight.ExtraBold,
             letterSpacing = (-1.4).sp, fontFamily = Montserrat, maxLines = 1)
        Text(buildAnnotatedString {
            withStyle(SpanStyle(color = Pale)) { append(stringResource(R.string.Login_TagA)); append("\n") }
            withStyle(SpanStyle(color = Color(0xFF7F90E8))) { append(stringResource(R.string.Login_TagB)) }
        }, fontSize = 18.sp, lineHeight = 25.sp, fontWeight = FontWeight.SemiBold, fontFamily = Montserrat, textAlign = TextAlign.Center)
    }
}

@Composable
private fun Returning(identity: StoredIdentity, onUnlock: () -> Unit, onEid: () -> Unit, onOther: () -> Unit) {
    val card = RoundedCornerShape(18.dp)
    Row(
        Modifier.fillMaxWidth().padding(bottom = 4.dp).clip(card).background(Color(0xBF10173A))
            .border(1.dp, Line.copy(alpha = 0.2f), card).padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.size(42.dp).background(Accent, CircleShape), contentAlignment = Alignment.Center) {
            Text(initials(identity.fullName), color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(stringResource(R.string.Login_Welcome), color = Color(0xFF9AA7E6), fontSize = 13.sp, fontFamily = Montserrat)
            Text(identity.fullName, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat,
                 maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Box(Modifier.size(26.dp).background(Color(0xFF173A2F), CircleShape), contentAlignment = Alignment.Center) {
            Icon(Icons.Outlined.VerifiedUser, null, tint = Color(0xFF4CD29A), modifier = Modifier.size(14.dp))
        }
    }
    Primary(onUnlock) {
        Icon(Icons.Filled.Fingerprint, null, tint = Color.White, modifier = Modifier.size(22.dp))
        Text(stringResource(R.string.Login_Biometric), color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
    }
    val shape = RoundedCornerShape(16.dp)
    Row(
        Modifier.fillMaxWidth().height(52.dp).clip(shape).background(Color.White.copy(alpha = 0.04f))
            .border(1.dp, Line.copy(alpha = 0.28f), shape).clickable(onClick = onEid),
        horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically,
    ) { EidLabel(Color(0xFFDFE4FF), 15.dp, 15.sp, FontWeight.SemiBold) }
    Text(stringResource(R.string.Login_Other), color = Color(0xFF9AA7E6), fontSize = 14.sp, fontWeight = FontWeight.Medium,
         fontFamily = Montserrat, textAlign = TextAlign.Center,
         modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).clickable(onClick = onOther).padding(vertical = 9.dp))
}

/** A first sign-in's fine print, the screen's foot: terms and privacy as links. */
@Composable
private fun FinePrint(modifier: Modifier) {
    val context = LocalContext.current
    val text = buildAnnotatedString {
        append(stringResource(R.string.Login_Fine)); append(" ")
        pushStringAnnotation("url", DOCS); withStyle(SpanStyle(color = Line, fontWeight = FontWeight.Medium)) { append(stringResource(R.string.Login_Terms)) }; pop()
        append(" · ")
        pushStringAnnotation("url", DOCS); withStyle(SpanStyle(color = Line, fontWeight = FontWeight.Medium)) { append(stringResource(R.string.Login_Privacy)) }; pop()
    }
    @Suppress("DEPRECATION")
    ClickableText(
        text, modifier.fillMaxWidth(),
        style = TextStyle(color = Dim, fontSize = 12.sp, lineHeight = 18.sp, fontFamily = Montserrat, textAlign = TextAlign.Center),
    ) { at ->
        text.getStringAnnotations("url", at, at).firstOrNull()?.let {
            runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(it.item))) }
        }
    }
}

@Composable
private fun EidLabel(tint: Color, height: Dp, size: androidx.compose.ui.unit.TextUnit, weight: FontWeight) {
    Icon(painterResource(R.drawable.eid_wordmark), "e-ID", tint = tint, modifier = Modifier.size(height * 2.8f, height))
    Box(Modifier.size(1.dp, height + 3.dp).background(Color.White.copy(alpha = 0.32f)))
    Text(stringResource(R.string.Widget_SignIn), color = tint, fontSize = size, fontWeight = weight, fontFamily = Montserrat)
}

/** The design's main button: 56dp, 16dp corners, a blue glow. */
@Composable
private fun Primary(onClick: () -> Unit, content: @Composable RowScope.() -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    Row(
        Modifier.fillMaxWidth().height(56.dp).shadow(14.dp, shape, ambientColor = Accent, spotColor = Accent)
            .clip(shape).background(Accent).clickable(onClick = onClick),
        horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically,
        content = content,
    )
}

/**
 * The screen's top row: GEREGE ECO SYSTEM on the left, the language as an МН / EN
 * switch on the right. The choice is the app's locale (Android 13+, `LocaleManager`,
 * `res/xml/locales_config.xml`); the system recreates the activity in the new
 * language. Below 13 there is no per-app language, so no switch.
 */
@Composable
private fun Header(modifier: Modifier) {
    Row(modifier.fillMaxWidth().heightIn(min = 36.dp), verticalAlignment = Alignment.CenterVertically) {
        Text("GEREGE ECO SYSTEM", color = Dim, fontSize = 12.5.sp, letterSpacing = 0.75.sp, fontFamily = Montserrat)
        Spacer(Modifier.weight(1f))
        if (android.os.Build.VERSION.SDK_INT >= 33) LanguageSwitch()
    }
}

@androidx.annotation.RequiresApi(33)
@Composable
private fun LanguageSwitch() {
    val context = LocalContext.current
    val current = context.resources.configuration.locales[0].language
    Row(
        Modifier.clip(CircleShape).background(Color.White.copy(alpha = 0.05f))
            .border(1.dp, Line.copy(alpha = 0.22f), CircleShape).padding(3.dp),
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        for ((tag, label) in listOf("mn" to "МН", "en" to "EN")) {
            val on = current == tag
            Box(
                Modifier.size(40.dp, 28.dp).clip(CircleShape).background(if (on) Accent else Color.Transparent)
                    .clickable(enabled = !on) {
                        context.getSystemService(android.app.LocaleManager::class.java)
                            ?.applicationLocales = android.os.LocaleList.forLanguageTags(tag)
                    }
                    .semantics { selected = on; contentDescription = if (tag == "mn") "Монгол" else "English" },
                contentAlignment = Alignment.Center,
            ) {
                Text(label, color = if (on) Color.White else Color(0xFFA9B3E0), fontSize = 12.sp,
                     fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp, fontFamily = Montserrat)
            }
        }
    }
}

/** The design's 390×560 artwork, scaled to the screen's width. */
@Composable
private fun Sky(modifier: Modifier) {
    Canvas(modifier) {
        val k = size.width / 390f
        scale(k, k, pivot = Offset.Zero) {
            for (s in STARS) drawCircle(Color.White.copy(alpha = s[3]), radius = s[2], center = Offset(s[0], s[1]))
            // The glow: an ellipse 55% of the width and height, centred at 50% / 45%.
            scale(1f, 560f / 390f, pivot = Offset(195f, 252f)) {
                drawCircle(Brush.radialGradient(
                    0f to Color(0xFF3A56FF).copy(alpha = 0.55f), 0.45f to Color(0xFF2335B8).copy(alpha = 0.18f), 1f to Sky.copy(alpha = 0f),
                    center = Offset(195f, 252f), radius = 0.55f * 390f,
                ), radius = 0.55f * 390f, center = Offset(195f, 252f))
            }
            val floor = Brush.verticalGradient(listOf(Color(0x005F7BFF), Color(0x735F7BFF)), startY = 430f, endY = 560f)
            for (i in 0..20) drawLine(floor, Offset(145f + 5 * i, 430f), Offset(-355f + 55 * i, 560f), 1f)
            for (y in floatArrayOf(430f, 437f, 446.8f, 460.5f, 479.7f, 506.6f, 544.3f)) drawLine(floor, Offset(0f, y), Offset(390f, y), 1f)
            drawLine(Color(0xFF7D93FF).copy(alpha = 0.5f), Offset(0f, 430f), Offset(390f, 430f), 1f)
            rotate(-14f, pivot = Offset(195f, 250f)) {
                for ((r, o) in listOf(Pair(Size(210f, 79.8f), 0.55f), Pair(Size(300f, 114f), 0.38f), Pair(Size(400f, 152f), 0.24f))) {
                    drawOval(Color(0xFF5F7BFF).copy(alpha = o), topLeft = Offset(195f - r.width / 2, 250f - r.height / 2), size = r, style = Stroke(1f))
                }
            }
            for (p in listOf(Offset(288.1f, 247.4f), Offset(53.5f, 265.2f), Offset(113.9f, 338.1f))) {
                drawCircle(Line, 3f, p)
                drawCircle(Line.copy(alpha = 0.35f), 8f, p, style = Stroke(1f))
            }
        }
    }
}

/** x, y, radius, opacity — the design's stars, in its 390×560 space. */
private val STARS = arrayOf(
    floatArrayOf(92.8f, 228.6f, 1.0f, 0.75f), floatArrayOf(184.9f, 244.0f, 0.6f, 0.75f), floatArrayOf(183.0f, 231.3f, 0.8f, 0.80f), floatArrayOf(183.4f, 351.3f, 1.2f, 0.44f), floatArrayOf(335.8f, 97.4f, 0.8f, 0.72f), floatArrayOf(204.0f, 311.3f, 0.6f, 0.30f),
    floatArrayOf(373.4f, 18.0f, 0.6f, 0.69f), floatArrayOf(105.1f, 249.8f, 1.2f, 0.63f), floatArrayOf(359.2f, 165.9f, 1.2f, 0.78f), floatArrayOf(52.3f, 153.5f, 0.6f, 0.28f), floatArrayOf(84.6f, 405.5f, 1.2f, 0.67f), floatArrayOf(333.5f, 176.9f, 1.2f, 0.54f),
    floatArrayOf(208.3f, 171.2f, 0.8f, 0.74f), floatArrayOf(266.0f, 390.2f, 1.0f, 0.79f), floatArrayOf(261.8f, 68.5f, 1.0f, 0.78f), floatArrayOf(352.8f, 239.0f, 0.8f, 0.58f), floatArrayOf(385.3f, 112.2f, 0.6f, 0.24f), floatArrayOf(333.0f, 415.7f, 0.6f, 0.41f),
    floatArrayOf(26.0f, 376.8f, 0.6f, 0.38f), floatArrayOf(299.8f, 366.6f, 0.6f, 0.56f), floatArrayOf(297.0f, 158.7f, 1.0f, 0.53f), floatArrayOf(359.5f, 117.2f, 0.8f, 0.80f), floatArrayOf(120.8f, 32.3f, 0.6f, 0.77f), floatArrayOf(378.9f, 122.5f, 1.0f, 0.29f),
    floatArrayOf(16.5f, 364.5f, 1.0f, 0.42f), floatArrayOf(53.9f, 361.9f, 1.2f, 0.48f), floatArrayOf(202.8f, 270.4f, 0.6f, 0.57f), floatArrayOf(366.8f, 213.0f, 1.2f, 0.58f), floatArrayOf(279.1f, 393.3f, 1.2f, 0.79f), floatArrayOf(203.2f, 230.3f, 0.6f, 0.67f),
    floatArrayOf(385.1f, 132.2f, 1.2f, 0.57f), floatArrayOf(246.6f, 25.2f, 1.0f, 0.48f), floatArrayOf(264.9f, 148.1f, 1.0f, 0.64f), floatArrayOf(8.7f, 25.4f, 0.6f, 0.78f), floatArrayOf(97.9f, 191.7f, 1.0f, 0.31f), floatArrayOf(72.2f, 318.4f, 1.0f, 0.38f),
    floatArrayOf(147.1f, 324.4f, 0.6f, 0.78f), floatArrayOf(266.7f, 55.2f, 0.8f, 0.59f), floatArrayOf(105.1f, 137.7f, 1.2f, 0.59f), floatArrayOf(37.8f, 252.3f, 1.0f, 0.60f), floatArrayOf(87.5f, 340.1f, 0.8f, 0.25f), floatArrayOf(289.4f, 91.6f, 1.2f, 0.36f),
    floatArrayOf(306.9f, 14.2f, 0.8f, 0.39f), floatArrayOf(326.1f, 241.4f, 1.0f, 0.40f), floatArrayOf(322.9f, 35.9f, 1.0f, 0.55f), floatArrayOf(164.3f, 217.7f, 1.0f, 0.48f), floatArrayOf(247.3f, 122.0f, 1.2f, 0.22f), floatArrayOf(161.2f, 83.8f, 1.2f, 0.77f),
    floatArrayOf(343.2f, 414.5f, 1.2f, 0.54f), floatArrayOf(384.4f, 301.2f, 0.6f, 0.65f), floatArrayOf(326.3f, 278.5f, 1.0f, 0.53f), floatArrayOf(347.0f, 361.8f, 1.0f, 0.27f), floatArrayOf(95.4f, 14.8f, 0.8f, 0.74f), floatArrayOf(350.9f, 242.3f, 0.6f, 0.49f),
    floatArrayOf(47.1f, 211.3f, 0.8f, 0.60f), floatArrayOf(204.7f, 173.8f, 0.6f, 0.40f), floatArrayOf(98.5f, 361.9f, 1.2f, 0.69f), floatArrayOf(23.9f, 92.7f, 0.6f, 0.52f), floatArrayOf(318.6f, 71.9f, 1.0f, 0.75f), floatArrayOf(314.4f, 345.9f, 0.6f, 0.49f),
)
