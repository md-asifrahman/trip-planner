package com.tripplanner.controller;

import com.tripplanner.dto.TripDtos.TripDetail;
import com.tripplanner.service.TripService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/public")
public class PublicTripController {

    private final TripService tripService;

    public PublicTripController(TripService tripService) {
        this.tripService = tripService;
    }

    @GetMapping("/trips/{shareToken}")
    public TripDetail getSharedTrip(@PathVariable String shareToken) {
        return tripService.getPublicTripByShareToken(shareToken);
    }
}
