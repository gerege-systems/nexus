package mn.gerege.nexus.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Build
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import mn.gerege.nexus.R
import mn.gerege.nexus.net.StoredIdentity
import mn.gerege.nexus.ui.components.*
import mn.gerege.nexus.ui.theme.LocalGw
import mn.gerege.nexus.ui.theme.Montserrat

/**
 * Нэвтрэх дэлгэц — iOS-ийн `MobileLoginView`-тэй ижил: мэндчилгээ, e-ID товч →
 * `EidLoginSheet` (вэбийн `eid-login.js`-ийн native хувилбар). Утсан дээр
 * зөвшөөрөгч нь өөрөө тэр утас тул session-ийг e-ID Mongolia апп руу шууд
 * шилжүүлнэ (app-to-app); апп байхгүй бол регистрийн дугаараар.
 *
 * Түгжээ ч мөн энэ дэлгэц: `onUnlock` өгөгдвөл (нэвтэрсэн хүн байна) товчны
 * оронд ганц биометрийн дүрс гарч, нээгдмэгц нэг удаа асууна.
 */
@Composable
fun LoginScreen(state: AppState, onUnlock: (() -> Unit)? = null) {
    val gw = LocalGw.current
    var showSignIn by remember { mutableStateOf(false) }
    if (onUnlock != null) LaunchedEffect(Unit) { onUnlock() }

    Column(
        modifier = Modifier
            .fillMaxSize()
            // As the lock it lies over the shell: hit here so nothing reaches it.
            .pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }
            .background(gw.bg)
            .systemBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(start = 20.dp, end = 20.dp, top = 30.dp),
        // Хэлний товчийг доод ирмэгт: fillMaxSize нь гүйлгэх агуулгын доод өндрийг
        // дэлгэцээр барьдаг тул SpaceBetween ажиллана.
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Column {
            // `.lgtop`: the site's 3D Nexus mark (as on the launcher icon) + «Gerege **Nexus**».
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Image(painterResource(R.drawable.nexus_mark), null, Modifier.size(44.dp))
                val words = AppConfig.BRAND_NAME.trim().split(' ')
                Text(buildAnnotatedString {
                    if (words.size > 1) append(words.dropLast(1).joinToString(" ") + " ")
                    withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(words.last()) }
                }, fontFamily = Montserrat, fontWeight = FontWeight.SemiBold, fontSize = 17.sp, color = gw.fg1)
            }
            Text(stringResource(R.string.Login_Welcome), fontFamily = Montserrat, fontWeight = FontWeight.Bold,
                 fontSize = 28.sp, letterSpacing = (-0.5).sp, color = gw.fg1, modifier = Modifier.padding(top = 30.dp))
            Text(stringResource(R.string.Login_Lead), fontFamily = Montserrat, fontWeight = FontWeight.Medium,
                 fontSize = 13.sp, lineHeight = 19.sp, color = gw.fg3, modifier = Modifier.padding(top = 6.dp))
            if (onUnlock != null) {
                Box(Modifier.padding(top = 22.dp).fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Box(
                        Modifier.size(72.dp).clip(RoundedCornerShape(20.dp)).background(gw.surface1)
                            .border(1.dp, gw.surface3, RoundedCornerShape(20.dp)).clickable(onClick = onUnlock),
                        contentAlignment = Alignment.Center,
                    ) { Icon(Icons.Filled.Fingerprint, stringResource(R.string.Lock_Biometric), tint = gw.brand, modifier = Modifier.size(36.dp)) }
                }
            } else {
                EidLoginButton(Modifier.padding(top = 22.dp)) { showSignIn = true }
            }
        }
        LanguagePill(Modifier.padding(top = 24.dp, bottom = 12.dp))
    }

    if (showSignIn) {
        EidLoginSheet(
            onSuccess = { person ->
                // Нэр нь платформоос МОНГОЛООР ирнэ.
                val identity = StoredIdentity(
                    fullName = person.mongolianName.orEmpty(),
                    civilId = person.civilId.orEmpty(),
                    nationalId = person.regNumber.orEmpty(),
                )
                state.didLogin(identity)
            },
            onDismiss = { showSignIn = false },
        )
    }
}

/**
 * `.pill` «Монгол ⌄»: хэлийг Android-д систем шийднэ — аппын хэлний системийн
 * тохиргоо руу хөтөлнө (Android 13+, `res/xml/locales_config.xml`). Түүнээс доош
 * тэр тохиргоо байхгүй тул товч гарахгүй.
 */
@Composable
private fun LanguagePill(modifier: Modifier = Modifier) {
    if (android.os.Build.VERSION.SDK_INT < 33) return
    val gw = LocalGw.current
    val context = LocalContext.current
    val locale = context.resources.configuration.locales[0]
    Row(
        modifier.height(32.dp).clip(RoundedCornerShape(10.dp)).background(gw.surface1)
            .border(1.dp, gw.surface3, RoundedCornerShape(10.dp))
            .clickable {
                runCatching {
                    context.startActivity(Intent(android.provider.Settings.ACTION_APP_LOCALE_SETTINGS,
                                                 Uri.fromParts("package", context.packageName, null)))
                }
            }
            .padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Icon(Icons.Outlined.Language, null, tint = gw.fg1, modifier = Modifier.size(14.dp))
        Text(locale.getDisplayLanguage(locale).replaceFirstChar { it.titlecase(locale) }, fontFamily = Montserrat,
             fontWeight = FontWeight.Bold, fontSize = 12.sp, color = gw.fg1)
        Icon(Icons.Filled.KeyboardArrowDown, null, tint = gw.fg3, modifier = Modifier.size(14.dp))
    }
}
