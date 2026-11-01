package mn.gerege.nexus

import android.content.Intent
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.getValue
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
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
        lifecycleScope.launch { state.refreshRoutes() }
        setContent {
            EidTheme {
                when (state.screen) {
                    AppState.Screen.LOGIN -> LoginScreen(state)
                    AppState.Screen.LOCKED -> LockScreen(
                        identity = state.identity,
                        onUnlock = { Biometric.prompt(this, getString(R.string.Lock_Title)) { ok, _ -> if (ok) state.unlocked() } },
                        onLogout = state::logout,
                    )
                    AppState.Screen.SHELL -> ShellScreen(state)
                }
            }
        }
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
        state.openPath(path)
    }
}
