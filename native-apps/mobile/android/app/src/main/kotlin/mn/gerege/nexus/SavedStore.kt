package mn.gerege.nexus

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import mn.gerege.nexus.shell.SavedItem
import org.json.JSONArray
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Хадгалсан хуудсууд (`saved.*`) — iOS-ийн Keychain-ий дүйцэл. `IdentityStore`-той
 * ижил загвар: Android Keystore-ийн AES-GCM түлхүүр, төхөөрөмжөөс гарахгүй.
 * Сүлжээгүй үед самбар үүнийг л уншина; гарахад устна.
 */
class SavedStore(context: Context) {
    private val alias = "mn.gerege.nexus.saved"
    private val prefs = context.applicationContext.getSharedPreferences("eid.saved", Context.MODE_PRIVATE)

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(
                KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build()
            )
        }.generateKey()
    }

    fun load(): List<SavedItem> = runCatching {
        val envelope = Base64.decode(prefs.getString("items", null) ?: return emptyList(), Base64.NO_WRAP)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, envelope.copyOfRange(0, 12)))
        val array = JSONArray(String(cipher.doFinal(envelope.copyOfRange(12, envelope.size))))
        (0 until array.length()).mapNotNull { SavedItem.fromJson(array.getJSONObject(it)) }
    }.getOrDefault(emptyList())

    fun save(items: List<SavedItem>) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        val plain = JSONArray(items.map { it.toJson() }).toString().toByteArray()
        prefs.edit().putString("items", Base64.encodeToString(cipher.iv + cipher.doFinal(plain), Base64.NO_WRAP)).apply()
    }

    fun clear() {
        prefs.edit().clear().apply()
        runCatching { KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry(alias) }
    }
}
