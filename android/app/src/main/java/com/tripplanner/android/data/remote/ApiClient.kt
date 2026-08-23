package com.tripplanner.android.data.remote

import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import com.tripplanner.android.BuildConfig
import com.tripplanner.android.data.local.TokenStore
import kotlinx.serialization.json.Json
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.HttpException
import retrofit2.Retrofit
import java.io.IOException
import java.util.concurrent.TimeUnit

/** Raised for any failed call, carrying the backend's `{"message": ...}` text when there is one. */
class ApiException(message: String, val status: Int? = null) : RuntimeException(message)

object ApiClient {

    private val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
        coerceInputValues = true
    }

    /**
     * Set when a request comes back 401 so the UI can drop to the login screen. The interceptor
     * cannot call into the ViewModel layer, so it publishes the fact here instead.
     */
    @Volatile
    var onUnauthorized: (() -> Unit)? = null

    fun create(tokenStore: TokenStore): ApiService {
        val auth = Interceptor { chain ->
            val token = tokenStore.currentBlocking()
            val request = chain.request().newBuilder()
                .apply { if (!token.isNullOrBlank()) header("Authorization", "Bearer $token") }
                .header("Accept", "application/json")
                .build()

            val response = chain.proceed(request)
            if (response.code == 401) onUnauthorized?.invoke()
            response
        }

        val logging = HttpLoggingInterceptor().apply {
            // Bodies carry passwords and tokens, so even in debug we log only the request line.
            level = if (BuildConfig.DEBUG) HttpLoggingInterceptor.Level.BASIC
            else HttpLoggingInterceptor.Level.NONE
        }

        val client = OkHttpClient.Builder()
            .addInterceptor(auth)
            .addInterceptor(logging)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .build()

        return Retrofit.Builder()
            .baseUrl(BuildConfig.API_BASE_URL)
            .client(client)
            .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
            .build()
            .create(ApiService::class.java)
    }

    /**
     * Runs an API call and normalises every failure into [ApiException], unwrapping the backend's
     * error body so the user sees "Invalid email or password" rather than "HTTP 401".
     */
    suspend fun <T> call(block: suspend () -> T): T = try {
        block()
    } catch (e: HttpException) {
        throw ApiException(extractMessage(e), e.code())
    } catch (e: IOException) {
        throw ApiException("Can't reach the server. Check your connection and the API address.")
    }

    private fun extractMessage(e: HttpException): String {
        val raw = runCatching { e.response()?.errorBody()?.string() }.getOrNull()
        val parsed = raw?.takeIf { it.isNotBlank() }?.let {
            runCatching { json.decodeFromString<ApiMessage>(it).message }.getOrNull()
        }
        return parsed?.takeIf { it.isNotBlank() } ?: when (e.code()) {
            401 -> "Your session has expired. Please sign in again."
            403 -> "You do not have access to this resource."
            404 -> "Not found."
            else -> "Something went wrong (HTTP ${e.code()})."
        }
    }
}
