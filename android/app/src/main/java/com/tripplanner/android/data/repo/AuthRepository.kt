package com.tripplanner.android.data.repo

import com.tripplanner.android.data.local.TokenStore
import com.tripplanner.android.data.remote.ApiClient
import com.tripplanner.android.data.remote.ApiService
import com.tripplanner.android.data.remote.AuthConfigResponse
import com.tripplanner.android.data.remote.AuthResponse
import com.tripplanner.android.data.remote.GoogleLoginRequest
import com.tripplanner.android.data.remote.LoginRequest
import com.tripplanner.android.data.remote.RegisterRequest
import com.tripplanner.android.data.remote.UserResponse

class AuthRepository(
    private val api: ApiService,
    private val tokenStore: TokenStore
) {

    /** Whether Google Sign-In is configured, and the web client id to present it with. */
    suspend fun config(): AuthConfigResponse = ApiClient.call { api.authConfig() }

    suspend fun login(email: String, password: String): UserResponse =
        persist(ApiClient.call { api.login(LoginRequest(email.trim(), password)) })

    suspend fun register(email: String, name: String, password: String): UserResponse =
        persist(ApiClient.call { api.register(RegisterRequest(email.trim(), name.trim(), password)) })

    suspend fun loginWithGoogle(idToken: String): UserResponse =
        persist(ApiClient.call { api.googleLogin(GoogleLoginRequest(idToken)) })

    /** Resolves the stored token against the server; null means there is no usable session. */
    suspend fun restoreSession(): UserResponse? {
        if (tokenStore.current().isNullOrBlank()) return null
        return runCatching { ApiClient.call { api.me() } }
            .getOrElse {
                tokenStore.clear()
                null
            }
    }

    suspend fun logout() = tokenStore.clear()

    private suspend fun persist(response: AuthResponse): UserResponse {
        tokenStore.save(response.token)
        return response.user
    }
}
