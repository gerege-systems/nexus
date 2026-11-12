package mn.gerege.nexus.net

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
 * Release build-д ҮРГЭЛЖ асаалттай, Debug build-д алгасна. 2026-11-12 хүртэл
 * `SharedPreferences["security.tlsPinning"] = false` унтраадаг байв; түүнийг
 * бичдэг дэлгэц аппад хэзээ ч байгаагүй, Release-д ажиллах үеийн унтраалга
 * байх ёсгүй. Эргүүлэх дараалал: §8a.
 */
object TlsPinning {
    fun enabled(): Boolean = !BuildConfig.DEBUG

    fun pinner(host: String): CertificatePinner =
        CertificatePinner.Builder().apply {
            GeneratedShell.TLS_PINS.forEach { add(host, "sha256/$it") }
        }.build()
}
