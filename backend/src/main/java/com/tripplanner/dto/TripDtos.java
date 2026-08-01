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

    public record CreateDayRequest(LocalDate date, String title) {}

    public record UpdateDayRequest(LocalDate date, String title, Integer position) {}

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

    public record CreateActivityRequest(
            String title,
            String category,
            String time,
            String notes,
            String address,
            Double lat,
            Double lng,
            Double cost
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

    public record CreateExpenseRequest(
            String title,
            Double amount,
            String currency,
            String category,
            LocalDateTime spentAt,
            String paidByMemberId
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
}
