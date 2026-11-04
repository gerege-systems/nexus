package mn.gerege.nexus

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.launch
import mn.gerege.nexus.net.ApiClient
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
    private val prefs = application.getSharedPreferences("eid.settings", android.content.Context.MODE_PRIVATE)

    /** «Нээхэд биометр асуух» (Тохиргоо) — iOS-ийн `biometricGateKey`. Унтраавал түгжээ гарахгүй. */
    var biometricGate by mutableStateOf(prefs.getBoolean(GATE_KEY, true))
        private set

    fun changeBiometricGate(on: Boolean) {
        prefs.edit().putBoolean(GATE_KEY, on).apply()
        biometricGate = on
    }

    /** Nothing to ask: the device has no lock, or the person turned the gate off. */
    private fun noGate() = !biometricGate || Biometric.noDeviceLock(getApplication())
    // Хадгалсан нэвтрэлтийг сэргээхэд төхөөрөмжийн эзэн танилт (iOS-ийн `passBiometricGate`);
    // төхөөрөмж огт түгжээгүй бол л шууд.
    var screen by mutableStateOf(
        when {
            store.load() == null -> Screen.LOGIN
            !prefs.getBoolean(GATE_KEY, true) || Biometric.noDeviceLock(application) -> Screen.SHELL
            else -> Screen.LOCKED
        }
    )
        private set

    /** The app left the screen: lock again, as iOS does on return from background. */
    fun backgrounded() {
        if (shouldRelock(screen, identity != null, noGate())) screen = Screen.LOCKED
    }

    companion object {
        private const val GATE_KEY = "auth.biometricGateEnabled"

        fun shouldRelock(screen: Screen, hasIdentity: Boolean, noDeviceLock: Boolean) =
            screen == Screen.SHELL && hasIdentity && !noDeviceLock
    }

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
        // End the server session too (best effort), before the cookie that names it goes.
        WorkAreaSession.token()?.let { token -> viewModelScope.launch { ApiClient.logout(token) } }
        // Ажлын мужийн session нь IdentityStore-д биш WebView-ийн cookie санд
        // байдаг тул дээрх цэвэрлэгээнд ОРДОГГҮЙ — тусад нь гаргана.
        WorkAreaSession.clear()
        identity = null
        screen = Screen.LOGIN
    }
}
