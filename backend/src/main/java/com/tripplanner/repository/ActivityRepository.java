package com.tripplanner.repository;

import com.tripplanner.model.Activity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ActivityRepository extends JpaRepository<Activity, String> {
    List<Activity> findByDayIdOrderByPositionAsc(String dayId);
}
