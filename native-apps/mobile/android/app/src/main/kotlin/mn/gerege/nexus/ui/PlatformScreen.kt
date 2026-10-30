package mn.gerege.nexus.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.viewinterop.AndroidView
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import mn.gerege.nexus.R
import mn.gerege.nexus.shell.NavigationDecision
import mn.gerege.nexus.shell.NavigationKind
import mn.gerege.nexus.shell.ShellBridge
import mn.gerege.nexus.shell.WebOrigin
import mn.gerege.nexus.shell.WorkAreaPolicy
import mn.gerege.nexus.ui.theme.LocalGw

/**
 * Платформын ажлын муж — iOS-ийн `MobilePlatformPage`-ийн дүйцэл. Нэвтэрсний
 * дараах аппын бүх агуулга: дэлгэц бүр вэб дээр нэг удаа бичигдэнэ.
 *
 * Хаяг нь `AppConfig.baseUrl` — хөтөчтэй ижил `https://nexus.gerege.net`,
 * native дуудлагууд явдаг ЯГ ТЭР гарал. Ингэснээр WebView доторх `/api/v1`
 * дуудлага same-origin хэвээр үлдэж, `WorkAreaSession`-ий суулгасан session
 * cookie илгээгдэнэ.
 *
 * `window.GeregeShell` нь ширээ, iOS-тэй НЭГ скрипт (`shell/ShellBridge.kt`);
 * зарлах жагсаалт нь `ShellManifest.ANDROID`.
 */
// JavaScript нь Next.js-ийн ажлын мужид ЗААВАЛ хэрэгтэй. Ачаалагдах хаяг нь
// зөвхөн энэ суулгацын өөрийн гарал — `WorkAreaWebViewClient` бусад бүх хаягийг
// гадагш гаргана.
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PlatformScreen(
    state: AppState,
    active: Boolean,
    modifier: Modifier = Modifier,
    onWebView: (WebView) -> Unit,
    onUrl: (String?) -> Unit,
    onOffline: () -> Unit,
) {
    val gw = LocalGw.current
    // `https`, эсвэл зөвхөн loopback дээрх `http` (SHELL_CONTRACT §8.5). Бусад
    // суурь хаягийг ачаалахгүй — буруу хаяг нь аппыг унагах ёсгүй, харагдах ёстой.
    val policy = remember { WorkAreaPolicy.create(AppConfig.baseUrl) }
    if (policy == null) {
        Column(modifier.fillMaxSize()) {
            Text(stringResource(R.string.Settings_Server))
            Text(AppConfig.baseUrl, color = gw.fg3)
        }
        return
    }
    var web by remember { mutableStateOf<WebView?>(null) }
    var canGoBack by remember { mutableStateOf(false) }

    // Буцах нь БҮРХҮҮЛИЙНХ (гэрээний §1): Mobile шугамд дээд мөр байхгүй тул
    // системийн буцах дохио л ажлын мужийн түүхийг буцаана. Түүх дуусвал апп гарна.
    BackHandler(enabled = active && canGoBack) { web?.goBack() }

    AndroidView(
        modifier = modifier.fillMaxSize(),
        factory = { context ->
            WebView(context).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                // Шугамыг вэб host-оос биш UA-гаас уншина (`frontend/src/shell/device-line.ts`).
                settings.userAgentString = settings.userAgentString + " GeregeShell/mobile"
                webViewClient = WorkAreaWebViewClient(policy, state, onOffline) { view, url ->
                    canGoBack = view.canGoBack()
                    onUrl(url)
                }
                // Скрипт ба listener нь ЭХНИЙ ачааллаас өмнө суух ёстой.
                ShellBridge(policy, state).install(this)
                loadUrl(linkUrl(state) ?: AppConfig.baseUrl)
                web = this
                onWebView(this)
            }
        },
    )
    // Ажлын муж нээлттэй байхад ирсэн холбоос.
    LaunchedEffect(state.pendingLink, web) { web?.let { w -> linkUrl(state)?.let(w::loadUrl) } }
}

/**
 * Ажлын муж дотор үлдэх, гаднах бүхнийг системд өгөх.
 *
 * Гэрээний §1a, §8.5: хүрээнээс гарч болох цорын ганц зүйл нь popup. Өөр гарал
 * руу заасан холбоос нь ажлын мужийг гуравдагч этгээдийн хуудсаар СОЛИХ гэж
 * байгаа хэрэг — тэр нь session cookie-тэй хүрээн дотор болох ёсгүй. Scheme,
 * host, порт гурвууланг тулгана (`WorkAreaPolicy`). Энэ callback нь дэд frame-д
 * зөвхөн http(s)-ээс бусад scheme дээр дуудагдана — тэдгээр нь хаягдана.
 */
private class WorkAreaWebViewClient(
    private val policy: WorkAreaPolicy,
    private val state: AppState,
    private val onOffline: () -> Unit,
    private val onHistoryChanged: (WebView, String?) -> Unit,
) : WebViewClient() {
    // `history.pushState` ч энд ирдэг — доод табыг `/?v=`-ээс тодруулна.
    override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
        onHistoryChanged(view, url)
    }

    /**
     * Гол frame сүлжээгүйгээс унавал (ERR_INTERNET_DISCONNECTED, ERR_NAME_NOT_RESOLVED →
     * `ERROR_HOST_LOOKUP`, эсвэл интернэттэй сүлжээ огт алга) native сүлжээгүй дэлгэц.
     * Бусад алдаа (TLS, 404 г.м.) нь сүлжээний асуудал биш — WebView-д үлдэнэ.
     */
    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        if (request.isForMainFrame && (error.errorCode == ERROR_HOST_LOOKUP || !hasInternet(view.context))) onOffline()
    }

    private fun hasInternet(context: Context): Boolean {
        val cm = context.getSystemService(ConnectivityManager::class.java) ?: return true
        return cm.getNetworkCapabilities(cm.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
    }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val url = request.url?.toString() ?: return true
        val kind = if (request.isForMainFrame) NavigationKind.MAIN_FRAME else NavigationKind.SUB_FRAME
        return when (policy.decide(url, kind)) {
            // Өөрийн гарал дээрх гол frame-ийн шилжилт серверийн route дүрмийг дагана.
            NavigationDecision.ALLOW -> request.isForMainFrame && WebOrigin.parse(url) == policy.ownOrigin &&
                state.route((request.url.encodedPath ?: "/").ifEmpty { "/" } + (request.url.encodedQuery?.let { "?$it" } ?: ""))
            NavigationDecision.OPEN_EXTERNALLY -> {
                runCatching { view.context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                true
            }
            NavigationDecision.DROP -> true
        }
    }
}

/** Хүлээгдэж буй App Link-ийн бүтэн хаяг — үргэлж өөрийн суурь хаяг дээр; авмагц цэвэрлэнэ. */
private fun linkUrl(state: AppState): String? =
    state.pendingLink?.let { AppConfig.baseUrl.trimEnd('/') + it }.also { state.pendingLink = null }
