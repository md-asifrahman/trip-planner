package com.tripplanner.service;

import com.tripplanner.dto.TripDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.User;
import com.tripplanner.repository.TripRepository;
import com.tripplanner.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Business rules of trips, itineraries, expenses, packing and notes enforced by the API. */
@SpringBootTest
@ActiveProfiles("test")
class TripRulesTest {

    @Autowired private TripService tripService;
    @Autowired private TripRepository tripRepository;
    @Autowired private UserRepository userRepository;

    private User owner;
    private TripDetail trip;

    @BeforeEach
    void setUp() {
        tripRepository.deleteAll();
        userRepository.deleteAll();
        owner = new User();
        owner.setEmail("owner-" + UUID.randomUUID().toString().substring(0, 8) + "@example.test");
        owner.setName("Owner");
        owner.setAuthProvider("LOCAL");
        owner.setPassword("x");
        owner = userRepository.saveAndFlush(owner);

        LocalDate start = LocalDate.now().plusDays(10);
        trip = tripService.createTrip(owner, new CreateTripRequest(
                "Trip", "Dhaka", null, "Description", null, start, start.plusDays(3),
                "bdt", 5000.0, null, null, null, null));
    }

    private static void assertBadRequest(Runnable action, String message) {
        assertThatThrownBy(action::run)
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(ex.getMessage()).isEqualTo(message);
                });
    }

    private List<DayResponse> days() {
        return tripService.getTripDetail(trip.id(), owner).days();
    }

    private List<Integer> dayPositions() {
        return days().stream().map(DayResponse::position).toList();
    }

    private ActivityResponse activity(String dayId, String title) {
        return tripService.addActivity(trip.id(), dayId, owner, new CreateActivityRequest(
                title, null, null, null, null, null, null, null, null));
    }

    private List<String> activityTitles(String dayId) {
        return days().stream().filter(d -> d.id().equals(dayId)).findFirst().orElseThrow()
                .activities().stream().map(ActivityResponse::title).toList();
    }

    private List<Integer> activityPositions(String dayId) {
        return days().stream().filter(d -> d.id().equals(dayId)).findFirst().orElseThrow()
                .activities().stream().map(ActivityResponse::position).toList();
    }

    @Test
    @DisplayName("currency is stored upper-cased (TRP-04)")
    void currencyIsUpperCased() {
        assertThat(trip.baseCurrency()).isEqualTo("BDT");
    }

    @Test
    @DisplayName("a partial reorder list keeps positions gap-free and unique (ITN-05)")
    void partialDayReorderStaysGapFree() {
        List<DayResponse> before = days();
        assertThat(before).hasSize(4);
        // Only the last day is listed: it moves first, the others keep their order after it.
        tripService.reorderDays(trip.id(), owner, new ReorderRequest(List.of(before.get(3).id())));

        List<DayResponse> after = days();
        assertThat(after.stream().map(DayResponse::id).toList()).containsExactly(
                before.get(3).id(), before.get(0).id(), before.get(1).id(), before.get(2).id());
        assertThat(dayPositions()).containsExactly(0, 1, 2, 3);
    }

    @Test
    @DisplayName("a reorder without an id list is a 400, not a server error")
    void reorderWithoutIdsIsRejected() {
        assertBadRequest(() -> tripService.reorderDays(trip.id(), owner, new ReorderRequest(null)),
                "orderedIds is required");
    }

    @Test
    @DisplayName("moving an activity to another day renumbers the day it left (ITN-09, ITN-10)")
    void movingAnActivityRenumbersItsOldDay() {
        String first = days().get(0).id();
        String second = days().get(1).id();
        activity(first, "A");
        ActivityResponse b = activity(first, "B");
        activity(first, "C");
        activity(second, "X");

        tripService.updateActivity(trip.id(), b.id(), owner, new UpdateActivityRequest(
                "B", null, null, null, null, null, null, null, null, second));

        assertThat(activityTitles(first)).containsExactly("A", "C");
        assertThat(activityPositions(first)).containsExactly(0, 1);
        assertThat(activityTitles(second)).containsExactly("X", "B");
        assertThat(activityPositions(second)).containsExactly(0, 1);

        // A new activity on the old day goes last instead of colliding with "C".
        activity(first, "D");
        assertThat(activityTitles(first)).containsExactly("A", "C", "D");
        assertThat(activityPositions(first)).containsExactly(0, 1, 2);
    }

    @Test
    @DisplayName("setting an activity's position moves it and keeps the day gap-free")
    void activityPositionMoves() {
        String day = days().get(0).id();
        activity(day, "A");
        activity(day, "B");
        ActivityResponse c = activity(day, "C");

        tripService.updateActivity(trip.id(), c.id(), owner, new UpdateActivityRequest(
                "C", null, null, null, null, null, null, null, 0, null));

        assertThat(activityTitles(day)).containsExactly("C", "A", "B");
        assertThat(activityPositions(day)).containsExactly(0, 1, 2);
    }

    @Test
    @DisplayName("an activity without a title is a 400 (ITN-07)")
    void activityNeedsTitle() {
        String day = days().get(0).id();
        assertBadRequest(() -> activity(day, "  "), "Title is required");
    }

    @Test
    @DisplayName("trip fields can be cleared explicitly, and absent fields are left alone (TRP-11, BUD-18)")
    void tripFieldsClearExplicitly() {
        TripDetail untouched = tripService.updateTrip(trip.id(), owner, new UpdateTripRequest(
                "Renamed", null, null, null, null, trip.startDate(), trip.endDate(), null, null, null, null));
        assertThat(untouched.description()).isEqualTo("Description");
        assertThat(untouched.budgetLimit()).isEqualTo(5000.0);
        assertThat(untouched.destination()).isEqualTo("Dhaka");

        TripDetail cleared = tripService.updateTrip(trip.id(), owner, new UpdateTripRequest(
                null, "", null, "", null, trip.startDate(), trip.endDate(), null, 0.0, null, null));
        assertThat(cleared.description()).isNull();
        assertThat(cleared.budgetLimit()).isNull();
        assertThat(cleared.destination()).isEqualTo("Somewhere");
        assertThat(cleared.title()).isEqualTo("Renamed");
    }

    @Test
    @DisplayName("a day's date can be cleared and a blank title resets to \"Day N\" (ITN-03)")
    void dayFieldsClearExplicitly() {
        DayResponse second = days().get(1);
        tripService.updateDay(trip.id(), second.id(), owner, new UpdateDayRequest(null, "Beach", null, null));
        assertThat(days().get(1).title()).isEqualTo("Beach");
        assertThat(days().get(1).date()).isEqualTo(second.date());

        tripService.updateDay(trip.id(), second.id(), owner, new UpdateDayRequest(null, "", null, true));
        assertThat(days().get(1).title()).isEqualTo("Day 2");
        assertThat(days().get(1).date()).isNull();
    }

    @Test
    @DisplayName("setting a day's position moves it and renumbers the rest")
    void dayPositionMoves() {
        List<String> before = days().stream().map(DayResponse::id).toList();
        tripService.updateDay(trip.id(), before.get(0), owner, new UpdateDayRequest(null, null, 99, null));

        List<String> expected = new ArrayList<>(before.subList(1, 4));
        expected.add(before.get(0));
        assertThat(days().stream().map(DayResponse::id).toList()).isEqualTo(expected);
        assertThat(dayPositions()).containsExactly(0, 1, 2, 3);
    }

    @Test
    @DisplayName("expense and advance amounts above 1,000,000,000 are refused")
    void hugeAmountsAreRefused() {
        assertBadRequest(() -> tripService.addExpense(trip.id(), owner, new CreateExpenseRequest(
                "Yacht", 1e308, null, null, null, null, null)), "Amount is too large");
        assertBadRequest(() -> tripService.addExpense(trip.id(), owner, new CreateExpenseRequest(
                "Yacht", Double.POSITIVE_INFINITY, null, null, null, null, null)), "Amount is too large");
        assertBadRequest(() -> tripService.addMember(trip.id(), owner, new AddMemberRequest(
                "Guest", null, null, 2e9)), "Amount is too large");

        ExpenseResponse ok = tripService.addExpense(trip.id(), owner, new CreateExpenseRequest(
                "Flights", 1_000_000_000d, null, null, null, null, null));
        assertThat(ok.amount()).isEqualTo(1_000_000_000d);
        assertThat(ok.currency()).isEqualTo("BDT");
    }

    @Test
    @DisplayName("cover images must be https or a site path")
    void coverUrlIsValidated() {
        for (String bad : Arrays.asList("javascript:alert(1)", "http://example.com/a.jpg",
                "//evil.example/a.jpg", "https://x.example/a.jpg\");background:red;(\"")) {
            assertBadRequest(() -> tripService.updateTrip(trip.id(), owner, new UpdateTripRequest(
                    null, null, null, null, bad, trip.startDate(), trip.endDate(), null, null, null, null)),
                    "Cover image must be an https:// URL");
        }
        TripDetail ok = tripService.updateTrip(trip.id(), owner, new UpdateTripRequest(
                null, null, null, null, "https://images.unsplash.com/photo-1?w=1200&q=80",
                trip.startDate(), trip.endDate(), null, null, null, null));
        assertThat(ok.coverUrl()).isEqualTo("https://images.unsplash.com/photo-1?w=1200&q=80");
    }

    @Test
    @DisplayName("blank packing names and note titles, and over-long notes, are 400s (PCK-03, NOT-02, NOT-03)")
    void packingAndNotesAreValidated() {
        assertBadRequest(() -> tripService.addPacking(trip.id(), owner, new CreatePackingRequest("   ", null, null)),
                "Name is required");
        assertBadRequest(() -> tripService.addNote(trip.id(), owner, new CreateNoteRequest(" ", "x")),
                "Title is required");
        assertBadRequest(() -> tripService.addNote(trip.id(), owner, new CreateNoteRequest("Long", "x".repeat(10_001))),
                "Note content is limited to 10,000 characters");
        assertThat(tripService.addPacking(trip.id(), owner, new CreatePackingRequest("  Passport ", null, null)).name())
                .isEqualTo("Passport");
    }

    @Test
    @DisplayName("an imported trip follows the same currency rules as one created online (TRP-04)")
    void importedCurrencyFollowsTheRules() {
        ImportTripResponse lower = tripService.importTrip(owner, new ImportTripRequest(
                UUID.randomUUID().toString(), "Imported", null, null, null, null, "eur", null, List.of(), List.of()));
        assertThat(tripService.getTripDetail(lower.tripId(), owner).baseCurrency()).isEqualTo("EUR");

        ImportTripResponse missing = tripService.importTrip(owner, new ImportTripRequest(
                UUID.randomUUID().toString(), "Imported", null, null, null, null, null, null, List.of(), List.of()));
        assertThat(tripService.getTripDetail(missing.tripId(), owner).baseCurrency())
                .isEqualTo(AdminService.FALLBACK_CURRENCY);
    }
}
