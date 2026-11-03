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
 * Хоёр л дэлгэц: нэвтрэлт (түгжээтэй) эсвэл бүрхүүл (ажлын муж). Тэр нь Keychain/Keystore дэх snapshot
 * байгаа эсэхээр шийдэгдэнэ — сүлжээ шаардахгүй тул нислэгийн горимд ч апп
 * нээгдэнэ, зөвхөн шинэ өгөгдөл татагдахгүй.
 */
class AppState(application: Application) : AndroidViewModel(application) {
    enum class Screen { LOGIN, LOCKED, SHELL }

    private val store = IdentityStore(application)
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

    /** App Link-ээс ирсэн ажлын мужийн зам — нэвтрэхээс өмнө ирсэн бол нэвтэрсний дараа нээгдэнэ. */
    var pendingLink by mutableStateOf<String?>(null)
    var identity by mutableStateOf(store.load())
        private set


    val fullName: String get() = identity?.fullName.orEmpty()

    fun didLogin(identity: StoredIdentity) {
        store.save(identity)
        this.identity = identity
        screen = Screen.SHELL
    }

    fun logout() {
        store.clear()
        // Ажлын мужийн session нь IdentityStore-д биш WebView-ийн cookie санд
        // байдаг тул дээрх цэвэрлэгээнд ОРДОГГҮЙ — тусад нь гаргана.
        WorkAreaSession.clear()
        identity = null
        screen = Screen.LOGIN
    }
}
