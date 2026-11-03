package mn.gerege.nexus.shell

import android.content.Intent
import android.net.Uri
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import org.json.JSONObject

/**
 * `window.GeregeShell` гүүр — Android.
 *
 * `addJavascriptInterface` БИШ: тэр нь объектыг бүх frame, бүх origin-д өгдөг
 * бөгөөд дуудсан frame-ийг хэлдэггүй. `WebViewCompat.addWebMessageListener` нь
 * origin rule-ээр хязгаарлаж, `isMainFrame` + `sourceOrigin`-ыг өгдөг;
 * `addDocumentStartJavaScript` нь скриптийг hydration-оос өмнө тавина (§2).
 *
 * WebView эдгээрийг дэмжихгүй (хуучин System WebView) бол гүүр СУУЛГАХГҮЙ —
 * `window.GeregeShell` байхгүй үед web тал өөрийн fallback-аа ажиллуулна.
 */
class ShellBridge(
    private val policy: WorkAreaPolicy,
    private val state: AppState,
) {
    fun install(webView: WebView): Boolean {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) ||
            !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        ) {
            return false
        }
        val rules = setOf(policy.ownOrigin.toString())
        WebViewCompat.addWebMessageListener(webView, OBJECT_NAME, rules) { view, message, sourceOrigin, isMainFrame, _ ->
            val origin = WebOrigin.of(sourceOrigin.scheme, sourceOrigin.host, sourceOrigin.port)
            val data = message.data
            if (policy.acceptsBridgeMessage(isMainFrame, origin) && data != null) handle(view, data)
        }
        WebViewCompat.addDocumentStartJavaScript(
            webView,
            ShellScript.source(ShellManifest.ANDROID, formFactor(webView), policy.ownOrigin),
            rules,
        )
        return true
    }

    private fun handle(view: WebView, data: String) {
        val body = runCatching { JSONObject(data) }.getOrNull() ?: return
        val id = body.opt("id")
        val method = body.opt("method")
        if (!ShellRequest.isValidId(id) || !ShellRequest.isValidMethod(method)) return
        id as String
        method as String
        val params = when (val raw = body.opt("params")) {
            null, JSONObject.NULL -> JSONObject()
            is JSONObject -> raw
            else -> return
        }
        if (!ShellManifest.ANDROID.handles(method)) {
            reject(view, id, "Unsupported method: $method")
            return
        }
        when (method) {
            "external.open" -> {
                val url = params.opt("url") as? String
                if (url == null || !WorkAreaPolicy.canOpenExternally(url)) {
                    reject(view, id, "URL scheme not allowed")
                    return
                }
                val opened = runCatching {
                    view.context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                }.isSuccess
                if (opened) resolve(view, id, "null") else reject(view, id, "No app can open this URL")
            }
            // Цэсийг ажлын муж өөрөө зурдаг; бүрхүүлд дахин барих native цэс алга.
            "menu.changed" -> resolve(view, id, "null")
            "auth.reLogin" -> {
                // Эхлээд хариулна: гарсны дараа WebView композицоос хасагдана.
                resolve(view, id, "null")
                state.logout()
            }
            // Гэрээ, төлбөр зэрэг чухал үйлдлийн өмнө (SHELL_CONTRACT §5).
            "biometric.authenticate" -> authenticate(view, id, params.opt("reason") as? String)
            "auth.lock" -> authenticate(view, id, null)
            "document.scan" -> {
                val activity = view.context as? androidx.fragment.app.FragmentActivity
                if (activity == null) { reject(view, id, "Not available"); return }
                val maxPages = ((params.opt("maxPages") as? Number)?.toInt() ?: 20).coerceIn(1, 20)
                mn.gerege.nexus.DocumentTools.scan(activity, maxPages) { r ->
                    r.onSuccess { (pdf, pages) ->
                        resolve(view, id, JSONObject().put("base64", android.util.Base64.encodeToString(pdf, android.util.Base64.NO_WRAP))
                            .put("mime", "application/pdf").put("pages", pages).toString())
                    }.onFailure { reject(view, id, it.message ?: "Failed") }
                }
            }
            "fs.saveAs" -> {
                val activity = view.context as? androidx.fragment.app.FragmentActivity
                val bytes = (params.opt("base64") as? String)?.let { runCatching { android.util.Base64.decode(it, android.util.Base64.DEFAULT) }.getOrNull() }
                    ?: (params.opt("text") as? String)?.toByteArray()
                if (activity == null || bytes == null || bytes.size > mn.gerege.nexus.DocumentTools.MAX_BYTES) {
                    reject(view, id, "Content missing or invalid"); return
                }
                mn.gerege.nexus.DocumentTools.saveAs(activity, bytes, params.opt("filename") as? String ?: "document") { r ->
                    r.onSuccess { resolve(view, id, JSONObject().put("path", it).toString()) }.onFailure { reject(view, id, it.message ?: "Failed") }
                }
            }
            // Аппын дүрсний тоолуур. Android-д launcher түүнийг мэдэгдлээс уншдаг тул
            // тавих API алга — тоог шалгаад хүлээн авна (доод таб мөр 2026-11-03-нд хасагдсан).
            "badge.set" -> {
                val count = (params.opt("count") as? Number)?.toInt()
                if (count == null || count < 0) reject(view, id, "Invalid count")
                else resolve(view, id, "null")
            }
            "device.identity" -> resolve(
                view,
                id,
                "{\"platform\":\"android\",\"form_factor\":" + ShellScript.json(formFactor(view)) +
                    ",\"app\":" + ShellScript.json(AppConfig.BRAND_NAME) + "}",
            )
            else -> reject(view, id, "Unsupported method: $method")
        }
    }

    private fun authenticate(view: WebView, id: String, reason: String?) {
        val activity = view.context as? androidx.fragment.app.FragmentActivity
        if (activity == null) { reject(view, id, "Not available"); return }
        val title = reason?.take(100)?.ifEmpty { null } ?: activity.getString(mn.gerege.nexus.R.string.Lock_Title)
        mn.gerege.nexus.Biometric.prompt(activity, title) { ok, error ->
            if (ok) resolve(view, id, "{\"authenticated\":true}") else reject(view, id, error ?: "Cancelled")
        }
    }

    private fun resolve(view: WebView, id: String, valueJson: String) =
        view.evaluateJavascript(ShellScript.resolveCall(id, true, valueJson), null)

    private fun reject(view: WebView, id: String, message: String) =
        view.evaluateJavascript(ShellScript.resolveCall(id, false, ShellScript.json(message)), null)

    private fun formFactor(view: WebView): String =
        if (view.resources.configuration.smallestScreenWidthDp >= 600) "tablet" else "mobile"

    companion object {
        /** `gerege-shell-bridge.js`-ийн хайдаг нэр. */
        const val OBJECT_NAME = "geregeShellNative"
    }
}
