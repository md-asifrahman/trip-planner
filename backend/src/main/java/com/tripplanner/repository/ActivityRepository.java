package com.tripplanner.repository;

import com.tripplanner.model.Activity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ActivityRepository extends JpaRepository<Activity, String> {
    List<Activity> findByDayIdOrderByPositionAsc(String dayId);

    /** Resolves a replayed mobile create back to the activity it already produced. */
    Optional<Activity> findByClientId(String clientId);

    /**
     * Every located stop across the trips the user belongs to, in one query. Feeds the district
     * map, which would otherwise have to load each trip in full.
     */
    @Query("""
            SELECT d.trip.id AS tripId, a.lat AS lat, a.lng AS lng
            FROM Activity a
            JOIN a.day d
            WHERE a.lat IS NOT NULL AND a.lng IS NOT NULL
              AND d.trip.id IN (SELECT m.trip.id FROM TripMember m WHERE m.user.id = :userId)
            """)
    List<StopPoint> findLocatedStopsForUser(@Param("userId") String userId);

    /** Projection for {@link #findLocatedStopsForUser(String)}. */
    interface StopPoint {
        String getTripId();
        Double getLat();
        Double getLng();
    }
}
