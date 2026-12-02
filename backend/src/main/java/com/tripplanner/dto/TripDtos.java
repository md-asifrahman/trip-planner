package com.tripplanner.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public class TripDtos {

    public record TripSummary(
            String id,
            String title,
            String destination,
            String description,
            String coverUrl,
            LocalDate startDate,
            LocalDate endDate,
            String baseCurrency,
            Double budgetLimit,
            Double centerLat,
            Double centerLng,
            Instant updatedAt,
            String role,
            String status,
            boolean locked
    ) {}

    /** A located itinerary stop, reduced to what the district map needs. */
    public record TripStop(String tripId, double lat, double lng) {}

    public record TripDetail(
            String id,
            String title,
            String destination,
            String description,
            String coverUrl,
            LocalDate startDate,
            LocalDate endDate,
            String baseCurrency,
            Double budgetLimit,
            Double centerLat,
            Double centerLng,
            Instant createdAt,
            Instant updatedAt,
            String role,
            String status,
            boolean locked,
            List<MemberResponse> members,
            List<DayResponse> days,
            List<ExpenseResponse> expenses,
            List<PackingResponse> packingItems,
            List<NoteResponse> notes
    ) {}

    public record CreateTripRequest(
            String title,
            String destination,
            List<String> destinations,
            String description,
            String coverUrl,
            LocalDate startDate,
            LocalDate endDate,
            String baseCurrency,
            Double budgetLimit,
            Double centerLat,
            Double centerLng,
            /** Creator's own advance — recorded as an advance expense under the owner. */
            Double ownerAdvanceAmount,
            List<AddMemberRequest> members
    ) {}

    public record UpdateTripRequest(
            String title,
            String destination,
            List<String> destinations,
            String description,
            String coverUrl,
            LocalDate startDate,
            LocalDate endDate,
            String baseCurrency,
            Double budgetLimit,
            Double centerLat,
            Double centerLng
    ) {}

    public record UpdateTripStatusRequest(
            String status,
            LocalDate startDate,
            LocalDate endDate
    ) {}

    public record MemberResponse(
            String id,
            String userId,
            String name,
            String email,
            String role,
            boolean registered
    ) {}

    /**
     * Invite a registered user (by email) or add a guest (name required, email optional).
     * advanceAmount creates an advance expense under that member.
     */
    public record AddMemberRequest(
            String name,
            String email,
            String role,
            Double advanceAmount
    ) {}

    public record DayResponse(
            String id,
            LocalDate date,
            String title,
            int position,
            List<ActivityResponse> activities
    ) {}

    /**
     * {@code clientId} is optional and only sent by the mobile app, which creates the row locally
     * before uploading it. It makes the create idempotent: a retry after a lost response resolves
     * to the row already stored rather than adding a second one. The web app omits it.
     */
    public record CreateDayRequest(LocalDate date, String title, String clientId) {}

    /**
     * Absent fields are left unchanged. {@code clearDate} removes the date (a null {@code date}
     * cannot express that, since it means "unchanged"); an empty {@code title} resets it to
     * "Day N"; {@code position} moves the day and renumbers the others.
     */
    public record UpdateDayRequest(LocalDate date, String title, Integer position, Boolean clearDate) {}

    public record ActivityResponse(
            String id,
            String dayId,
            String title,
            String category,
            String time,
            String notes,
            String address,
            Double lat,
            Double lng,
            Double cost,
            int position
    ) {}

    /** {@code clientId} is the mobile idempotency key; see {@link CreateDayRequest}. */
    public record CreateActivityRequest(
            String title,
            String category,
            String time,
            String notes,
            String address,
            Double lat,
            Double lng,
            Double cost,
            String clientId
    ) {}

    public record UpdateActivityRequest(
            String title,
            String category,
            String time,
            String notes,
            String address,
            Double lat,
            Double lng,
            Double cost,
            Integer position,
            String dayId
    ) {}

    public record ReorderRequest(List<String> orderedIds) {}

    public record ExpenseResponse(
            String id,
            String title,
            Double amount,
            String currency,
            String category,
            LocalDateTime spentAt,
            boolean advance,
            String paidByMemberId,
            String paidByName,
            boolean paidByRegistered
    ) {}

    /** {@code clientId} is the mobile idempotency key; see {@link CreateDayRequest}. */
    public record CreateExpenseRequest(
            String title,
            Double amount,
            String currency,
            String category,
            LocalDateTime spentAt,
            String paidByMemberId,
            String clientId
    ) {}

    public record UpdateExpenseRequest(
            String title,
            Double amount,
            String currency,
            String category,
            LocalDateTime spentAt,
            String paidByMemberId
    ) {}

    public record MemberBalance(
            String memberId,
            String userId,
            String name,
            String email,
            String role,
            boolean registered,
            double advanceAmount,
            double paid,
            double share,
            double net
    ) {}

    public record SuggestedTransfer(
            String fromMemberId,
            String fromName,
            String toMemberId,
            String toName,
            double amount
    ) {}

    public record SettlementResponse(
            String currency,
            double total,
            double advancesTotal,
            double otherTotal,
            double sharePerPerson,
            int memberCount,
            List<MemberBalance> balances,
            List<SuggestedTransfer> transfers
    ) {}

    public record PackingResponse(String id, String name, String category, boolean packed, int quantity) {}

    public record CreatePackingRequest(String name, String category, Integer quantity) {}

    public record UpdatePackingRequest(String name, String category, Boolean packed, Integer quantity) {}

    public record NoteResponse(String id, String title, String content, Instant updatedAt) {}

    public record CreateNoteRequest(String title, String content) {}

    public record UpdateNoteRequest(String title, String content) {}

    public record ShareLinkResponse(boolean enabled, String shareToken, String path) {}

    // ------------------------------------------------------------------ offline import
    //
    // Used by the mobile app to upload a trip built while signed out. The whole aggregate arrives
    // in one transactional call so a trip is never half-imported, and every entity carries the
    // client's own id so the response can hand back an exact local-id -> server-id mapping rather
    // than relying on positional order.

    public record ImportTripRequest(
            String clientId,
            String title,
            String destination,
            String description,
            LocalDate startDate,
            LocalDate endDate,
            String baseCurrency,
            Double budgetLimit,
            List<ImportDayRequest> days,
            List<ImportExpenseRequest> expenses
    ) {}

    public record ImportDayRequest(
            String clientId,
            LocalDate date,
            String title,
            Integer position,
            List<ImportActivityRequest> activities
    ) {}

    public record ImportActivityRequest(
            String clientId,
            String title,
            String category,
            String time,
            String notes,
            String address,
            Double lat,
            Double lng,
            Double cost,
            Integer position
    ) {}

    public record ImportExpenseRequest(
            String clientId,
            String title,
            Double amount,
            String currency,
            String category,
            LocalDateTime spentAt
    ) {}

    /** One client id paired with the server id it was stored as. */
    public record IdMapping(String clientId, String serverId) {}

    public record ImportTripResponse(
            String clientId,
            String tripId,
            List<IdMapping> days,
            List<IdMapping> activities,
            List<IdMapping> expenses
    ) {}
}
