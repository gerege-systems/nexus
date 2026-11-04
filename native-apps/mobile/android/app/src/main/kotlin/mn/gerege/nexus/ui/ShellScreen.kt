package mn.gerege.nexus.ui

import android.view.View
import android.webkit.WebView
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import mn.gerege.nexus.R
import mn.gerege.nexus.AppState
import mn.gerege.nexus.ui.theme.LocalGw

/**
 * Нэвтэрсэн үеийн бүрхүүл — хоёр таб: «Work» (вэбийн Work, `/work`) ба «Тохиргоо»
 * (iOS-тэй ижил). WebView үргэлж композицод (§1a: хуудас, маягт хэвээр) — Тохиргоо нь
 * түүний ДЭЭР зурагдана, сүлжээгүй дэлгэц (12) ч мөн адил.
 */
@Composable
fun ShellScreen(state: AppState) {
    val gw = LocalGw.current
    var offline by remember { mutableStateOf(false) }
    var web by remember { mutableStateOf<WebView?>(null) }

    // Under the lock: nothing of the shell reaches accessibility or keeps focus.
    val locked = state.screen == AppState.Screen.LOCKED
    LaunchedEffect(locked, web) {
        web?.importantForAccessibility =
            if (locked) View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS else View.IMPORTANT_FOR_ACCESSIBILITY_AUTO
        if (locked) web?.clearFocus()
    }

    var tab by rememberSaveable { mutableIntStateOf(0) }

    Column(Modifier.fillMaxSize().background(gw.bg).then(if (locked) Modifier.clearAndSetSemantics {} else Modifier)) {
        Box(Modifier.weight(1f)) {
            PlatformScreen(
                state,
                modifier = Modifier.statusBarsPadding(),
                onWebView = { web = it },
                onOffline = { offline = true },
            )
            if (offline) OfflineScreen(state, onRetry = { offline = false; web?.reload() })
            if (tab == 1) SettingsScreen(state, Modifier.statusBarsPadding())
        }
        val accent = Color(0xFF2F4FE0)
        NavigationBar(containerColor = gw.surface1) {
            val colors = NavigationBarItemDefaults.colors(selectedIconColor = accent, selectedTextColor = accent)
            NavigationBarItem(tab == 0, { tab = 0 }, { Icon(Icons.Outlined.GridView, null) }, label = { Text(stringResource(R.string.Tab_Work)) }, colors = colors)
            NavigationBarItem(tab == 1, { tab = 1 }, { Icon(Icons.Outlined.Settings, null) }, label = { Text(stringResource(R.string.Tab_Settings)) }, colors = colors)
        }
    }
}
