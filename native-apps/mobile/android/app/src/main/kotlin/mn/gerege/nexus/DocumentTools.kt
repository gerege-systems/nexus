package mn.gerege.nexus

import android.app.Activity
import android.net.Uri
import android.webkit.MimeTypeMap
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.fragment.app.FragmentActivity
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import java.util.UUID

/**
 * `document.scan` ба `fs.saveAs` (SHELL_CONTRACT §5) — iOS-ийн `DocumentTools`-ийн дүйцэл.
 * Системийн цонхнууд (ML Kit scanner, файл сонгогч) тул нэг хүрээний дүрэмд (§1a) багтана.
 */
object DocumentTools {
    const val MAX_BYTES = 15 shl 20

    /** The scanner or file picker is in front — our own flow, not leaving the app (MainActivity.onStop). */
    var busy = false
        private set

    /** PDF ба хуудасны тоо. Play services байхгүй, эсвэл цуцалсан бол алдаа. */
    fun scan(activity: FragmentActivity, maxPages: Int, done: (Result<Pair<ByteArray, Int>>) -> Unit) {
        val options = GmsDocumentScannerOptions.Builder()
            .setGalleryImportAllowed(false)
            .setPageLimit(maxPages)
            .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_PDF)
            .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
            .build()
        val registry = activity.activityResultRegistry
        var launcher: androidx.activity.result.ActivityResultLauncher<IntentSenderRequest>? = null
        launcher = registry.register("document.scan#" + UUID.randomUUID(), ActivityResultContracts.StartIntentSenderForResult()) { r ->
            launcher?.unregister()
            busy = false
            val pdf = GmsDocumentScanningResult.fromActivityResultIntent(r.data)?.pdf
            if (r.resultCode != Activity.RESULT_OK || pdf == null) { done(Result.failure(Exception("Cancelled"))); return@register }
            done(runCatching {
                val bytes = activity.contentResolver.openInputStream(pdf.uri)!!.use { it.readBytes() }
                require(bytes.size <= MAX_BYTES) { "Document is larger than 15 MB" }
                bytes to pdf.pageCount
            })
        }
        GmsDocumentScanning.getClient(options).getStartScanIntent(activity)
            .addOnSuccessListener { busy = true; launcher.launch(IntentSenderRequest.Builder(it).build()) }
            .addOnFailureListener { launcher.unregister(); done(Result.failure(Exception("Document scanning is not available on this device"))) }
    }

    /**
     * `<input type="file">` — the system's file picker (Storage Access Framework, no
     * storage permission). `done(null)` when the person picks nothing: WebView waits
     * for an answer every time, and a request left unanswered blocks the next one.
     */
    fun pickFiles(activity: FragmentActivity, mimeTypes: Array<String>, multiple: Boolean, done: (Array<Uri>?) -> Unit) {
        val registry = activity.activityResultRegistry
        val key = "file.pick#" + UUID.randomUUID()
        lateinit var launcher: androidx.activity.result.ActivityResultLauncher<Array<String>>
        fun finish(uris: List<Uri>) {
            launcher.unregister()
            busy = false
            done(uris.takeIf { it.isNotEmpty() }?.toTypedArray())
        }
        launcher = if (multiple) {
            registry.register(key, ActivityResultContracts.OpenMultipleDocuments()) { uris: List<Uri> -> finish(uris) }
        } else {
            registry.register(key, ActivityResultContracts.OpenDocument()) { uri: Uri? -> finish(listOfNotNull(uri)) }
        }
        busy = true
        // A device with no document picker at all: the same answer as picking nothing.
        runCatching { launcher.launch(mimeTypes) }.onFailure { finish(emptyList()) }
    }

    /** Хэрэглэгчийн сонгосон газар руу бичнэ; нэрнээс зөвхөн сүүлийн бүрэлдэхүүн. */
    fun saveAs(activity: FragmentActivity, bytes: ByteArray, filename: String, done: (Result<String>) -> Unit) {
        val name = filename.substringAfterLast('/').substringAfterLast('\\').trim().ifEmpty { "document" }
        val mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase())
            ?: "application/octet-stream"
        var launcher: androidx.activity.result.ActivityResultLauncher<String>? = null
        launcher = activity.activityResultRegistry.register("fs.saveAs#" + UUID.randomUUID(), ActivityResultContracts.CreateDocument(mime)) { uri: Uri? ->
            launcher?.unregister()
            busy = false
            if (uri == null) { done(Result.failure(Exception("Cancelled"))); return@register }
            done(runCatching {
                activity.contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
                uri.lastPathSegment?.substringAfterLast('/') ?: name
            })
        }
        busy = true
        launcher.launch(name)
    }
}
