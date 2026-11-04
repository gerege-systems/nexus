package mn.gerege.nexus.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.HelpOutline
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Fingerprint
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.PrivacyTip
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import mn.gerege.nexus.BuildConfig
import mn.gerege.nexus.R
import mn.gerege.nexus.ui.components.initials
import mn.gerege.nexus.ui.theme.LocalGw
import mn.gerege.nexus.ui.theme.Montserrat

private const val DOCS = "https://docs.nexus.gerege.net"

/**
 * «Тохиргоо» таб — iOS-ийн `MobileSettingsView`-тэй ижил: хэн нэвтэрсэн, нээхэд
 * биометр асуух эсэх, хэл, хувилбар, тусламж, гарах. Ажлын агуулга бүгд Work таб дээр.
 */
@Composable
fun SettingsScreen(state: AppState, modifier: Modifier = Modifier) {
    val gw = LocalGw.current
    val context = LocalContext.current
    var confirmLogout by remember { mutableStateOf(false) }
    val open = { url: String -> runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }; Unit }

    Column(
        modifier.fillMaxSize().background(gw.bg).verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(stringResource(R.string.Tab_Settings), color = gw.fg1, fontSize = 30.sp, fontWeight = FontWeight.Bold,
             fontFamily = Montserrat, modifier = Modifier.padding(top = 12.dp, bottom = 8.dp))

        val identity = state.identity
        Card {
            Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Box(Modifier.size(52.dp).background(Color(0xFF2F4FE0), CircleShape), contentAlignment = Alignment.Center) {
                    Text(initials(identity?.fullName.orEmpty()), color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(identity?.fullName.orEmpty(), color = gw.fg1, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, fontFamily = Montserrat)
                    val civil = identity?.civilId.orEmpty()
                    if (civil.length > 4) {
                        Text(stringResource(R.string.Settings_IdCard, civil.takeLast(4)), color = gw.fg3, fontSize = 13.sp, fontFamily = FontFamily.Monospace)
                    }
                }
                Icon(Icons.Filled.VerifiedUser, stringResource(R.string.Settings_Verified), tint = Color(0xFF1F9D6B))
            }
        }

        Header(stringResource(R.string.Settings_Security))
        Card {
            Row(Modifier.clickable { state.changeBiometricGate(!state.biometricGate) }.padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Icon(Icons.Outlined.Fingerprint, null, tint = gw.brand)
                Text(stringResource(R.string.Settings_Gate), color = gw.fg1, fontSize = 16.sp, fontFamily = Montserrat, modifier = Modifier.weight(1f))
                Switch(state.biometricGate, onCheckedChange = state::changeBiometricGate)
            }
        }
        Text(stringResource(R.string.Settings_GateHint), color = gw.fg3, fontSize = 12.sp, fontFamily = Montserrat, modifier = Modifier.padding(horizontal = 16.dp))

        // Хэлийг Android-д систем шийднэ (Android 13+): аппын хэлний системийн тохиргоо.
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            Header(stringResource(R.string.Settings_Language))
            Card {
                val locale = context.resources.configuration.locales[0]
                Item(Icons.Outlined.Language, stringResource(R.string.Settings_AppLanguage),
                     value = locale.getDisplayLanguage(locale).replaceFirstChar { it.titlecase(locale) }) {
                    runCatching {
                        context.startActivity(Intent(android.provider.Settings.ACTION_APP_LOCALE_SETTINGS,
                                                     Uri.fromParts("package", context.packageName, null)))
                    }
                }
            }
        }

        Header(stringResource(R.string.Settings_About))
        Card {
            Item(null, stringResource(R.string.Settings_Version), value = BuildConfig.VERSION_NAME)
            Divider()
            Item(null, stringResource(R.string.Settings_Server), value = runCatching { java.net.URI(AppConfig.baseUrl).host }.getOrNull() ?: AppConfig.baseUrl)
            Divider()
            Item(Icons.AutoMirrored.Outlined.HelpOutline, stringResource(R.string.Settings_Help), link = true) { open(DOCS) }
            Divider()
            Item(Icons.Outlined.Description, stringResource(R.string.Settings_Terms), link = true) { open(DOCS) }
            Divider()
            Item(Icons.Outlined.PrivacyTip, stringResource(R.string.Settings_Privacy), link = true) { open(DOCS) }
        }

        Spacer(Modifier.height(8.dp))
        Card {
            Row(Modifier.fillMaxWidth().clickable { confirmLogout = true }.padding(16.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Icon(Icons.AutoMirrored.Outlined.Logout, null, tint = Color(0xFFD92D20))
                Text(stringResource(R.string.Settings_SignOut), color = Color(0xFFD92D20), fontSize = 16.sp, fontFamily = Montserrat)
            }
        }
        Text("Gerege Systems LLC © 2026", color = gw.fg3, fontSize = 12.sp, fontFamily = Montserrat,
             modifier = Modifier.fillMaxWidth().padding(vertical = 16.dp), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    }

    if (confirmLogout) {
        AlertDialog(
            onDismissRequest = { confirmLogout = false },
            title = { Text(stringResource(R.string.Settings_SignOutAsk)) },
            confirmButton = { TextButton({ confirmLogout = false; state.logout() }) { Text(stringResource(R.string.Settings_SignOut), color = Color(0xFFD92D20)) } },
            dismissButton = { TextButton({ confirmLogout = false }) { Text(stringResource(R.string.Settings_Cancel)) } },
        )
    }
}

@Composable
private fun Card(content: @Composable ColumnScope.() -> Unit) {
    val gw = LocalGw.current
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(gw.surface1), content = content)
}

@Composable
private fun Header(text: String) {
    Text(text, color = LocalGw.current.fg3, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, fontFamily = Montserrat,
         modifier = Modifier.padding(start = 16.dp, top = 14.dp))
}

@Composable
private fun Divider() = HorizontalDivider(Modifier.padding(start = 16.dp), color = LocalGw.current.surface3)

@Composable
private fun Item(icon: ImageVector?, title: String, value: String? = null, link: Boolean = false, onClick: (() -> Unit)? = null) {
    val gw = LocalGw.current
    Row(
        Modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(16.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        if (icon != null) Icon(icon, null, tint = gw.brand)
        Text(title, color = if (link) gw.brand else gw.fg1, fontSize = 16.sp, fontFamily = Montserrat, modifier = Modifier.weight(1f))
        if (value != null) Text(value, color = gw.fg3, fontSize = 15.sp, fontFamily = Montserrat)
    }
}
