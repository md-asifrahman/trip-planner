package com.tripplanner.controller;

import com.tripplanner.dto.TripDtos.*;
import com.tripplanner.security.AuthUtils;
import com.tripplanner.service.TripService;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/trips")
public class TripController {

    private final TripService tripService;

    public TripController(TripService tripService) {
        this.tripService = tripService;
    }

    @GetMapping
    public List<TripSummary> list() {
        return tripService.listTrips(AuthUtils.currentUser());
    }

    /** Located stops across all of the caller's trips, for the district map. */
    @GetMapping("/stops")
    public List<TripStop> stops() {
        return tripService.listStops(AuthUtils.currentUser());
    }

    @PostMapping
    public TripDetail create(@RequestBody CreateTripRequest request) {
        return tripService.createTrip(AuthUtils.currentUser(), request);
    }

    /**
     * Uploads a trip the mobile app built while signed out, in one transactional call.
     *
     * <p>Mapped before {@code /{tripId}} is irrelevant here — Spring matches the literal path
     * first — but it is grouped with the collection routes because it creates a trip.
     */
    @PostMapping("/import")
    public ImportTripResponse importTrip(@RequestBody ImportTripRequest request) {
        return tripService.importTrip(AuthUtils.currentUser(), request);
    }

    @GetMapping("/{tripId}")
    public TripDetail get(@PathVariable String tripId) {
        return tripService.getTripDetail(tripId, AuthUtils.currentUser());
    }

    @PutMapping("/{tripId}")
    public TripDetail update(@PathVariable String tripId, @RequestBody UpdateTripRequest request) {
        return tripService.updateTrip(tripId, AuthUtils.currentUser(), request);
    }

