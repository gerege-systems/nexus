package mn.gerege.nexus.ui

import org.junit.Assert.assertEquals
import org.junit.Test

/** `<input accept>` → what the system's file picker is asked to show (`WorkAreaChromeClient`). */
class AcceptedMimeTypesTest {
    private val known = mapOf("pdf" to "application/pdf", "json" to "application/json")

    private fun types(vararg accept: String) = acceptedMimeTypes(accept.toList()) { known[it] }.toList()

    @Test
    fun typesAndExtensionsBecomeOneList() {
        assertEquals(listOf("application/pdf"), types("application/pdf", ".pdf"))
        assertEquals(listOf("application/pdf"), types("application/pdf,.pdf"))
        assertEquals(listOf("image/png", "image/jpeg"), types("image/png", " image/JPEG "))
        assertEquals(listOf("application/json"), types(".JSON"))
        assertEquals(listOf("image/*"), types("image/*"))
    }

    @Test
    fun nothingOrAnUnknownTokenMeansAnyFile() {
        assertEquals(listOf("*/*"), types())
        assertEquals(listOf("*/*"), types(""))
        assertEquals(listOf("*/*"), types("application/pdf", ".weird"))
        assertEquals(listOf("*/*"), types("pdf"))
    }
}
