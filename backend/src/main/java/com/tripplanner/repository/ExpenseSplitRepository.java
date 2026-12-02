package com.tripplanner.repository;

import com.tripplanner.model.ExpenseSplit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ExpenseSplitRepository extends JpaRepository<ExpenseSplit, String> {
    List<ExpenseSplit> findByUserIdOrderByUpdatedAtDesc(String userId);
    Optional<ExpenseSplit> findByIdAndUserId(String id, String userId);

    /** Removes every split a user saved; used when the account itself is deleted. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM ExpenseSplit s WHERE s.user.id = :userId")
    int deleteAllByUserId(@Param("userId") String userId);
}
