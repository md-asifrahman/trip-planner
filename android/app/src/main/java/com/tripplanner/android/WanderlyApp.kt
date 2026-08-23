package com.tripplanner.android

import android.app.Application
import com.tripplanner.android.data.local.TokenStore
import com.tripplanner.android.data.remote.ApiClient
import com.tripplanner.android.data.remote.ApiService
import com.tripplanner.android.data.repo.AuthRepository
import com.tripplanner.android.data.repo.TripRepository

/**
 * Manual dependency container. The graph is four objects deep, so a DI framework would cost more
 * in build time and indirection than it saves.
 */
class WanderlyApp : Application() {

    lateinit var tokenStore: TokenStore
        private set
    lateinit var api: ApiService
        private set
    lateinit var authRepository: AuthRepository
        private set
    lateinit var tripRepository: TripRepository
        private set

    override fun onCreate() {
        super.onCreate()
        tokenStore = TokenStore(this)
        api = ApiClient.create(tokenStore)
        authRepository = AuthRepository(api, tokenStore)
        tripRepository = TripRepository(api)
    }
}
