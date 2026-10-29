package mn.gerege.nexus.ui

import android.webkit.WebView
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.outlined.AccountBalanceWallet
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.QrCodeScanner
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import mn.gerege.nexus.R
import mn.gerege.nexus.shell.LineTab
import mn.gerege.nexus.shell.WorkAreaPolicy
import mn.gerege.nexus.ui.components.*
import mn.gerege.nexus.ui.theme.GwBrandHi
import mn.gerege.nexus.ui.theme.LocalGw
import mn.gerege.nexus.ui.theme.Montserrat
import mn.gerege.nexus.ui.theme.Space

/** Бүрхүүлийн эзэмшдэг native дэлгэцүүд — бусад бүхэн ажлын муж. */
enum class Pane { SAVED, SETTINGS }

/**
 * Нэвтэрсэн үеийн бүрхүүл — Mobile шугам.
 *
 * Ганц ажлын мужийн WebView үргэлж композицод (§1a: хуудас, маягт хэвээр), доор нь
 * native таб мөр. Вэб өөрийн гарчгийг зурдаг тул WebView-ийн дээр native мөр алга.
 * Скан (09), сүлжээгүй (12), тохиргоо/хадгалсан нь WebView-ийн ДЭЭР давхарлана.
 */
@Composable
fun ShellScreen(state: AppState) {
    val gw = LocalGw.current
    var pane by remember { mutableStateOf<Pane?>(null) }
    var scanning by rememberSaveable { mutableStateOf(false) }
    var offline by remember { mutableStateOf(false) }
    var web by remember { mutableStateOf<WebView?>(null) }
    var tab by remember { mutableStateOf<LineTab?>(LineTab.HOME) }
    val origin = remember { WorkAreaPolicy.create(AppConfig.baseUrl)?.ownOrigin }

    // Холбоос / хадгалсан мөр / скан ажлын мужийн хуудсыг нээнэ — давхаргуудыг хаана.
    // PlatformScreen түүнийг ачаалмагц цэвэрлэдэг тул утгыг энд барина.
    val link = state.pendingLink
    LaunchedEffect(link) { if (link != null) { pane = null; scanning = false } }
    // Серверийн route дүрэм эсвэл `shell.openPane`; танихгүй нэрийг үл тооно.
    LaunchedEffect(state.nativeTab) {
        when (val name = state.nativeTab) {
            null -> {}
            "work" -> pane = null
            else -> Pane.entries.firstOrNull { it.name.lowercase() == name }?.let { pane = it }
        }
        state.nativeTab = null
    }
    BackHandler(enabled = pane != null) { pane = null }

    fun select(target: LineTab) {
        pane = null
        scanning = false
        val w = web ?: return
        // Шугамын дэлгэц нээлттэй бол вэб өөрөө харагдацаа солино (pushState → таб тодорно).
        if (!offline && origin != null && LineTab.isLineScreen(w.url, origin)) {
            w.evaluateJavascript(LineTab.switchScript(target), null)
        } else {
            w.loadUrl(AppConfig.baseUrl.trimEnd('/') + "/?v=" + target.view)
        }
    }

    Column(Modifier.fillMaxSize().background(gw.bg)) {
        Box(Modifier.weight(1f)) {
            PlatformScreen(
                state,
                active = pane == null && !scanning,
                modifier = Modifier.statusBarsPadding(),
                onWebView = { web = it },
                onUrl = { url -> tab = origin?.let { LineTab.of(url, it) } },
                onOffline = { offline = true },
            )
            if (offline) OfflineScreen(state, onRetry = { offline = false; web?.reload() })
            if (scanning) ScannerScreen(state, onClose = { scanning = false })
            pane?.let { current ->
                Column(Modifier.fillMaxSize().background(gw.bg).statusBarsPadding()) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        IconButton(onClick = { pane = null }) {
                            Icon(Icons.Filled.Close, contentDescription = stringResource(R.string.Settings_Close), tint = gw.fg2)
                        }
                    }
                    when (current) {
                        Pane.SAVED -> EidScreen(title = stringResource(R.string.Saved_Title)) { SavedSection(state) }
                        Pane.SETTINGS -> SettingsScreen(state, openSaved = { pane = Pane.SAVED })
                    }
                }
            }
        }
        if (pane == null) {
            LineTabBar(
                selected = if (scanning) null else tab,
                scanning = scanning,
                badge = state.badge,
                onSelect = ::select,
                onScan = { scanning = true },
            )
        }
    }
}

/**
 * Доод таб мөр (самбар A, `.tb`): 64dp + системийн доод зай, 5 таб, «Скан» нь
 * дээш өргөгдсөн брэндийн дөрвөлжин. «Баримт»-ын тэмдэг нь вэбийн `badge.set`.
 */
