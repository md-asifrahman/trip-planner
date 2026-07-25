package com.tripplanner.dto;

import java.time.Instant;
import java.time.LocalDate;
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
            String role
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
            List<MemberResponse> members,
            List<DayResponse> days,
            List<ExpenseResponse> expenses,
            List<PackingResponse> packingItems,
            List<NoteResponse> notes
    ) {}

    public record CreateTripRequest(
            String title,
            String destination,
            String description,
            String coverUrl,
            LocalDate startDate,
            LocalDate endDate,
            String baseCurrency,
            Double budgetLimit,
            Double centerLat,
            Double centerLng
    ) {}

    public record UpdateTripRequest(
            String title,
            String destination,
            String description,
            String coverUrl,
            LocalDate startDate,
            LocalDate endDate,
            String baseCurrency,
            Double budgetLimit,
            Double centerLat,
            Double centerLng
    ) {}

    public record MemberResponse(String id, String userId, String name, String email, String role) {}

    public record AddMemberRequest(String email, String role) {}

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
            LocalDate date,
            String paidById,
            String paidByName
    ) {}

    public record CreateExpenseRequest(
            String title,
            Double amount,
            String currency,
            String category,
            LocalDate date
    ) {}

    public record PackingResponse(String id, String name, String category, boolean packed, int quantity) {}

    public record CreatePackingRequest(String name, String category, Integer quantity) {}

    public record UpdatePackingRequest(String name, String category, Boolean packed, Integer quantity) {}

    public record NoteResponse(String id, String title, String content, Instant updatedAt) {}

    public record CreateNoteRequest(String title, String content) {}

    public record UpdateNoteRequest(String title, String content) {}
}
