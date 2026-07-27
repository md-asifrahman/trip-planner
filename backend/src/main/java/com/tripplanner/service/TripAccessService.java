package com.tripplanner.service;

import com.tripplanner.exception.ApiException;
import com.tripplanner.model.MemberRole;
import com.tripplanner.model.Trip;
import com.tripplanner.model.TripMember;
import com.tripplanner.model.TripStatus;
import com.tripplanner.model.User;
import com.tripplanner.repository.TripMemberRepository;
import com.tripplanner.repository.TripRepository;
import org.springframework.stereotype.Service;

@Service
public class TripAccessService {

    private final TripRepository tripRepository;
    private final TripMemberRepository tripMemberRepository;

    public TripAccessService(TripRepository tripRepository, TripMemberRepository tripMemberRepository) {
        this.tripRepository = tripRepository;
        this.tripMemberRepository = tripMemberRepository;
    }

    public Trip requireTrip(String tripId) {
        return tripRepository.findById(tripId)
                .orElseThrow(() -> ApiException.notFound("Trip not found"));
    }

    public TripMember requireMembership(String tripId, User user) {
        return tripMemberRepository.findByTripIdAndUserId(tripId, user.getId())
                .orElseThrow(() -> ApiException.forbidden("You are not a member of this trip"));
    }

    public void requireMutable(Trip trip) {
        TripStatus status = trip.getStatus() != null ? trip.getStatus() : TripStatus.ACTIVE;
        if (status == TripStatus.FINISHED || status == TripStatus.CANCELLED) {
            throw ApiException.forbidden(
                    "This trip is " + status.name().toLowerCase() + " and can no longer be edited or deleted"
            );
        }
    }

    public boolean isLocked(Trip trip) {
        TripStatus status = trip.getStatus() != null ? trip.getStatus() : TripStatus.ACTIVE;
        return status == TripStatus.FINISHED || status == TripStatus.CANCELLED;
    }

    public TripMember requireEdit(String tripId, User user) {
        requireNotFrozen(user);
        Trip trip = requireTrip(tripId);
        requireMutable(trip);
        TripMember member = requireMembership(tripId, user);
        if (member.getRole() == MemberRole.VIEWER) {
            throw ApiException.forbidden("Viewers cannot edit this trip");
        }
        return member;
    }

    public TripMember requireOwner(String tripId, User user) {
        requireNotFrozen(user);
        Trip trip = requireTrip(tripId);
        requireMutable(trip);
        TripMember member = requireMembership(tripId, user);
        if (member.getRole() != MemberRole.OWNER) {
            throw ApiException.forbidden("Only the owner can do this");
        }
        return member;
    }

    /** Owner may change lifecycle status even when postponed; not when finished/cancelled. */
    public TripMember requireOwnerMutable(String tripId, User user) {
        return requireOwner(tripId, user);
    }

    /** Viewers may log expenses on mutable trips only. */
    public TripMember requireCanLogExpense(String tripId, User user) {
        requireNotFrozen(user);
        Trip trip = requireTrip(tripId);
        requireMutable(trip);
        return requireMembership(tripId, user);
    }

    public void requireNotFrozen(User user) {
        if (user != null && user.isFrozen()) {
            throw ApiException.forbidden("Your account is frozen. You can view trips but cannot make changes.");
        }
    }

    public boolean canManageAnyExpense(TripMember member) {
        return member.getRole() == MemberRole.OWNER || member.getRole() == MemberRole.EDITOR;
    }
}
