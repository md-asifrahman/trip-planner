package com.tripplanner.service;

import com.tripplanner.dto.TripDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.*;
import com.tripplanner.repository.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import java.time.Clock;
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
    private final Clock clock;

    /**
     * Largest amount accepted for one expense or advance. Far above any real trip cost, and low
     * enough that sums over thousands of expenses stay exact to the cent in a double.
     */
    public static final double MAX_AMOUNT = 1_000_000_000d;
    static final int MAX_NOTE_CONTENT = 10_000;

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
            AdminService adminService,
            Clock clock) {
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
        this.clock = clock;
    }

    /** "Now" as a wall-clock time in the application's zone (see {@code app.time-zone}). */
    private LocalDateTime now() {
        return LocalDateTime.now(clock);
    }

    /** Rejects amounts that are missing, not finite, zero or less, or above {@link #MAX_AMOUNT}. */
    static void requireValidAmount(Double amount) {
        if (amount == null || amount.isNaN() || amount <= 0) {
            throw ApiException.badRequest("Amount must be greater than 0");
        }
        if (amount.isInfinite() || amount > MAX_AMOUNT) {
            throw ApiException.badRequest("Amount is too large");
        }
    }

    /**
     * Cover images are rendered on public pages, so only an https URL or a path on this site is
     * stored. Quotes, parentheses, backslashes and whitespace are refused because the value is
     * placed in CSS {@code url(...)} by the web client.
     */
    static String validateCoverUrl(String coverUrl) {
        if (coverUrl == null) return null;
        String value = coverUrl.trim();
        if (value.isEmpty()) return null;
        boolean allowedShape = value.startsWith("https://")
                || (value.startsWith("/") && !value.startsWith("//"));
        if (!allowedShape || value.length() > 2048 || !value.matches("[^\\s\"'()\\\\<>]+")) {
            throw ApiException.badRequest("Cover image must be an https:// URL");
        }
        return value;
    }

    private static String normalizeCurrency(String currency) {
        return currency.trim().toUpperCase(Locale.ROOT);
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
    /** Same wording as a database conflict (GlobalExceptionHandler), so the two are indistinguishable. */
    private static final String CLIENT_ID_CONFLICT = "That change conflicts with existing data";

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
        // Same currency rules as a trip created online (TRP-04).
        trip.setBaseCurrency(hasText(req.baseCurrency())
                ? normalizeCurrency(req.baseCurrency())
                : adminService.getDefaultCurrency());
        trip.setBudgetLimit(req.budgetLimit() != null && req.budgetLimit() > 0 ? req.budgetLimit() : null);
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
            requireValidAmount(incoming.amount());
            Expense expense = new Expense();
            expense.setTrip(trip);
            expense.setClientId(emptyToNull(incoming.clientId()));
            expense.setTitle(incoming.title().trim());
            expense.setAmount(incoming.amount());
            expense.setCurrency(hasText(incoming.currency()) ? normalizeCurrency(incoming.currency()) : trip.getBaseCurrency());
            expense.setCategory(hasText(incoming.category()) ? incoming.category() : "other");
            expense.setSpentAt(incoming.spentAt() != null ? incoming.spentAt() : now());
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
     * <p>Client ids are unique across the whole database, not per trip, so a match can belong to a
     * trip the caller has no access to. Only a match on the same trip is the caller's own earlier
     * attempt; any other match is refused with the generic conflict error, so the response never
     * reveals what the other row holds (MEM-15, SYNC-09). A new row cannot reuse the id either,
     * because of the unique index.
     */
    private static <T> T findExistingByClientId(
            String clientId, String tripId, Function<String, Optional<T>> lookup, Function<T, String> tripIdOf) {
        if (!hasText(clientId)) return null;
        T found = lookup.apply(clientId.trim()).orElse(null);
        if (found != null && !tripId.equals(tripIdOf.apply(found))) {
            throw ApiException.conflict(CLIENT_ID_CONFLICT);
        }
        return found;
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
        // A field that is absent (null) is left unchanged, because clients send only the fields
        // their edit form shows. Clearing therefore needs an explicit value: an empty description
        // or cover clears it, an empty destination resets it to "Somewhere" (TRP-03), and a budget
        // limit of 0 or less removes the limit.
        if (req.title() != null && !req.title().isBlank()) trip.setTitle(req.title().trim());
        if (req.destinations() != null && !req.destinations().isEmpty()) {
            trip.setDestination(joinDestinations(req.destinations()));
        } else if (req.destination() != null) {
            trip.setDestination(req.destination().isBlank() ? "Somewhere" : req.destination().trim());
        }
        if (req.description() != null) trip.setDescription(req.description().isBlank() ? null : req.description());
        if (req.coverUrl() != null) trip.setCoverUrl(validateCoverUrl(req.coverUrl()));
        // Always apply dates from the edit form (null clears)
        trip.setStartDate(req.startDate());
        trip.setEndDate(req.endDate());
        if (req.baseCurrency() != null && !req.baseCurrency().isBlank()) {
            trip.setBaseCurrency(normalizeCurrency(req.baseCurrency()));
        }
        if (req.budgetLimit() != null) trip.setBudgetLimit(req.budgetLimit() > 0 ? req.budgetLimit() : null);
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
        afterCommit(() -> messaging.convertAndSend("/topic/trips/" + tripId, Map.of("type", "DELETED")));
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
        requireValidAmount(amount);
        Expense expense = new Expense();
        expense.setTrip(trip);
        expense.setTitle("Advance from " + member.displayName());
        expense.setAmount(amount);
        expense.setCurrency(trip.getBaseCurrency() != null ? trip.getBaseCurrency() : "USD");
        expense.setCategory("advance");
        expense.setSpentAt(now());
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
        Day existing = findExistingByClientId(
                req.clientId(), tripId, dayRepository::findByClientId, d -> d.getTrip().getId());
        if (existing != null) return toDay(existing);

        int next = nextPosition(dayRepository.findByTripIdOrderByPositionAsc(tripId), Day::getPosition);
        Day day = new Day();
        day.setTrip(trip);
        day.setClientId(emptyToNull(req.clientId()));
        day.setDate(req.date());
        day.setTitle(hasText(req.title()) ? req.title().trim() : "Day " + (next + 1));
        day.setPosition(next);
        dayRepository.save(day);
        notifyTrip(tripId);
        return toDay(day);
    }

    @Transactional
    public DayResponse updateDay(String tripId, String dayId, User user, UpdateDayRequest req) {
        access.requireEdit(tripId, user);
        Day day = getDayForTrip(tripId, dayId);
        // Absent fields are unchanged. clearDate removes the date; an empty title resets it to
        // "Day N"; a position moves the day there and renumbers the rest without gaps.
        if (Boolean.TRUE.equals(req.clearDate())) {
            day.setDate(null);
        } else if (req.date() != null) {
            day.setDate(req.date());
        }
        if (req.position() != null) {
            List<Day> ordered = new ArrayList<>(dayRepository.findByTripIdOrderByPositionAsc(tripId));
            ordered.removeIf(d -> d.getId().equals(day.getId()));
            ordered.add(Math.max(0, Math.min(req.position(), ordered.size())), day);
            renumber(ordered, Day::setPosition, dayRepository::save);
        }
        if (req.title() != null) {
            day.setTitle(req.title().isBlank() ? "Day " + (day.getPosition() + 1) : req.title().trim());
        }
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
        requireOrderedIds(req);
        List<Day> days = dayRepository.findByTripIdOrderByPositionAsc(tripId);
        renumber(applyOrder(days, req.orderedIds(), Day::getId), Day::setPosition, dayRepository::save);
        notifyTrip(tripId);
    }

    @Transactional
    public ActivityResponse addActivity(String tripId, String dayId, User user, CreateActivityRequest req) {
        access.requireEdit(tripId, user);
        Day day = getDayForTrip(tripId, dayId);

        Activity existing = findExistingByClientId(
                req.clientId(), tripId, activityRepository::findByClientId, a -> a.getDay().getTrip().getId());
        if (existing != null) return toActivity(existing);

        if (!hasText(req.title())) {
            throw ApiException.badRequest("Title is required");
        }

        Activity activity = new Activity();
        activity.setDay(day);
        activity.setClientId(emptyToNull(req.clientId()));
        activity.setTitle(req.title().trim());
        activity.setCategory(req.category() != null ? req.category() : "activity");
        activity.setTime(req.time());
        activity.setNotes(req.notes());
        activity.setAddress(req.address());
        activity.setLat(req.lat());
        activity.setLng(req.lng());
        activity.setCost(req.cost());
        activity.setPosition(nextPosition(day.getActivities(), Activity::getPosition));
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
        String sourceDayId = activity.getDay().getId();
        if (req.dayId() != null && !req.dayId().equals(sourceDayId)) {
            // Moved to another day: it goes last there (ITN-10), and the day it left is renumbered.
            Day newDay = getDayForTrip(tripId, req.dayId());
            activity.setDay(newDay);
            activity.setPosition(nextPosition(newDay.getActivities(), Activity::getPosition));
            activityRepository.save(activity);
            reindexActivities(sourceDayId);
        } else if (req.position() != null) {
            List<Activity> ordered = new ArrayList<>(activityRepository.findByDayIdOrderByPositionAsc(sourceDayId));
            ordered.removeIf(a -> a.getId().equals(activity.getId()));
            ordered.add(Math.max(0, Math.min(req.position(), ordered.size())), activity);
            renumber(ordered, Activity::setPosition, activityRepository::save);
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
        requireOrderedIds(req);
        List<Activity> activities = activityRepository.findByDayIdOrderByPositionAsc(dayId);
        renumber(applyOrder(activities, req.orderedIds(), Activity::getId),
                Activity::setPosition, activityRepository::save);
        notifyTrip(tripId);
    }

    @Transactional
    public ExpenseResponse addExpense(String tripId, User user, CreateExpenseRequest req) {
        TripMember actor = access.requireCanLogExpense(tripId, user);
        Trip trip = access.requireTrip(tripId);
        if (req.title() == null || req.title().isBlank()) {
            throw ApiException.badRequest("Title is required");
        }
        requireValidAmount(req.amount());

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

        Expense duplicate = findExistingByClientId(
                req.clientId(), tripId, expenseRepository::findByClientId, e -> e.getTrip().getId());
        if (duplicate != null) return toExpense(duplicate, trip);

        Expense expense = new Expense();
        expense.setTrip(trip);
        expense.setClientId(emptyToNull(req.clientId()));
        expense.setTitle(req.title().trim());
        expense.setAmount(req.amount());
        expense.setCurrency(hasText(req.currency()) ? normalizeCurrency(req.currency()) : trip.getBaseCurrency());
        expense.setCategory(req.category() != null ? req.category() : "other");
        expense.setSpentAt(req.spentAt() != null ? req.spentAt() : now());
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
        if (req.title() != null) {
            if (req.title().isBlank()) throw ApiException.badRequest("Title is required");
            expense.setTitle(req.title().trim());
        }
        if (req.amount() != null) {
            requireValidAmount(req.amount());
            expense.setAmount(req.amount());
        }
        if (hasText(req.currency())) expense.setCurrency(normalizeCurrency(req.currency()));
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

    /**
     * Settles the trip in whole cents, so the balances always sum to exactly zero and the
     * suggested transfers discharge every one of them (BUD-13, BUD-14).
     *
     * <p>The total is divided into per-member shares that differ by at most one cent: when it does
     * not divide evenly, the leftover cents go to the first members in name order. Computing each
     * net as {@code round(paid - total / n)} instead lets rounding leave a cent that nobody pays.
     */
    public SettlementResponse getSettlement(String tripId, User user) {
        access.requireMembership(tripId, user);
        Trip trip = access.requireTrip(tripId);
        List<TripMember> members = new ArrayList<>(tripMemberRepository.findByTripId(tripId));
        members.sort(Comparator.comparing(TripMember::displayName, String.CASE_INSENSITIVE_ORDER)
                .thenComparing(TripMember::getId));
        List<Expense> expenses = expenseRepository.findByTripIdOrderBySpentAtDesc(tripId);

        long totalCents = 0;
        long advancesCents = 0;
        Map<String, Long> paidByMember = new HashMap<>();
        Map<String, Long> advanceByMember = new HashMap<>();
        for (Expense e : expenses) {
            long cents = toCents(e.getAmount());
            boolean advance = isAdvance(e, trip);
            totalCents += cents;
            if (advance) advancesCents += cents;
            if (e.getPaidByMember() == null) continue;
            String mid = e.getPaidByMember().getId();
            paidByMember.merge(mid, cents, Long::sum);
            if (advance) advanceByMember.merge(mid, cents, Long::sum);
        }
        long otherCents = totalCents - advancesCents;
        int memberCount = Math.max(members.size(), 1);

        // Advances alone are deposits. Don't create debts until real trip expenses exist.
        boolean settleNow = otherCents > 0;
        long baseShare = settleNow ? Math.floorDiv(totalCents, memberCount) : 0;
        long leftover = settleNow ? totalCents - baseShare * memberCount : 0;

        List<MemberBalance> balances = new ArrayList<>(members.size());
        for (int i = 0; i < members.size(); i++) {
            TripMember m = members.get(i);
            long paid = paidByMember.getOrDefault(m.getId(), 0L);
            long advance = advanceByMember.getOrDefault(m.getId(), 0L);
            long share = settleNow ? baseShare + (i < leftover ? 1 : 0) : 0;
            long net = settleNow ? paid - share : 0;
            balances.add(new MemberBalance(
                    m.getId(),
                    m.getUser() != null ? m.getUser().getId() : null,
                    m.displayName(),
                    m.displayEmail(),
                    m.getRole().name(),
                    m.isRegistered(),
                    fromCents(advance),
                    fromCents(paid),
                    fromCents(share),
                    fromCents(net)
            ));
        }

        return new SettlementResponse(
                trip.getBaseCurrency(),
                fromCents(totalCents),
                fromCents(advancesCents),
                fromCents(otherCents),
                settleNow ? round2((double) totalCents / memberCount / 100.0) : 0.0,
                memberCount,
                balances,
                settleNow ? suggestTransfers(balances) : List.of()
        );
    }

    /** Matches the largest debtor with the largest creditor until every balance is settled. */
    private List<SuggestedTransfer> suggestTransfers(List<MemberBalance> balances) {
        record Open(MemberBalance member, long cents) {}
        PriorityQueue<Open> debtors = new PriorityQueue<>(Comparator.comparingLong(Open::cents));
        PriorityQueue<Open> creditors = new PriorityQueue<>((a, b) -> Long.compare(b.cents(), a.cents()));
        for (MemberBalance b : balances) {
            long cents = toCents(b.net());
            if (cents < 0) debtors.add(new Open(b, cents));
            else if (cents > 0) creditors.add(new Open(b, cents));
        }

        List<SuggestedTransfer> transfers = new ArrayList<>();
        while (!debtors.isEmpty() && !creditors.isEmpty()) {
            Open debtor = debtors.poll();
            Open creditor = creditors.poll();
            long amount = Math.min(-debtor.cents(), creditor.cents());
            transfers.add(new SuggestedTransfer(
                    debtor.member().memberId(), debtor.member().name(),
                    creditor.member().memberId(), creditor.member().name(),
                    fromCents(amount)
            ));
            if (debtor.cents() + amount < 0) debtors.add(new Open(debtor.member(), debtor.cents() + amount));
            if (creditor.cents() - amount > 0) creditors.add(new Open(creditor.member(), creditor.cents() - amount));
        }
        return transfers;
    }

    private static long toCents(double amount) {
        return Math.round(amount * 100.0);
    }

    private static double fromCents(long cents) {
        return cents / 100.0;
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
        if (!hasText(req.name())) {
            throw ApiException.badRequest("Name is required");
        }
        PackingItem item = new PackingItem();
        item.setTrip(trip);
        item.setName(req.name().trim());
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
        if (req.name() != null) {
            if (req.name().isBlank()) throw ApiException.badRequest("Name is required");
            item.setName(req.name().trim());
        }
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
        if (!hasText(req.title())) {
            throw ApiException.badRequest("Title is required");
        }
        requireNoteContentLength(req.content());
        Note note = new Note();
        note.setTrip(trip);
        note.setTitle(req.title().trim());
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
        if (req.title() != null) {
            if (req.title().isBlank()) throw ApiException.badRequest("Title is required");
            note.setTitle(req.title().trim());
        }
        requireNoteContentLength(req.content());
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

    /**
     * Tells open clients to refetch. Sent only once the transaction has committed: a client that
     * refetched on a message sent earlier could read the old state and would get no second signal.
     */
    private void notifyTrip(String tripId) {
        afterCommit(() -> messaging.convertAndSend(
                "/topic/trips/" + tripId, Map.of("type", "REFRESH", "tripId", tripId)));
    }

    private static void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private static void requireNoteContentLength(String content) {
        if (content != null && content.length() > MAX_NOTE_CONTENT) {
            throw ApiException.badRequest("Note content is limited to 10,000 characters");
        }
    }

    private static void requireOrderedIds(ReorderRequest req) {
        if (req == null || req.orderedIds() == null) {
            throw ApiException.badRequest("orderedIds is required");
        }
    }

    /** One past the highest position in use, so a new row goes last even if positions have gaps. */
    private static <T> int nextPosition(Collection<T> rows, java.util.function.ToIntFunction<T> position) {
        return rows.stream().mapToInt(position).max().orElse(-1) + 1;
    }

    /**
     * The rows whose ids are listed, in that order, followed by any unlisted rows in their current
     * order. Unknown and repeated ids are ignored, so a partial or stale list can never leave two
     * rows sharing a position.
     */
    private static <T> List<T> applyOrder(List<T> current, List<String> orderedIds, Function<T, String> id) {
        Map<String, T> byId = new LinkedHashMap<>();
        for (T row : current) byId.put(id.apply(row), row);
        List<T> result = new ArrayList<>(current.size());
        for (String wanted : orderedIds) {
            T row = wanted == null ? null : byId.remove(wanted);
            if (row != null) result.add(row);
        }
        result.addAll(byId.values());
        return result;
    }

    /** Assigns positions 0..n-1 in list order. */
    private static <T> void renumber(List<T> ordered, java.util.function.ObjIntConsumer<T> setPosition,
                                     java.util.function.Consumer<T> save) {
        for (int i = 0; i < ordered.size(); i++) {
            setPosition.accept(ordered.get(i), i);
            save.accept(ordered.get(i));
        }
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
        trip.setCoverUrl(validateCoverUrl(req.coverUrl()));
        trip.setStartDate(req.startDate());
        trip.setEndDate(req.endDate());
        trip.setBaseCurrency(req.baseCurrency() != null && !req.baseCurrency().isBlank()
                ? normalizeCurrency(req.baseCurrency())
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
