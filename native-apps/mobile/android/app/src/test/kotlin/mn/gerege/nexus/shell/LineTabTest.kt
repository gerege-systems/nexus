package mn.gerege.nexus.shell

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LineTabTest {
    private val origin = WebOrigin.parse("https://nexus.gerege.net")!!
    private fun of(url: String?) = LineTab.of(url, origin)

    @Test
    fun mapsViewsToTabs() {
        assertEquals(LineTab.HOME, of("https://nexus.gerege.net/"))
        assertEquals(LineTab.HOME, of("https://nexus.gerege.net"))
        assertEquals(LineTab.HOME, of("https://nexus.gerege.net/?v=profile"))
        assertEquals(LineTab.HOME, of("https://nexus.gerege.net/?v=notifications"))
        assertEquals(LineTab.DOCUMENTS, of("https://nexus.gerege.net/?v=documents"))
        assertEquals(LineTab.DOCUMENTS, of("https://nexus.gerege.net/?v=doc&id=0b6f1d7e-1a2b-4c3d-8e9f-001122334455"))
        assertEquals(LineTab.DOCUMENTS, of("https://nexus.gerege.net/?id=x&v=doc"))
        assertEquals(LineTab.APPS, of("https://nexus.gerege.net/?v=apps#top"))
    }

    @Test
    fun otherPathsOriginsAndViewsHighlightNothing() {
        assertNull(of("https://nexus.gerege.net/documents"))
        assertNull(of("https://nexus.gerege.net/?v=unknown"))
        // The wallet view left the web line (2026-10-30).
        assertNull(of("https://nexus.gerege.net/?v=wallet"))
        assertNull(of("https://evil.example/?v=home"))
        assertNull(of("http://nexus.gerege.net/?v=home"))
        assertNull(of("about:blank"))
        assertNull(of(null))
    }

    @Test
    fun lineScreenIsOwnRootOnly() {
        assertTrue(LineTab.isLineScreen("https://nexus.gerege.net/?v=unknown", origin))
        assertFalse(LineTab.isLineScreen("https://nexus.gerege.net/units/", origin))
        assertFalse(LineTab.isLineScreen("https://other.example/", origin))
    }

    @Test
    fun switchScriptNamesTheView() {
        assertEquals(
            "window.dispatchEvent(new CustomEvent(\"gerege:line-view\",{detail:\"apps\"}))",
            LineTab.switchScript(LineTab.APPS),
        )
    }
}
