package mn.gerege.nexus

import android.content.Intent
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.fragment.app.FragmentActivity
import mn.gerege.nexus.shell.WorkAreaLink
import mn.gerege.nexus.ui.LockScreen
import mn.gerege.nexus.ui.LoginScreen
import mn.gerege.nexus.ui.ShellScreen
import mn.gerege.nexus.ui.theme.EidTheme

/**
 * Ганц Activity — ширээний «нэг цонх» дүрмийн гар дээрх хэлбэр. Нэвтрэлт,
 * ажлын муж, тохиргоо бүгд НЭГ хүрээн дотор солигдоно, шинэ цонх нээгдэхгүй.
 * Гадагш гардаг цорын ганц зүйл нь e-ID Mongolia апп руу үсрэх app-to-app.
 */
class MainActivity : FragmentActivity() {
    private val state: AppState by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        AppConfig.init(this)
        if (intent?.getBooleanExtra("EID_DEBUG_SHELL", false) == true) state.debugSkipLogin()
        openLink(intent)
        // No Work in the recent-apps thumbnail or screenshots.
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        setContent {
            EidTheme {
                if (state.screen == AppState.Screen.LOGIN) LoginScreen(state)
                else Box(Modifier.fillMaxSize()) {
                    // The lock lies OVER the shell: the WebView and its open page survive it.
                    ShellScreen(state)
                    if (state.screen == AppState.Screen.LOCKED) {
                        BackHandler { moveTaskToBack(true) }
                        LockScreen(identity = state.identity, onUnlock = ::unlock, onLogout = state::logout)
                    }
                }
            }
        }
    }

    private fun unlock() = Biometric.prompt(this, getString(R.string.Lock_Title)) { ok, _ -> if (ok) state.unlocked() }

    // Left for real (not a rotation, not our own PIN screen, scanner or file picker):
    // lock on the way out, ask on the way back. An external link is leaving.
    private var away = false

    override fun onStop() {
        super.onStop()
        if (isChangingConfigurations || Biometric.active || DocumentTools.busy) return
        away = true
        state.backgrounded()
    }

    override fun onStart() {
        super.onStart()
        if (away && state.screen == AppState.Screen.LOCKED) unlock()
        away = false
    }

    // singleTop: аль хэдийн нээлттэй апп руу ирсэн холбоос энд ирнэ.
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        openLink(intent)
    }

    private fun openLink(intent: Intent?) {
        if (intent?.action != Intent.ACTION_VIEW) return
        val path = WorkAreaLink.path(intent.dataString ?: return, AppConfig.linkHosts) ?: return
        // The eID return: coming to the front is all it asks — the running
        // poll finishes the sign-in. Not a work-area page to open.
        if (path.startsWith("/auth/eid/callback")) return
        state.pendingLink = path
    }
}
