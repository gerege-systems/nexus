package mn.gerege.nexus.net

import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.BuildConfig
import mn.gerege.nexus.shell.GeneratedShell
import okhttp3.CertificatePinner

/**
 * Native HTTP клиентийн (OkHttp) SPKI pinning — WebView-д БИШ: Android WebView
 * өөрийн холболтыг pin хийх нийтийн API-гүй (docs/SHELL_CONTRACT.md §8a).
 *
 * Pin багц нь `native-apps/shared/tls_pins.json` (ISRG X1, X2, YE үндэс) —
 * macOS/iOS, Windows-тэй ЯГ ижил. OkHttp гинжний дурын гэрчилгээ таарахыг шаардана.
 *
 * Бүх клиентэд адил анхдагчаар асаалттай (`security.tlsPinning = false` унтраана),
 * Debug build-д алгасна. Эргүүлэх дараалал: §8a.
 */
object TlsPinning {
    const val PREF_KEY = "security.tlsPinning"

    fun enabled(): Boolean = !BuildConfig.DEBUG && AppConfig.prefs().getBoolean(PREF_KEY, true)

    fun pinner(host: String): CertificatePinner =
        CertificatePinner.Builder().apply {
            GeneratedShell.TLS_PINS.forEach { add(host, "sha256/$it") }
        }.build()
}
