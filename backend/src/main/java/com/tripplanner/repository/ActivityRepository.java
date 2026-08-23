package com.tripplanner.repository;

import com.tripplanner.model.Activity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ActivityRepository extends JpaRepository<Activity, String> {
    List<Activity> findByDayIdOrderByPositionAsc(String dayId);

    /** Resolves a replayed mobile create back to the activity it already produced. */
    Optional<Activity> findByClientId(String clientId);
}
