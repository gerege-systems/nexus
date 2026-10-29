package mn.gerege.nexus.shell

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

/** `SavedItemTests` (GeregeShellKit)-ийн Kotlin хуулбар. */
class SavedItemTest {
    private fun ok() = JSONObject()
        .put("id", "tuul-river/B-0304").put("path", "/units/?project=tuul-river&unit=B-0304")
        .put("title", "B-0304 · Туулын Эрэг").put("subtitle", "3 өрөө · 80.0 м²")
        .put("rows", JSONArray().put(JSONObject().put("label", "Борлуулалт").put("value", "Сул")))

    private fun parse(o: JSONObject) = SavedItem.parse(o, "2026-10-03T00:00:00Z")

    @Test
    fun parsesTheContractShape() {
        assertEquals(listOf("Борлуулалт" to "Сул"), parse(ok())!!.rows)
        assertNotNull(parse(JSONObject().put("id", "a").put("path", "/").put("title", "t")))
    }

    @Test
    fun rejectsAnythingOutsideTheLimits() {
        val seven = JSONArray().apply { repeat(7) { put(JSONObject().put("label", "a").put("value", "b")) } }
        listOf<Pair<String, Any>>(
            "id" to "a b", "id" to "a".repeat(129), "path" to "https://evil.mn/", "path" to "//evil.mn/x",
            "title" to "", "title" to "т".repeat(201), "rows" to seven,
            "rows" to JSONArray().put(JSONObject().put("label", "a")), "rows" to "x",
        ).forEach { (k, v) -> assertNull("$k=$v", parse(ok().put(k, v))) }
    }

    @Test
    fun upsertReplacesByIdAndCapsTheList() {
        val a = parse(ok())!!
        val b = parse(ok().put("id", "b"))!!
        assertEquals(listOf(a.id, "b"), SavedItem.upsert(a, listOf(b, a))!!.map { it.id })
        val full = (0 until SavedItem.MAX_ITEMS).map { parse(ok().put("id", "x$it"))!! }
        assertNull(SavedItem.upsert(a, full))
        assertNotNull(SavedItem.upsert(full[0], full))
        assertEquals(a, SavedItem.fromJson(a.toJson()))
    }
}
