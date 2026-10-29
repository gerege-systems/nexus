import java.util.Properties

plugins {
    id("com.android.application")
    kotlin("android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Брэнд: E-Property зэрэг distribution өөрийн нэр, ID, хост, scheme, өнгийг
// `-PbrandFile=/path/brand.properties`-оор өгнө (жишээ: ../brand.example.properties).
// Өгөөгүй бол доорх анхдагч — Gerege Nexus апп өөрчлөгдөхгүй.
// Kotlin `namespace` брэндээр солигдохгүй: тэр нь кодын багц, store-ийн ID биш.
val brandProps = Properties()
providers.gradleProperty("brandFile").orNull?.let { f -> file(f).reader(Charsets.UTF_8).use { brandProps.load(it) } }
fun brand(key: String, default: String): String = brandProps.getProperty(key)?.trim()?.takeIf { it.isNotEmpty() } ?: default
val brandScheme = brand("callbackScheme", "gerege-nexus")
val brandLinksHost = brand("appLinksHost", "nexus.gerege.net")
val brandColor = brand("brandColor", "0E9AA7").removePrefix("#")
val brandDeepColor = brand("brandDeepColor", "0B7F89").removePrefix("#")
require(Regex("[0-9A-Fa-f]{6}").matches(brandColor) && Regex("[0-9A-Fa-f]{6}").matches(brandDeepColor)) { "brandColor/brandDeepColor: RRGGBB" }
require(Regex("[a-z][a-z0-9+.-]*").matches(brandScheme)) { "callbackScheme: $brandScheme" }
require(brandProps.values.none { v -> "$v".contains('"') || "$v".contains('\\') }) { "brand.properties: no quotes or backslashes" }
require(brand("baseUrl", "https://x").startsWith("https://")) { "baseUrl must be https" }

android {
    namespace = "mn.gerege.nexus"
    compileSdk = 36

    defaultConfig {
        applicationId = brand("applicationId", "mn.gerege.nexus")
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "1.0.1"
        resValue("string", "App_Name", brand("appName", "NexusGeregeMobile"))
        // Manifest-ийн app2app intent-filter ба AppConfig нэг утгаас — зөрөх боломжгүй.
        manifestPlaceholders["callbackScheme"] = brandScheme
        // App Links: https://<appLinksHost><appLinksPathPrefix>… аппад нээгдэнэ (анхдагч нь зөвхөн eID-ийн буцалт)
        // (iOS-ийн BRAND_APPLINKS_HOST). Баталгаажуулалт нь тэр host-ын assetlinks.json.
        manifestPlaceholders["appLinksHost"] = brandLinksHost
        manifestPlaceholders["appLinksPathPrefix"] = brand("appLinksPathPrefix", "/auth/eid/callback")
        buildConfigField("String", "APP_LINKS_HOST", "\"$brandLinksHost\"")
        buildConfigField("String", "BRAND_NAME", "\"${brand("brandName", "Nexus Template")}\"")
        buildConfigField("String", "BASE_URL", "\"${brand("baseUrl", "https://nexus.gerege.net")}\"")
        // https, as on iOS: an App Link brings it back here; if a browser opens it
        // after all, the callback page sends `to=app` on to `$brandScheme://auth`.
        buildConfigField("String", "APP_TO_APP_CALLBACK", "\"https://$brandLinksHost/auth/eid/callback?to=app\"")
        buildConfigField("long", "BRAND_COLOR", "0xFF${brandColor}L")
        buildConfigField("long", "BRAND_DEEP_COLOR", "0xFF${brandDeepColor}L")
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}

// Гэрээний тест нь AndroidManifest-ийг ФАЙЛААР уншдаг тул Gradle-д түүнийг
// оролт гэж хэлнэ — эс бөгөөс манифест өөрчлөгдөхөд тест «up-to-date» гэж
// алгасагдаж, зөрүүг барих ёстой шалгалт чимээгүй хоцордог.
tasks.withType<Test>().configureEach {
    inputs.file("src/main/AndroidManifest.xml")
}

dependencies {
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    // window.GeregeShell: origin-оор хязгаарласан addWebMessageListener ба
    // document-start скрипт. `addJavascriptInterface` нь бүх frame, бүх origin-д
    // объект өгдөг тул гүүрт тохирохгүй (docs/SHELL_CONTRACT.md §8).
    implementation("androidx.webkit:webkit:1.12.1")
    // BiometricPrompt: биометр эсвэл төхөөрөмжийн PIN (iOS-ийн LAContext-ийн дүйцэл).
    implementation("androidx.biometric:biometric:1.1.0")
    // `document.scan`: Google Play services-ийн баримт скан (камерын зөвшөөрөл аппад хэрэггүй).
    implementation("com.google.android.gms:play-services-mlkit-document-scanner:16.0.0")
    // Shell-ийн QR скан (Mobile шугам 09): Play services-ийн ML Kit баркод — загвар нь
    // аппад багцлагдахгүй (document scanner-тай ижил гэр бүл), CameraX нь урьдчилсан
    // харагдац ба кадрын урсгал. Төсөлд өмнө нь баркод уншигч байгаагүй.
    implementation("com.google.android.gms:play-services-mlkit-barcode-scanning:18.3.1")
    implementation("androidx.camera:camera-camera2:1.4.2")
    implementation("androidx.camera:camera-lifecycle:1.4.2")
    implementation("androidx.camera:camera-view:1.4.2")
    implementation(platform("androidx.compose:compose-bom:2026.06.00"))
    implementation("androidx.activity:activity-compose:1.12.3")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    debugImplementation("androidx.compose.ui:ui-tooling")
    testImplementation("junit:junit:4.13.2")
    // android.jar-ийн org.json нь unit тест дээр stub — SavedItemTest жинхэнэ JSON шаардана.
    testImplementation("org.json:json:20240303")
}
