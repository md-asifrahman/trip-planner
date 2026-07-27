package com.tripplanner.repository;

import com.tripplanner.model.TripMember;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TripMemberRepository extends JpaRepository<TripMember, String> {
    Optional<TripMember> findByTripIdAndUserId(String tripId, String userId);
    List<TripMember> findByTripId(String tripId);
    List<TripMember> findByUserId(String userId);
    boolean existsByTripIdAndUserId(String tripId, String userId);
}
