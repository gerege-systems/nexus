package mn.gerege.nexus

import android.content.Context
import android.content.SharedPreferences

/**
 * Ширээний `Core/Network/AppConfig.swift`-ийн Android дүйцэл.
 *
 * Зарчим нь ижил: клиентэд RP secret БАЙХГҮЙ. Бүх дуудлага өөрийн web
 * backend-ийн нийтийн `/api/…` route-уудаар явна (хөтөчтэй яг ижил зам), RP-ийн
 * нууцыг зөвхөн web сервер барина.
 */
object AppConfig {
    const val BRAND_NAME = BuildConfig.BRAND_NAME
    private const val PREFS = "eid.settings"

    /**
     * App2App буцах хаяг: `https://<appLinksHost>/auth/eid/callback?to=app` (App Link,
     * `/.well-known/assetlinks.json`); хөтөч нээвэл callback хуудас `gerege-nexus://auth` руу дамжуулна.
     * Хост нь backend-ийн `PUBLIC_ORIGIN`-ийнх байх ёстой (`validEIDCallback`).
     */
    const val APP_TO_APP_CALLBACK = BuildConfig.APP_TO_APP_CALLBACK

    /** Платформын нийтийн гарал — хөтөч, iOS-тэй ИЖИЛ (брэндээр солигдоно). */
    val baseUrl: String = BuildConfig.BASE_URL.trimEnd('/')

    private lateinit var prefs: SharedPreferences

    fun init(context: Context) {
        prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    }

    /** Ажлын мужид нээгдэх https холбоосын host-ууд (App Link, QR) — `WorkAreaLink`-ийн дүрэм. */
    val linkHosts: List<String> get() = listOfNotNull(BuildConfig.APP_LINKS_HOST, runCatching { java.net.URI(baseUrl).host }.getOrNull()).distinct()

    fun prefs(): SharedPreferences = prefs
}
