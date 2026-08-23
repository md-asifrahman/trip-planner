package com.tripplanner.repository;

import com.tripplanner.model.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ExpenseRepository extends JpaRepository<Expense, String> {
    List<Expense> findByTripIdOrderBySpentAtDesc(String tripId);
    void deleteByPaidByMemberId(String paidByMemberId);

    /** Resolves a replayed mobile create back to the expense it already produced. */
    Optional<Expense> findByClientId(String clientId);
}
