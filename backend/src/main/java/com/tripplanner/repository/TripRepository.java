package com.tripplanner.repository;

import com.tripplanner.model.MemberRole;
import com.tripplanner.model.Trip;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface TripRepository extends JpaRepository<Trip, String> {

    @Query("SELECT DISTINCT t FROM Trip t JOIN t.members m WHERE m.user.id = :userId ORDER BY t.updatedAt DESC")
    List<Trip> findAllForUser(@Param("userId") String userId);

    /**
     * Trips plus the caller's own role, in one query. Resolving the role per trip instead issued
     * one membership lookup per row.
     */
    @Query("""
            SELECT t AS trip, m.role AS role
            FROM Trip t
            JOIN t.members m
            WHERE m.user.id = :userId
            ORDER BY t.updatedAt DESC
            """)
    List<TripWithRole> findAllForUserWithRole(@Param("userId") String userId);

    /** Projection for {@link #findAllForUserWithRole(String)}. */
    interface TripWithRole {
        Trip getTrip();
        MemberRole getRole();
    }

    @Query("SELECT t FROM Trip t LEFT JOIN FETCH t.members m LEFT JOIN FETCH m.user WHERE t.id = :id")
    Optional<Trip> findByIdWithMembers(@Param("id") String id);

    Optional<Trip> findByShareToken(String shareToken);

    /** Resolves a replayed mobile create back to the trip it already produced. */
    Optional<Trip> findByClientId(String clientId);
}
