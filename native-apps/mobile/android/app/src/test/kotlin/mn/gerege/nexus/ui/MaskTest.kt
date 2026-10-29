package mn.gerege.nexus.ui

import mn.gerege.nexus.ui.components.initials
import mn.gerege.nexus.ui.components.maskMiddle
import org.junit.Assert.assertEquals
import org.junit.Test

class MaskTest {
    @Test
    fun masksOnlyTheMiddle() {
        assertEquals("АА••••2233", maskMiddle("АА00112233"))
        assertEquals("1234", maskMiddle("1234"))
        assertEquals("", maskMiddle(""))
        assertEquals("ЦЭ", initials("Цэнддорж Эрдэнэбат"))
        assertEquals("", initials(""))
    }
}