    @PutMapping("/{tripId}/status")
    public TripDetail updateStatus(@PathVariable String tripId, @RequestBody UpdateTripStatusRequest request) {
        return tripService.updateTripStatus(tripId, AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/{tripId}")
    public Map<String, String> delete(@PathVariable String tripId) {
        tripService.deleteTrip(tripId, AuthUtils.currentUser());
        return Map.of("message", "deleted");
    }

    @GetMapping("/{tripId}/share")
    public ShareLinkResponse getShare(@PathVariable String tripId) {
        return tripService.getShareLink(tripId, AuthUtils.currentUser());
    }

    @PostMapping("/{tripId}/share")
    public ShareLinkResponse enableShare(@PathVariable String tripId) {
        return tripService.enableShareLink(tripId, AuthUtils.currentUser());
    }

    @DeleteMapping("/{tripId}/share")
    public ShareLinkResponse revokeShare(@PathVariable String tripId) {
        return tripService.revokeShareLink(tripId, AuthUtils.currentUser());
    }

    @PostMapping("/{tripId}/members")
    public TripDetail addMember(@PathVariable String tripId, @RequestBody AddMemberRequest request) {
        return tripService.addMember(tripId, AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/{tripId}/members/{memberId}")
    public TripDetail removeMember(@PathVariable String tripId, @PathVariable String memberId) {
        return tripService.removeMember(tripId, memberId, AuthUtils.currentUser());
    }

    @PostMapping("/{tripId}/days")
    public DayResponse addDay(@PathVariable String tripId, @RequestBody CreateDayRequest request) {
        return tripService.addDay(tripId, AuthUtils.currentUser(), request);
    }

    @PutMapping("/{tripId}/days/{dayId}")
    public DayResponse updateDay(@PathVariable String tripId, @PathVariable String dayId,
                                 @RequestBody UpdateDayRequest request) {
        return tripService.updateDay(tripId, dayId, AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/{tripId}/days/{dayId}")
    public Map<String, String> deleteDay(@PathVariable String tripId, @PathVariable String dayId) {
        tripService.deleteDay(tripId, dayId, AuthUtils.currentUser());
        return Map.of("message", "deleted");
    }

    @PutMapping("/{tripId}/days/reorder")
    public Map<String, String> reorderDays(@PathVariable String tripId, @RequestBody ReorderRequest request) {
        tripService.reorderDays(tripId, AuthUtils.currentUser(), request);
        return Map.of("message", "ok");
    }

    @PostMapping("/{tripId}/days/{dayId}/activities")
    public ActivityResponse addActivity(@PathVariable String tripId, @PathVariable String dayId,
                                        @RequestBody CreateActivityRequest request) {
        return tripService.addActivity(tripId, dayId, AuthUtils.currentUser(), request);
    }

    @PutMapping("/{tripId}/activities/{activityId}")
    public ActivityResponse updateActivity(@PathVariable String tripId, @PathVariable String activityId,
                                           @RequestBody UpdateActivityRequest request) {
        return tripService.updateActivity(tripId, activityId, AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/{tripId}/activities/{activityId}")
    public Map<String, String> deleteActivity(@PathVariable String tripId, @PathVariable String activityId) {
        tripService.deleteActivity(tripId, activityId, AuthUtils.currentUser());
        return Map.of("message", "deleted");
    }

    @PutMapping("/{tripId}/days/{dayId}/activities/reorder")
    public Map<String, String> reorderActivities(@PathVariable String tripId, @PathVariable String dayId,
                                                 @RequestBody ReorderRequest request) {
        tripService.reorderActivities(tripId, dayId, AuthUtils.currentUser(), request);
        return Map.of("message", "ok");
    }

    @PostMapping("/{tripId}/expenses")
    public ExpenseResponse addExpense(@PathVariable String tripId, @RequestBody CreateExpenseRequest request) {
        return tripService.addExpense(tripId, AuthUtils.currentUser(), request);
    }

    @PutMapping("/{tripId}/expenses/{expenseId}")
    public ExpenseResponse updateExpense(@PathVariable String tripId, @PathVariable String expenseId,
                                         @RequestBody UpdateExpenseRequest request) {
        return tripService.updateExpense(tripId, expenseId, AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/{tripId}/expenses/{expenseId}")
    public Map<String, String> deleteExpense(@PathVariable String tripId, @PathVariable String expenseId) {
        tripService.deleteExpense(tripId, expenseId, AuthUtils.currentUser());
        return Map.of("message", "deleted");
    }

    @GetMapping("/{tripId}/settlement")
    public SettlementResponse settlement(@PathVariable String tripId) {
        return tripService.getSettlement(tripId, AuthUtils.currentUser());
    }

    @PostMapping("/{tripId}/packing")
    public PackingResponse addPacking(@PathVariable String tripId, @RequestBody CreatePackingRequest request) {
        return tripService.addPacking(tripId, AuthUtils.currentUser(), request);
    }

    @PutMapping("/{tripId}/packing/{itemId}")
    public PackingResponse updatePacking(@PathVariable String tripId, @PathVariable String itemId,
                                         @RequestBody UpdatePackingRequest request) {
        return tripService.updatePacking(tripId, itemId, AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/{tripId}/packing/{itemId}")
    public Map<String, String> deletePacking(@PathVariable String tripId, @PathVariable String itemId) {
        tripService.deletePacking(tripId, itemId, AuthUtils.currentUser());
        return Map.of("message", "deleted");
    }

    @PostMapping("/{tripId}/notes")
    public NoteResponse addNote(@PathVariable String tripId, @RequestBody CreateNoteRequest request) {
        return tripService.addNote(tripId, AuthUtils.currentUser(), request);
    }

    @PutMapping("/{tripId}/notes/{noteId}")
    public NoteResponse updateNote(@PathVariable String tripId, @PathVariable String noteId,
                                   @RequestBody UpdateNoteRequest request) {
        return tripService.updateNote(tripId, noteId, AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/{tripId}/notes/{noteId}")
    public Map<String, String> deleteNote(@PathVariable String tripId, @PathVariable String noteId) {
        tripService.deleteNote(tripId, noteId, AuthUtils.currentUser());
        return Map.of("message", "deleted");
    }
}
