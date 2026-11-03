package mn.gerege.nexus.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color

/**
 * Аппын дизайны систем: `LocalGw` (`Gw.kt`) — утасны палитр, iOS-ийн
 * `Design/Theme.swift`-тэй 1:1. Дэлгэц бүр ҮҮНИЙГ уншина.
 */
@Composable
fun EidTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val gw = if (darkTheme) GwDark else GwLight

    CompositionLocalProvider(LocalGw provides gw) {
        MaterialTheme(
            colorScheme = if (darkTheme) {
                darkColorScheme(
                    primary = gw.brand,
                    onPrimary = Color.White,
                    primaryContainer = gw.brandDeep,
                    secondary = gw.credit,
                    background = gw.bg,
                    onBackground = gw.fg1,
                    surface = gw.surface1,
                    onSurface = gw.fg1,
                    surfaceVariant = gw.surface2,
                    onSurfaceVariant = gw.fg2,
                    outline = gw.border,
                    outlineVariant = gw.divider,
                    error = gw.debit,
                )
            } else {
                lightColorScheme(
                    primary = gw.brand,
                    onPrimary = Color.White,
                    primaryContainer = gw.brandDeep,
                    secondary = gw.credit,
                    background = gw.bg,
                    onBackground = gw.fg1,
                    surface = gw.surface1,
                    onSurface = gw.fg1,
                    surfaceVariant = gw.surface2,
                    onSurfaceVariant = gw.fg2,
                    outline = gw.border,
                    outlineVariant = gw.divider,
                    error = gw.debit,
                )
            },
            typography = GwTypography,
            content = content,
        )
    }
}
