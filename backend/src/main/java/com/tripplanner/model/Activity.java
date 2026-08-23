package com.tripplanner.model;

import jakarta.persistence.*;

@Entity
@Table(name = "activities")
public class Activity {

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
    @JoinColumn(name = "day_id")
    private Day day;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String category = "activity";

    private String time;

    @Column(length = 2000)
    private String notes;

    private String address;
    private Double lat;
    private Double lng;
    private Double cost;

    @Column(nullable = false)
    private int position = 0;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Day getDay() { return day; }
    public void setDay(Day day) { this.day = day; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getTime() { return time; }
    public void setTime(String time) { this.time = time; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public Double getLat() { return lat; }
    public void setLat(Double lat) { this.lat = lat; }
    public Double getLng() { return lng; }
    public void setLng(Double lng) { this.lng = lng; }
    public Double getCost() { return cost; }
    public void setCost(Double cost) { this.cost = cost; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public String getClientId() { return clientId; }
    public void setClientId(String clientId) { this.clientId = clientId; }
}
