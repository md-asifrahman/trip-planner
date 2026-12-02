package com.tripplanner.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripplanner.dto.ExpenseSplitDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.ExpenseSplit;
import com.tripplanner.model.User;
import com.tripplanner.repository.ExpenseSplitRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class ExpenseSplitService {

    private final ExpenseSplitRepository repository;
    private final TripAccessService access;
    private final ObjectMapper objectMapper;

    public ExpenseSplitService(
            ExpenseSplitRepository repository,
            TripAccessService access,
            ObjectMapper objectMapper) {
        this.repository = repository;
        this.access = access;
        this.objectMapper = objectMapper;
    }

    public List<ExpenseSplitSummary> list(User user) {
        return repository.findByUserIdOrderByUpdatedAtDesc(user.getId()).stream()
                .map(this::toSummary)
                .toList();
    }

    public ExpenseSplitDetail get(String id, User user) {
        return toDetail(requireOwned(id, user));
    }

    @Transactional
    public ExpenseSplitDetail create(User user, UpsertExpenseSplitRequest req) {
        access.requireNotFrozen(user);
        ExpenseSplit split = new ExpenseSplit();
        split.setUser(user);
        apply(split, req);
        return toDetail(repository.save(split));
    }

    @Transactional
    public ExpenseSplitDetail update(String id, User user, UpsertExpenseSplitRequest req) {
        access.requireNotFrozen(user);
        ExpenseSplit split = requireOwned(id, user);
        apply(split, req);
        return toDetail(repository.save(split));
    }

    @Transactional
    public void delete(String id, User user) {
        access.requireNotFrozen(user);
        ExpenseSplit split = requireOwned(id, user);
        repository.delete(split);
    }

    private ExpenseSplit requireOwned(String id, User user) {
        return repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> ApiException.notFound("Expense split not found"));
    }

    private void apply(ExpenseSplit split, UpsertExpenseSplitRequest req) {
        if (req == null) {
            throw ApiException.badRequest("Request body is required");
        }
        String title = req.title() == null ? "" : req.title().trim();
        if (title.isBlank()) {
            title = "Untitled split";
        }
        if (title.length() > 120) {
            throw ApiException.badRequest("Title is too long");
        }

        String currency = req.currency() == null ? "" : req.currency().trim().toUpperCase(Locale.ROOT);
        if (currency.isBlank()) {
            currency = "USD";
        }
        if (!currency.matches("[A-Z]{3,16}")) {
            throw ApiException.badRequest("Use a currency code such as USD or TAKA");
        }

        List<SplitMemberDto> members = normalizeMembers(req.members());
        List<SplitExpenseDto> expenses = normalizeExpenses(req.expenses(), members);

        split.setTitle(title);
        split.setCurrency(currency);
        split.setMembersJson(writeJson(members));
        split.setExpensesJson(writeJson(expenses));
    }

    private List<SplitMemberDto> normalizeMembers(List<SplitMemberDto> raw) {
        List<SplitMemberDto> members = new ArrayList<>();
        if (raw == null) return members;
        for (SplitMemberDto m : raw) {
            if (m == null) continue;
            String name = m.name() == null ? "" : m.name().trim();
            if (name.isBlank()) continue;
            if (name.length() > 80) {
                throw ApiException.badRequest("Member name is too long");
            }
            String id = (m.id() == null || m.id().isBlank()) ? UUID.randomUUID().toString() : m.id().trim();
            members.add(new SplitMemberDto(id, name));
        }
        if (members.size() > 50) {
            throw ApiException.badRequest("Too many members (max 50)");
        }
        return members;
    }

    private List<SplitExpenseDto> normalizeExpenses(List<SplitExpenseDto> raw, List<SplitMemberDto> members) {
        List<SplitExpenseDto> expenses = new ArrayList<>();
        if (raw == null) return expenses;
        var memberIds = members.stream().map(SplitMemberDto::id).toList();
        for (SplitExpenseDto e : raw) {
            if (e == null) continue;
            if (e.amount() == null || Double.isNaN(e.amount())) continue;
            // Round first, then drop: 0.004 rounds to 0.00 and must be dropped, not stored as zero.
            double amount = round2(e.amount());
            if (amount <= 0) continue;
            if (e.amount() > TripService.MAX_AMOUNT) {
                throw ApiException.badRequest("Amount is too large");
            }
            String paidById = e.paidById() == null ? "" : e.paidById().trim();
            if (!memberIds.contains(paidById)) {
                throw ApiException.badRequest("Expense payer must be one of the members");
            }
            String title = e.title() == null || e.title().isBlank() ? "Expense" : e.title().trim();
            if (title.length() > 120) {
                throw ApiException.badRequest("Expense title is too long");
            }
            String id = (e.id() == null || e.id().isBlank()) ? UUID.randomUUID().toString() : e.id().trim();
            expenses.add(new SplitExpenseDto(id, title, amount, paidById));
        }
        if (expenses.size() > 200) {
            throw ApiException.badRequest("Too many expenses (max 200)");
        }
        return expenses;
    }

    private ExpenseSplitSummary toSummary(ExpenseSplit split) {
        List<SplitMemberDto> members = readMembers(split.getMembersJson());
        List<SplitExpenseDto> expenses = readExpenses(split.getExpensesJson());
        double total = expenses.stream().mapToDouble(SplitExpenseDto::amount).sum();
        return new ExpenseSplitSummary(
                split.getId(),
                split.getTitle(),
                split.getCurrency(),
                members.size(),
                expenses.size(),
                round2(total),
                split.getUpdatedAt()
        );
    }

    private ExpenseSplitDetail toDetail(ExpenseSplit split) {
        return new ExpenseSplitDetail(
                split.getId(),
                split.getTitle(),
                split.getCurrency(),
                readMembers(split.getMembersJson()),
                readExpenses(split.getExpensesJson()),
                split.getCreatedAt(),
                split.getUpdatedAt()
        );
    }

    private List<SplitMemberDto> readMembers(String json) {
        try {
            List<SplitMemberDto> list = objectMapper.readValue(
                    json == null || json.isBlank() ? "[]" : json,
                    new TypeReference<>() {});
            return list != null ? list : List.of();
        } catch (Exception ex) {
            return List.of();
        }
    }

    private List<SplitExpenseDto> readExpenses(String json) {
        try {
            List<SplitExpenseDto> list = objectMapper.readValue(
                    json == null || json.isBlank() ? "[]" : json,
                    new TypeReference<>() {});
            return list != null ? list : List.of();
        } catch (Exception ex) {
            return List.of();
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            throw ApiException.badRequest("Could not save split data");
        }
    }

    private static double round2(double n) {
        return Math.round((n + 1e-9) * 100.0) / 100.0;
    }
}
