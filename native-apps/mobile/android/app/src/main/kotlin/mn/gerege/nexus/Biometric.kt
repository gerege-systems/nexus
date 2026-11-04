package mn.gerege.nexus

import android.content.Context
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle

/**
 * Төхөөрөмжийн эзэн танилт — iOS-ийн `LAContext(.deviceOwnerAuthentication)`-ий
 * дүйцэл: биометр, эсвэл PIN/хээ/нууц үг. `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` нь
 * API 26-аас хойш бүх хувилбарт зөвшөөрөгдсөн цорын ганц хослол.
 */
object Biometric {
    private const val AUTH = BIOMETRIC_WEAK or DEVICE_CREDENTIAL

    fun available(context: Context): Boolean =
        BiometricManager.from(context).canAuthenticate(AUTH) == BiometricManager.BIOMETRIC_SUCCESS

    /**
     * The device has no lock at all — the only case where there is nothing to ask.
     * Any other failure (hardware busy, a pending security update) keeps the lock
     * shut rather than opening it unasked.
     */
    fun noDeviceLock(context: Context): Boolean =
        BiometricManager.from(context).canAuthenticate(AUTH) == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED

    /**
     * A prompt is on screen. One at a time: a second ask is refused, and leaving
     * the app for the PIN screen it may open is not leaving the app (MainActivity.onStop).
     */
    var active = false
        private set

    /** `onResult(true, null)` амжилттай; эс бөгөөс `false` ба системийн алдааны текст. */
    fun prompt(activity: FragmentActivity, title: String, onResult: (Boolean, String?) -> Unit) {
        if (!available(activity)) { onResult(false, "Device authentication is not set up"); return }
        // Stopped (state saved): BiometricPrompt would drop the ask silently and `active` would never clear.
        if (active || !activity.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) { onResult(false, "Busy"); return }
        active = true
        val prompt = BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { active = false; onResult(true, null) }
            override fun onAuthenticationError(code: Int, message: CharSequence) { active = false; onResult(false, message.toString()) }
        })
        prompt.authenticate(BiometricPrompt.PromptInfo.Builder().setTitle(title).setAllowedAuthenticators(AUTH).build())
    }
}
