package com.tripplanner.android.data.repo

import com.tripplanner.android.data.remote.ActivityResponse
import com.tripplanner.android.data.remote.ApiClient
import com.tripplanner.android.data.remote.ApiService
import com.tripplanner.android.data.remote.CreateActivityRequest
import com.tripplanner.android.data.remote.CreateDayRequest
import com.tripplanner.android.data.remote.CreateExpenseRequest
import com.tripplanner.android.data.remote.CreateTripRequest
import com.tripplanner.android.data.remote.DayResponse
import com.tripplanner.android.data.remote.ExpenseResponse
import com.tripplanner.android.data.remote.ReorderRequest
import com.tripplanner.android.data.remote.SettlementResponse
import com.tripplanner.android.data.remote.TripDetail
import com.tripplanner.android.data.remote.TripSummary
import com.tripplanner.android.data.remote.UpdateActivityRequest

class TripRepository(private val api: ApiService) {

    suspend fun list(): List<TripSummary> = ApiClient.call { api.listTrips() }

    suspend fun detail(tripId: String): TripDetail = ApiClient.call { api.getTrip(tripId) }

    suspend fun create(body: CreateTripRequest): TripDetail = ApiClient.call { api.createTrip(body) }

    suspend fun delete(tripId: String) {
        ApiClient.call { api.deleteTrip(tripId) }
    }

    // ------------------------------------------------------------- itinerary

    suspend fun addDay(tripId: String, date: String?, title: String?): DayResponse =
        ApiClient.call { api.createDay(tripId, CreateDayRequest(date, title)) }

    suspend fun deleteDay(tripId: String, dayId: String) {
        ApiClient.call { api.deleteDay(tripId, dayId) }
    }

    suspend fun addActivity(
        tripId: String,
        dayId: String,
        body: CreateActivityRequest
    ): ActivityResponse = ApiClient.call { api.createActivity(tripId, dayId, body) }

    /**
     * Replaces the activity's fields. The API treats a missing optional field (time, notes, address,
     * location, cost) as "clear it", so [body] must carry every value the activity should keep.
     * To change only the order, use [reorderActivities].
     */
    suspend fun updateActivity(
        tripId: String,
        activityId: String,
        body: UpdateActivityRequest
    ): ActivityResponse = ApiClient.call { api.updateActivity(tripId, activityId, body) }

    /** Sets the order of a day's activities; touches nothing but their positions. */
    suspend fun reorderActivities(tripId: String, dayId: String, orderedIds: List<String>) {
        ApiClient.call { api.reorderActivities(tripId, dayId, ReorderRequest(orderedIds)) }
    }

    suspend fun deleteActivity(tripId: String, activityId: String) {
        ApiClient.call { api.deleteActivity(tripId, activityId) }
    }

    // ------------------------------------------------------------- expenses

    suspend fun addExpense(tripId: String, body: CreateExpenseRequest): ExpenseResponse =
        ApiClient.call { api.createExpense(tripId, body) }

    suspend fun deleteExpense(tripId: String, expenseId: String) {
        ApiClient.call { api.deleteExpense(tripId, expenseId) }
    }

    suspend fun settlement(tripId: String): SettlementResponse =
        ApiClient.call { api.settlement(tripId) }
}
