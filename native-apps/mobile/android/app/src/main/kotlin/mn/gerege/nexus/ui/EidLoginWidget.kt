package mn.gerege.nexus.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.Badge
import androidx.compose.material.icons.outlined.Business
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.selection.selectable
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.PhoneAndroid
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.foundation.Canvas
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.material.icons.outlined.QrCode
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.selects.select
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.R
import mn.gerege.nexus.net.ApiClient
import mn.gerege.nexus.net.AuthIdentity
import mn.gerege.nexus.net.AuthResult
import mn.gerege.nexus.net.AuthSession
import java.time.OffsetDateTime

/*
 * e-ID Mongolia's sign-in widget, native: the web's `frontend/public/eid-login.js`
 * (and the Apple clients' `EIDLoginWidget.swift`) in Compose — the same button,
 * the same dialog, on the same `/api/v1/auth/eid/…` routes. Keep them alike.
 *
 * As on the web, only a PHONE holds the eID app: there the session is handed to
 * the app at once and «e-ID Mongolia апп-аар нээх» hands it over again. A tablet
 * (smallest width ≥ 600dp) is a second screen and gets the QR, like a desktop.
 */

/** The widget's --w-* palette, light and dark. */
private class W(dark: Boolean) {
    val a = Color(0xFF1557C0)
    val a2 = Color(0xFF4F93FF)
    val fg = if (dark) Color(0xFFEEF2F8) else Color(0xFF0F2A3D)
    val ink2 = if (dark) Color(0xFFCDD6E6) else Color(0xFF2B3B55)
    val mu = if (dark) Color(0xFFA3AFC6) else Color(0xFF4A5872)
    val sub = if (dark) Color(0xFF7F8AA3) else Color(0xFF7A85A0)
    val s = if (dark) Color(0xFF0F1A2A) else Color.White
    val s2 = if (dark) Color(0xFF0B1422) else Color(0xFFF4F7FC)
    val b = if (dark) Color(0xFF1F2C42) else Color(0xFFE6EBF4)
    val b3 = if (dark) Color(0xFF2A3A55) else Color(0xFFDCE3F0)
    val tint = if (dark) Color(0xFF13284D) else Color(0xFFE3EEFF)
    val codeTop = if (dark) Color(0xFF12223D) else Color(0xFFF2F7FF)
    val codeB = if (dark) Color(0xFF24406E) else Color(0xFFD3E1FB)
    val digitB = if (dark) Color(0xFF2A4677) else Color(0xFFCFDDF5)
    val track = if (dark) Color(0xFF1F2C42) else Color(0xFFE6ECF7)
    val ok = Color(0xFF0B7A53)
    val okBg = if (dark) Color(0xFF0B3324) else Color(0xFFE5F6EE)
    val warn = Color(0xFFB4570A)
    val warnBg = if (dark) Color(0xFF3A2108) else Color(0xFFFFF1E3)
    val warnFg = if (dark) Color(0xFFF6B26B) else Color(0xFF8A3F05)
    val err = if (dark) Color(0xFFFDA29B) else Color(0xFFB42318)
    val errBg = if (dark) Color(0xFF3B1210) else Color(0xFFFEF3F2)
    val headTop = if (dark) Color(0xFF132036) else Color(0xFFF5F9FF)
    val gradient = Brush.verticalGradient(listOf(a2, a))
}

private sealed interface Stage {
    data object Starting : Stage
    data class Waiting(val session: AuthSession) : Stage
    data object Registration : Stage
    data class Failed(val message: String) : Stage
    data object Done : Stage
}

private enum class Mode { APP, ID }

/**
 * What the sign-in was for besides signing in. The widget's «Байгууллага» chip
 * (on a tablet only: the organisation is registered where the QR is scanned)
 * asks the work area to open «register an organisation» once signed in — the
 * web's own dialog (/work?found=1), the same one the web widget's chip leads to.
 */
object SignInIntent {
    @Volatile var foundOrganisation = false

    /** Where the work area starts: /work, or /work?found=1 once, after the chip. */
    fun takeWorkPath(): String = (if (foundOrganisation) "/work?found=1" else "/work").also { foundOrganisation = false }
}

