package mn.gerege.nexus.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.webkit.MimeTypeMap
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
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
import androidx.compose.runtime.setValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.viewinterop.AndroidView
import androidx.fragment.app.FragmentActivity
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import mn.gerege.nexus.DocumentTools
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
 * Апп нь вэбийн Work: ажлын муж `<baseUrl>/work`-ээс эхэлнэ. Гарал нь
 * `AppConfig.baseUrl` — хөтөчтэй ижил `https://nexus.gerege.net`,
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
    modifier: Modifier = Modifier,
    onWebView: (WebView) -> Unit,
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

    // Буцах нь БҮРХҮҮЛИЙНХ (гэрээний §1): Work-д бүрхүүлийн дээд мөр байхгүй тул
    // системийн буцах дохио л ажлын мужийн түүхийг буцаана. Түүх дуусвал апп гарна.
    BackHandler(enabled = canGoBack) { web?.goBack() }

    AndroidView(
        modifier = modifier.fillMaxSize(),
        factory = { context ->
            WebView(context).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                // UA-д шугамын тэмдэгт (`GeregeShell/…`) НЭМЭХГҮЙ (2026-11-03, iOS-тэй ижил):
                // апп нь шугам биш, вэбийн Work. Вэб түүнийг гүүрийн `formFactor`-оор таньж,
                // бүх хуудсыг Work-ийн хүрээнд зурна (`frontends/classic/src/shell/layout.tsx`).
                webViewClient = WorkAreaWebViewClient(policy, onOffline) { view, url ->
                    canGoBack = view.canGoBack()
                    if (isSignedOutPage(url, policy)) state.logout()
                }
                webChromeClient = WorkAreaChromeClient(policy)
                // Скрипт ба listener нь ЭХНИЙ ачааллаас өмнө суух ёстой.
                ShellBridge(policy, state).install(this)
                loadUrl(linkUrl(state) ?: (AppConfig.baseUrl.trimEnd('/') + SignInIntent.takeWorkPath()))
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
    private val onOffline: () -> Unit,
    private val onHistoryChanged: (WebView, String?) -> Unit,
) : WebViewClient() {
    // `history.pushState` ч энд ирдэг — вэбийн router-ийн шилжилтийг ч барина.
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
            NavigationDecision.ALLOW -> false
            NavigationDecision.OPEN_EXTERNALLY -> {
                runCatching { view.context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                true
            }
            NavigationDecision.DROP -> true
        }
    }
}

/**
 * `<input type="file">`: WebView has no file picker of its own — without this
 * the tap does nothing. The system's picker opens only while the work area
 * shows the own origin (`WorkAreaPolicy.acceptsFileChooser`); WebView hands the
 * chosen files to the page that asked and to nothing else.
 */
private class WorkAreaChromeClient(private val policy: WorkAreaPolicy) : WebChromeClient() {
    override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
        val activity = view.context as? FragmentActivity
        // `false`: WebView cancels the request itself, and the next tap can ask again.
        if (activity == null || !policy.acceptsFileChooser(view.url?.let { WebOrigin.parse(it) })) return false
        val types = acceptedMimeTypes(params.acceptTypes.asList(), MimeTypeMap.getSingleton()::getMimeTypeFromExtension)
        DocumentTools.pickFiles(activity, types, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) { callback.onReceiveValue(it) }
        return true
    }
}

/**
 * `<input accept>` → the MIME types the system's picker filters by. A token is
 * a MIME type (`application/pdf`, or a wildcard one) or an extension (`.pdf`). No token,
 * or one that names neither a type nor a known extension, leaves the picker
 * open to any file rather than hiding what the page would have taken.
 */
internal fun acceptedMimeTypes(accept: List<String>, mimeOfExtension: (String) -> String?): Array<String> {
    val tokens = accept.flatMap { it.split(',') }.map { it.trim().lowercase() }.filter { it.isNotEmpty() }
    val types = tokens.map { token ->
        if (token.startsWith(".")) mimeOfExtension(token.drop(1)) else token.takeIf { '/' in it }
    }
    return if (types.isEmpty() || types.any { it == null }) arrayOf("*/*") else types.filterNotNull().distinct().toTypedArray()
}

/**
 * The app is Work: the web's `/login` is never shown inside it. Landing on it
 * (own origin) means the person is signed out, so the app's own sign-in takes
 * over — the path `auth.reLogin` takes. Seen in `doUpdateVisitedHistory`, which
 * the web router's `pushState` also reaches. Not `/`: in-app links lead there
 * (the 404 page's «Home», the join page), and a real web sign-out already
 * hands back through `auth.reLogin`.
 */
internal fun isSignedOutPage(url: String?, policy: WorkAreaPolicy): Boolean {
    if (url == null || WebOrigin.parse(url) != policy.ownOrigin) return false
    return runCatching { java.net.URI(url).rawPath }.getOrNull() == "/login"
}

/** Хүлээгдэж буй App Link-ийн бүтэн хаяг — үргэлж өөрийн суурь хаяг дээр; авмагц цэвэрлэнэ. */
private fun linkUrl(state: AppState): String? =
    state.pendingLink?.let { AppConfig.baseUrl.trimEnd('/') + it }.also { state.pendingLink = null }
