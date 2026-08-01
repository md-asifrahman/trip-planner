package com.tripplanner.repository;

import com.tripplanner.model.ExpenseSplit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ExpenseSplitRepository extends JpaRepository<ExpenseSplit, String> {
    List<ExpenseSplit> findByUserIdOrderByUpdatedAtDesc(String userId);
    Optional<ExpenseSplit> findByIdAndUserId(String id, String userId);
}