/** The dialog, as a bottom sheet. [onSuccess] gets a completed, verified sign-in. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EidLoginSheet(onSuccess: (AuthIdentity) -> Unit, onDismiss: () -> Unit) {
    val w = W(isSystemInDarkTheme())
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var mode by remember { mutableStateOf(Mode.APP) }
    var stage by remember { mutableStateOf<Stage>(Stage.Starting) }
    var remaining by remember { mutableLongStateOf(0L) }
    var total by remember { mutableLongStateOf(1L) }
    var deadline by remember { mutableLongStateOf(0L) }
    var nationalId by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf<String?>(null) }
    var devSent by remember { mutableStateOf(false) }
    var job by remember { mutableStateOf<Job?>(null) }
    val tablet = LocalConfiguration.current.smallestScreenWidthDp >= 600
    var qrText by remember { mutableStateOf<String?>(null) }
    var qrExpired by remember { mutableStateOf(false) }
    var organisation by remember { mutableStateOf(false).also { SignInIntent.foundOrganisation = false } }

    fun msg(id: Int) = context.getString(id)

    // e-ID Mongolia's schemes: `geregesmartid` before the rebrand, `eidmongolia` since.
    fun legacyIntent(sessionId: String): Intent? =
        listOf("geregesmartid", "eidmongolia").firstNotNullOfOrNull { scheme ->
            Intent(Intent.ACTION_VIEW, Uri.parse("$scheme://approve?sessionId=$sessionId"))
                .takeIf { it.resolveActivity(context.packageManager) != null }
        }

    fun showRegistration() {
        job?.cancel()
        mode = Mode.ID
        stage = Stage.Registration
    }

    // The core's `device_link` first (the browser opens the same), never in a
    // browser (REQUIRE_NON_BROWSER, API 30+); then the schemes. No app at all:
    // the registration number, approved on another device.
    fun openApp(session: AuthSession) {
        if (session.deviceLink != null && android.os.Build.VERSION.SDK_INT >= 30) {
            val link = Intent(Intent.ACTION_VIEW, Uri.parse(session.deviceLink)).addFlags(Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER)
            if (runCatching { context.startActivity(link) }.isSuccess) return
        }
        legacyIntent(session.sessionId)?.let { context.startActivity(it); return }
        showRegistration()
        notice = msg(R.string.Widget_NoApp)
    }

    fun finish(result: AuthResult?) {
        val person = result?.identity
        // A QR that ran out: covered, with a new one a tap away.
        if ((result == null || result.state == "EXPIRED") && tablet && mode == Mode.APP) {
            qrExpired = true
            return
        }
        stage = when {
            result == null || result.state == "EXPIRED" -> Stage.Failed(msg(R.string.Widget_Expired))
            result.state == "REFUSED" -> Stage.Failed(msg(R.string.Widget_Refused))
            !result.isComplete || person == null || !person.verified -> Stage.Failed(msg(R.string.Widget_Error))
            else -> Stage.Done.also { onSuccess(person) }
        }
    }

    /** Counts down and polls, whichever ends first. */
    fun wait(session: AuthSession) {
        job?.cancel()
        job = scope.launch {
            try {
                val result = coroutineScope {
                    val countdown = async {
                        while (remaining > 0) {
                            delay(1000)
                            remaining = maxOf(0, deadline - System.currentTimeMillis())
                        }
                        null
                    }
                    val poll = async { ApiClient.waitForPlatformAuth(session.sessionId, session.flowToken) }
                    // A v3 QR is valid for seconds: redrawn from the backend once a second.
                    val redraw = if (tablet && mode == Mode.APP && session.qrRefresh) launch {
                        while (true) {
                            delay(1000)
                            runCatching { ApiClient.authQr(session.sessionId, session.flowToken) }.getOrNull()?.let { qrText = it }
                        }
                    } else null
                    select<AuthResult?> {
                        countdown.onAwait { it }
                        poll.onAwait { it }
                    }.also { countdown.cancel(); poll.cancel(); redraw?.cancel() }
                }
                finish(result)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                stage = Stage.Failed(e.message ?: msg(R.string.Widget_Error))
            }
        }
    }

    fun begin(handOver: Boolean, start: suspend () -> AuthSession) {
        job?.cancel()
        stage = Stage.Starting
        devSent = false
        notice = null
        qrExpired = false
        qrText = null
        job = scope.launch {
            try {
                val session = start()
                deadline = session.expiresAt?.let { runCatching { OffsetDateTime.parse(it).toInstant().toEpochMilli() }.getOrNull() }
                    ?: (System.currentTimeMillis() + 180_000)
                total = maxOf(1, deadline - System.currentTimeMillis())
                remaining = total
                qrText = session.deviceLinkUrl
                stage = Stage.Waiting(session)
                wait(session)
                // On the phone that holds the app, hand the session over straight away.
                if (handOver && !tablet) openApp(session)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                stage = Stage.Failed(e.message ?: msg(R.string.Widget_Error))
            }
        }
    }

    fun startApp() {
        mode = Mode.APP
        begin(true) { ApiClient.authStart() }
    }

    fun sendRegistration() {
        val id = nationalId.trim().uppercase()
        if (id.length < 8) return
        begin(false) { ApiClient.authStartById(id) }
    }

    LaunchedEffect(Unit) { startApp() }
    // Back from the eID app: the poll may have been cut while away — take it up again.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { if (!qrExpired) (stage as? Stage.Waiting)?.let { wait(it.session) } }
    DisposableEffect(Unit) { onDispose { job?.cancel() } }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = w.s,
        contentColor = w.fg,
    ) {
        Column(Modifier.fillMaxWidth().navigationBarsPadding().imePadding()) {
            // Head — the wordmark, «Нэвтрэх» and the host, a status pill, close.
            Row(
                Modifier.fillMaxWidth().background(Brush.verticalGradient(listOf(w.headTop, w.s)))
                    .padding(start = 20.dp, end = 18.dp, top = 4.dp, bottom = 16.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Box(Modifier.background(if (w.s == Color.White) w.tint else Color.White, CircleShape).padding(horizontal = 14.dp, vertical = 12.dp)) {
                    Icon(painterResource(R.drawable.eid_wordmark), "e-ID", tint = Color(0xFF0F2A3D), modifier = Modifier.size(45.dp, 16.dp))
                }
                Column(Modifier.weight(1f)) {
                    Text(stringResource(R.string.Widget_SignIn), fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = w.fg)
                    Text(Uri.parse(AppConfig.baseUrl).host.orEmpty(), fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
                         fontFamily = FontFamily.Monospace, color = w.sub, maxLines = 1)
                }
                // «Хувь хүн | Байгууллага» — on a tablet, where the QR is scanned (SignInIntent).
                if (tablet) {
                    Row(
                        Modifier.clip(CircleShape).background(w.s2).border(1.dp, w.b, CircleShape).padding(3.dp),
                        horizontalArrangement = Arrangement.spacedBy(2.dp),
                    ) {
                        listOf(
                            Triple(false, Icons.Outlined.Person, R.string.Widget_Personal),
                            Triple(true, Icons.Outlined.Business, R.string.Widget_Organisation),
                        ).forEach { (value, glyph, label) ->
                            val on = organisation == value
                            Row(
                                Modifier.clip(CircleShape).background(if (on) w.s else Color.Transparent)
                                    .selectable(on, role = Role.RadioButton) { organisation = value; SignInIntent.foundOrganisation = value }
                                    .padding(horizontal = 12.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Icon(glyph, null, tint = if (on) w.a else w.mu, modifier = Modifier.size(15.dp))
                                Text(stringResource(label), fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = if (on) w.a else w.mu)
                            }
                        }
                    }
                }
                // The status pill — not on a phone: narrow, and the web hides it under 560px too.
                if (tablet) {
                    val pill = when {
                        qrExpired || stage is Stage.Failed -> Triple(R.string.Widget_ExpiredShort, w.warnBg, w.warnFg)
                        stage == Stage.Done -> Triple(R.string.Widget_Verified, w.okBg, w.ok)
                        stage == Stage.Registration -> null
                        else -> Triple(R.string.Widget_Waiting, w.tint, w.a)
                    }
                    pill?.let { (text, bg, fg) ->
                        Row(Modifier.background(bg, CircleShape).padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Box(Modifier.size(8.dp).background(fg, CircleShape))
                            Text(stringResource(text), fontSize = 12.5.sp, fontWeight = FontWeight.ExtraBold, color = fg)
                        }
                    }
                }
                Box(
                    Modifier.size(38.dp).clip(CircleShape).background(w.s).border(1.dp, w.b, CircleShape).clickable(onClick = onDismiss),
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.Filled.Close, stringResource(R.string.Widget_Close), tint = w.fg, modifier = Modifier.size(16.dp)) }
            }
            Box(Modifier.fillMaxWidth().height(1.dp).background(w.b))

            // Body.
            Column(Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()).padding(20.dp),
                   verticalArrangement = Arrangement.spacedBy(14.dp)) {
                when (val s = stage) {
                    Stage.Starting -> Row(Modifier.fillMaxWidth().padding(vertical = 40.dp), horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
                                          verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(color = w.mu, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                        Text(stringResource(R.string.Widget_Starting), color = w.mu, fontSize = 14.sp)
                    }
                    is Stage.Waiting -> {
                        val timer: @Composable () -> Unit = { Timer(w, remaining, total, qrExpired) }
                        if (mode == Mode.APP && tablet) {
                            // QR and its timer on the left; the code and the steps on the right.
                            Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                                Column(Modifier.weight(2f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                    QrFrame(w, qrText, qrExpired, onNew = ::startApp)
                                    timer()
                                }
                                Column(Modifier.weight(3f), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                                    Code(w, s.session.vc.orEmpty())
                                    Steps(w, listOf(stringResource(R.string.Widget_Step_Scan), stringResource(R.string.Widget_Step_Code), stringResource(R.string.Widget_Step_Pin)))
                                }
                            }
                        } else if (mode == Mode.APP) {
                            Primary(w, stringResource(R.string.Widget_OpenApp), Icons.Outlined.PhoneAndroid, Modifier.fillMaxWidth()) { openApp(s.session) }
                            Steps(w, listOf(stringResource(R.string.Widget_Step_OpenApp), stringResource(R.string.Widget_Step_Code), stringResource(R.string.Widget_Step_Pin)))
                            Code(w, s.session.vc.orEmpty())
                            timer()
                        } else {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                Box(Modifier.size(40.dp).background(w.tint, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                                    Icon(Icons.Outlined.PhoneAndroid, null, tint = w.a, modifier = Modifier.size(20.dp))
                                }
                                Text(stringResource(R.string.Widget_Sent), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = w.fg)
                            }
                            Text(stringResource(R.string.Widget_SentHint), fontSize = 13.5.sp, lineHeight = 21.sp, color = w.mu)
                            timer()
                            Code(w, s.session.vc.orEmpty())
                        }
                    }
                    Stage.Registration -> {
                        notice?.let { Alert(w, it) }
                        Text(stringResource(R.string.Widget_RegTitle), fontSize = 18.sp, fontWeight = FontWeight.Bold, color = w.fg)
                        Text(stringResource(R.string.Widget_RegHint), fontSize = 13.5.sp, color = w.mu)
                        Text(stringResource(R.string.Id_RegNumber), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = w.fg)
                        BasicTextField(
                            value = nationalId,
                            onValueChange = { nationalId = it.uppercase() },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, imeAction = ImeAction.Send),
                            keyboardActions = KeyboardActions(onSend = { sendRegistration() }),
                            textStyle = TextStyle(fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Medium, fontSize = 16.sp, letterSpacing = 1.sp, color = w.fg),
                            cursorBrush = SolidColor(w.a),
                            modifier = Modifier.fillMaxWidth().height(52.dp).background(w.s, CircleShape).border(1.dp, w.b3, CircleShape),
                            decorationBox = { inner ->
                                Row(Modifier.fillMaxSize().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    Icon(Icons.Outlined.Badge, null, tint = w.fg, modifier = Modifier.size(16.dp))
                                    Box {
                                        if (nationalId.isEmpty()) Text("АА12345678", fontFamily = FontFamily.Monospace, fontSize = 16.sp, color = w.sub)
                                        inner()
                                    }
                                }
                            },
                        )
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Primary(w, stringResource(R.string.Widget_Send), null, enabled = nationalId.trim().length >= 8, onClick = ::sendRegistration)
                            Text(stringResource(R.string.Widget_RegFormat), fontSize = 12.5.sp, color = w.sub)
                        }
                    }
                    is Stage.Failed -> {
                        Alert(w, s.message)
                        Primary(w, stringResource(R.string.Widget_Retry), Icons.Filled.Refresh) {
                            if (mode == Mode.APP) startApp() else showRegistration()
                        }
                    }
                    Stage.Done -> Column(Modifier.fillMaxWidth().padding(top = 24.dp, bottom = 12.dp), horizontalAlignment = Alignment.CenterHorizontally,
                                         verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.size(92.dp).background(w.okBg.copy(alpha = 0.5f), CircleShape), contentAlignment = Alignment.Center) {
                            Box(Modifier.size(72.dp).background(w.okBg, CircleShape), contentAlignment = Alignment.Center) {
                                Icon(Icons.Filled.Check, null, tint = w.ok, modifier = Modifier.size(32.dp))
                            }
                        }
                        Text(stringResource(R.string.Widget_Success), fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = w.fg)
                        Text(stringResource(R.string.Widget_Wait), fontSize = 13.5.sp, color = w.mu)
                    }
                }
            }

            // Foot — the other way in (and «Dev нэвтрэх»); the PIN line and the app.
            Column(Modifier.fillMaxWidth().background(w.s2).padding(horizontal = 20.dp, vertical = 14.dp),
                   verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (stage != Stage.Done) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (mode == Mode.APP) Other(w, stringResource(R.string.Widget_UseReg), Icons.Outlined.Badge, ::showRegistration)
                        else if (tablet) Other(w, stringResource(R.string.Widget_UseQr), Icons.Outlined.QrCode, ::startApp)
                        else Other(w, stringResource(R.string.Widget_OpenApp), Icons.Outlined.PhoneAndroid, ::startApp)
                        val waiting = stage as? Stage.Waiting
                        if (waiting?.session?.mock == true && !qrExpired) {
                            Row(
                                Modifier.clip(CircleShape).background(w.tint).border(1.dp, Color(0xFFBCD3F7), CircleShape)
                                    .clickable(enabled = !devSent) {
                                        devSent = true
                                        scope.launch { runCatching { ApiClient.authMockApprove(waiting.session.sessionId) }.onFailure { devSent = false } }
                                    }
                                    .padding(horizontal = 12.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Icon(Icons.Filled.Check, null, tint = w.a, modifier = Modifier.size(14.dp))
                                Text(stringResource(R.string.Widget_DevLogin), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = w.a)
                            }
                        }
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Outlined.Shield, null, tint = w.ok, modifier = Modifier.size(15.dp))
                    Text(stringResource(R.string.Widget_Pin) + " ·", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = w.mu)
                    Text(stringResource(R.string.Widget_Download), fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = w.a,
                         modifier = Modifier.clickable { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://eidmongolia.mn"))) })
                }
            }
        }
    }
}

