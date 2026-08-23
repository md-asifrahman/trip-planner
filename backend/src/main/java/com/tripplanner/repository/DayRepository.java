package com.tripplanner.repository;

import com.tripplanner.model.Day;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface DayRepository extends JpaRepository<Day, String> {
    List<Day> findByTripIdOrderByPositionAsc(String tripId);

    @Query("SELECT d FROM Day d LEFT JOIN FETCH d.activities WHERE d.id = :id")
    Optional<Day> findByIdWithActivities(@Param("id") String id);

    @Query("SELECT DISTINCT d FROM Day d LEFT JOIN FETCH d.activities WHERE d.trip.id = :tripId")
    List<Day> findByTripIdWithActivities(@Param("tripId") String tripId);

    /** Resolves a replayed mobile create back to the day it already produced. */
    Optional<Day> findByClientId(String clientId);
}
