package com.tripplanner.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "trip_members")
public class TripMember {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "trip_id")
    private Trip trip;

    /** Null for guests who are not registered in the app. */
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id")
    private User user;

    /** Used when user is null (guest). */
    private String guestName;

    /** Optional contact for guests. */
    private String guestEmail;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MemberRole role = MemberRole.EDITOR;

    @Column(nullable = false, updatable = false)
    private Instant joinedAt = Instant.now();

    public boolean isRegistered() {
        return user != null;
    }

    public String displayName() {
        if (user != null) return user.getName();
        return guestName != null ? guestName : "Guest";
    }

    public String displayEmail() {
        if (user != null) return user.getEmail();
        return guestEmail;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Trip getTrip() { return trip; }
    public void setTrip(Trip trip) { this.trip = trip; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getGuestName() { return guestName; }
    public void setGuestName(String guestName) { this.guestName = guestName; }
    public String getGuestEmail() { return guestEmail; }
    public void setGuestEmail(String guestEmail) { this.guestEmail = guestEmail; }
    public MemberRole getRole() { return role; }
    public void setRole(MemberRole role) { this.role = role; }
    public Instant getJoinedAt() { return joinedAt; }
}
