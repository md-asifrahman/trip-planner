package com.tripplanner.service;

import com.tripplanner.dto.AdminDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.AppSetting;
import com.tripplanner.model.MemberRole;
import com.tripplanner.model.TripMember;
import com.tripplanner.model.User;
import com.tripplanner.repository.AppSettingRepository;
import com.tripplanner.repository.ExpenseRepository;
import com.tripplanner.repository.TripMemberRepository;
import com.tripplanner.repository.TripRepository;
import com.tripplanner.repository.UserRepository;
import com.tripplanner.security.PasswordPolicy;
import com.tripplanner.security.SecurityAuditLogger;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class AdminService {

    public static final String DEFAULT_CURRENCY_KEY = "DEFAULT_CURRENCY";
    public static final String FALLBACK_CURRENCY = "USD";

    private final UserRepository userRepository;
    private final AppSettingRepository appSettingRepository;
    private final TripMemberRepository tripMemberRepository;
    private final TripRepository tripRepository;
    private final ExpenseRepository expenseRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicy passwordPolicy;
    private final SecurityAuditLogger audit;

    public AdminService(
            UserRepository userRepository,
            AppSettingRepository appSettingRepository,
            TripMemberRepository tripMemberRepository,
            TripRepository tripRepository,
            ExpenseRepository expenseRepository,
            PasswordEncoder passwordEncoder,
            PasswordPolicy passwordPolicy,
            SecurityAuditLogger audit
    ) {
        this.userRepository = userRepository;
        this.appSettingRepository = appSettingRepository;
        this.tripMemberRepository = tripMemberRepository;
        this.tripRepository = tripRepository;
        this.expenseRepository = expenseRepository;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicy = passwordPolicy;
        this.audit = audit;
    }

    public void requireSuperAdmin(User user) {
        if (user == null || !user.isSuperAdmin()) {
            throw ApiException.forbidden("Super admin access required");
        }
    }

    public AppSettingsResponse getSettings() {
        return new AppSettingsResponse(getDefaultCurrency());
    }

    public String getDefaultCurrency() {
        return appSettingRepository.findById(DEFAULT_CURRENCY_KEY)
                .map(AppSetting::getSettingValue)
                .filter(v -> v != null && !v.isBlank())
                .map(v -> v.trim().toUpperCase(Locale.ROOT))
                .orElse(FALLBACK_CURRENCY);
    }

    @Transactional
    public AppSettingsResponse updateSettings(User admin, UpdateAppSettingsRequest req) {
        requireSuperAdmin(admin);
        String currency = req.defaultCurrency() == null ? "" : req.defaultCurrency().trim().toUpperCase(Locale.ROOT);
        if (currency.isBlank() || currency.length() > 16) {
            throw ApiException.badRequest("Default currency is required");
        }
        AppSetting setting = appSettingRepository.findById(DEFAULT_CURRENCY_KEY)
                .orElseGet(() -> new AppSetting(DEFAULT_CURRENCY_KEY, currency));
        if (!currency.matches("[A-Z]{3,16}")) {
            throw ApiException.badRequest("Use a currency code such as USD");
        }
        setting.setSettingValue(currency);
        appSettingRepository.save(setting);
        audit.adminAction(admin.getId(), "settings.default-currency-changed", "n/a");
        return new AppSettingsResponse(currency);
    }

    public AdminUsersResponse listUsers(User admin) {
        requireSuperAdmin(admin);
        List<AdminUserResponse> users = userRepository.findAll().stream()
                .sorted(Comparator.comparing(User::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toAdminUser)
                .toList();
        return new AdminUsersResponse(users);
    }

    @Transactional
    public AdminUserResponse createUser(User admin, AdminCreateUserRequest req) {
        requireSuperAdmin(admin);
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        String name = req.name().trim();
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw ApiException.conflict("Email is already registered");
        }
        passwordPolicy.validate(req.password(), email, name);
        User user = new User();
        user.setEmail(email);
        user.setName(name);
        user.setPassword(passwordEncoder.encode(req.password()));
        user.setAuthProvider("LOCAL");
        // Admin-created accounts are never privileged; promotion is not exposed over the API.
        user.setSuperAdmin(false);
        user.setFrozen(false);
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("Email is already registered");
        }
        audit.adminAction(admin.getId(), "user.created", user.getId());
        return toAdminUser(user);
    }

    @Transactional
    public AdminUserResponse setFrozen(User admin, String userId, boolean frozen) {
        requireSuperAdmin(admin);
        User target = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User not found"));
        if (target.isSuperAdmin()) {
            throw ApiException.badRequest("Cannot freeze a super admin");
        }
        if (target.getId().equals(admin.getId())) {
            throw ApiException.badRequest("Cannot freeze your own account");
        }
        target.setFrozen(frozen);
        userRepository.save(target);
        audit.adminAction(admin.getId(), frozen ? "user.frozen" : "user.unfrozen", target.getId());
        return toAdminUser(target);
    }

    @Transactional
    public void deleteUser(User admin, String userId) {
        requireSuperAdmin(admin);
        User target = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User not found"));
        if (target.getId().equals(admin.getId())) {
            throw ApiException.badRequest("Cannot delete your own account");
        }
        if (target.isSuperAdmin()) {
            throw ApiException.badRequest("Cannot delete a super admin");
        }

        List<TripMember> memberships = tripMemberRepository.findByUserId(userId);
        Set<String> ownedTripIds = new HashSet<>();
        for (TripMember membership : memberships) {
            if (membership.getRole() == MemberRole.OWNER && membership.getTrip() != null) {
                ownedTripIds.add(membership.getTrip().getId());
            }
        }

        for (String tripId : ownedTripIds) {
            tripRepository.deleteById(tripId);
        }

        // Refresh remaining memberships after owned trips were cascade-deleted
        List<TripMember> remaining = tripMemberRepository.findByUserId(userId);
        for (TripMember membership : remaining) {
            expenseRepository.deleteByPaidByMemberId(membership.getId());
            tripMemberRepository.delete(membership);
        }

        userRepository.delete(target);
        audit.adminAction(admin.getId(), "user.deleted", userId);
    }

    private AdminUserResponse toAdminUser(User user) {
        return new AdminUserResponse(
                user.getId(),
                user.getEmail(),
                user.getName(),
                user.getAuthProvider(),
                user.getCreatedAt(),
                user.isSuperAdmin(),
                user.isFrozen()
        );
    }
}
