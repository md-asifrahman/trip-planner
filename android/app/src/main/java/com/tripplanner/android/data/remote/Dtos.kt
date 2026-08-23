package com.tripplanner.android.data.remote

import kotlinx.serialization.Serializable

/**
 * Wire models mirroring `com.tripplanner.dto.*` on the backend.
 *
 * Dates stay as the strings the server sends (`LocalDate` as `2026-08-17`, `LocalDateTime` as
 * `2026-08-17T10:00:00`, `Instant` as ISO-8601). They are parsed at the edge where they are
 * formatted for display, which keeps serialization free of custom adapters.
 */

@Serializable
data class ApiMessage(val message: String? = null)

// ---------------------------------------------------------------- auth

@Serializable
data class AuthConfigResponse(
    val googleEnabled: Boolean = false,
    val googleClientId: String? = null
)

@Serializable
data class RegisterRequest(val email: String, val name: String, val password: String)

@Serializable
data class LoginRequest(val email: String, val password: String)

@Serializable
data class GoogleLoginRequest(val idToken: String)

@Serializable
data class AuthResponse(val token: String, val user: UserResponse)

@Serializable
data class UserResponse(
    val id: String,
    val email: String,
    val name: String,
    val avatarUrl: String? = null,
    val authProvider: String? = null,
    val createdAt: String? = null,
    val superAdmin: Boolean = false,
    val frozen: Boolean = false,
    val hasPassword: Boolean = false,
    val googleLinked: Boolean = false
)

// ---------------------------------------------------------------- trips

@Serializable
data class TripSummary(
    val id: String,
    val title: String? = null,
    val destination: String? = null,
    val description: String? = null,
    val coverUrl: String? = null,
    val startDate: String? = null,
    val endDate: String? = null,
    val baseCurrency: String? = null,
    val budgetLimit: Double? = null,
    val centerLat: Double? = null,
    val centerLng: Double? = null,
    val updatedAt: String? = null,
    val role: String? = null,
    val status: String? = null,
    val locked: Boolean = false
)

@Serializable
data class TripDetail(
    val id: String,
    val title: String? = null,
    val destination: String? = null,
    val description: String? = null,
    val coverUrl: String? = null,
    val startDate: String? = null,
    val endDate: String? = null,
    val baseCurrency: String? = null,
    val budgetLimit: Double? = null,
    val centerLat: Double? = null,
    val centerLng: Double? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
    val role: String? = null,
    val status: String? = null,
    val locked: Boolean = false,
    val members: List<MemberResponse> = emptyList(),
    val days: List<DayResponse> = emptyList(),
    val expenses: List<ExpenseResponse> = emptyList(),
    val packingItems: List<PackingResponse> = emptyList(),
    val notes: List<NoteResponse> = emptyList()
)

@Serializable
data class CreateTripRequest(
    val title: String,
    val destination: String? = null,
    val description: String? = null,
    val startDate: String? = null,
    val endDate: String? = null,
    val baseCurrency: String? = null,
    val budgetLimit: Double? = null
)

@Serializable
data class UpdateTripRequest(
    val title: String? = null,
    val destination: String? = null,
    val description: String? = null,
    val coverUrl: String? = null,
    val startDate: String? = null,
    val endDate: String? = null,
    val baseCurrency: String? = null,
    val budgetLimit: Double? = null,
    val centerLat: Double? = null,
    val centerLng: Double? = null
)

@Serializable
data class MemberResponse(
    val id: String,
    val userId: String? = null,
    val name: String? = null,
    val email: String? = null,
    val role: String? = null,
    val registered: Boolean = false
)

@Serializable
data class DayResponse(
    val id: String,
    val date: String? = null,
    val title: String? = null,
    val position: Int = 0,
    val activities: List<ActivityResponse> = emptyList()
)

@Serializable
data class CreateDayRequest(val date: String? = null, val title: String? = null)

@Serializable
data class ActivityResponse(
    val id: String,
    val dayId: String? = null,
    val title: String? = null,
    val category: String? = null,
    val time: String? = null,
    val notes: String? = null,
    val address: String? = null,
    val lat: Double? = null,
    val lng: Double? = null,
    val cost: Double? = null,
    val position: Int = 0
)

@Serializable
data class CreateActivityRequest(
    val title: String,
    val category: String? = null,
    val time: String? = null,
    val notes: String? = null,
    val address: String? = null,
    val lat: Double? = null,
    val lng: Double? = null,
    val cost: Double? = null
)

@Serializable
data class UpdateActivityRequest(
    val title: String? = null,
    val category: String? = null,
    val time: String? = null,
    val notes: String? = null,
    val address: String? = null,
    val lat: Double? = null,
    val lng: Double? = null,
    val cost: Double? = null,
    val position: Int? = null,
    val dayId: String? = null
)

@Serializable
data class ReorderRequest(val orderedIds: List<String>)

// ---------------------------------------------------------------- expenses

@Serializable
data class ExpenseResponse(
    val id: String,
    val title: String? = null,
    val amount: Double? = null,
    val currency: String? = null,
    val category: String? = null,
    val spentAt: String? = null,
    val advance: Boolean = false,
    val paidByMemberId: String? = null,
    val paidByName: String? = null,
    val paidByRegistered: Boolean = false
)

@Serializable
data class CreateExpenseRequest(
    val title: String,
    val amount: Double,
    val currency: String? = null,
    val category: String? = null,
    val spentAt: String? = null,
    val paidByMemberId: String? = null
)

@Serializable
data class UpdateExpenseRequest(
    val title: String? = null,
    val amount: Double? = null,
    val currency: String? = null,
    val category: String? = null,
    val spentAt: String? = null,
    val paidByMemberId: String? = null
)

@Serializable
data class MemberBalance(
    val memberId: String,
    val userId: String? = null,
    val name: String? = null,
    val email: String? = null,
    val role: String? = null,
    val registered: Boolean = false,
    val advanceAmount: Double = 0.0,
    val paid: Double = 0.0,
    val share: Double = 0.0,
    val net: Double = 0.0
)

@Serializable
data class SuggestedTransfer(
    val fromMemberId: String,
    val fromName: String? = null,
    val toMemberId: String,
    val toName: String? = null,
    val amount: Double = 0.0
)

@Serializable
data class SettlementResponse(
    val currency: String? = null,
    val total: Double = 0.0,
    val advancesTotal: Double = 0.0,
    val otherTotal: Double = 0.0,
    val sharePerPerson: Double = 0.0,
    val memberCount: Int = 0,
    val balances: List<MemberBalance> = emptyList(),
    val transfers: List<SuggestedTransfer> = emptyList()
)

// ---------------------------------------------------------------- packing & notes

@Serializable
data class PackingResponse(
    val id: String,
    val name: String? = null,
    val category: String? = null,
    val packed: Boolean = false,
    val quantity: Int = 1
)

@Serializable
data class NoteResponse(
    val id: String,
    val title: String? = null,
    val content: String? = null,
    val updatedAt: String? = null
)
