package com.tripplanner.android.ui.auth

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.tripplanner.android.WanderlyApp
import com.tripplanner.android.data.remote.ApiClient
import com.tripplanner.android.data.remote.UserResponse
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class SessionState(
    /** True until the stored token has been checked, so the UI can hold a splash instead of flashing login. */
    val restoring: Boolean = true,
    val user: UserResponse? = null,
    val googleEnabled: Boolean = false,
    val googleClientId: String? = null,
    val submitting: Boolean = false,
    val error: String? = null
) {
    val signedIn: Boolean get() = user != null
}

class SessionViewModel(app: Application) : AndroidViewModel(app) {

    private val repo = (app as WanderlyApp).authRepository

    private val _state = MutableStateFlow(SessionState())
    val state: StateFlow<SessionState> = _state.asStateFlow()

    init {
        // A token revoked server-side only reveals itself on the next call, so sign out on any 401.
        ApiClient.onUnauthorized = { signOutLocally() }

        viewModelScope.launch {
            val user = repo.restoreSession()
            _state.update { it.copy(restoring = false, user = user) }
        }
        viewModelScope.launch {
            // Best effort: if the backend is unreachable the Google button simply stays hidden.
            runCatching { repo.config() }.onSuccess { config ->
                _state.update {
                    it.copy(googleEnabled = config.googleEnabled, googleClientId = config.googleClientId)
                }
            }
        }
    }

    fun login(email: String, password: String) = submit { repo.login(email, password) }

    fun register(email: String, name: String, password: String) =
        submit { repo.register(email, name, password) }

    fun loginWithGoogle(idToken: String) = submit { repo.loginWithGoogle(idToken) }

    fun signOut() {
        viewModelScope.launch {
            repo.logout()
            _state.update { it.copy(user = null, error = null) }
        }
    }

    fun clearError() = _state.update { it.copy(error = null) }

    fun showError(message: String) = _state.update { it.copy(error = message, submitting = false) }

    private fun signOutLocally() {
        viewModelScope.launch {
            repo.logout()
            _state.update { it.copy(user = null) }
        }
    }

    private fun submit(block: suspend () -> UserResponse) {
        if (_state.value.submitting) return
        _state.update { it.copy(submitting = true, error = null) }
        viewModelScope.launch {
            runCatching { block() }
                .onSuccess { user -> _state.update { it.copy(submitting = false, user = user) } }
                .onFailure { e ->
                    _state.update {
                        it.copy(submitting = false, error = e.message ?: "Sign-in failed.")
                    }
                }
        }
    }
}
