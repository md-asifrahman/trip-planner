package com.tripplanner.service;

import com.tripplanner.dto.TripDtos.*;
import com.tripplanner.model.MemberRole;
import com.tripplanner.model.Trip;
import com.tripplanner.model.TripMember;
import com.tripplanner.model.User;
import com.tripplanner.repository.TripMemberRepository;
import com.tripplanner.repository.TripRepository;
import com.tripplanner.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

/**
 * Settlement maths and the debt-minimising transfer solver.
 *
 * <p>The modelling decision under test: an <b>advance is treated as money that member has already
 * spent on the group's behalf</b>, so it counts towards {@code total} and towards that member's
 * {@code paid}. It is not treated as an unspent deposit. Everyone's out-of-pocket position must
 * therefore be equal once the suggested transfers are applied.
 */
@SpringBootTest
@ActiveProfiles("test")
class SettlementTest {

    @Autowired private TripService tripService;
    @Autowired private TripRepository tripRepository;
    @Autowired private TripMemberRepository tripMemberRepository;
    @Autowired private UserRepository userRepository;

    private Trip trip;
    private User owner;

    @BeforeEach
    void setUp() {
        tripRepository.deleteAll();
        userRepository.deleteAll();

        trip = new Trip();
        trip.setTitle("Test trip");
        trip.setDestination("Somewhere");
        trip.setBaseCurrency("USD");
        // Already under way, so expenses dated "now" are ordinary spend rather than being
        // classified as pre-trip advances.
        trip.setStartDate(LocalDate.now().minusDays(1));
        tripRepository.save(trip);

        owner = persistUser("owner");
        addMember(owner, MemberRole.OWNER);
    }

    private User persistUser(String prefix) {
        User user = new User();
        user.setEmail(prefix + "-" + UUID.randomUUID().toString().substring(0, 8) + "@example.test");
        user.setName(prefix);
        user.setAuthProvider("LOCAL");
        user.setPassword("x");
        return userRepository.saveAndFlush(user);
    }

    private TripMember addMember(User user, MemberRole role) {
        TripMember member = new TripMember();
        member.setTrip(trip);
        member.setUser(user);
        member.setRole(role);
        return tripMemberRepository.saveAndFlush(member);
    }

    private void expense(String title, double amount, String category, TripMember payer) {
        tripService.addExpense(trip.getId(), owner, new CreateExpenseRequest(
                title, amount, "USD", category, LocalDateTime.now(), payer.getId(), null));
    }

    private MemberBalance balanceOf(SettlementResponse settlement, String name) {
        return settlement.balances().stream()
                .filter(b -> b.name().equals(name))
                .findFirst()
                .orElseThrow(() -> new AssertionError("no balance for " + name));
    }

    @Test
    @DisplayName("advances alone create no debts — nothing has been spent yet")
    void advancesAloneDoNotSettle() {
        TripMember ownerMember = tripMemberRepository.findByTripIdAndUserId(trip.getId(), owner.getId()).orElseThrow();
        expense("Advance", 200, "advance", ownerMember);

        SettlementResponse settlement = tripService.getSettlement(trip.getId(), owner);

        assertThat(settlement.advancesTotal()).isEqualTo(200.0);
        assertThat(settlement.otherTotal()).isEqualTo(0.0);
        assertThat(settlement.sharePerPerson()).isEqualTo(0.0);
        assertThat(settlement.transfers()).isEmpty();
        assertThat(balanceOf(settlement, "owner").net()).isEqualTo(0.0);
    }

    @Test
    @DisplayName("an even split between two members leaves nobody owing")
    void evenSplitSettlesToZero() {
        User bob = persistUser("bob");
        TripMember ownerMember = tripMemberRepository.findByTripIdAndUserId(trip.getId(), owner.getId()).orElseThrow();
        TripMember bobMember = addMember(bob, MemberRole.EDITOR);

        expense("Hotel", 100, "stay", ownerMember);
        expense("Dinner", 100, "food", bobMember);

        SettlementResponse settlement = tripService.getSettlement(trip.getId(), owner);

        assertThat(settlement.total()).isEqualTo(200.0);
        assertThat(settlement.sharePerPerson()).isEqualTo(100.0);
        assertThat(balanceOf(settlement, "owner").net()).isEqualTo(0.0);
        assertThat(balanceOf(settlement, "bob").net()).isEqualTo(0.0);
        assertThat(settlement.transfers()).isEmpty();
    }

