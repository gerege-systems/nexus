package mn.gerege.nexus

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import mn.gerege.nexus.net.StoredIdentity
import mn.gerege.nexus.net.WorkAreaSession

/**
 * Аппын төлөв — ширээний `AppState.swift`-ийн Android дүйцэл.
 *
 * Хоёр л дэлгэц: нэвтрэлт эсвэл бүрхүүл (ажлын муж + тохиргоо). Тэр нь Keychain/Keystore дэх snapshot
 * байгаа эсэхээр шийдэгдэнэ — сүлжээ шаардахгүй тул нислэгийн горимд ч апп
 * нээгдэнэ, зөвхөн шинэ өгөгдөл татагдахгүй.
 */
class AppState(application: Application) : AndroidViewModel(application) {
    enum class Screen { LOGIN, LOCKED, SHELL }

    private val store = IdentityStore(application)
    private val savedStore = SavedStore(application)

    /** Хадгалсан хуудсууд (`saved.*`) — офлайн, самбар дээр. */
    var saved by mutableStateOf(savedStore.load())
        private set

    /** Дээд хязгаарт хүрсэн бол false. */
    fun putSaved(item: mn.gerege.nexus.shell.SavedItem): Boolean {
        val next = mn.gerege.nexus.shell.SavedItem.upsert(item, saved) ?: return false
        saved = next
        savedStore.save(next)
        return true
    }

    fun removeSaved(id: String) {
        saved = saved.filter { it.id != id }
        savedStore.save(saved)
    }

    // Хадгалсан нэвтрэлтийг сэргээхэд төхөөрөмжийн эзэн танилт (iOS-ийн `passBiometricGate`);
    // танилт тохируулаагүй төхөөрөмж дээр шууд.
    var screen by mutableStateOf(
        when {
            store.load() == null -> Screen.LOGIN
            Biometric.available(application) -> Screen.LOCKED
            else -> Screen.SHELL
        }
    )
        private set

    fun unlocked() {
        if (screen == Screen.LOCKED) screen = Screen.SHELL
    }

    /**
     * iOS-ийн `EID_DEBUG_SHELL`-ийн дүйцэл: Debug build-д л нэвтрэлтийг тойрч
     * дэлгэцийг шалгана (`adb shell am start … --ez EID_DEBUG_SHELL true`).
     * Release-д `BuildConfig.DEBUG` false тул энэ зам ажиллахгүй.
     */
    fun debugSkipLogin() {
        if (BuildConfig.DEBUG) screen = Screen.SHELL
    }

    /** Серверийн route дүрэм (кэш нь шууд, шинэ нь `refreshRoutes`). */
    private val routePrefs = application.getSharedPreferences("shell.routes", android.content.Context.MODE_PRIVATE)
    private var routes = routePrefs.getString("json", null)?.let(mn.gerege.nexus.shell.RouteConfig::parse)
        ?: mn.gerege.nexus.shell.RouteConfig.EMPTY

    /** Гарын үсэг хүлээж буй баримтын тоо — вэбийн `badge.set`; «Баримт» таб дээр. */
    var badge by mutableStateOf(0)

    /** Дүрэм (эсвэл `shell.openPane`) native дэлгэц нэрлэсэн үед (`native:settings`, `native:saved`) — ShellScreen авна. */
    var nativeTab by mutableStateOf<String?>(null)

    suspend fun refreshRoutes() {
        val text = mn.gerege.nexus.net.ApiClient.routeConfigText() ?: return
        val config = mn.gerege.nexus.shell.RouteConfig.parse(text) ?: return
        routes = config
        routePrefs.edit().putString("json", text).apply()
    }

    /**
     * Өөрийн гарлын замыг дүрмийн дагуу нээнэ: ажлын муж бол false (дуудагч ачаална),
     * native дэлгэц эсвэл системийн хөтөч бол гүйцэтгээд true.
     */
    fun route(path: String): Boolean = when (val a = routes.action(path)) {
        is mn.gerege.nexus.shell.RouteConfig.Action.Web -> false
        is mn.gerege.nexus.shell.RouteConfig.Action.Native -> { nativeTab = a.screen; true }
        is mn.gerege.nexus.shell.RouteConfig.Action.External -> {
            runCatching {
                getApplication<Application>().startActivity(
                    android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(AppConfig.baseUrl.trimEnd('/') + path))
                        .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            true
        }
    }

    /** Холбоос / хадгалсан мөр — дүрмээр, эсвэл ажлын мужид. */
    fun openPath(path: String) {
        if (!route(path)) pendingLink = path
    }

    /** App Link-ээс ирсэн ажлын мужийн зам — нэвтрэхээс өмнө ирсэн бол нэвтэрсний дараа нээгдэнэ. */
    var pendingLink by mutableStateOf<String?>(null)
    var identity by mutableStateOf(store.load())
        private set


    val fullName: String get() = identity?.fullName.orEmpty()
    val civilId: String get() = identity?.civilId.orEmpty()

    fun didLogin(identity: StoredIdentity) {
        store.save(identity)
        this.identity = identity
        screen = Screen.SHELL
    }

    fun logout() {
        store.clear()
        // Хадгалсан хуудсууд нь хүнийх — дараагийн нэвтрэгч харах ёсгүй.
        savedStore.clear()
        saved = emptyList()
        // Ажлын мужийн session нь IdentityStore-д биш WebView-ийн cookie санд
        // байдаг тул дээрх цэвэрлэгээнд ОРДОГГҮЙ — тусад нь гаргана.
        WorkAreaSession.clear()
        identity = null
        badge = 0
        screen = Screen.LOGIN
    }

    companion object {
        fun isoNow(): String = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US)
            .apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }.format(java.util.Date())
    }
}
