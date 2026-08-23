package com.tripplanner.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "expenses")
public class Expense {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    /**
     * The id the mobile client generated for its own copy of this row, or null for rows created
     * anywhere else. Unique, so replaying a create that already succeeded resolves to this row
     * instead of inserting a duplicate.
     */
    @Column(length = 64, unique = true)
    private String clientId;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "trip_id")
    private Trip trip;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private Double amount;

    @Column(nullable = false)
    private String currency = "USD";

    /** food, lodging, transport, activities, shopping, advance, other */
    @Column(nullable = false)
    private String category = "other";

    @Column(nullable = false)
    private LocalDateTime spentAt = LocalDateTime.now();

    /** Who paid — can be a registered member or a guest counted on the trip. */
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "paid_by_member_id")
    private TripMember paidByMember;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Trip getTrip() { return trip; }
    public void setTrip(Trip trip) { this.trip = trip; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public LocalDateTime getSpentAt() { return spentAt; }
    public void setSpentAt(LocalDateTime spentAt) { this.spentAt = spentAt; }
    public TripMember getPaidByMember() { return paidByMember; }
    public void setPaidByMember(TripMember paidByMember) { this.paidByMember = paidByMember; }
    public String getClientId() { return clientId; }
    public void setClientId(String clientId) { this.clientId = clientId; }
}
