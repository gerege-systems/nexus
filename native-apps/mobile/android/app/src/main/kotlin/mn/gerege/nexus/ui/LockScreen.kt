package mn.gerege.nexus.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RadialGradientShader
import androidx.compose.ui.graphics.Shader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mn.gerege.nexus.R
import mn.gerege.nexus.net.StoredIdentity
import mn.gerege.nexus.ui.components.*
import mn.gerege.nexus.ui.theme.GwBrand
import mn.gerege.nexus.ui.theme.GwBrandDeep
import mn.gerege.nexus.ui.theme.GwBrandHi
import mn.gerege.nexus.ui.theme.GwNavy
import mn.gerege.nexus.ui.theme.Montserrat

/**
 * Хадгалсан нэвтрэлтийг сэргээхийн өмнөх түгжээ (Mobile шугам 03) — iOS-ийн
 * `passBiometricGate`-ийн дүйцэл. Нэр, дугаар нь Keystore-ийн snapshot-оос;
 * мэдэгдэхгүй мөрийг харуулахгүй.
 */
@Composable
fun LockScreen(identity: StoredIdentity?, onUnlock: () -> Unit, onLogout: () -> Unit) {
    // Нээгдмэгц нэг удаа асууна; цуцалсан бол товчоор дахин.
    LaunchedEffect(Unit) { onUnlock() }
    DarkSystemBars()
    val name = identity?.fullName.orEmpty()
    val civilTail = identity?.civilId.orEmpty().takeLast(4)
    // board: radial(260×300 at 50% 18%, #1BB8C6 0, #0E9AA7 35%, #0A5E73 75%, #141A3A 110%).
    val background = remember {
        object : ShaderBrush() {
            override fun createShader(size: Size): Shader = RadialGradientShader(
                center = Offset(size.width / 2, size.height * 0.18f),
                radius = size.height * 0.6f,
                colors = listOf(GwBrandHi, GwBrand, lerp(GwBrandDeep, GwNavy, 0.35f), GwNavy),
                colorStops = listOf(0f, 0.32f, 0.68f, 1f),
            )
        }
    }
    Column(
        Modifier.fillMaxSize()
            // Hit here, so nothing reaches the shell beneath (siblings below a hit get no touches).
            .pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }
            .background(GwNavy).background(background)
            .systemBarsPadding().padding(start = 22.dp, end = 22.dp, top = 26.dp, bottom = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (name.isNotEmpty()) {
            Box(
                Modifier.size(76.dp).background(Color.White.copy(alpha = 0.18f), CircleShape)
                    .border(2.dp, Color.White.copy(alpha = 0.4f), CircleShape),
                contentAlignment = Alignment.Center,
            ) { Text(initials(name), color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat) }
            Text(name, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat,
                 textAlign = TextAlign.Center, modifier = Modifier.padding(top = 12.dp))
        }
        if (civilTail.isNotEmpty()) {
            Text(stringResource(R.string.Lock_IdCard, civilTail), color = Color.White.copy(alpha = 0.82f),
                 fontSize = 12.sp, fontFamily = Montserrat, modifier = Modifier.padding(top = 4.dp))
        }
        Row(
            Modifier.padding(top = 10.dp).background(Color.White.copy(alpha = 0.14f), RoundedCornerShape(8.dp))
                .padding(horizontal = 9.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Icon(Icons.Outlined.Person, null, tint = Color.White, modifier = Modifier.size(13.dp))
            Text(stringResource(R.string.Lock_Workspace), color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
        }
        Box(
            Modifier.padding(top = 40.dp).size(104.dp).background(Color.White.copy(alpha = 0.12f), RoundedCornerShape(30.dp))
                .border(1.dp, Color.White.copy(alpha = 0.22f), RoundedCornerShape(30.dp))
                .clickable(onClick = onUnlock),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.Filled.Fingerprint, stringResource(R.string.Lock_Biometric), tint = Color.White, modifier = Modifier.size(52.dp)) }
        Text(stringResource(R.string.Lock_Biometric), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold,
             fontFamily = Montserrat, modifier = Modifier.padding(top = 16.dp))
        Text(stringResource(R.string.Lock_Title), color = Color.White.copy(alpha = 0.78f), fontSize = 12.sp, fontFamily = Montserrat,
             textAlign = TextAlign.Center, modifier = Modifier.padding(top = 5.dp))
        Spacer(Modifier.weight(1f))
        LineButton(stringResource(R.string.Lock_Retry), Icons.Filled.Refresh, LineButtonStyle.LIGHT, onClick = onUnlock)
        Text(
            stringResource(R.string.Lock_Relogin), color = Color.White.copy(alpha = 0.85f), fontSize = 14.sp,
            fontWeight = FontWeight.Bold, fontFamily = Montserrat, textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().clickable(onClick = onLogout).padding(top = 12.dp, bottom = 4.dp),
        )
        Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            Icon(Icons.Filled.Lock, null, tint = Color.White.copy(alpha = 0.7f), modifier = Modifier.size(12.dp))
            Text(stringResource(R.string.Lock_Footnote), color = Color.White.copy(alpha = 0.7f), fontSize = 11.sp, fontFamily = Montserrat)
        }
    }
}
