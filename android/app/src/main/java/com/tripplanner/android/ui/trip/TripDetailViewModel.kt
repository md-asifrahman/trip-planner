package com.tripplanner.android.ui.trip

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.tripplanner.android.WanderlyApp
import com.tripplanner.android.data.remote.CreateActivityRequest
import com.tripplanner.android.data.remote.CreateExpenseRequest
import com.tripplanner.android.data.remote.SettlementResponse
import com.tripplanner.android.data.remote.TripDetail
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.LocalDateTime

data class TripDetailState(
    val loading: Boolean = true,
    val trip: TripDetail? = null,
    val settlement: SettlementResponse? = null,
    val error: String? = null,
    val busy: Boolean = false
) {
    /** VIEWER members may read but not change anything; the UI hides its write affordances. */
    val canEdit: Boolean
        get() = trip?.let { !it.locked && it.role != "VIEWER" } ?: false
}

class TripDetailViewModel(app: Application) : AndroidViewModel(app) {

    private val repo = (app as WanderlyApp).tripRepository

    private val _state = MutableStateFlow(TripDetailState())
    val state: StateFlow<TripDetailState> = _state.asStateFlow()

    private var tripId: String? = null

    fun start(tripId: String) {
        if (this.tripId == tripId) return
        this.tripId = tripId
        refresh()
    }

    fun refresh() {
        val id = tripId ?: return
        _state.update { it.copy(loading = it.trip == null, error = null) }
        viewModelScope.launch {
            runCatching { repo.detail(id) }
                .onSuccess { trip -> _state.update { it.copy(loading = false, trip = trip) } }
                .onFailure { e ->
                    _state.update { it.copy(loading = false, error = e.message ?: "Couldn't load the trip.") }
                }
        }
        viewModelScope.launch {
            // The settlement is a separate endpoint; a failure here must not blank the whole screen.
            runCatching { repo.settlement(id) }
                .onSuccess { s -> _state.update { it.copy(settlement = s) } }
        }
    }

    fun addDay(date: String?, title: String?) = mutate { id -> repo.addDay(id, date, title) }

    fun deleteDay(dayId: String) = mutate { id -> repo.deleteDay(id, dayId) }

    fun addActivity(dayId: String, title: String, time: String?, cost: Double?, notes: String?) =
        mutate { id ->
            repo.addActivity(
                id,
                dayId,
                CreateActivityRequest(
                    title = title.trim(),
                    time = time?.takeIf { it.isNotBlank() },
                    cost = cost,
                    notes = notes?.takeIf { it.isNotBlank() }
                )
            )
        }

    /**
     * Moves an activity to [newIndex] within its day. Sends the day's full order through the reorder
     * endpoint: an activity update would clear every field it omits, and setting one position would
     * leave the displaced neighbour sharing it.
     */
    fun moveActivity(dayId: String, activityId: String, newIndex: Int) = mutate { id ->
        val day = _state.value.trip?.days?.firstOrNull { it.id == dayId } ?: return@mutate
        val ordered = day.activities.sortedBy { it.position }.map { it.id }.toMutableList()
        val from = ordered.indexOf(activityId)
        if (from < 0 || newIndex !in ordered.indices || newIndex == from) return@mutate
        ordered.add(newIndex, ordered.removeAt(from))
        repo.reorderActivities(id, dayId, ordered)
    }

    fun deleteActivity(activityId: String) = mutate { id -> repo.deleteActivity(id, activityId) }

    fun addExpense(title: String, amount: Double, category: String?, paidByMemberId: String?) =
        mutate { id ->
            repo.addExpense(
                id,
                CreateExpenseRequest(
                    title = title.trim(),
                    amount = amount,
                    currency = _state.value.trip?.baseCurrency,
                    category = category?.takeIf { it.isNotBlank() },
                    spentAt = LocalDateTime.now().withNano(0).toString(),
                    paidByMemberId = paidByMemberId
                )
            )
        }

    fun deleteExpense(expenseId: String) = mutate { id -> repo.deleteExpense(id, expenseId) }

    fun clearError() = _state.update { it.copy(error = null) }

    /**
     * Runs a write and then reloads. The trip detail is a single aggregate on the server (days,
     * activities, expenses and members all arrive together), so refetching it is both simpler and
     * more correct than patching the local copy — and it picks up any concurrent edit by a member.
     */
    private fun mutate(block: suspend (String) -> Unit) {
        val id = tripId ?: return
        if (_state.value.busy) return
        _state.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            runCatching { block(id) }
                .onFailure { e ->
                    _state.update { it.copy(error = e.message ?: "That change didn't go through.") }
                }
            _state.update { it.copy(busy = false) }
            refresh()
        }
    }
}
