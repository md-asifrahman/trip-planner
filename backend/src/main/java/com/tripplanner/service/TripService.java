package com.tripplanner.service;

import com.tripplanner.dto.TripDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.*;
import com.tripplanner.repository.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TripService {

    private final TripRepository tripRepository;
    private final TripMemberRepository tripMemberRepository;
    private final DayRepository dayRepository;
    private final ActivityRepository activityRepository;
    private final ExpenseRepository expenseRepository;
    private final PackingItemRepository packingItemRepository;
    private final NoteRepository noteRepository;
    private final UserRepository userRepository;
    private final TripAccessService access;
    private final SimpMessagingTemplate messaging;

    public TripService(
            TripRepository tripRepository,
            TripMemberRepository tripMemberRepository,
            DayRepository dayRepository,
            ActivityRepository activityRepository,
            ExpenseRepository expenseRepository,
            PackingItemRepository packingItemRepository,
            NoteRepository noteRepository,
            UserRepository userRepository,
            TripAccessService access,
            SimpMessagingTemplate messaging) {
        this.tripRepository = tripRepository;
        this.tripMemberRepository = tripMemberRepository;
        this.dayRepository = dayRepository;
        this.activityRepository = activityRepository;
        this.expenseRepository = expenseRepository;
        this.packingItemRepository = packingItemRepository;
        this.noteRepository = noteRepository;
        this.userRepository = userRepository;
        this.access = access;
        this.messaging = messaging;
    }

    public List<TripSummary> listTrips(User user) {
        return tripRepository.findAllForUser(user.getId()).stream()
                .map(trip -> {
                    String role = tripMemberRepository.findByTripIdAndUserId(trip.getId(), user.getId())
                            .map(m -> m.getRole().name())
                            .orElse("VIEWER");
                    return toSummary(trip, role);
                })
                .toList();
    }

    @Transactional
    public TripDetail createTrip(User user, CreateTripRequest req) {
        Trip trip = new Trip();
        applyCreate(trip, req);
        tripRepository.save(trip);

        TripMember owner = new TripMember();
        owner.setTrip(trip);
        owner.setUser(user);
        owner.setRole(MemberRole.OWNER);
        tripMemberRepository.save(owner);

        if (req.startDate() != null && req.endDate() != null && !req.endDate().isBefore(req.startDate())) {
            int pos = 0;
            for (LocalDate d = req.startDate(); !d.isAfter(req.endDate()); d = d.plusDays(1)) {
                Day day = new Day();
                day.setTrip(trip);
                day.setDate(d);
                day.setTitle("Day " + (pos + 1));
                day.setPosition(pos++);
                dayRepository.save(day);
            }
        }

        notifyTrip(trip.getId());
        return getTripDetail(trip.getId(), user);
    }

    public TripDetail getTripDetail(String tripId, User user) {
        TripMember membership = access.requireMembership(tripId, user);
        Trip trip = access.requireTrip(tripId);
        return toDetail(trip, membership.getRole().name());
    }

    @Transactional
    public TripDetail updateTrip(String tripId, User user, UpdateTripRequest req) {
        access.requireEdit(tripId, user);
        Trip trip = access.requireTrip(tripId);
        if (req.title() != null) trip.setTitle(req.title());
        if (req.destination() != null) trip.setDestination(req.destination());
        if (req.description() != null) trip.setDescription(req.description());
        if (req.coverUrl() != null) trip.setCoverUrl(req.coverUrl());
        if (req.startDate() != null) trip.setStartDate(req.startDate());
        if (req.endDate() != null) trip.setEndDate(req.endDate());
        if (req.baseCurrency() != null) trip.setBaseCurrency(req.baseCurrency());
        if (req.budgetLimit() != null) trip.setBudgetLimit(req.budgetLimit());
        if (req.centerLat() != null) trip.setCenterLat(req.centerLat());
        if (req.centerLng() != null) trip.setCenterLng(req.centerLng());
        tripRepository.save(trip);
        notifyTrip(tripId);
        return getTripDetail(tripId, user);
    }

    @Transactional
    public void deleteTrip(String tripId, User user) {
        access.requireOwner(tripId, user);
        tripRepository.deleteById(tripId);
        messaging.convertAndSend("/topic/trips/" + tripId, Map.of("type", "DELETED"));
    }

    @Transactional
    public TripDetail addMember(String tripId, User user, AddMemberRequest req) {
        access.requireOwner(tripId, user);
        User invitee = userRepository.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> ApiException.notFound("No user with that email. They must register first."));
        if (tripMemberRepository.existsByTripIdAndUserId(tripId, invitee.getId())) {
            throw ApiException.conflict("User is already a member");
        }
        MemberRole role = parseRole(req.role());
        if (role == MemberRole.OWNER) {
            throw ApiException.badRequest("Cannot add another owner");
        }
        Trip trip = access.requireTrip(tripId);
        TripMember member = new TripMember();
        member.setTrip(trip);
        member.setUser(invitee);
        member.setRole(role);
        tripMemberRepository.save(member);
        notifyTrip(tripId);
        return getTripDetail(tripId, user);
    }

    @Transactional
    public TripDetail removeMember(String tripId, String memberId, User user) {
        access.requireOwner(tripId, user);
        TripMember member = tripMemberRepository.findById(memberId)
                .orElseThrow(() -> ApiException.notFound("Member not found"));
        if (!member.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Member does not belong to this trip");
        }
        if (member.getRole() == MemberRole.OWNER) {
            throw ApiException.badRequest("Cannot remove the owner");
        }
        tripMemberRepository.delete(member);
        notifyTrip(tripId);
        return getTripDetail(tripId, user);
    }

    @Transactional
    public DayResponse addDay(String tripId, User user, CreateDayRequest req) {
        access.requireEdit(tripId, user);
        Trip trip = access.requireTrip(tripId);
        int next = dayRepository.findByTripIdOrderByPositionAsc(tripId).size();
        Day day = new Day();
        day.setTrip(trip);
        day.setDate(req.date());
        day.setTitle(req.title() != null ? req.title() : "Day " + (next + 1));
        day.setPosition(next);
        dayRepository.save(day);
        notifyTrip(tripId);
        return toDay(day);
    }

    @Transactional
    public DayResponse updateDay(String tripId, String dayId, User user, UpdateDayRequest req) {
        access.requireEdit(tripId, user);
        Day day = getDayForTrip(tripId, dayId);
        if (req.date() != null) day.setDate(req.date());
        if (req.title() != null) day.setTitle(req.title());
        if (req.position() != null) day.setPosition(req.position());
        dayRepository.save(day);
        notifyTrip(tripId);
        return toDay(day);
    }

    @Transactional
    public void deleteDay(String tripId, String dayId, User user) {
        access.requireEdit(tripId, user);
        Day day = getDayForTrip(tripId, dayId);
        dayRepository.delete(day);
        reindexDays(tripId);
        notifyTrip(tripId);
    }

    @Transactional
    public void reorderDays(String tripId, User user, ReorderRequest req) {
        access.requireEdit(tripId, user);
        List<Day> days = dayRepository.findByTripIdOrderByPositionAsc(tripId);
        Map<String, Day> map = days.stream().collect(Collectors.toMap(Day::getId, d -> d));
        int i = 0;
        for (String id : req.orderedIds()) {
            Day day = map.get(id);
            if (day != null) {
                day.setPosition(i++);
                dayRepository.save(day);
            }
        }
        notifyTrip(tripId);
    }

    @Transactional
    public ActivityResponse addActivity(String tripId, String dayId, User user, CreateActivityRequest req) {
        access.requireEdit(tripId, user);
        Day day = getDayForTrip(tripId, dayId);
        Activity activity = new Activity();
        activity.setDay(day);
        activity.setTitle(req.title());
        activity.setCategory(req.category() != null ? req.category() : "activity");
        activity.setTime(req.time());
        activity.setNotes(req.notes());
        activity.setAddress(req.address());
        activity.setLat(req.lat());
        activity.setLng(req.lng());
        activity.setCost(req.cost());
        activity.setPosition(day.getActivities().size());
        activityRepository.save(activity);
        notifyTrip(tripId);
        return toActivity(activity);
    }

    @Transactional
    public ActivityResponse updateActivity(String tripId, String activityId, User user, UpdateActivityRequest req) {
        access.requireEdit(tripId, user);
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> ApiException.notFound("Activity not found"));
        if (!activity.getDay().getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Activity does not belong to this trip");
        }
        if (req.title() != null) activity.setTitle(req.title());
        if (req.category() != null) activity.setCategory(req.category());
        if (req.time() != null) activity.setTime(req.time());
        if (req.notes() != null) activity.setNotes(req.notes());
        if (req.address() != null) activity.setAddress(req.address());
        if (req.lat() != null) activity.setLat(req.lat());
        if (req.lng() != null) activity.setLng(req.lng());
        if (req.cost() != null) activity.setCost(req.cost());
        if (req.position() != null) activity.setPosition(req.position());
        if (req.dayId() != null && !req.dayId().equals(activity.getDay().getId())) {
            Day newDay = getDayForTrip(tripId, req.dayId());
            activity.setDay(newDay);
            activity.setPosition(newDay.getActivities().size());
        }
        activityRepository.save(activity);
        notifyTrip(tripId);
        return toActivity(activity);
    }

    @Transactional
    public void deleteActivity(String tripId, String activityId, User user) {
        access.requireEdit(tripId, user);
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> ApiException.notFound("Activity not found"));
        if (!activity.getDay().getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Activity does not belong to this trip");
        }
        String dayId = activity.getDay().getId();
        activityRepository.delete(activity);
        reindexActivities(dayId);
        notifyTrip(tripId);
    }

    @Transactional
    public void reorderActivities(String tripId, String dayId, User user, ReorderRequest req) {
        access.requireEdit(tripId, user);
        getDayForTrip(tripId, dayId);
        List<Activity> activities = activityRepository.findByDayIdOrderByPositionAsc(dayId);
        Map<String, Activity> map = activities.stream().collect(Collectors.toMap(Activity::getId, a -> a));
        int i = 0;
        for (String id : req.orderedIds()) {
            Activity a = map.get(id);
            if (a != null) {
                a.setPosition(i++);
                activityRepository.save(a);
            }
        }
        notifyTrip(tripId);
    }

    @Transactional
    public ExpenseResponse addExpense(String tripId, User user, CreateExpenseRequest req) {
        access.requireEdit(tripId, user);
        Trip trip = access.requireTrip(tripId);
        Expense expense = new Expense();
        expense.setTrip(trip);
        expense.setTitle(req.title());
        expense.setAmount(req.amount());
        expense.setCurrency(req.currency() != null ? req.currency() : trip.getBaseCurrency());
        expense.setCategory(req.category() != null ? req.category() : "other");
        expense.setDate(req.date() != null ? req.date() : LocalDate.now());
        expense.setPaidBy(user);
        expenseRepository.save(expense);
        notifyTrip(tripId);
        return toExpense(expense);
    }

    @Transactional
    public void deleteExpense(String tripId, String expenseId, User user) {
        access.requireEdit(tripId, user);
        Expense expense = expenseRepository.findById(expenseId)
                .orElseThrow(() -> ApiException.notFound("Expense not found"));
        if (!expense.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Expense does not belong to this trip");
        }
        expenseRepository.delete(expense);
        notifyTrip(tripId);
    }

    @Transactional
    public PackingResponse addPacking(String tripId, User user, CreatePackingRequest req) {
        access.requireEdit(tripId, user);
        Trip trip = access.requireTrip(tripId);
        PackingItem item = new PackingItem();
        item.setTrip(trip);
        item.setName(req.name());
        item.setCategory(req.category() != null ? req.category() : "general");
        item.setQuantity(req.quantity() != null ? req.quantity() : 1);
        packingItemRepository.save(item);
        notifyTrip(tripId);
        return toPacking(item);
    }

    @Transactional
    public PackingResponse updatePacking(String tripId, String itemId, User user, UpdatePackingRequest req) {
        access.requireEdit(tripId, user);
        PackingItem item = packingItemRepository.findById(itemId)
                .orElseThrow(() -> ApiException.notFound("Packing item not found"));
        if (!item.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Item does not belong to this trip");
        }
        if (req.name() != null) item.setName(req.name());
        if (req.category() != null) item.setCategory(req.category());
        if (req.packed() != null) item.setPacked(req.packed());
        if (req.quantity() != null) item.setQuantity(req.quantity());
        packingItemRepository.save(item);
        notifyTrip(tripId);
        return toPacking(item);
    }

    @Transactional
    public void deletePacking(String tripId, String itemId, User user) {
        access.requireEdit(tripId, user);
        PackingItem item = packingItemRepository.findById(itemId)
                .orElseThrow(() -> ApiException.notFound("Packing item not found"));
        if (!item.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Item does not belong to this trip");
        }
        packingItemRepository.delete(item);
        notifyTrip(tripId);
    }

    @Transactional
    public NoteResponse addNote(String tripId, User user, CreateNoteRequest req) {
        access.requireEdit(tripId, user);
        Trip trip = access.requireTrip(tripId);
        Note note = new Note();
        note.setTrip(trip);
        note.setTitle(req.title());
        note.setContent(req.content() != null ? req.content() : "");
        noteRepository.save(note);
        notifyTrip(tripId);
        return toNote(note);
    }

    @Transactional
    public NoteResponse updateNote(String tripId, String noteId, User user, UpdateNoteRequest req) {
        access.requireEdit(tripId, user);
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> ApiException.notFound("Note not found"));
        if (!note.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Note does not belong to this trip");
        }
        if (req.title() != null) note.setTitle(req.title());
        if (req.content() != null) note.setContent(req.content());
        noteRepository.save(note);
        notifyTrip(tripId);
        return toNote(note);
    }

    @Transactional
    public void deleteNote(String tripId, String noteId, User user) {
        access.requireEdit(tripId, user);
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> ApiException.notFound("Note not found"));
        if (!note.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Note does not belong to this trip");
        }
        noteRepository.delete(note);
        notifyTrip(tripId);
    }

    private void notifyTrip(String tripId) {
        messaging.convertAndSend("/topic/trips/" + tripId, Map.of("type", "REFRESH", "tripId", tripId));
    }

    private Day getDayForTrip(String tripId, String dayId) {
        Day day = dayRepository.findByIdWithActivities(dayId)
                .orElseThrow(() -> ApiException.notFound("Day not found"));
        if (!day.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Day does not belong to this trip");
        }
        return day;
    }

    private void reindexDays(String tripId) {
        List<Day> days = dayRepository.findByTripIdOrderByPositionAsc(tripId);
        for (int i = 0; i < days.size(); i++) {
            days.get(i).setPosition(i);
            dayRepository.save(days.get(i));
        }
    }

    private void reindexActivities(String dayId) {
        List<Activity> activities = activityRepository.findByDayIdOrderByPositionAsc(dayId);
        for (int i = 0; i < activities.size(); i++) {
            activities.get(i).setPosition(i);
            activityRepository.save(activities.get(i));
        }
    }

    private MemberRole parseRole(String role) {
        try {
            return MemberRole.valueOf(role == null ? "EDITOR" : role.toUpperCase());
        } catch (Exception e) {
            return MemberRole.EDITOR;
        }
    }

    private void applyCreate(Trip trip, CreateTripRequest req) {
        trip.setTitle(req.title() != null && !req.title().isBlank() ? req.title() : "Untitled Trip");
        trip.setDestination(req.destination() != null && !req.destination().isBlank() ? req.destination() : "Somewhere");
        trip.setDescription(req.description());
        trip.setCoverUrl(req.coverUrl());
        trip.setStartDate(req.startDate());
        trip.setEndDate(req.endDate());
        trip.setBaseCurrency(req.baseCurrency() != null ? req.baseCurrency() : "USD");
        trip.setBudgetLimit(req.budgetLimit());
        trip.setCenterLat(req.centerLat());
        trip.setCenterLng(req.centerLng());
    }

    private TripSummary toSummary(Trip trip, String role) {
        return new TripSummary(
                trip.getId(), trip.getTitle(), trip.getDestination(), trip.getDescription(),
                trip.getCoverUrl(), trip.getStartDate(), trip.getEndDate(), trip.getBaseCurrency(),
                trip.getBudgetLimit(), trip.getCenterLat(), trip.getCenterLng(), trip.getUpdatedAt(), role
        );
    }

    private TripDetail toDetail(Trip trip, String role) {
        List<MemberResponse> members = tripMemberRepository.findByTripId(trip.getId()).stream()
                .map(m -> new MemberResponse(
                        m.getId(), m.getUser().getId(), m.getUser().getName(),
                        m.getUser().getEmail(), m.getRole().name()))
                .toList();
        List<DayResponse> days = dayRepository.findByTripIdWithActivities(trip.getId()).stream()
                .sorted(Comparator.comparingInt(Day::getPosition))
                .map(this::toDay)
                .toList();
        List<ExpenseResponse> expenses = expenseRepository.findByTripIdOrderByDateDesc(trip.getId()).stream()
                .map(this::toExpense)
                .toList();
        List<PackingResponse> packing = packingItemRepository.findByTripIdOrderByCategoryAscNameAsc(trip.getId()).stream()
                .map(this::toPacking)
                .toList();
        List<NoteResponse> notes = noteRepository.findByTripIdOrderByUpdatedAtDesc(trip.getId()).stream()
                .map(this::toNote)
                .toList();
        return new TripDetail(
                trip.getId(), trip.getTitle(), trip.getDestination(), trip.getDescription(),
                trip.getCoverUrl(), trip.getStartDate(), trip.getEndDate(), trip.getBaseCurrency(),
                trip.getBudgetLimit(), trip.getCenterLat(), trip.getCenterLng(),
                trip.getCreatedAt(), trip.getUpdatedAt(), role,
                members, days, expenses, packing, notes
        );
    }

    private DayResponse toDay(Day day) {
        List<ActivityResponse> activities = day.getActivities().stream()
                .sorted(Comparator.comparingInt(Activity::getPosition))
                .map(this::toActivity)
                .toList();
        return new DayResponse(day.getId(), day.getDate(), day.getTitle(), day.getPosition(), activities);
    }

    private ActivityResponse toActivity(Activity a) {
        return new ActivityResponse(
                a.getId(), a.getDay().getId(), a.getTitle(), a.getCategory(), a.getTime(),
                a.getNotes(), a.getAddress(), a.getLat(), a.getLng(), a.getCost(), a.getPosition()
        );
    }

    private ExpenseResponse toExpense(Expense e) {
        return new ExpenseResponse(
                e.getId(), e.getTitle(), e.getAmount(), e.getCurrency(), e.getCategory(), e.getDate(),
                e.getPaidBy() != null ? e.getPaidBy().getId() : null,
                e.getPaidBy() != null ? e.getPaidBy().getName() : null
        );
    }

    private PackingResponse toPacking(PackingItem p) {
        return new PackingResponse(p.getId(), p.getName(), p.getCategory(), p.isPacked(), p.getQuantity());
    }

    private NoteResponse toNote(Note n) {
        return new NoteResponse(n.getId(), n.getTitle(), n.getContent(), n.getUpdatedAt());
    }
}
