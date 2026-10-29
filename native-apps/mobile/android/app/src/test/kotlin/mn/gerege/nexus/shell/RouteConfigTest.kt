package mn.gerege.nexus.shell

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

/** `RouteConfigTests` (GeregeShellKit)-ийн Kotlin хуулбар. */
class RouteConfigTest {
    @Test
    fun longestPrefixWinsAndUnknownIsWeb() {
        val c = RouteConfig.parse("""{"version":1,"rules":[{"prefix":"/units/","open":"native:dashboard"},{"prefix":"/units/print","open":"external"},{"prefix":"/3d/","open":"web"}]}""")!!
        assertEquals(RouteConfig.Action.Native("dashboard"), c.action("/units/?project=a"))
        assertEquals(RouteConfig.Action.External, c.action("/units/print?x"))
        assertEquals(RouteConfig.Action.Web, c.action("/3d/"))
        assertEquals(RouteConfig.Action.Web, c.action("/apps"))
        assertEquals(RouteConfig.Action.Web, RouteConfig.EMPTY.action("/units/"))
    }

    @Test
    fun rejectsTheWholeFileOnAnyBadRule() {
        listOf("""{"version":2,"rules":[]}""", """{"rules":[]}""", "[]", "nope",
            """{"version":1,"rules":[{"prefix":"units","open":"web"}]}""",
            """{"version":1,"rules":[{"prefix":"//evil.mn/","open":"web"}]}""",
            """{"version":1,"rules":[{"prefix":"/a","open":"native:Bad"}]}""",
            """{"version":1,"rules":[{"prefix":"/a","open":"native:"}]}""",
            """{"version":1,"rules":[{"prefix":"/a","open":"modal"}]}""",
        ).forEach { assertNull(it, RouteConfig.parse(it)) }
        assertNotNull(RouteConfig.parse("""{"version":1,"rules":[]}"""))
    }
}
