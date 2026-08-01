package com.tripplanner.dto;

import java.time.Instant;
import java.util.List;

public class ExpenseSplitDtos {

    public record SplitMemberDto(String id, String name) {}

    public record SplitExpenseDto(String id, String title, Double amount, String paidById) {}

    public record ExpenseSplitSummary(
            String id,
            String title,
            String currency,
            int memberCount,
            int expenseCount,
            double total,
            Instant updatedAt
    ) {}

    public record ExpenseSplitDetail(
            String id,
            String title,
            String currency,
            List<SplitMemberDto> members,
            List<SplitExpenseDto> expenses,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record UpsertExpenseSplitRequest(
            String title,
            String currency,
            List<SplitMemberDto> members,
            List<SplitExpenseDto> expenses
    ) {}
}
