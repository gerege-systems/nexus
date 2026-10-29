package mn.gerege.nexus

import android.content.Context
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity

/**
 * Төхөөрөмжийн эзэн танилт — iOS-ийн `LAContext(.deviceOwnerAuthentication)`-ий
 * дүйцэл: биометр, эсвэл PIN/хээ/нууц үг. `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` нь
 * API 26-аас хойш бүх хувилбарт зөвшөөрөгдсөн цорын ганц хослол.
 */
object Biometric {
    private const val AUTH = BIOMETRIC_WEAK or DEVICE_CREDENTIAL

    fun available(context: Context): Boolean =
        BiometricManager.from(context).canAuthenticate(AUTH) == BiometricManager.BIOMETRIC_SUCCESS

    /** `onResult(true, null)` амжилттай; эс бөгөөс `false` ба системийн алдааны текст. */
    fun prompt(activity: FragmentActivity, title: String, onResult: (Boolean, String?) -> Unit) {
        if (!available(activity)) { onResult(false, "Device authentication is not set up"); return }
        val prompt = BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = onResult(true, null)
            override fun onAuthenticationError(code: Int, message: CharSequence) = onResult(false, message.toString())
        })
        prompt.authenticate(BiometricPrompt.PromptInfo.Builder().setTitle(title).setAllowedAuthenticators(AUTH).build())
    }
}
