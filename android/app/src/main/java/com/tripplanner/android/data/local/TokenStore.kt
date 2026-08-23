package com.tripplanner.android.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.runBlocking

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "wanderly_session")

/**
 * Holds the JWT issued by the `api/auth` endpoints.
 *
 * The backend can revoke a token server-side (password change, "sign out everywhere"), so a stored
 * token is only a candidate: the app still treats a 401 as the authority and clears it.
 */
class TokenStore(private val context: Context) {

    private val tokenKey = stringPreferencesKey("jwt")

    val token: Flow<String?> = context.dataStore.data.map { it[tokenKey] }

    suspend fun save(token: String) {
        context.dataStore.edit { it[tokenKey] = token }
    }

    suspend fun clear() {
        context.dataStore.edit { it.remove(tokenKey) }
    }

    suspend fun current(): String? = context.dataStore.data.first()[tokenKey]

    /**
     * Read for the OkHttp interceptor, which runs on a network thread outside a coroutine. The
     * DataStore read is cheap and served from its in-memory cache after the first hit.
     */
    fun currentBlocking(): String? = runBlocking { current() }
}
