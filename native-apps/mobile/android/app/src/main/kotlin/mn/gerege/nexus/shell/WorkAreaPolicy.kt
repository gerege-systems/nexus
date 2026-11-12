package mn.gerege.nexus.shell

import java.net.URI

/**
 * Ажлын мужийн навигацийн дүрэм — `GeregeShellKit/WorkAreaPolicy.swift` ба
 * Windows-ийн `WorkAreaPolicy.cs`-ийн Kotlin дүйцэл (docs/SHELL_CONTRACT.md §8.5–8.6).
 *
 * `android.*`-гүй цэвэр Kotlin: JVM unit test (`./gradlew test`) дээр ажиллана.
 */
data class WebOrigin(val scheme: String, val host: String, val port: Int) {

    /** `https` хаана ч, `http` зөвхөн loopback дээр (эмулятороос хост машин нь 10.0.2.2). */
    val isTrustworthy: Boolean
        get() = scheme == "https" || (scheme == "http" && host in LOOPBACK)

    /** `window.location.origin`-той ижил хэлбэр — WebView-ийн origin rule ч мөн. */
    override fun toString(): String {
        val defaultPort = if (scheme == "https") 443 else 80
        val h = if (host.contains(':')) "[$host]" else host
        return if (port == defaultPort) "$scheme://$h" else "$scheme://$h:$port"
    }

    companion object {
        val LOOPBACK = setOf("localhost", "127.0.0.1", "::1", "10.0.2.2")

        /** `port <= 0` нь scheme-ийн анхдагч порт (`android.net.Uri.getPort()` -1 буцаадаг). */
        fun of(scheme: String?, host: String?, port: Int): WebOrigin? {
            val s = scheme?.lowercase() ?: return null
            val h = host?.lowercase()?.removePrefix("[")?.removeSuffix("]")?.takeIf { it.isNotEmpty() } ?: return null
            val p = if (port > 0) port else when (s) {
                "https" -> 443
                "http" -> 80
                else -> return null
            }
            return WebOrigin(s, h, p)
        }

        fun parse(url: String): WebOrigin? =
            runCatching { URI(url) }.getOrNull()?.let { of(it.scheme, it.host, it.port) }
    }
}

enum class NavigationKind { MAIN_FRAME, SUB_FRAME, NEW_WINDOW }

enum class NavigationDecision { ALLOW, OPEN_EXTERNALLY, DROP }

class WorkAreaPolicy private constructor(
    /** Гүүр зөвхөн энэ origin-д хариулна. */
    val ownOrigin: WebOrigin,
    val allowedOrigins: Set<WebOrigin>,
) {
    fun decide(url: String, kind: NavigationKind): NavigationDecision {
        val scheme = schemeOf(url)
        return when (kind) {
            NavigationKind.SUB_FRAME ->
                if (scheme == "about" || scheme == "blob" || WebOrigin.parse(url)?.isTrustworthy == true) {
                    NavigationDecision.ALLOW
                } else {
                    NavigationDecision.DROP
                }
            NavigationKind.MAIN_FRAME -> {
                val origin = WebOrigin.parse(url)
                if (origin != null && origin.isTrustworthy && origin in allowedOrigins) {
                    NavigationDecision.ALLOW
                } else {
                    external(url)
                }
            }
            NavigationKind.NEW_WINDOW -> external(url)
        }
    }

    fun acceptsBridgeMessage(isMainFrame: Boolean, origin: WebOrigin?): Boolean =
        isMainFrame && origin == ownOrigin

    /**
     * `<input type="file">` opens the system's file picker only while the page in
     * the main frame is the own origin — never for an allowed identity-provider
     * page. `pageOrigin` is the main frame's, whichever frame asked: WebView does
     * not say which one did.
     */
    fun acceptsFileChooser(pageOrigin: WebOrigin?): Boolean = pageOrigin == ownOrigin

    private fun external(url: String) =
        if (canOpenExternally(url)) NavigationDecision.OPEN_EXTERNALLY else NavigationDecision.DROP

    companion object {
        val EXTERNAL_SCHEMES = setOf("http", "https", "mailto", "tel")
        private val SCHEME = Regex("^([A-Za-z][A-Za-z0-9+.-]*):")

        /** `null` — суурь хаяг нь итгэмжлэгдсэн origin биш (LAN дээрх `http`, custom scheme). */
        fun create(baseUrl: String, authOrigins: List<String> = GeneratedShell.AUTH_ORIGINS): WorkAreaPolicy? {
            val own = WebOrigin.parse(baseUrl)?.takeIf { it.isTrustworthy } ?: return null
            val allowed = authOrigins.mapNotNull { WebOrigin.parse(it) }.filter { it.isTrustworthy }.toSet() + own
            return WorkAreaPolicy(own, allowed)
        }

        fun canOpenExternally(url: String): Boolean {
            val scheme = schemeOf(url) ?: return false
            if (scheme !in EXTERNAL_SCHEMES) return false
            if (scheme == "http" || scheme == "https") return WebOrigin.parse(url) != null
            return true
        }

        private fun schemeOf(url: String): String? = SCHEME.find(url)?.groupValues?.get(1)?.lowercase()
    }
}

