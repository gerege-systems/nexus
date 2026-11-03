package mn.gerege.nexus.ui

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.automirrored.filled.Undo
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.PhoneAndroid
import androidx.compose.material.icons.outlined.Build
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import mn.gerege.nexus.BuildConfig
import mn.gerege.nexus.R
import mn.gerege.nexus.net.ApiClient
import mn.gerege.nexus.net.AuthResult
import mn.gerege.nexus.net.AuthSession
import mn.gerege.nexus.net.StoredIdentity
import mn.gerege.nexus.ui.components.*
import mn.gerege.nexus.ui.theme.LocalGw
import mn.gerege.nexus.ui.theme.Montserrat

/**
 * Нэвтрэх дэлгэц — iOS-ийн `MobileLoginView`-тэй ЯГ ижил урсгал.
 *
 * Мак дээр QR/РД push-ыг ХӨРШ утас зөвшөөрдөг. Утсан дээр тэр зөвшөөрөгч нь
 * өөрөө байгаа тул session-ийг **app-to-app**-аар e-ID Mongolia апп руу
 * шилжүүлнэ: `geregesmartid://approve?sessionId=...`.
 *
 * Session нь ЭНЭ ПЛАТФОРМЫН RP-ээр үүснэ (`/api/v1/auth/eid/…`) — хөтөч дээрх
 * нэвтрэлт яг эдгээр route-уудыг дууддаг. Өмнө нь `/api/start` рүү явдаг
 * байсан бөгөөд nginx түүнийг eidmongolia.mn руу proxy хийдэг тул иргэн
 * утсан дээрээ ТЭДНИЙ demo RP-ийн нэрийг («RP Demo Bank») уншдаг байв.
 */
