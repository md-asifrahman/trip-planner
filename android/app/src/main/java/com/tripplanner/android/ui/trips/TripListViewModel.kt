package com.tripplanner.android.ui.trips

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.tripplanner.android.WanderlyApp
import com.tripplanner.android.data.remote.CreateTripRequest
import com.tripplanner.android.data.remote.TripSummary
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class TripListState(
    val loading: Boolean = true,
    val refreshing: Boolean = false,
    val trips: List<TripSummary> = emptyList(),
    val error: String? = null,
    val creating: Boolean = false
)

class TripListViewModel(app: Application) : AndroidViewModel(app) {

    private val repo = (app as WanderlyApp).tripRepository

    private val _state = MutableStateFlow(TripListState())
    val state: StateFlow<TripListState> = _state.asStateFlow()

    init {
        load()
    }

    fun load(refresh: Boolean = false) {
        _state.update { it.copy(loading = !refresh && it.trips.isEmpty(), refreshing = refresh, error = null) }
        viewModelScope.launch {
            runCatching { repo.list() }
                .onSuccess { trips ->
                    _state.update {
                        it.copy(loading = false, refreshing = false, trips = trips, error = null)
                    }
                }
                .onFailure { e ->
                    _state.update {
                        it.copy(loading = false, refreshing = false, error = e.message ?: "Couldn't load trips.")
                    }
                }
        }
    }

    /** Creates a trip and reports its id so the caller can navigate straight into it. */
    fun create(
        title: String,
        destination: String?,
        startDate: String?,
        endDate: String?,
        currency: String?,
        onCreated: (String) -> Unit
    ) {
        if (_state.value.creating) return
        _state.update { it.copy(creating = true, error = null) }
        viewModelScope.launch {
            runCatching {
                repo.create(
                    CreateTripRequest(
                        title = title.trim(),
                        destination = destination?.trim()?.takeIf { it.isNotBlank() },
                        startDate = startDate?.takeIf { it.isNotBlank() },
                        endDate = endDate?.takeIf { it.isNotBlank() },
                        baseCurrency = currency?.trim()?.takeIf { it.isNotBlank() }
                    )
                )
            }
                .onSuccess { trip ->
                    _state.update { it.copy(creating = false) }
                    load(refresh = true)
                    onCreated(trip.id)
                }
                .onFailure { e ->
                    _state.update { it.copy(creating = false, error = e.message ?: "Couldn't create the trip.") }
                }
        }
    }

    fun delete(tripId: String) {
        viewModelScope.launch {
            runCatching { repo.delete(tripId) }
                .onSuccess { _state.update { s -> s.copy(trips = s.trips.filterNot { it.id == tripId }) } }
                .onFailure { e -> _state.update { it.copy(error = e.message ?: "Couldn't delete the trip.") } }
        }
    }

    fun clearError() = _state.update { it.copy(error = null) }
}