/** «Хүчинтэй 2:58» over a bar that drains, amber for the last half minute. */
@Composable
private fun Timer(w: W, remainingMs: Long, totalMs: Long, expired: Boolean = false) {
    val s = ((remainingMs + 999) / 1000).toInt()
    val fraction by animateFloatAsState((remainingMs.toFloat() / totalMs).coerceIn(0f, 1f), tween(1000), label = "timer")
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(stringResource(if (expired) R.string.Widget_ExpiredShort else R.string.Widget_Valid), fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = w.mu)
            Text("%d:%02d".format(s / 60, s % 60), fontSize = 12.5.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = w.mu)
        }
        Box(Modifier.fillMaxWidth().height(6.dp).background(w.track, CircleShape)) {
            Box(Modifier.fillMaxWidth(fraction).fillMaxHeight().background(
                if (s <= 30) SolidColor(w.warn) else Brush.horizontalGradient(listOf(w.a2, w.a)), CircleShape))
        }
    }
}

/** The QR, framed: corner brackets, a sweeping light; covered once it runs out. */
@Composable
private fun QrFrame(w: W, text: String?, expired: Boolean, onNew: () -> Unit) {
    val matrix = remember(text) {
        text?.let {
            runCatching {
                QRCodeWriter().encode(it, BarcodeFormat.QR_CODE, 0, 0,
                    mapOf(EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.M, EncodeHintType.MARGIN to 0))
            }.getOrNull()
        }
    }
    val sweep by rememberInfiniteTransition(label = "scan").animateFloat(
        0f, 1f, infiniteRepeatable(tween(1300, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "scan")
    val shape = RoundedCornerShape(22.dp)
    Box(Modifier.fillMaxWidth().aspectRatio(1f).background(Color.White, shape).border(1.dp, w.b, shape).qrCorners(w.a2).padding(16.dp),
        contentAlignment = Alignment.Center) {
        if (matrix != null) {
            Canvas(Modifier.fillMaxSize().semantics { contentDescription = "QR" }) {
                val cell = size.minDimension / matrix.width
                for (y in 0 until matrix.height) for (x in 0 until matrix.width) {
                    if (matrix[x, y]) drawRect(Color(0xFF0F2A3D), Offset(x * cell, y * cell), Size(cell + 0.5f, cell + 0.5f))
                }
                if (!expired) drawRect(
                    Brush.horizontalGradient(listOf(Color.Transparent, w.a2, Color.Transparent)),
                    Offset(0f, sweep * (size.height - 2.dp.toPx())), Size(size.width, 2.dp.toPx()))
            }
        }
        if (expired) {
            Column(Modifier.fillMaxSize().background(Color.White.copy(alpha = 0.94f)),
                   horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterVertically)) {
                Text(stringResource(R.string.Widget_ExpiredTitle), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F2A3D))
                Row(Modifier.clip(CircleShape).background(w.gradient).clickable(onClick = onNew).heightIn(min = 38.dp).padding(horizontal = 14.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Filled.Refresh, null, tint = Color.White, modifier = Modifier.size(14.dp))
                    Text(stringResource(R.string.Widget_NewQr), fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                }
            }
        }
    }
}

/** The frame's corner brackets, top-left and bottom-right (the web's ::before/::after). */
private fun Modifier.qrCorners(color: Color) = drawWithContent {
    drawContent()
    val inset = 8.dp.toPx(); val len = 22.dp.toPx(); val r = 6.dp.toPx()
    val stroke = Stroke(3.dp.toPx(), cap = StrokeCap.Round)
    val tl = Path().apply {
        moveTo(inset, inset + len); lineTo(inset, inset + r)
        quadraticTo(inset, inset, inset + r, inset); lineTo(inset + len, inset)
    }
    drawPath(tl, color, style = stroke)
    rotate(180f) { drawPath(tl, color, style = stroke) }
}

/** The code as the app shows it, a box per digit. */
@Composable
private fun Code(w: W, code: String) {
    val label = stringResource(R.string.Widget_Code)
    Column(
        Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(w.codeTop, w.tint)), RoundedCornerShape(20.dp))
            .border(1.dp, w.codeB, RoundedCornerShape(20.dp)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(label.uppercase(), fontSize = 11.5.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 0.9.sp, color = w.a)
            Icon(Icons.Outlined.VerifiedUser, null, tint = w.a, modifier = Modifier.size(18.dp))
        }
        Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) { contentDescription = "$label: $code" },
            horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            code.forEach { c ->
                Box(Modifier.weight(1f).widthIn(max = 52.dp).height(58.dp).background(w.s, RoundedCornerShape(14.dp))
                        .border(1.dp, w.digitB, RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
                    Text("$c", fontSize = 28.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = w.fg)
                }
            }
        }
        Text(buildAnnotatedString {
            append(stringResource(R.string.Widget_Confirm_1))
            withStyle(SpanStyle(fontWeight = FontWeight.Bold, color = w.fg)) { append(stringResource(R.string.Widget_Confirm_2)) }
            append(stringResource(R.string.Widget_Confirm_3))
        }, fontSize = 12.5.sp, lineHeight = 18.sp, color = w.mu)
    }
}