@Composable
fun LoginScreen(state: AppState) {
    val gw = LocalGw.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var phase by remember { mutableStateOf("idle") }   // idle | starting | waiting | success
    var register by remember { mutableStateOf("") }
    var verificationCode by remember { mutableStateOf("") }
    var errorMessage by remember { mutableStateOf("") }
    // Хүлээлтийн (02) дэлгэцийн «eID аппыг дахин нээх» ба «буцаж ирлээ» тэмдэгт.
    var session by remember { mutableStateOf<AuthSession?>(null) }
    var leftForEid by remember { mutableStateOf(false) }
    var returned by remember { mutableStateOf(false) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { if (leftForEid) returned = true }
    var job by remember { mutableStateOf<Job?>(null) }
    val registerInteraction = remember { MutableInteractionSource() }
    val registerFocused by registerInteraction.collectIsFocusedAsState()

    val registerTyped = register.trim()
    val registerValid = registerTyped.length >= 8

    // eID апп суусан эсэх. `<queries>` блокгүй бол Android 11+ дээр үргэлж
    // null буцаана — тэр тохиолдолд РД push зам нээлттэй тул апп гацахгүй.
    fun eidAppIntent(sessionId: String): Intent? =
        listOf("geregesmartid", "eidmongolia").firstNotNullOfOrNull { scheme ->
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("$scheme://approve?sessionId=$sessionId"))
            if (intent.resolveActivity(context.packageManager) != null) intent else null
        }

    // Цөм `device_link` (Web2App/App2App https холбоос) өгвөл түүнийг ЭХЭЛЖ
    // нээнэ — хөтөч ч яг тэрийг нээдэг. REQUIRE_NON_BROWSER (API 30+) тул eID
    // апп байхгүй бол хөтөч нээгдэхгүй, хуучин схем рүү буцна.
    fun openEidApp(session: mn.gerege.nexus.net.AuthSession): Boolean {
        if (session.deviceLink != null && android.os.Build.VERSION.SDK_INT >= 30) {
            val link = Intent(Intent.ACTION_VIEW, Uri.parse(session.deviceLink))
                .addFlags(Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER)
            if (runCatching { context.startActivity(link) }.isSuccess) return true
        }
        val legacy = eidAppIntent(session.sessionId) ?: return false
        context.startActivity(legacy)
        return true
    }

    fun cancel() {
        job?.cancel(); phase = "idle"; session = null
    }

    fun finish(result: AuthResult, typedId: String) {
        val person = result.identity
        if (!result.isComplete || person == null || !person.verified) {
            errorMessage = when (result.state) {
                "EXPIRED" -> context.getString(R.string.Login_Error_Expired)
                "REFUSED" -> context.getString(R.string.Login_Error_Refused)
                else -> context.getString(R.string.Login_Error_Failed)
            }
            phase = "idle"
            return
        }
        // Нэр нь платформоос МОНГОЛООР ирнэ — латин галигийг нөхөх нэмэлт
        // дуудлага (`/api/dashboard`) хэрэггүй болов.
        val identity = StoredIdentity(
            fullName = person.mongolianName.orEmpty(),
            civilId = person.civilId.orEmpty(),
            nationalId = person.regNumber ?: typedId,
        )
        phase = "success"
        state.didLogin(identity)
    }

    fun run(start: suspend () -> Pair<AuthSession, String>) {
        job?.cancel()
        errorMessage = ""
        leftForEid = false
        returned = false
        session = null
        phase = "starting"
        job = scope.launch {
            runCatching {
                val (started, typedId) = start()
                session = started
                phase = "waiting"
                finish(ApiClient.waitForPlatformAuth(started.sessionId, started.flowToken), typedId)
            }.onFailure {
                // «Цуцлах» нь job-ыг цуцалдаг — тэр нь алдаа биш.
                if (it is kotlinx.coroutines.CancellationException) return@onFailure
                errorMessage = it.message ?: context.getString(R.string.Login_Error_Failed)
                phase = "idle"
            }
        }
    }

    when (phase) {
        "waiting", "starting", "success" -> VerifyPhase(
            phase = phase,
            code = verificationCode,
            returned = returned,
            canReopen = leftForEid,
            onReopen = { session?.let(::openEidApp) },
            onCancel = ::cancel,
        )
        else -> Column(
            modifier = Modifier
                .fillMaxSize()
                .background(gw.bg)
                .systemBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(start = 20.dp, end = 20.dp, top = 30.dp),
            // Хэлний товчийг доод ирмэгт: fillMaxSize нь гүйлгэх агуулгын доод өндрийг
            // дэлгэцээр барьдаг тул SpaceBetween ажиллана, гар гарахад гүйлгэнэ.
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

            LineButton(
                stringResource(R.string.Login_AppToApp), Icons.AutoMirrored.Filled.OpenInNew,
                modifier = Modifier.padding(top = 22.dp),
            ) {
                run {
                    val started = ApiClient.authStart()
                    verificationCode = started.vc.orEmpty()
                    if (openEidApp(started)) {
                        leftForEid = true
                    } else {
                        // Апп алга: push зам доор нь бэлэн байна — тэр рүү чиглүүлнэ.
                        throw ApiClient.ApiException(context.getString(R.string.Login_Error_AppMissing))
                    }
                    started to ""
                }
            }
            Row(
                Modifier.fillMaxWidth().padding(top = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Outlined.PhoneAndroid, null, tint = gw.fg3, modifier = Modifier.size(14.dp))
                Text(stringResource(R.string.Login_AppToApp_Short), fontFamily = Montserrat, fontWeight = FontWeight.SemiBold,
                     fontSize = 12.sp, color = gw.fg3)
            }
            Row(Modifier.padding(top = 22.dp, bottom = 14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(Modifier.weight(1f).height(1.dp).background(gw.surface3))
                Text(stringResource(R.string.Login_OrPush), fontFamily = Montserrat, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = gw.fg4)
                Box(Modifier.weight(1f).height(1.dp).background(gw.surface3))
            }
            Text(stringResource(R.string.Id_RegNumber), fontFamily = Montserrat, fontWeight = FontWeight.Bold, fontSize = 12.sp,
                 color = gw.fg3, modifier = Modifier.padding(start = 2.dp, bottom = 6.dp))
            // `.inp`: 52dp, 14dp радиус; фокус дээр 1.5dp брэнд хүрээ + 4dp зөөлөн цагираг.
            val inputShape = RoundedCornerShape(14.dp)
            BasicTextField(
                value = register,
                onValueChange = { register = it.uppercase() },
                singleLine = true,
                interactionSource = registerInteraction,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
                textStyle = TextStyle(fontFamily = FontFamily.Monospace, fontWeight = FontWeight.SemiBold, fontSize = 16.sp,
                                      letterSpacing = 0.64.sp, color = gw.fg1),
                cursorBrush = SolidColor(gw.brand),
                modifier = Modifier
                    .fillMaxWidth()
                    .drawBehind {
                        if (registerFocused) {
                            val ring = 4.dp.toPx()
                            drawRoundRect(gw.brandSoft, topLeft = Offset(-ring, -ring),
                                          size = Size(size.width + 2 * ring, size.height + 2 * ring),
                                          cornerRadius = CornerRadius(18.dp.toPx()))
                        }
                    }
                    .height(52.dp)
                    .background(gw.surface1, inputShape)
                    .border(if (registerFocused) 1.5.dp else 1.dp, if (registerFocused) gw.brand else gw.surface3, inputShape),
                decorationBox = { inner ->
                    Box(Modifier.fillMaxSize().padding(horizontal = 16.dp), contentAlignment = Alignment.CenterStart) {
                        if (register.isEmpty()) {
                            Text(stringResource(R.string.Login_NationalId_Placeholder), fontFamily = FontFamily.Monospace,
                                 fontWeight = FontWeight.SemiBold, fontSize = 16.sp, color = gw.fg4)
                        }
                        inner()
                    }
                },
            )
            Spacer(Modifier.height(12.dp))
            LineButton(
                stringResource(R.string.Login_Push), Icons.Outlined.Notifications, LineButtonStyle.SECONDARY,
                enabled = registerValid && phase == "idle",
            ) {
                run {
                    val started = ApiClient.authStartById(registerTyped)
                    verificationCode = started.vc.orEmpty()
                    started to registerTyped
                }
            }
            if (BuildConfig.DEBUG) {
                // The web's «Dev sign in as AA90010111»: QR start (a push is budgeted at three
                // per ten minutes per number), approve on the mock rail, poll. Debug builds only.
                LineButton(
                    "Dev нэвтрэх · $DEV_CITIZEN", Icons.Outlined.Build, LineButtonStyle.SECONDARY,
                    modifier = Modifier.padding(top = 12.dp), enabled = phase == "idle",
                ) {
                    run {
                        val started = ApiClient.authStart()
                        ApiClient.authMockApprove(started.sessionId)
                        verificationCode = started.vc.orEmpty()
                        started to DEV_CITIZEN
                    }
                }
            }
            if (errorMessage.isNotEmpty()) {
                Spacer(Modifier.height(12.dp))
                InlineBanner(errorMessage)
            }
          }
            LanguagePill(Modifier.padding(top = 24.dp, bottom = 12.dp))
        }
    }
}

