package com.tripplanner.service;

import com.tripplanner.exception.ApiException;
import com.tripplanner.model.MemberRole;
import com.tripplanner.model.Trip;
import com.tripplanner.model.TripMember;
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

    public TripMember requireEdit(String tripId, User user) {
        TripMember member = requireMembership(tripId, user);
        if (member.getRole() == MemberRole.VIEWER) {
            throw ApiException.forbidden("Viewers cannot edit this trip");
        }
        return member;
    }

    public TripMember requireOwner(String tripId, User user) {
        TripMember member = requireMembership(tripId, user);
        if (member.getRole() != MemberRole.OWNER) {
            throw ApiException.forbidden("Only the owner can do this");
        }
        return member;
    }
}
