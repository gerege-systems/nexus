package mn.gerege.nexus

import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * App2App-ийн буцах хаяг: `https://<appLinksHost>/auth/eid/callback?to=app`.
 *
 *   1. `AppConfig.APP_TO_APP_CALLBACK` — сервер рүү илгээх утга
 *   2. Manifest-ийн autoVerify https intent-filter — App Link (assetlinks.json)
 *      баталгаажсан бол OS энэ аппыг шууд сэрээнэ
 *   3. Manifest-ийн `callbackScheme` intent-filter — хөтөч нээсэн үед callback
 *      хуудас `to=app`-ийг `gerege-nexus://auth` руу дамжуулна (нөөц зам)
 *
 * Аль нэг нь зөрвөл ЮУ Ч алдаа өгөхгүй: хүн хөтөч эсвэл e-ID апп дотроо үлдэнэ.
 * Тиймээс тэдгээрийн таарлыг ЭНД барина.
 */
class CallbackContractTest {

    @Test
    fun manifestDeclaresTheCallback() {
        val uri = AppConfig.APP_TO_APP_CALLBACK
        val manifest = File("src/main/AndroidManifest.xml").readText()
        val build = File("build.gradle.kts").readText()
        assertTrue("$uri нь https App Link биш", uri.startsWith("https://") && uri.contains("/auth/eid/callback?to=app"))
        assertTrue(
            "App Link-ийн intent-filter e-ID-ийн буцалтыг барихгүй",
            manifest.contains("android:autoVerify=\"true\"") &&
                manifest.contains("android:scheme=\"https\" android:host=\"\${appLinksHost}\" android:pathPrefix=\"\${appLinksPathPrefix}\"") &&
                build.contains("\"APP_TO_APP_CALLBACK\", \"\\\"https://\$brandLinksHost/auth/eid/callback?to=app") &&
                build.contains("brand(\"appLinksPathPrefix\", \"/auth/eid/callback\")"),
        )
        assertTrue(
            "Нөөц схемийн intent-filter алга — хөтчөөс буцах зам тасарна",
            manifest.contains("android:scheme=\"\${callbackScheme}\" android:host=\"auth\"") &&
                build.contains("manifestPlaceholders[\"callbackScheme\"] = brandScheme"),
        )
    }

    @Test
    fun eidAppSchemesAreQueryable() {
        // Android 11+ дээр `<queries>` блокгүй бол `resolveActivity` нь e-ID аппыг
        // ОЛОХГҮЙ бөгөөд нэвтрэлт «апп суугаагүй» гэсэн буруу мөрөөр явна.
        val manifest = File("src/main/AndroidManifest.xml").readText()
        val queries = manifest.substringAfter("<queries>", "").substringBefore("</queries>")
        listOf("geregesmartid", "eidmongolia").forEach { scheme ->
            assertTrue("<queries> дотор $scheme схем алга", queries.contains("""android:scheme="$scheme""""))
        }
    }
}
