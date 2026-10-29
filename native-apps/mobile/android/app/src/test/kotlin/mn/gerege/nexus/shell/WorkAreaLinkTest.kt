package mn.gerege.nexus.shell

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** `WorkAreaLinkTests` (GeregeShellKit)-ийн Kotlin хуулбар. */
class WorkAreaLinkTest {
    private val hosts = listOf("e-property.mn", "mobile.e-property.mn")
    private fun path(s: String) = WorkAreaLink.path(s, hosts)

    @Test
    fun keepsPathAndQueryOfOwnHosts() {
        assertEquals("/units/?project=tuul-river&unit=B-0304", path("https://e-property.mn/units/?project=tuul-river&unit=B-0304"))
        assertEquals("/3d/", path("https://MOBILE.e-property.mn/3d/"))
        assertEquals("/", path("https://e-property.mn"))
        assertEquals("/units/", path("https://e-property.mn:443/units/#top"))
        assertEquals("/units/%D0%90", path("https://e-property.mn/units/%D0%90"))
    }

    @Test
    fun rejectsEverythingElse() {
        listOf("http://e-property.mn/units/", "https://evil.mn/units/", "https://e-property.mn.evil.mn/",
            "https://user@e-property.mn/", "https://e-property.mn:8443/", "eproperty://units",
            "https://e-property.mn//evil.mn/x", "https://e-property.mn/" + "a".repeat(2100),
        ).forEach { assertNull(it, path(it)) }
    }
}
