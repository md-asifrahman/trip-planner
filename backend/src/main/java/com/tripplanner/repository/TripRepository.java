package com.tripplanner.repository;

import com.tripplanner.model.Trip;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface TripRepository extends JpaRepository<Trip, String> {

    @Query("SELECT DISTINCT t FROM Trip t JOIN t.members m WHERE m.user.id = :userId ORDER BY t.updatedAt DESC")
    List<Trip> findAllForUser(@Param("userId") String userId);

    @Query("SELECT t FROM Trip t LEFT JOIN FETCH t.members m LEFT JOIN FETCH m.user WHERE t.id = :id")
    Optional<Trip> findByIdWithMembers(@Param("id") String id);
}
