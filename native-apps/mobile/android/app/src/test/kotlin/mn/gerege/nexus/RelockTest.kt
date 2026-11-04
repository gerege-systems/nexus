package mn.gerege.nexus

import mn.gerege.nexus.AppState.Companion.shouldRelock
import mn.gerege.nexus.AppState.Screen
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RelockTest {
    @Test
    fun locksOnlyASignedInShellOnALockedDevice() {
        assertTrue(shouldRelock(Screen.SHELL, hasIdentity = true, noDeviceLock = false))
        assertFalse(shouldRelock(Screen.SHELL, hasIdentity = true, noDeviceLock = true))
        assertFalse(shouldRelock(Screen.SHELL, hasIdentity = false, noDeviceLock = false))
        assertFalse(shouldRelock(Screen.LOGIN, hasIdentity = true, noDeviceLock = false))
        assertFalse(shouldRelock(Screen.LOCKED, hasIdentity = true, noDeviceLock = false))
    }
}
