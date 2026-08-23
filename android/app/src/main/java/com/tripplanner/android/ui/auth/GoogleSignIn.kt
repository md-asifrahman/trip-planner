package com.tripplanner.android.ui.auth

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential

/** The user dismissed the Google sheet; the caller should fall silent rather than show an error. */
class GoogleSignInCancelled : RuntimeException("Google sign-in cancelled")

/**
 * Obtains a Google ID token through Credential Manager.
 *
 * The client id comes from `GET /api/auth/config` at runtime, exactly as the web app receives it,
 * so the Google project is configured in one place — the backend — for both clients.
 */
suspend fun requestGoogleIdToken(context: Context, serverClientId: String): String {
    val option = GetSignInWithGoogleOption.Builder(serverClientId).build()
    val request = GetCredentialRequest.Builder().addCredentialOption(option).build()

    val credential = try {
        CredentialManager.create(context).getCredential(context, request).credential
    } catch (e: GetCredentialCancellationException) {
        throw GoogleSignInCancelled()
    } catch (e: GetCredentialException) {
        throw RuntimeException(
            "Google Sign-In is unavailable on this device. ${e.message.orEmpty()}".trim()
        )
    }

    if (credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        throw RuntimeException("Unexpected credential returned by Google.")
    }
    return GoogleIdTokenCredential.createFrom(credential.data).idToken
}