/** Гүүрийн `{id, method, params}` дугтуйны шалгалт — Swift `ShellRequest.parse`-тэй ижил дүрэм. */
object ShellRequest {
    private val ID = Regex("^[A-Za-z0-9_-]{1,128}$")
    private val METHOD = Regex("^[A-Za-z0-9_.-]{1,64}$")

    fun isValidId(value: Any?): Boolean = value is String && ID.matches(value)
    fun isValidMethod(value: Any?): Boolean = value is String && METHOD.matches(value)
}

/**
 * Энэ бүрхүүлийн зарлах зүйл — `ShellBridge.handle`-ийн `when`-тэй ЯГ таарна.
 * `scripts/check-shell-contract.mjs` маркерын хоорондох жагсаалтыг уншина.
 */
data class ShellManifest(
    val platform: String,
    val methods: List<String>,
    val events: List<String>,
    val capabilities: List<String>,
) {
    fun handles(method: String): Boolean = method in methods

    companion object {
        // shell-manifest:begin android
        val ANDROID = ShellManifest(
            platform = "android",
            methods = listOf("auth.reLogin", "auth.lock", "biometric.authenticate", "external.open", "menu.changed", "device.identity", "fs.saveAs", "document.scan", "badge.set"),
            events = listOf(),
            capabilities = listOf("biometric", "external.open", "device.identity", "fs.save", "document.scan", "badge"),
        )
        // shell-manifest:end
    }
}

object ShellScript {
    const val CONTRACT_VERSION = "1.6"
    private const val CONFIG_MARKER = "/*__GEREGE_SHELL_CONFIG__*/ null"

    fun source(manifest: ShellManifest, formFactor: String, origin: WebOrigin): String {
        val config = buildString {
            append("{\"version\":").append(json(CONTRACT_VERSION))
            append(",\"platform\":").append(json(manifest.platform))
            append(",\"formFactor\":").append(json(formFactor))
            append(",\"origin\":").append(json(origin.toString()))
            append(",\"methods\":").append(jsonArray(manifest.methods))
            append(",\"events\":").append(jsonArray(manifest.events))
            append(",\"capabilities\":").append(jsonArray(manifest.capabilities))
            append('}')
        }
        return GeneratedShell.BRIDGE_SCRIPT.replace(CONFIG_MARKER, config)
    }

    /** `window.__geregeShellResolve(id, ok, value)` — `valueJson` нь аль хэдийн JSON. */
    fun resolveCall(id: String, ok: Boolean, valueJson: String): String =
        "window.__geregeShellResolve(${json(id)},$ok,$valueJson);"

    fun json(value: String): String = buildString {
        append('"')
        for (c in value) {
            when {
                c == '"' -> append("\\\"")
                c == '\\' -> append("\\\\")
                c == '\n' -> append("\\n")
                c == '\r' -> append("\\r")
                c == '\t' -> append("\\t")
                c < ' ' || c == ' ' || c == ' ' -> append("\\u").append(c.code.toString(16).padStart(4, '0'))
                else -> append(c)
            }
        }
        append('"')
    }

    private fun jsonArray(values: List<String>): String = values.joinToString(",", "[", "]") { json(it) }
}
