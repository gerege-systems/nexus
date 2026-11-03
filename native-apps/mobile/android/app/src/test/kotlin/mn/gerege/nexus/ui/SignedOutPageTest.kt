package mn.gerege.nexus.ui

import mn.gerege.nexus.shell.WorkAreaPolicy
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The work area landing on the web's `/` or `/login` sends the app to its own sign-in. */
class SignedOutPageTest {
    private val policy = WorkAreaPolicy.create("https://nexus.gerege.net")!!

    @Test
    fun publicHomeAndLoginMeanSignedOut() {
        assertTrue(isSignedOutPage("https://nexus.gerege.net/", policy))
        assertTrue(isSignedOutPage("https://nexus.gerege.net", policy))
        assertTrue(isSignedOutPage("https://nexus.gerege.net/login?next=%2Fwork", policy))
    }

    @Test
    fun workPagesOtherOriginsAndNothingStay() {
        assertFalse(isSignedOutPage("https://nexus.gerege.net/work", policy))
        assertFalse(isSignedOutPage("https://nexus.gerege.net/login/eid", policy))
        assertFalse(isSignedOutPage("https://other.example/", policy))
        assertFalse(isSignedOutPage("about:blank", policy))
        assertFalse(isSignedOutPage(null, policy))
    }
}
