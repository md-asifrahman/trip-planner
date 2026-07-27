package com.tripplanner.repository;

import com.tripplanner.model.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExpenseRepository extends JpaRepository<Expense, String> {
    List<Expense> findByTripIdOrderBySpentAtDesc(String tripId);
    void deleteByPaidByMemberId(String paidByMemberId);
}