@Composable
private fun LineTabBar(selected: LineTab?, scanning: Boolean, badge: Int, onSelect: (LineTab) -> Unit, onScan: () -> Unit) {
    val gw = LocalGw.current
    Column(
        Modifier.fillMaxWidth().background(gw.surface1)
            .drawBehind { drawLine(gw.surface3, Offset(0f, 0f), Offset(size.width, 0f), 1.dp.toPx()) }
            .navigationBarsPadding(),
    ) {
        Row(Modifier.fillMaxWidth().height(64.dp).padding(horizontal = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            TabItem(Icons.Outlined.Home, R.string.Tab_Home, selected == LineTab.HOME) { onSelect(LineTab.HOME) }
            TabItem(Icons.Outlined.Description, R.string.Tab_Documents, selected == LineTab.DOCUMENTS, badge) { onSelect(LineTab.DOCUMENTS) }
            ScanItem(scanning, onScan)
            TabItem(Icons.Outlined.AccountBalanceWallet, R.string.Tab_Wallet, selected == LineTab.WALLET) { onSelect(LineTab.WALLET) }
            TabItem(Icons.Outlined.GridView, R.string.Tab_Apps, selected == LineTab.APPS) { onSelect(LineTab.APPS) }
        }
    }
}

@Composable
private fun RowScope.TabItem(icon: ImageVector, label: Int, on: Boolean, badge: Int = 0, onClick: () -> Unit) {
    val gw = LocalGw.current
    val tint = if (on) gw.brand else gw.fg4
    Column(
        Modifier.weight(1f).fillMaxHeight()
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null, onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
    ) {
        Box {
            Icon(icon, null, tint = tint, modifier = Modifier.size(24.dp))
            if (badge > 0) {
                // `.tbi sup`: дүрсний төвөөс 6dp баруун, 4dp дээш; 2dp цагаан хүрээ. «Тэмдэг ≤ 9».
                Box(
                    Modifier.offset(x = 16.dp, y = (-6).dp)
                        .background(gw.surface1, RoundedCornerShape(10.dp)).padding(2.dp)
                        .heightIn(min = 16.dp).widthIn(min = 16.dp)
                        .background(gw.debit, RoundedCornerShape(8.dp)).padding(horizontal = 4.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(if (badge > 9) "9+" else "$badge", color = Color.White, fontSize = 10.sp, lineHeight = 16.sp,
                         fontWeight = FontWeight.Bold, fontFamily = Montserrat)
                }
            }
        }
        Text(stringResource(label), color = tint, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat, maxLines = 1)
    }
}

@Composable
private fun RowScope.ScanItem(on: Boolean, onClick: () -> Unit) {
    val gw = LocalGw.current
    Column(
        // Өргөгдсөн товч + шошго нь 64dp-ээс өндөр — мөрийн өндрөөр тайрагдахгүй.
        Modifier.weight(1f).wrapContentHeight(unbounded = true).offset(y = (-11).dp)
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null, onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        // `.tbs span`: 52dp, 18dp радиус, дээрээс доош градиент, 4dp --s1 цагираг + брэндийн сүүдэр.
        Box(Modifier.size(60.dp).background(gw.surface1, RoundedCornerShape(22.dp)), contentAlignment = Alignment.Center) {
            Box(
                Modifier.size(52.dp)
                    .shadow(10.dp, RoundedCornerShape(18.dp), ambientColor = gw.brand, spotColor = gw.brand)
                    .background(Brush.verticalGradient(listOf(GwBrandHi, gw.brand)), RoundedCornerShape(18.dp)),
                contentAlignment = Alignment.Center,
            ) { Icon(Icons.Outlined.QrCodeScanner, stringResource(R.string.Tab_Scan), tint = Color.White, modifier = Modifier.size(26.dp)) }
        }
        Text(stringResource(R.string.Tab_Scan), color = if (on) gw.brand else gw.fg3, fontSize = 11.sp,
             fontWeight = FontWeight.Bold, fontFamily = Montserrat, maxLines = 1)
    }
}

/** Хадгалсан хуудсууд — офлайн. Дарахад ажлын муж тэр хуудсыг нээнэ, удаан дарахад хасна. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun SavedSection(state: AppState) {
    val gw = LocalGw.current
    if (state.saved.isEmpty()) return
    Text(stringResource(R.string.Saved_Title), style = MaterialTheme.typography.titleMedium, color = gw.fg1)
    state.saved.forEach { item ->
        EidCard(
            modifier = Modifier.combinedClickable(
                onClick = { state.openPath(item.path) },
                onLongClick = { state.removeSaved(item.id) },
                onLongClickLabel = stringResource(R.string.Saved_Remove),
            ),
            padding = Space.md, spacing = Space.xs,
        ) {
            Text(item.title, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = gw.fg1)
            if (item.subtitle.isNotEmpty()) Text(item.subtitle, style = MaterialTheme.typography.bodySmall, color = gw.fg2)
            item.rows.forEach { (label, value) ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Space.sm)) {
                    Text(label, style = MaterialTheme.typography.bodySmall, color = gw.fg3, modifier = Modifier.weight(1f))
                    Text(value, style = MaterialTheme.typography.bodySmall, color = gw.fg1)
                }
            }
        }
    }
}