/** Dev sign-in's test citizen (debug builds). */
private const val DEV_CITIZEN = "AA90010111"

/**
 * 02 — eID-ийн зөвшөөрлийг хүлээх үе. Алхмын мөр, серверийн `verification_code`-ийн
 * тэмдэгт бүр өөрийн нүдэнд. Сервер дуусах хугацаа өгдөггүй тул тоолуур харуулахгүй;
 * нэр нь зөвшөөрлөөс өмнө мэдэгдэхгүй тул хүний карт ч энд гарахгүй.
 */
@Composable
private fun VerifyPhase(phase: String, code: String, returned: Boolean, canReopen: Boolean, onReopen: () -> Unit, onCancel: () -> Unit) {
    val gw = LocalGw.current
    BackHandler(onBack = onCancel)
    Column(Modifier.fillMaxSize().background(gw.bg).systemBarsPadding().padding(horizontal = 20.dp)) {
        Row(Modifier.fillMaxWidth().height(48.dp), verticalAlignment = Alignment.CenterVertically) {
            LineIconButton(Icons.AutoMirrored.Filled.ArrowBack, stringResource(R.string.Common_Back), onClick = onCancel)
            Text(stringResource(R.string.Verify_Screen), fontFamily = Montserrat, fontWeight = FontWeight.Bold, fontSize = 16.sp,
                 color = gw.fg1, textAlign = TextAlign.Center, modifier = Modifier.weight(1f))
            Spacer(Modifier.size(38.dp))
        }
        val done = phase == "success"
        Row(Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 14.dp), verticalAlignment = Alignment.Top) {
            Step(stringResource(R.string.Verify_StepOpened), 1, StepState.DONE)
            Box(Modifier.weight(1f).padding(top = 11.dp).height(2.dp).background(gw.credit))
            Step(stringResource(R.string.Verify_StepCode), 2, if (done) StepState.DONE else StepState.CURRENT)
            Box(Modifier.weight(1f).padding(top = 11.dp).height(2.dp).background(if (done) gw.credit else gw.surface3))
            Step(stringResource(R.string.Verify_StepDone), 3, if (done) StepState.DONE else StepState.TODO)
        }
        Column(
            Modifier.fillMaxWidth().background(gw.surface1, RoundedCornerShape(18.dp))
                .border(1.dp, gw.surface3, RoundedCornerShape(18.dp)).padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            if (returned) {
                Row(
                    Modifier.background(gw.brandSoft, RoundedCornerShape(8.dp)).padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp),
                ) {
                    Icon(Icons.AutoMirrored.Filled.Undo, null, tint = gw.brand, modifier = Modifier.size(12.dp))
                    Text(stringResource(R.string.Verify_Returned), fontFamily = Montserrat, fontWeight = FontWeight.Bold, fontSize = 11.sp, color = gw.brand)
                }
                Spacer(Modifier.height(10.dp))
            }
            if (code.isNotEmpty()) {
                Text(stringResource(R.string.Verify_Hint), fontFamily = Montserrat, fontWeight = FontWeight.Medium, fontSize = 13.sp,
                     lineHeight = 19.sp, color = gw.fg3, textAlign = TextAlign.Center)
                BrandCodeRow(code, Modifier.padding(top = 14.dp, bottom = 12.dp))
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (done) Icon(Icons.Filled.CheckCircle, null, tint = gw.credit, modifier = Modifier.size(16.dp))
                else CircularProgressIndicator(color = gw.brand, trackColor = gw.surface3, strokeWidth = 2.5.dp, modifier = Modifier.size(14.dp))
                Text(stringResource(when (phase) {
                    "starting" -> R.string.Login_Initiate_Loading
                    "success" -> R.string.Login_Success_Title
                    else -> R.string.Verify_Waiting
                }), fontFamily = Montserrat, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = gw.fg2)
            }
        }
        Spacer(Modifier.weight(1f))
        if (canReopen && !done) {
            LineButton(stringResource(R.string.Verify_Reopen), Icons.AutoMirrored.Filled.OpenInNew, LineButtonStyle.SECONDARY, onClick = onReopen)
        }
        Text(
            stringResource(R.string.Login_Cancel), fontFamily = Montserrat, fontWeight = FontWeight.Bold, fontSize = 14.sp,
            color = gw.fg3, textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().clickable(enabled = !done, onClick = onCancel).padding(top = 14.dp, bottom = 12.dp),
        )
    }
}

private enum class StepState { DONE, CURRENT, TODO }

@Composable
private fun Step(label: String, number: Int, state: StepState) {
    val gw = LocalGw.current
    Column(Modifier.width(76.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Box(
            Modifier
                .size(24.dp)
                .drawBehind { if (state == StepState.CURRENT) drawCircle(gw.brandSoft, radius = size.minDimension / 2 + 4.dp.toPx()) }
                .background(when (state) { StepState.DONE -> gw.credit; StepState.CURRENT -> gw.brand; StepState.TODO -> gw.surface2 }, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            if (state == StepState.DONE) Icon(Icons.Filled.Check, null, tint = Color.White, modifier = Modifier.size(14.dp))
            else Text("$number", fontFamily = Montserrat, fontWeight = FontWeight.Bold, fontSize = 12.sp,
                      color = if (state == StepState.CURRENT) Color.White else gw.fg3)
        }
        Text(label, fontFamily = Montserrat, fontWeight = FontWeight.Bold, fontSize = 11.sp, maxLines = 1,
             color = if (state == StepState.CURRENT) gw.fg1 else gw.fg3)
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
