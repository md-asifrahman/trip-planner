package com.tripplanner.repository;

import com.tripplanner.model.PackingItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PackingItemRepository extends JpaRepository<PackingItem, String> {
    List<PackingItem> findByTripIdOrderByCategoryAscNameAsc(String tripId);
}
