package mn.gerege.nexus.shell

import org.json.JSONArray
import org.json.JSONObject

/**
 * Серверийн route дүрэм (`/.well-known/gerege-shell-routes.json`) — GeregeShellKit-ийн
 * `RouteConfig.swift`-ийн хуулбар, ижил тесттэй. Өөрийн гарлын зам ажлын мужид,
 * native дэлгэцэнд, эсвэл системийн хөтчид нээгдэхийг заана; гарлын allowlist-ийг өөрчлөхгүй.
 */
class RouteConfig(private val rules: List<Pair<String, Action>>) {
    sealed class Action {
        data object Web : Action()
        data object External : Action()
        data class Native(val screen: String) : Action()
    }

    /** Хамгийн урт prefix ялна; таарахгүй бол Web. */
    fun action(path: String): Action =
        rules.filter { path.startsWith(it.first) }.maxByOrNull { it.first.length }?.second ?: Action.Web

    companion object {
        val EMPTY = RouteConfig(emptyList())
        private val NAME = Regex("[a-z]{1,32}")

        /** Version 1 биш эсвэл аль нэг дүрэм буруу бол null — хагас хэрэгжүүлэхгүй. */
        fun parse(text: String): RouteConfig? = runCatching {
            val root = JSONObject(text)
            if (root.opt("version") != 1) return null
            val raw = root.opt("rules") as? JSONArray ?: return null
            if (raw.length() > 100) return null
            RouteConfig((0 until raw.length()).map { i ->
                val r = raw.opt(i) as? JSONObject ?: return null
                val prefix = r.opt("prefix") as? String ?: return null
                if (!SavedItem.isPath(prefix) || prefix.length > 256) return null
                val action = when (val open = r.opt("open") as? String ?: return null) {
                    "web" -> Action.Web
                    "external" -> Action.External
                    else -> open.removePrefix("native:").takeIf { open.startsWith("native:") && NAME.matches(it) }
                        ?.let { Action.Native(it) } ?: return null
                }
                prefix to action
            })
        }.getOrNull()
    }
}
