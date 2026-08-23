package com.tripplanner.android.data.remote

import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path

/** The subset of the Wanderly REST API the mobile client uses. */
interface ApiService {

    // -------------------------------------------------------------- auth
    @GET("api/auth/config")
    suspend fun authConfig(): AuthConfigResponse

    @POST("api/auth/register")
    suspend fun register(@Body body: RegisterRequest): AuthResponse

    @POST("api/auth/login")
    suspend fun login(@Body body: LoginRequest): AuthResponse

    @POST("api/auth/google")
    suspend fun googleLogin(@Body body: GoogleLoginRequest): AuthResponse

    @GET("api/auth/me")
    suspend fun me(): UserResponse

    // -------------------------------------------------------------- trips
    @GET("api/trips")
    suspend fun listTrips(): List<TripSummary>

    @POST("api/trips")
    suspend fun createTrip(@Body body: CreateTripRequest): TripDetail

    @GET("api/trips/{tripId}")
    suspend fun getTrip(@Path("tripId") tripId: String): TripDetail

    @PUT("api/trips/{tripId}")
    suspend fun updateTrip(@Path("tripId") tripId: String, @Body body: UpdateTripRequest): TripDetail

    @DELETE("api/trips/{tripId}")
    suspend fun deleteTrip(@Path("tripId") tripId: String): ApiMessage

    // -------------------------------------------------------------- itinerary
    @POST("api/trips/{tripId}/days")
    suspend fun createDay(@Path("tripId") tripId: String, @Body body: CreateDayRequest): DayResponse

    @DELETE("api/trips/{tripId}/days/{dayId}")
    suspend fun deleteDay(@Path("tripId") tripId: String, @Path("dayId") dayId: String): ApiMessage

    @POST("api/trips/{tripId}/days/{dayId}/activities")
    suspend fun createActivity(
        @Path("tripId") tripId: String,
        @Path("dayId") dayId: String,
        @Body body: CreateActivityRequest
    ): ActivityResponse

    @PUT("api/trips/{tripId}/activities/{activityId}")
    suspend fun updateActivity(
        @Path("tripId") tripId: String,
        @Path("activityId") activityId: String,
        @Body body: UpdateActivityRequest
    ): ActivityResponse

    @DELETE("api/trips/{tripId}/activities/{activityId}")
    suspend fun deleteActivity(
        @Path("tripId") tripId: String,
        @Path("activityId") activityId: String
    ): ApiMessage

    @PUT("api/trips/{tripId}/days/{dayId}/activities/reorder")
    suspend fun reorderActivities(
        @Path("tripId") tripId: String,
        @Path("dayId") dayId: String,
        @Body body: ReorderRequest
    ): DayResponse

    // -------------------------------------------------------------- expenses
    @POST("api/trips/{tripId}/expenses")
    suspend fun createExpense(
        @Path("tripId") tripId: String,
        @Body body: CreateExpenseRequest
    ): ExpenseResponse

    @PUT("api/trips/{tripId}/expenses/{expenseId}")
    suspend fun updateExpense(
        @Path("tripId") tripId: String,
        @Path("expenseId") expenseId: String,
        @Body body: UpdateExpenseRequest
    ): ExpenseResponse

    @DELETE("api/trips/{tripId}/expenses/{expenseId}")
    suspend fun deleteExpense(
        @Path("tripId") tripId: String,
        @Path("expenseId") expenseId: String
    ): ApiMessage

    @GET("api/trips/{tripId}/settlement")
    suspend fun settlement(@Path("tripId") tripId: String): SettlementResponse
}
