package com.tripplanner.service;

import com.tripplanner.dto.TripDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.*;
import com.tripplanner.repository.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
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
    private final AdminService adminService;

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
            SimpMessagingTemplate messaging,
            AdminService adminService) {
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
        this.adminService = adminService;
    }

    public List<TripSummary> listTrips(User user) {
        return tripRepository.findAllForUserWithRole(user.getId()).stream()
                .map(row -> toSummary(
                        row.getTrip(),
                        row.getRole() != null ? row.getRole().name() : MemberRole.VIEWER.name()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TripStop> listStops(User user) {
        return activityRepository.findLocatedStopsForUser(user.getId()).stream()
                .map(p -> new TripStop(p.getTripId(), p.getLat(), p.getLng()))
                .toList();
    }

    @Transactional
    public TripDetail createTrip(User user, CreateTripRequest req) {
        access.requireNotFrozen(user);
        Trip trip = new Trip();
        applyCreate(trip, req);
        tripRepository.save(trip);

        TripMember owner = new TripMember();
        owner.setTrip(trip);
        owner.setUser(user);
        owner.setRole(MemberRole.OWNER);
        tripMemberRepository.save(owner);
        // Creator advance from dedicated field (preferred) — always counted in budget.
        createAdvanceIfNeeded(trip, owner, req.ownerAdvanceAmount());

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

        if (req.members() != null) {
            for (AddMemberRequest invite : req.members()) {
                if (invite == null) continue;
                // Same email as creator → don't re-add; apply advance only if ownerAdvanceAmount wasn't set
                if (invite.email() != null && invite.email().trim().equalsIgnoreCase(user.getEmail())) {
                    if (req.ownerAdvanceAmount() == null || req.ownerAdvanceAmount() <= 0) {
                        createAdvanceIfNeeded(trip, owner, invite.advanceAmount());
                    }
                    continue;
                }
                TripMember member = addMemberInternal(trip, invite);
                createAdvanceIfNeeded(trip, member, invite.advanceAmount());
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

    /** Guards against a malformed or hostile client turning one request into an unbounded write. */
    private static final int MAX_IMPORT_DAYS = 400;
    private static final int MAX_IMPORT_ACTIVITIES = 2000;
    private static final int MAX_IMPORT_EXPENSES = 2000;

    /**
     * Imports a trip that the mobile app built while signed out.
     *
     * <p>This is deliberately not {@link #createTrip}: that method fabricates one day per date in
     * the range, which would duplicate the days the client is already sending. Here the client's
     * own days, activities and expenses are the whole truth.
     *
     * <p>Always creates a new trip rather than matching an existing one. A guest device has no way
     * to know what is already on the account, so silently merging into a server trip risks
     * corrupting shared data; adding is recoverable by deleting, whereas a bad merge is not.
     *
     * <p>Runs in one transaction, so a trip is either fully imported or not at all and a retry
     * after a failure cannot leave a partial duplicate behind.
     */
    @Transactional
    public ImportTripResponse importTrip(User user, ImportTripRequest req) {
        access.requireNotFrozen(user);

        // Idempotency. The device cannot distinguish "the server never received this" from "the
        // server stored it and the response was lost", so it retries — and a retry must resolve to
        // the trip already imported rather than creating a second copy of everything.
        if (hasText(req.clientId())) {
            Optional<Trip> already = tripRepository.findByClientId(req.clientId());
            if (already.isPresent()) {
                Trip trip = already.get();
                // The key is globally unique, so a match belonging to somebody else means a client
                // id collision or a forged request; either way this user must not see that trip.
                access.requireMembership(trip.getId(), user);
                return describeImportedTrip(trip);
            }
        }

        List<ImportDayRequest> days = req.days() != null ? req.days() : List.of();
        List<ImportExpenseRequest> expenses = req.expenses() != null ? req.expenses() : List.of();
        int activityCount = days.stream()
                .mapToInt(d -> d == null || d.activities() == null ? 0 : d.activities().size())
                .sum();

        if (days.size() > MAX_IMPORT_DAYS) throw ApiException.badRequest("Too many days in one import");
        if (activityCount > MAX_IMPORT_ACTIVITIES) throw ApiException.badRequest("Too many activities in one import");
        if (expenses.size() > MAX_IMPORT_EXPENSES) throw ApiException.badRequest("Too many expenses in one import");

        Trip trip = new Trip();
        trip.setClientId(emptyToNull(req.clientId()));
        trip.setTitle(hasText(req.title()) ? req.title().trim() : "Untitled Trip");
        trip.setDestination(hasText(req.destination()) ? req.destination().trim() : "Somewhere");
        trip.setDescription(req.description());
        trip.setStartDate(req.startDate());
        trip.setEndDate(req.endDate());
        if (hasText(req.baseCurrency())) trip.setBaseCurrency(req.baseCurrency().trim());
        trip.setBudgetLimit(req.budgetLimit());
        tripRepository.save(trip);

        TripMember owner = new TripMember();
        owner.setTrip(trip);
        owner.setUser(user);
        owner.setRole(MemberRole.OWNER);
        tripMemberRepository.save(owner);

        List<IdMapping> dayIds = new ArrayList<>();
        List<IdMapping> activityIds = new ArrayList<>();
        List<IdMapping> expenseIds = new ArrayList<>();

        int dayPosition = 0;
        for (ImportDayRequest incoming : days) {
            if (incoming == null) continue;
            Day day = new Day();
            day.setTrip(trip);
            day.setClientId(emptyToNull(incoming.clientId()));
            day.setDate(incoming.date());
            day.setTitle(hasText(incoming.title()) ? incoming.title() : "Day " + (dayPosition + 1));
            // Positions are reassigned from the client's ordering rather than trusted verbatim, so
            // gaps or duplicates in local data cannot produce an unorderable itinerary.
            day.setPosition(dayPosition++);
            dayRepository.save(day);
            dayIds.add(new IdMapping(incoming.clientId(), day.getId()));

            List<ImportActivityRequest> activities =
                    incoming.activities() != null ? incoming.activities() : List.<ImportActivityRequest>of();
            int activityPosition = 0;
            for (ImportActivityRequest incomingActivity : activities) {
                if (incomingActivity == null || !hasText(incomingActivity.title())) continue;
                Activity activity = new Activity();
                activity.setDay(day);
                activity.setClientId(emptyToNull(incomingActivity.clientId()));
                activity.setTitle(incomingActivity.title().trim());
                activity.setCategory(hasText(incomingActivity.category()) ? incomingActivity.category() : "activity");
                activity.setTime(incomingActivity.time());
                activity.setNotes(incomingActivity.notes());
                activity.setAddress(incomingActivity.address());
                activity.setLat(incomingActivity.lat());
                activity.setLng(incomingActivity.lng());
                activity.setCost(incomingActivity.cost());
                activity.setPosition(activityPosition++);
                activityRepository.save(activity);
                activityIds.add(new IdMapping(incomingActivity.clientId(), activity.getId()));
            }
        }

        for (ImportExpenseRequest incoming : expenses) {
            if (incoming == null || !hasText(incoming.title())) continue;
            if (incoming.amount() == null || incoming.amount() <= 0) continue;
            Expense expense = new Expense();
            expense.setTrip(trip);
            expense.setClientId(emptyToNull(incoming.clientId()));
            expense.setTitle(incoming.title().trim());
            expense.setAmount(incoming.amount());
            expense.setCurrency(hasText(incoming.currency()) ? incoming.currency() : trip.getBaseCurrency());
            expense.setCategory(hasText(incoming.category()) ? incoming.category() : "other");
            expense.setSpentAt(incoming.spentAt() != null ? incoming.spentAt() : LocalDateTime.now());
            // A guest device has no member list, so everything it recorded is the importer's.
            expense.setPaidByMember(owner);
            expenseRepository.save(expense);
            expenseIds.add(new IdMapping(incoming.clientId(), expense.getId()));
        }

        notifyTrip(trip.getId());
        return new ImportTripResponse(req.clientId(), trip.getId(), dayIds, activityIds, expenseIds);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    /** Blank client ids must be stored as NULL, or the unique index would allow only one of them. */
    private static String emptyToNull(String value) {
        return hasText(value) ? value.trim() : null;
    }

    /**
     * Looks up a row by the client id that created it, or null when there is no key to match on.
     *
     * <p>Callers have already checked that the user may edit the parent trip, and a client id is a
     * device-generated UUID, so a match is the caller's own earlier attempt rather than a way to
     * reach somebody else's data.
     */
    private static <T> T findExistingByClientId(String clientId, Function<String, Optional<T>> lookup) {
        if (!hasText(clientId)) return null;
        return lookup.apply(clientId.trim()).orElse(null);
    }

    /**
     * Rebuilds the response for a trip that was already imported, so a retry is indistinguishable
     * from the original success and the device records exactly the same id mapping.
     */
    private ImportTripResponse describeImportedTrip(Trip trip) {
        List<IdMapping> dayIds = new ArrayList<>();
        List<IdMapping> activityIds = new ArrayList<>();
        List<IdMapping> expenseIds = new ArrayList<>();

        for (Day day : dayRepository.findByTripIdOrderByPositionAsc(trip.getId())) {
            if (day.getClientId() != null) dayIds.add(new IdMapping(day.getClientId(), day.getId()));
            for (Activity activity : day.getActivities()) {
                if (activity.getClientId() != null) {
                    activityIds.add(new IdMapping(activity.getClientId(), activity.getId()));
                }
            }
        }
        for (Expense expense : expenseRepository.findByTripIdOrderBySpentAtDesc(trip.getId())) {
            if (expense.getClientId() != null) {
                expenseIds.add(new IdMapping(expense.getClientId(), expense.getId()));
            }
        }

        return new ImportTripResponse(trip.getClientId(), trip.getId(), dayIds, activityIds, expenseIds);
    }

    @Transactional
    public TripDetail updateTrip(String tripId, User user, UpdateTripRequest req) {
        access.requireEdit(tripId, user);
        Trip trip = access.requireTrip(tripId);
        if (req.title() != null && !req.title().isBlank()) trip.setTitle(req.title().trim());
        if (req.destinations() != null && !req.destinations().isEmpty()) {
            trip.setDestination(joinDestinations(req.destinations()));
        } else if (req.destination() != null && !req.destination().isBlank()) {
            trip.setDestination(req.destination().trim());
        }
        if (req.description() != null) trip.setDescription(req.description());
        if (req.coverUrl() != null) trip.setCoverUrl(req.coverUrl());
        // Always apply dates from the edit form (null clears)
        trip.setStartDate(req.startDate());
        trip.setEndDate(req.endDate());
        if (req.baseCurrency() != null) trip.setBaseCurrency(req.baseCurrency());
        if (req.budgetLimit() != null) trip.setBudgetLimit(req.budgetLimit());
        if (req.centerLat() != null) trip.setCenterLat(req.centerLat());
        if (req.centerLng() != null) trip.setCenterLng(req.centerLng());
        tripRepository.save(trip);
        notifyTrip(tripId);
        return getTripDetail(tripId, user);
    }

    @Transactional
    public TripDetail updateTripStatus(String tripId, User user, UpdateTripStatusRequest req) {
        access.requireOwnerMutable(tripId, user);
        Trip trip = access.requireTrip(tripId);
        if (req.status() == null || req.status().isBlank()) {
            throw ApiException.badRequest("Status is required");
        }
        TripStatus next;
        try {
            next = TripStatus.valueOf(req.status().trim().toUpperCase());
        } catch (Exception e) {
            throw ApiException.badRequest("Invalid status. Use ACTIVE, FINISHED, CANCELLED, or POSTPONED");
        }
        if (next == TripStatus.POSTPONED) {
            if (req.startDate() != null) trip.setStartDate(req.startDate());
            if (req.endDate() != null) trip.setEndDate(req.endDate());
        }
        trip.setStatus(next);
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

    public ShareLinkResponse getShareLink(String tripId, User user) {
        access.requireOwner(tripId, user);
        Trip trip = access.requireTrip(tripId);
        return toShareLink(trip);
    }

    @Transactional
    public ShareLinkResponse enableShareLink(String tripId, User user) {
        access.requireOwner(tripId, user);
        Trip trip = access.requireTrip(tripId);
        if (trip.getShareToken() == null || trip.getShareToken().isBlank()) {
            trip.setShareToken(newShareToken());
            tripRepository.save(trip);
        }
        return toShareLink(trip);
    }

    @Transactional
    public ShareLinkResponse revokeShareLink(String tripId, User user) {
        access.requireOwner(tripId, user);
        Trip trip = access.requireTrip(tripId);
        trip.setShareToken(null);
        tripRepository.save(trip);
        return toShareLink(trip);
    }

    public TripDetail getPublicTripByShareToken(String shareToken) {
        if (shareToken == null || shareToken.isBlank()) {
            throw ApiException.notFound("Shared trip not found");
        }
        Trip trip = tripRepository.findByShareToken(shareToken.trim())
                .orElseThrow(() -> ApiException.notFound("Shared trip not found"));
        TripDetail detail = toDetail(trip, "VIEWER");
        List<MemberResponse> redacted = detail.members().stream()
                .map(m -> new MemberResponse(
                        m.id(),
                        null,
                        m.name(),
                        null,
                        m.role(),
                        m.registered()
                ))
                .toList();
        return new TripDetail(
                detail.id(), detail.title(), detail.destination(), detail.description(),
                detail.coverUrl(), detail.startDate(), detail.endDate(), detail.baseCurrency(),
                detail.budgetLimit(), detail.centerLat(), detail.centerLng(),
                detail.createdAt(), detail.updatedAt(), detail.role(),
                detail.status(), true,
                redacted, detail.days(), detail.expenses(), detail.packingItems(), detail.notes()
        );
    }

    private ShareLinkResponse toShareLink(Trip trip) {
        String token = trip.getShareToken();
        boolean enabled = token != null && !token.isBlank();
        return new ShareLinkResponse(
                enabled,
                enabled ? token : null,
                enabled ? "/share/" + token : null
        );
    }

    private static String newShareToken() {
        byte[] bytes = new byte[24];
        new java.security.SecureRandom().nextBytes(bytes);
        return java.util.HexFormat.of().formatHex(bytes);
    }

    @Transactional
    public TripDetail addMember(String tripId, User user, AddMemberRequest req) {
        access.requireOwner(tripId, user);
        Trip trip = access.requireTrip(tripId);
        TripMember member = addMemberInternal(trip, req);
        createAdvanceIfNeeded(trip, member, req.advanceAmount());
        notifyTrip(tripId);
        return getTripDetail(tripId, user);
    }

    private TripMember addMemberInternal(Trip trip, AddMemberRequest req) {
        String email = req.email() != null ? req.email().trim().toLowerCase() : "";
        String name = req.name() != null ? req.name().trim() : "";

        if (!email.isBlank()) {
            Optional<User> existing = userRepository.findByEmailIgnoreCase(email);
            if (existing.isPresent()) {
                User invitee = existing.get();
                if (tripMemberRepository.existsByTripIdAndUserId(trip.getId(), invitee.getId())) {
                    throw ApiException.conflict("User is already a member");
                }
                MemberRole role = parseRole(req.role());
                if (role == MemberRole.OWNER || role == MemberRole.GUEST) {
                    role = MemberRole.EDITOR;
                }
                TripMember member = new TripMember();
                member.setTrip(trip);
                member.setUser(invitee);
                member.setRole(role);
                return tripMemberRepository.save(member);
            }
        }

        // Guest (not registered)
        if (name.isBlank() && email.isBlank()) {
            throw ApiException.badRequest("Guest members need a name (email optional)");
        }
        if (name.isBlank()) {
            name = email.contains("@") ? email.split("@")[0] : "Guest";
        }
        TripMember guest = new TripMember();
        guest.setTrip(trip);
        guest.setUser(null);
        guest.setGuestName(name);
        guest.setGuestEmail(email.isBlank() ? null : email);
        guest.setRole(MemberRole.GUEST);
        return tripMemberRepository.save(guest);
    }

    private void createAdvanceIfNeeded(Trip trip, TripMember member, Double amount) {
        if (amount == null || amount <= 0 || Double.isNaN(amount)) return;
        Expense expense = new Expense();
        expense.setTrip(trip);
        expense.setTitle("Advance from " + member.displayName());
        expense.setAmount(amount);
        expense.setCurrency(trip.getBaseCurrency() != null ? trip.getBaseCurrency() : "USD");
        expense.setCategory("advance");
        expense.setSpentAt(LocalDateTime.now());
        expense.setPaidByMember(member);
        expenseRepository.save(expense);
        // Keep parent collection in sync (avoids orphanRemoval wiping the row on flush)
        if (trip.getExpenses() != null && !trip.getExpenses().contains(expense)) {
            trip.getExpenses().add(expense);
        }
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

        // A replayed create from the mobile client resolves to the row it already produced.
        Day existing = findExistingByClientId(req.clientId(), dayRepository::findByClientId);
        if (existing != null) return toDay(existing);

        int next = dayRepository.findByTripIdOrderByPositionAsc(tripId).size();
        Day day = new Day();
        day.setTrip(trip);
        day.setClientId(emptyToNull(req.clientId()));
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

        Activity existing = findExistingByClientId(req.clientId(), activityRepository::findByClientId);
        if (existing != null) return toActivity(existing);

        Activity activity = new Activity();
        activity.setDay(day);
        activity.setClientId(emptyToNull(req.clientId()));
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
        if (req.title() != null && !req.title().isBlank()) activity.setTitle(req.title());
        if (req.category() != null) activity.setCategory(req.category());
        // Edit form always sends the full payload; null clears optional fields.
        activity.setTime(blankToNull(req.time()));
        activity.setNotes(blankToNull(req.notes()));
        activity.setAddress(blankToNull(req.address()));
        activity.setLat(req.lat());
        activity.setLng(req.lng());
        activity.setCost(req.cost());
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
        TripMember actor = access.requireCanLogExpense(tripId, user);
        Trip trip = access.requireTrip(tripId);
        if (req.title() == null || req.title().isBlank()) {
            throw ApiException.badRequest("Title is required");
        }
        if (req.amount() == null || req.amount() <= 0) {
            throw ApiException.badRequest("Amount must be greater than 0");
        }

        TripMember payer = actor;
        if (req.paidByMemberId() != null && !req.paidByMemberId().isBlank()) {
            if (!access.canManageAnyExpense(actor) && !req.paidByMemberId().equals(actor.getId())) {
                throw ApiException.forbidden("You can only log expenses under your own name");
            }
            payer = tripMemberRepository.findById(req.paidByMemberId())
                    .orElseThrow(() -> ApiException.notFound("Payer member not found"));
            if (!payer.getTrip().getId().equals(tripId)) {
                throw ApiException.badRequest("Payer is not on this trip");
            }
        }

        Expense duplicate = findExistingByClientId(req.clientId(), expenseRepository::findByClientId);
        if (duplicate != null) return toExpense(duplicate, trip);

        Expense expense = new Expense();
        expense.setTrip(trip);
        expense.setClientId(emptyToNull(req.clientId()));
        expense.setTitle(req.title().trim());
        expense.setAmount(req.amount());
        expense.setCurrency(req.currency() != null ? req.currency() : trip.getBaseCurrency());
        expense.setCategory(req.category() != null ? req.category() : "other");
        expense.setSpentAt(req.spentAt() != null ? req.spentAt() : LocalDateTime.now());
        expense.setPaidByMember(payer);
        expenseRepository.save(expense);
        notifyTrip(tripId);
        return toExpense(expense, trip);
    }

    @Transactional
    public ExpenseResponse updateExpense(String tripId, String expenseId, User user, UpdateExpenseRequest req) {
        TripMember actor = access.requireCanLogExpense(tripId, user);
        Expense expense = expenseRepository.findById(expenseId)
                .orElseThrow(() -> ApiException.notFound("Expense not found"));
        if (!expense.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Expense does not belong to this trip");
        }
        boolean isOwnerOfExpense = expense.getPaidByMember() != null
                && expense.getPaidByMember().getUser() != null
                && expense.getPaidByMember().getUser().getId().equals(user.getId());
        if (!isOwnerOfExpense && !access.canManageAnyExpense(actor)) {
            throw ApiException.forbidden("You can only edit your own expenses");
        }
        if (req.title() != null) expense.setTitle(req.title().trim());
        if (req.amount() != null) {
            if (req.amount() <= 0) throw ApiException.badRequest("Amount must be greater than 0");
            expense.setAmount(req.amount());
        }
        if (req.currency() != null) expense.setCurrency(req.currency());
        if (req.category() != null) expense.setCategory(req.category());
        if (req.spentAt() != null) expense.setSpentAt(req.spentAt());
        if (req.paidByMemberId() != null && access.canManageAnyExpense(actor)) {
            TripMember payer = tripMemberRepository.findById(req.paidByMemberId())
                    .orElseThrow(() -> ApiException.notFound("Payer member not found"));
            if (!payer.getTrip().getId().equals(tripId)) {
                throw ApiException.badRequest("Payer is not on this trip");
            }
            expense.setPaidByMember(payer);
        }
        expenseRepository.save(expense);
        notifyTrip(tripId);
        return toExpense(expense, access.requireTrip(tripId));
    }

    @Transactional
    public void deleteExpense(String tripId, String expenseId, User user) {
        TripMember actor = access.requireCanLogExpense(tripId, user);
        Expense expense = expenseRepository.findById(expenseId)
                .orElseThrow(() -> ApiException.notFound("Expense not found"));
        if (!expense.getTrip().getId().equals(tripId)) {
            throw ApiException.badRequest("Expense does not belong to this trip");
        }
        boolean isOwnerOfExpense = expense.getPaidByMember() != null
                && expense.getPaidByMember().getUser() != null
                && expense.getPaidByMember().getUser().getId().equals(user.getId());
        if (!isOwnerOfExpense && !access.canManageAnyExpense(actor)) {
            throw ApiException.forbidden("You can only delete your own expenses");
        }
        expenseRepository.delete(expense);
        notifyTrip(tripId);
    }

    public SettlementResponse getSettlement(String tripId, User user) {
        access.requireMembership(tripId, user);
        Trip trip = access.requireTrip(tripId);
        List<TripMember> members = tripMemberRepository.findByTripId(tripId);
        List<Expense> expenses = expenseRepository.findByTripIdOrderBySpentAtDesc(tripId);

        double total = expenses.stream().mapToDouble(Expense::getAmount).sum();
        double advancesTotal = expenses.stream()
                .filter(e -> isAdvance(e, trip))
                .mapToDouble(Expense::getAmount)
                .sum();
        double otherTotal = round2(total - advancesTotal);
        int memberCount = Math.max(members.size(), 1);

        Map<String, Double> paidByMember = new HashMap<>();
        Map<String, Double> advanceByMember = new HashMap<>();
        for (Expense e : expenses) {
            if (e.getPaidByMember() == null) continue;
            String mid = e.getPaidByMember().getId();
            paidByMember.merge(mid, e.getAmount(), Double::sum);
            if (isAdvance(e, trip)) {
                advanceByMember.merge(mid, e.getAmount(), Double::sum);
            }
        }

        // Advances alone are deposits. Don't create debts until real trip expenses exist.
        boolean settleNow = otherTotal > 0.009;
        double share = settleNow ? total / memberCount : 0.0;

        List<MemberBalance> balances = members.stream()
                .map(m -> {
                    double paid = paidByMember.getOrDefault(m.getId(), 0.0);
                    double advance = advanceByMember.getOrDefault(m.getId(), 0.0);
                    double net = settleNow ? round2(paid - share) : 0.0;
                    return new MemberBalance(
                            m.getId(),
                            m.getUser() != null ? m.getUser().getId() : null,
                            m.displayName(),
                            m.displayEmail(),
                            m.getRole().name(),
                            m.isRegistered(),
                            round2(advance),
                            round2(paid),
                            round2(share),
                            net
                    );
                })
                .sorted(Comparator.comparing(MemberBalance::name, String.CASE_INSENSITIVE_ORDER))
                .toList();

        return new SettlementResponse(
                trip.getBaseCurrency(),
                round2(total),
                round2(advancesTotal),
                round2(otherTotal),
                round2(share),
                memberCount,
                balances,
                settleNow ? suggestTransfers(balances) : List.of()
        );
    }

    private List<SuggestedTransfer> suggestTransfers(List<MemberBalance> balances) {
        PriorityQueue<MemberBalance> debtors = new PriorityQueue<>(Comparator.comparingDouble(MemberBalance::net));
        PriorityQueue<MemberBalance> creditors = new PriorityQueue<>((a, b) -> Double.compare(b.net(), a.net()));
        for (MemberBalance b : balances) {
            if (b.net() < -0.009) debtors.add(b);
            else if (b.net() > 0.009) creditors.add(b);
        }

        List<SuggestedTransfer> transfers = new ArrayList<>();
        while (!debtors.isEmpty() && !creditors.isEmpty()) {
            MemberBalance debtor = debtors.poll();
            MemberBalance creditor = creditors.poll();
            double amount = round2(Math.min(-debtor.net(), creditor.net()));
            if (amount <= 0) continue;
            transfers.add(new SuggestedTransfer(
                    debtor.memberId(), debtor.name(),
                    creditor.memberId(), creditor.name(),
                    amount
            ));
            double newDebtorNet = round2(debtor.net() + amount);
            double newCreditorNet = round2(creditor.net() - amount);
            if (newDebtorNet < -0.009) {
                debtors.add(new MemberBalance(
                        debtor.memberId(), debtor.userId(), debtor.name(), debtor.email(), debtor.role(),
                        debtor.registered(), debtor.advanceAmount(), debtor.paid(), debtor.share(), newDebtorNet));
            }
            if (newCreditorNet > 0.009) {
                creditors.add(new MemberBalance(
                        creditor.memberId(), creditor.userId(), creditor.name(), creditor.email(), creditor.role(),
                        creditor.registered(), creditor.advanceAmount(), creditor.paid(), creditor.share(), newCreditorNet));
            }
        }
        return transfers;
    }

    private boolean isAdvance(Expense e, Trip trip) {
        if ("advance".equalsIgnoreCase(e.getCategory())) return true;
        if (trip.getStartDate() != null && e.getSpentAt() != null) {
            return e.getSpentAt().toLocalDate().isBefore(trip.getStartDate());
        }
        return false;
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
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

    private String blankToNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }

    private void applyCreate(Trip trip, CreateTripRequest req) {
        trip.setTitle(req.title() != null && !req.title().isBlank() ? req.title() : "Untitled Trip");
        if (req.destinations() != null && !req.destinations().isEmpty()) {
            trip.setDestination(joinDestinations(req.destinations()));
        } else {
            trip.setDestination(req.destination() != null && !req.destination().isBlank() ? req.destination() : "Somewhere");
        }
        trip.setDescription(req.description());
        trip.setCoverUrl(req.coverUrl());
        trip.setStartDate(req.startDate());
        trip.setEndDate(req.endDate());
        trip.setBaseCurrency(req.baseCurrency() != null && !req.baseCurrency().isBlank()
                ? req.baseCurrency().trim().toUpperCase()
                : adminService.getDefaultCurrency());
        trip.setBudgetLimit(req.budgetLimit());
        trip.setCenterLat(req.centerLat());
        trip.setCenterLng(req.centerLng());
        trip.setStatus(TripStatus.ACTIVE);
    }

    private String joinDestinations(List<String> destinations) {
        String joined = destinations.stream()
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .collect(Collectors.joining(" · "));
        return joined.isBlank() ? "Somewhere" : joined;
    }

    private TripSummary toSummary(Trip trip, String role) {
        TripStatus status = trip.getStatus() != null ? trip.getStatus() : TripStatus.ACTIVE;
        return new TripSummary(
                trip.getId(), trip.getTitle(), trip.getDestination(), trip.getDescription(),
                trip.getCoverUrl(), trip.getStartDate(), trip.getEndDate(), trip.getBaseCurrency(),
                trip.getBudgetLimit(), trip.getCenterLat(), trip.getCenterLng(), trip.getUpdatedAt(), role,
                status.name(),
                access.isLocked(trip)
        );
    }

    private TripDetail toDetail(Trip trip, String role) {
        List<MemberResponse> members = tripMemberRepository.findByTripId(trip.getId()).stream()
                .map(m -> new MemberResponse(
                        m.getId(),
                        m.getUser() != null ? m.getUser().getId() : null,
                        m.displayName(),
                        m.displayEmail(),
                        m.getRole().name(),
                        m.isRegistered()
                ))
                .toList();
        List<DayResponse> days = dayRepository.findByTripIdWithActivities(trip.getId()).stream()
                .sorted(Comparator.comparingInt(Day::getPosition))
                .map(this::toDay)
                .toList();
        List<ExpenseResponse> expenses = expenseRepository.findByTripIdOrderBySpentAtDesc(trip.getId()).stream()
                .map(e -> toExpense(e, trip))
                .toList();
        List<PackingResponse> packing = packingItemRepository.findByTripIdOrderByCategoryAscNameAsc(trip.getId()).stream()
                .map(this::toPacking)
                .toList();
        List<NoteResponse> notes = noteRepository.findByTripIdOrderByUpdatedAtDesc(trip.getId()).stream()
                .map(this::toNote)
                .toList();
        TripStatus status = trip.getStatus() != null ? trip.getStatus() : TripStatus.ACTIVE;
        return new TripDetail(
                trip.getId(), trip.getTitle(), trip.getDestination(), trip.getDescription(),
                trip.getCoverUrl(), trip.getStartDate(), trip.getEndDate(), trip.getBaseCurrency(),
                trip.getBudgetLimit(), trip.getCenterLat(), trip.getCenterLng(),
                trip.getCreatedAt(), trip.getUpdatedAt(), role,
                status.name(),
                access.isLocked(trip),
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

    private ExpenseResponse toExpense(Expense e, Trip trip) {
        TripMember payer = e.getPaidByMember();
        return new ExpenseResponse(
                e.getId(), e.getTitle(), e.getAmount(), e.getCurrency(), e.getCategory(), e.getSpentAt(),
                isAdvance(e, trip),
                payer != null ? payer.getId() : null,
                payer != null ? payer.displayName() : null,
                payer != null && payer.isRegistered()
        );
    }

    private PackingResponse toPacking(PackingItem p) {
        return new PackingResponse(p.getId(), p.getName(), p.getCategory(), p.isPacked(), p.getQuantity());
    }

    private NoteResponse toNote(Note n) {
        return new NoteResponse(n.getId(), n.getTitle(), n.getContent(), n.getUpdatedAt());
    }
}