    @Test
    @DisplayName("an advance counts as spending on the group's behalf, so the payer is owed")
    void advanceIsTreatedAsSpendOnBehalfOfTheGroup() {
        User bob = persistUser("bob");
        TripMember ownerMember = tripMemberRepository.findByTripIdAndUserId(trip.getId(), owner.getId()).orElseThrow();
        TripMember bobMember = addMember(bob, MemberRole.EDITOR);

        expense("Advance", 200, "advance", ownerMember);
        expense("Dinner", 100, "food", bobMember);

        SettlementResponse settlement = tripService.getSettlement(trip.getId(), owner);

        // total 300 over 2 members => 150 each.
        assertThat(settlement.sharePerPerson()).isEqualTo(150.0);
        assertThat(balanceOf(settlement, "owner").net()).isEqualTo(50.0);
        assertThat(balanceOf(settlement, "bob").net()).isEqualTo(-50.0);

        assertThat(settlement.transfers()).hasSize(1);
        SuggestedTransfer transfer = settlement.transfers().get(0);
        assertThat(transfer.fromName()).isEqualTo("bob");
        assertThat(transfer.toName()).isEqualTo("owner");
        assertThat(transfer.amount()).isEqualTo(50.0);
    }

    @Test
    @DisplayName("suggested transfers always net every balance to zero")
    void transfersFullyDischargeEveryBalance() {
        User bob = persistUser("bob");
        User cara = persistUser("cara");
        TripMember ownerMember = tripMemberRepository.findByTripIdAndUserId(trip.getId(), owner.getId()).orElseThrow();
        TripMember bobMember = addMember(bob, MemberRole.EDITOR);
        TripMember caraMember = addMember(cara, MemberRole.EDITOR);

        expense("Flights", 300, "travel", ownerMember);
        expense("Hotel", 90, "stay", bobMember);
        expense("Museum", 33.33, "activity", caraMember);

        SettlementResponse settlement = tripService.getSettlement(trip.getId(), owner);

        double afterTransfers = settlement.balances().stream()
                .mapToDouble(b -> {
                    double net = b.net();
                    for (SuggestedTransfer t : settlement.transfers()) {
                        if (t.fromMemberId().equals(b.memberId())) net += t.amount();
                        if (t.toMemberId().equals(b.memberId())) net -= t.amount();
                    }
                    return Math.abs(net);
                })
                .sum();

        // Settlement is computed in whole cents, so the transfers discharge every balance exactly.
        assertThat(afterTransfers).isCloseTo(0.0, within(1e-9));
        // n members can always be settled in at most n-1 transfers.
        assertThat(settlement.transfers()).hasSizeLessThanOrEqualTo(2);
    }

    @Test
    @DisplayName("balances always sum to zero, so no money is created or lost")
    void balancesSumToZero() {
        User bob = persistUser("bob");
        TripMember ownerMember = tripMemberRepository.findByTripIdAndUserId(trip.getId(), owner.getId()).orElseThrow();
        TripMember bobMember = addMember(bob, MemberRole.EDITOR);

        expense("Advance", 70.01, "advance", ownerMember);
        expense("Taxi", 19.99, "travel", bobMember);
        expense("Snacks", 5.55, "food", ownerMember);

        SettlementResponse settlement = tripService.getSettlement(trip.getId(), owner);

        double sum = settlement.balances().stream().mapToDouble(MemberBalance::net).sum();
        assertThat(sum).isCloseTo(0.0, within(1e-9));
        assertThat(settlement.total()).isCloseTo(95.55, within(0.001));
    }

    @Test
    @DisplayName("an expense dated before the trip starts is classified as an advance")
    void preTripSpendCountsAsAdvance() {
        trip.setStartDate(LocalDate.now().plusDays(30));
        tripRepository.saveAndFlush(trip);

        TripMember ownerMember = tripMemberRepository.findByTripIdAndUserId(trip.getId(), owner.getId()).orElseThrow();
        // Category is "stay", not "advance" — it is the date that classifies it.
        expense("Deposit", 120, "stay", ownerMember);

        SettlementResponse settlement = tripService.getSettlement(trip.getId(), owner);

        assertThat(settlement.advancesTotal()).isEqualTo(120.0);
        assertThat(settlement.otherTotal()).isEqualTo(0.0);
    }

    @Test
    @DisplayName("an amount that does not divide evenly leaves no cent unsettled")
    void unevenSplitSettlesToTheCent() {
        TripMember ownerMember = tripMemberRepository.findByTripIdAndUserId(trip.getId(), owner.getId()).orElseThrow();
        addMember(persistUser("bob"), MemberRole.EDITOR);
        addMember(persistUser("cara"), MemberRole.EDITOR);

        expense("Dinner", 100, "food", ownerMember);

        SettlementResponse settlement = tripService.getSettlement(trip.getId(), owner);

        long netCents = settlement.balances().stream().mapToLong(b -> Math.round(b.net() * 100)).sum();
        assertThat(netCents).isZero();
        long shareCents = settlement.balances().stream().mapToLong(b -> Math.round(b.share() * 100)).sum();
        assertThat(shareCents).isEqualTo(10_000);
        long transferredCents = settlement.transfers().stream().mapToLong(t -> Math.round(t.amount() * 100)).sum();
        MemberBalance payer = settlement.balances().stream()
                .filter(b -> b.memberId().equals(ownerMember.getId())).findFirst().orElseThrow();
        // Everything the payer is owed is suggested as a transfer: nothing is left over.
        assertThat(transferredCents).isEqualTo(Math.round(payer.net() * 100));
    }
}