@Composable
private fun Steps(w: W, list: List<String>) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        list.forEachIndexed { i, s ->
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(26.dp).background(w.tint, CircleShape), contentAlignment = Alignment.Center) {
                    Text("${i + 1}", fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = w.a)
                }
                Text(s, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = w.ink2)
            }
        }
    }
}

@Composable
private fun Alert(w: W, message: String) {
    Text(message, fontSize = 13.sp, color = w.err,
         modifier = Modifier.fillMaxWidth().background(w.errBg, RoundedCornerShape(14.dp)).padding(horizontal = 14.dp, vertical = 12.dp))
}

@Composable
private fun Primary(w: W, title: String, icon: androidx.compose.ui.graphics.vector.ImageVector?, modifier: Modifier = Modifier,
                    enabled: Boolean = true, onClick: () -> Unit) {
    Row(
        modifier.heightIn(min = 50.dp).clip(CircleShape).background(w.gradient, CircleShape, alpha = if (enabled) 1f else 0.5f)
            .clickable(enabled = enabled, onClick = onClick).padding(horizontal = 22.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically,
    ) {
        icon?.let { Icon(it, null, tint = Color.White, modifier = Modifier.size(18.dp)) }
        Text(title, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.ExtraBold)
    }
}

@Composable
private fun Other(w: W, title: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Row(
        Modifier.heightIn(min = 42.dp).clip(CircleShape).background(w.s).border(1.dp, w.b3, CircleShape)
            .clickable(onClick = onClick).padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(icon, null, tint = w.fg, modifier = Modifier.size(16.dp))
        Text(title, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = w.fg)
    }
}
