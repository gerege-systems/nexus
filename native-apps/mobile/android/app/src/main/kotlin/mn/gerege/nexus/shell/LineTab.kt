package mn.gerege.nexus.shell

import java.net.URI

/**
 * Mobile шугамын доод таб ↔ ажлын мужийн `/?v=` (вэбийн шугамын дэлгэц).
 *
 * Вэб нь харагдац бүрийг `history.pushState`-ээр `/?v=<view>` болгодог тул
 * `doUpdateVisitedHistory` бүрт энэ хаягаас аль таб идэвхтэйг уншина. Өөр зам,
 * өөр гарал бол таб тодрохгүй. «Скан» нь вэбийн харагдац биш — native скан.
 */
enum class LineTab(val view: String) {
    HOME("home"), DOCUMENTS("documents"), WALLET("wallet"), APPS("apps");

    companion object {
        /** Ажлын муж шугамын дэлгэц (`/`, өөрийн гарал) дээр байна уу — тэгвэл таб хуудсыг дахин ачаалахгүй. */
        fun isLineScreen(url: String?, origin: WebOrigin): Boolean {
            if (url == null) return false
            val u = runCatching { URI(url) }.getOrNull() ?: return false
            return WebOrigin.parse(url) == origin && u.rawPath.orEmpty().ifEmpty { "/" } == "/"
        }

        fun of(url: String?, origin: WebOrigin): LineTab? {
            if (url == null || !isLineScreen(url, origin)) return null
            val v = URI(url).rawQuery.orEmpty().split('&').firstOrNull { it.startsWith("v=") }?.removePrefix("v=")
            return when (v) {
                null, "", "home", "notifications", "profile" -> HOME
                "documents", "doc" -> DOCUMENTS
                "wallet" -> WALLET
                "apps" -> APPS
                else -> null
            }
        }

        /** Шугамын дэлгэц аль хэдийн нээлттэй бол хуудсыг дахин ачаалахгүй — вэб өөрөө солино. */
        fun switchScript(tab: LineTab): String =
            "window.dispatchEvent(new CustomEvent(\"gerege:line-view\",{detail:\"${tab.view}\"}))"
    }
}
