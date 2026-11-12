package mn.gerege.nexus.shell

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** `GeregeShellKitTests.swift`-ийн Kotlin хуулбар — гурван клиент нэг дүрэмтэй байх ёстой. */
class WorkAreaPolicyTest {
    private val policy = WorkAreaPolicy.create("https://mobile.nexus.gerege.net", listOf("https://ca.gerege.mn"))!!

    private fun decide(url: String, kind: NavigationKind = NavigationKind.MAIN_FRAME) = policy.decide(url, kind)

    @Test
    fun ownOriginStaysInside() {
        assertEquals(NavigationDecision.ALLOW, decide("https://mobile.nexus.gerege.net/apps?x=1"))
        assertEquals(NavigationDecision.ALLOW, decide("https://MOBILE.nexus.gerege.net:443/"))
        assertEquals(NavigationDecision.ALLOW, decide("https://ca.gerege.mn/approve"))
    }

    @Test
    fun schemeHostAndPortAreAllCompared() {
        assertEquals(NavigationDecision.OPEN_EXTERNALLY, decide("http://mobile.nexus.gerege.net/"))
        assertEquals(NavigationDecision.OPEN_EXTERNALLY, decide("https://mobile.nexus.gerege.net:8443/"))
        assertEquals(NavigationDecision.OPEN_EXTERNALLY, decide("https://mobile.nexus.gerege.net.evil.example/"))
    }

    @Test
    fun foreignWebAndContactSchemesGoToTheSystem() {
        assertEquals(NavigationDecision.OPEN_EXTERNALLY, decide("https://example.com/"))
        assertEquals(NavigationDecision.OPEN_EXTERNALLY, decide("mailto:someone@example.com"))
        assertEquals(NavigationDecision.OPEN_EXTERNALLY, decide("tel:+97611111111"))
    }

    @Test
    fun everyOtherSchemeIsDropped() {
        listOf(
            "file:///etc/passwd", "javascript:alert(1)", "gerege-nexus://auth", "intent://x#Intent;end",
            "data:text/html,hi", "about:blank", "https:///nohost", "content://x/y",
        ).forEach { assertEquals(it, NavigationDecision.DROP, decide(it)) }
    }

    @Test
    fun newWindowNeverOpensASecondWebView() {
        assertEquals(NavigationDecision.OPEN_EXTERNALLY, decide("https://mobile.nexus.gerege.net/r", NavigationKind.NEW_WINDOW))
        assertEquals(NavigationDecision.DROP, decide("file:///tmp/x", NavigationKind.NEW_WINDOW))
    }

    @Test
    fun subframesLoadWebContentButLaunchNothing() {
        assertEquals(NavigationDecision.ALLOW, decide("https://maps.example.com/embed", NavigationKind.SUB_FRAME))
        assertEquals(NavigationDecision.ALLOW, decide("about:blank", NavigationKind.SUB_FRAME))
        assertEquals(NavigationDecision.DROP, decide("http://tracker.example.com/", NavigationKind.SUB_FRAME))
        assertEquals(NavigationDecision.DROP, decide("intent://x#Intent;end", NavigationKind.SUB_FRAME))
    }

    @Test
    fun plainHttpIsOnlyTrustedOnLoopback() {
        assertNotNull(WorkAreaPolicy.create("http://10.0.2.2:3000"))
        assertNotNull(WorkAreaPolicy.create("http://localhost:3000"))
        assertNull(WorkAreaPolicy.create("http://192.168.1.10:3000"))
        assertNull(WorkAreaPolicy.create("gerege-nexus://auth"))
        val emulator = WorkAreaPolicy.create("http://10.0.2.2:3000", emptyList())!!
        assertEquals(NavigationDecision.ALLOW, emulator.decide("http://10.0.2.2:3000/apps", NavigationKind.MAIN_FRAME))
        assertEquals(NavigationDecision.OPEN_EXTERNALLY, emulator.decide("http://10.0.2.2:3001/", NavigationKind.MAIN_FRAME))
    }

    @Test
    fun bridgeAcceptsOnlyTheOwnOriginInTheMainFrame() {
        val own = WebOrigin.of("https", "mobile.nexus.gerege.net", -1)
        assertTrue(policy.acceptsBridgeMessage(true, own))
        assertFalse(policy.acceptsBridgeMessage(false, own))
        assertFalse(policy.acceptsBridgeMessage(true, WebOrigin.of("https", "ca.gerege.mn", -1)))
        assertFalse(policy.acceptsBridgeMessage(true, null))
        assertEquals("http://localhost:3000", WebOrigin.of("HTTP", "LocalHost", 3000).toString())
    }

    @Test
    fun fileChooserOpensOnlyOnTheOwnOrigin() {
        assertTrue(policy.acceptsFileChooser(WebOrigin.parse("https://mobile.nexus.gerege.net/signing")))
        assertFalse(policy.acceptsFileChooser(WebOrigin.parse("https://ca.gerege.mn/approve")))
        assertFalse(policy.acceptsFileChooser(WebOrigin.parse("https://mobile.nexus.gerege.net:8443/")))
        assertFalse(policy.acceptsFileChooser(WebOrigin.parse("about:blank")))
        assertFalse(policy.acceptsFileChooser(null))
    }

    @Test
    fun requestEnvelopeIsValidated() {
        assertTrue(ShellRequest.isValidId("gs1_abc"))
        assertFalse(ShellRequest.isValidId("a\");alert(1);//"))
        assertFalse(ShellRequest.isValidId("a".repeat(129)))
        assertFalse(ShellRequest.isValidId(5))
        assertTrue(ShellRequest.isValidMethod("device.identity"))
        assertFalse(ShellRequest.isValidMethod("menu changed"))
    }

    @Test
    fun repliesAreJsonEncoded() {
        assertEquals(
            "window.__geregeShellResolve(\"x\",false,\"a\\\"b\\\\c\\n\\u2028\");",
            ShellScript.resolveCall("x", false, ShellScript.json("a\"b\\c\n ")),
        )
        val source = ShellScript.source(ShellManifest.ANDROID, "mobile", policy.ownOrigin)
        assertFalse(source.contains("__GEREGE_SHELL_CONFIG__"))
        assertTrue(source.contains("\"origin\":\"https://mobile.nexus.gerege.net\""))
    }

    @Test
    fun manifestMatchesTheBridgeSwitch() {
        // `when` дотор нэрлэгдээгүй method-ыг зарлавал web тал дэмжигдсэн гэж
        // бодоод дуудаж, «Unsupported» reject авна.
        val bridge = File("src/main/kotlin/mn/gerege/nexus/shell/ShellBridge.kt").readText()
        ShellManifest.ANDROID.methods.forEach { assertTrue("$it нь ShellBridge-д алга", bridge.contains("\"$it\" ->")) }
        assertEquals(3, GeneratedShell.TLS_PINS.size)
    }
}
