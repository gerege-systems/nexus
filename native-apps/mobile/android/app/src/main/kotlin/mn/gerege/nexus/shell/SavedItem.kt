package mn.gerege.nexus.shell

import org.json.JSONArray
import org.json.JSONObject

/**
 * Хадгалсан хуудас (`saved.put`, SHELL_CONTRACT §5) — GeregeShellKit-ийн
 * `SavedItem.swift`-ийн хуулбар, ижил хязгаартай. Хязгаараас гарсныг тайрахгүй, татгалзана.
 */
data class SavedItem(
    val id: String,
    val path: String,
    val title: String,
    val subtitle: String,
    val rows: List<Pair<String, String>>,
    val savedAt: String,
) {
    fun toJson(): JSONObject = JSONObject()
        .put("id", id).put("path", path).put("title", title).put("subtitle", subtitle)
        .put("rows", JSONArray(rows.map { JSONObject().put("label", it.first).put("value", it.second) }))
        .put("saved_at", savedAt)

    companion object {
        const val MAX_ITEMS = 200
        private val ID = Regex("[A-Za-z0-9_.:/-]{1,128}")

        fun isId(s: String) = ID.matches(s)
        fun isPath(s: String) = s.startsWith("/") && !s.startsWith("//") && '\\' !in s && s.length <= 2048

        fun parse(p: JSONObject, now: String): SavedItem? {
            val id = p.opt("id") as? String ?: return null
            val path = p.opt("path") as? String ?: return null
            val title = p.opt("title") as? String ?: return null
            if (!isId(id) || !isPath(path) || title.isEmpty() || title.length > 200) return null
            val subtitle = when (val s = p.opt("subtitle")) { null, JSONObject.NULL -> ""; is String -> s; else -> return null }
            if (subtitle.length > 300) return null
            val rows = when (val r = p.opt("rows")) {
                null, JSONObject.NULL -> emptyList()
                is JSONArray -> {
                    if (r.length() > 6) return null
                    (0 until r.length()).map { i ->
                        val o = r.opt(i) as? JSONObject ?: return null
                        val label = o.opt("label") as? String ?: return null
                        val value = o.opt("value") as? String ?: return null
                        if (label.length > 100 || value.length > 100) return null
                        label to value
                    }
                }
                else -> return null
            }
            return SavedItem(id, path, title, subtitle, rows, now)
        }

        /** Хадгалсан JSON-оос буцааж — `saved_at` нь хадгалсан утгаараа. */
        fun fromJson(o: JSONObject): SavedItem? = parse(o, o.optString("saved_at"))

        /** Ижил id-г солиод хамгийн дээр тавина; дээд хязгаараас хэтрэх бол null. */
        fun upsert(item: SavedItem, list: List<SavedItem>): List<SavedItem>? {
            val rest = list.filter { it.id != item.id }
            return if (rest.size < MAX_ITEMS) listOf(item) + rest else null
        }
    }
}
