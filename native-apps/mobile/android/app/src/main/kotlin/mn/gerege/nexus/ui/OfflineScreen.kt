package mn.gerege.nexus.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.AssignmentTurnedIn
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Draw
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.NotificationsOff
import androidx.compose.material.icons.outlined.QrCode2
import androidx.compose.material.icons.outlined.SwapHoriz
import androidx.compose.material.icons.outlined.WifiOff
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mn.gerege.nexus.AppState
import mn.gerege.nexus.R
import mn.gerege.nexus.ui.components.*
import mn.gerege.nexus.ui.theme.GwBrandDeep
import mn.gerege.nexus.ui.theme.GwBrandHi
import mn.gerege.nexus.ui.theme.GwOfflineBg
import mn.gerege.nexus.ui.theme.GwOfflineBorder
import mn.gerege.nexus.ui.theme.GwOfflineFg
import mn.gerege.nexus.ui.theme.GwPlatform
import mn.gerege.nexus.ui.theme.GwViolet
import mn.gerege.nexus.ui.theme.LocalGw
import mn.gerege.nexus.ui.theme.Montserrat

/**
 * Сүлжээгүй төлөв (Mobile шугам 12) — ажлын муж сүлжээгүйгээс унахад WebView-ийн дээр.
 * Агуулга нь зөвхөн Keystore-ийн snapshot ба хадгалсан хуудсууд; хэтэвчийн үлдэгдэл
 * зэрэг native мэдэхгүй тоог харуулахгүй. «Дахин» нь ажлын мужийг дахин ачаална.
 */
@Composable
fun OfflineScreen(state: AppState, onRetry: () -> Unit) {
    val gw = LocalGw.current
    val id = state.identity
    val name = state.fullName
    Column(
        Modifier.fillMaxSize().background(gw.bg).statusBarsPadding().verticalScroll(rememberScrollState()).padding(bottom = 16.dp),
    ) {
        // `.offbar`
        Row(
            Modifier.padding(start = 12.dp, end = 12.dp, top = 2.dp).fillMaxWidth()
                .background(GwOfflineBg, RoundedCornerShape(14.dp)).border(1.dp, GwOfflineBorder, RoundedCornerShape(14.dp))
                .padding(horizontal = 12.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Icon(Icons.Outlined.WifiOff, null, tint = GwOfflineFg, modifier = Modifier.size(18.dp))
            Column(Modifier.weight(1f)) {
                Text(stringResource(R.string.Offline_Title), color = GwOfflineFg, fontSize = 13.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
                Text(stringResource(R.string.Offline_Subtitle), color = GwOfflineFg.copy(alpha = 0.85f), fontSize = 11.sp,
                     fontWeight = FontWeight.SemiBold, fontFamily = Montserrat)
            }
            Row(
                Modifier.background(Color.White, RoundedCornerShape(9.dp)).clickable(onClick = onRetry).padding(horizontal = 9.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(Icons.Filled.Refresh, null, tint = GwOfflineFg, modifier = Modifier.size(14.dp))
                Text(stringResource(R.string.Offline_Retry), color = GwOfflineFg, fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
            }
        }
        // `.hhead`: мэндчилгээ + нэр (snapshot-оос).
        if (name.isNotEmpty()) {
            Row(
                Modifier.padding(start = 18.dp, end = 18.dp, top = 6.dp).height(48.dp).fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Avatar(name, 40.dp)
                Column(Modifier.weight(1f)) {
                    Text(stringResource(greeting()), color = gw.fg3, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, fontFamily = Montserrat)
                    // «Эцгийн нэр Нэр» — мэндчилгээнд нэр нь сүүлийн үг.
                    Text(name.trim().substringAfterLast(' '), color = gw.fg1, fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
                }
                LineIconButton(Icons.Outlined.NotificationsOff, null, enabled = false) {}
            }
        }
        // `.idsnap`
        if (id != null) {
            Column(
                Modifier.padding(start = 18.dp, end = 18.dp, top = 12.dp).fillMaxWidth()
                    .background(Brush.linearGradient(listOf(GwBrandHi, GwBrandDeep)), RoundedCornerShape(16.dp)).padding(14.dp),
            ) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Row(
                        Modifier.background(Color.White.copy(alpha = 0.18f), RoundedCornerShape(7.dp)).padding(horizontal = 7.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(Icons.Filled.VerifiedUser, null, tint = Color.White, modifier = Modifier.size(12.dp))
                        Text(stringResource(R.string.Offline_IdTag), color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
                    }
                    Spacer(Modifier.weight(1f))
                    if (id.civilId.length >= 4) {
                        Text(stringResource(R.string.Offline_IdShort, id.civilId.takeLast(4)), color = Color.White.copy(alpha = 0.95f),
                             fontSize = 11.sp, fontFamily = FontFamily.Monospace)
                    }
                }
                if (name.isNotEmpty()) {
                    Text(name, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat, modifier = Modifier.padding(top = 10.dp))
                }
                if (id.nationalId.isNotEmpty()) {
                    Text(stringResource(R.string.Offline_Register, maskMiddle(id.nationalId)), color = Color.White.copy(alpha = 0.85f),
                         fontSize = 12.sp, fontFamily = FontFamily.Monospace, modifier = Modifier.padding(top = 2.dp))
                }
            }
        }
        // `.qa.dis`: онлайн үйлдлүүд түр хаалттай.
        Row(Modifier.padding(start = 18.dp, end = 18.dp, top = 16.dp).fillMaxWidth().alpha(0.42f), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            QuickAction(Icons.Outlined.Draw, R.string.Quick_Sign, gw.gold)
            QuickAction(Icons.Outlined.SwapHoriz, R.string.Quick_Transfer, gw.brand)
            QuickAction(Icons.Outlined.QrCode2, R.string.Quick_Pay, GwPlatform)
            QuickAction(Icons.Outlined.BarChart, R.string.Quick_Report, GwViolet)
        }
        Row(
            Modifier.padding(start = 18.dp, end = 18.dp, top = 14.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(Icons.Outlined.Info, null, tint = gw.fg3, modifier = Modifier.size(15.dp))
            Text(stringResource(R.string.Offline_Note), color = gw.fg3, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, fontFamily = Montserrat)
        }
        // Хадгалсан хуудсууд нь сүлжээгүй үед харагдах цорын ганц жинхэнэ агуулга.
        if (state.saved.isNotEmpty()) {
            Column(Modifier.padding(start = 18.dp, end = 18.dp, top = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) { SavedSection(state) }
        }
    }
}

@Composable
private fun RowScope.QuickAction(icon: ImageVector, label: Int, tint: Color) {
    val gw = LocalGw.current
    Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(
            Modifier.size(52.dp).background(gw.surface1, RoundedCornerShape(16.dp)).border(1.dp, gw.surface3, RoundedCornerShape(16.dp)),
            contentAlignment = Alignment.Center,
        ) { Icon(icon, null, tint = tint, modifier = Modifier.size(22.dp)) }
        Text(stringResource(label), color = gw.fg2, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat,
             textAlign = TextAlign.Center, lineHeight = 13.sp)
    }
}

private fun greeting(): Int = when (java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY)) {
    in 4..11 -> R.string.Greeting_Morning
    in 12..17 -> R.string.Greeting_Day
    else -> R.string.Greeting_Evening
}
