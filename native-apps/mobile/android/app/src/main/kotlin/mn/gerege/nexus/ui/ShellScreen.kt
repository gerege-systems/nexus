package mn.gerege.nexus.ui

import android.webkit.WebView
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import mn.gerege.nexus.AppState
import mn.gerege.nexus.ui.theme.LocalGw

/**
 * Нэвтэрсэн үеийн бүрхүүл — апп нь «Nexus» буюу вэбийн Work (`/work`), бүтэн дэлгэцээр.
 *
 * Ажлын муж бүх зүйлийг зурна (2026-11-03, iOS-тэй ижил): доод таб, тохиргоо, хадгалсан,
 * QR скан алга. WebView үргэлж композицод (§1a: хуудас, маягт хэвээр); зөвхөн
 * сүлжээгүй дэлгэц (12) түүний ДЭЭР давхарлана.
 */
@Composable
fun ShellScreen(state: AppState) {
    val gw = LocalGw.current
    var offline by remember { mutableStateOf(false) }
    var web by remember { mutableStateOf<WebView?>(null) }

    Box(Modifier.fillMaxSize().background(gw.bg)) {
        PlatformScreen(
            state,
            modifier = Modifier.statusBarsPadding().navigationBarsPadding(),
            onWebView = { web = it },
            onOffline = { offline = true },
        )
        if (offline) OfflineScreen(state, onRetry = { offline = false; web?.reload() })
    }
}
