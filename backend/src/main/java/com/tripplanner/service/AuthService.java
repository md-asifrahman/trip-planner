package com.tripplanner.service;

import com.tripplanner.dto.AuthDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.User;
import com.tripplanner.repository.UserRepository;
import com.tripplanner.security.GoogleTokenService;
import com.tripplanner.security.JwtService;
import com.tripplanner.security.PasswordPolicy;
import com.tripplanner.security.SecurityAuditLogger;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Authentication, profile and identity-provider linking.
 *
 * <h2>Google account-linking policy (deliberate, see security report)</h2>
 * <ol>
 *   <li><b>New Google user</b> — an account is created with no password, provider {@code GOOGLE}.</li>
 *   <li><b>A password account already exists for the same verified email</b> — sign-in is
 *       <b>refused</b>. Silent linking would let anyone who controls a Google account asserting
 *       that address take over the existing account, so linking must be initiated from an
 *       authenticated session instead.</li>
 *   <li><b>A Google-only account adds a password</b> — allowed from an authenticated session; the
 *       provider becomes {@code BOTH}.</li>
 *   <li><b>The user's Google email changes</b> — the account is matched on the immutable {@code sub}
 *       claim; the stored login email is not silently rewritten.</li>
 *   <li><b>Google access is revoked/disabled</b> — Google sign-in fails; password login still works
 *       when a password is set, otherwise a super admin must intervene.</li>
 *   <li><b>A different Google identity is presented for a linked account</b> — refused; the current
 *       identity must be unlinked first (which requires the password).</li>
 *   <li><b>Unlinking the only login method</b> — refused.</li>
 * </ol>
 */
@Service
public class AuthService {

    /** Hosts allowed to serve avatar images that were not uploaded by us. */
    private static final List<String> ALLOWED_AVATAR_HOSTS = List.of(
            "res.cloudinary.com",
            "lh3.googleusercontent.com"
    );

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final PasswordPolicy passwordPolicy;
    private final GoogleTokenService googleTokenService;
    private final CloudinaryService cloudinaryService;
    private final LoginAttemptService loginAttempts;
    private final AdminService adminService;
    private final SecurityAuditLogger audit;

    /** Dummy hash so missing-user logins take similar time to real ones. */
    private final String timingPadHash;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            PasswordPolicy passwordPolicy,
            GoogleTokenService googleTokenService,
            CloudinaryService cloudinaryService,
            LoginAttemptService loginAttempts,
            AdminService adminService,
            SecurityAuditLogger audit) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.passwordPolicy = passwordPolicy;
        this.googleTokenService = googleTokenService;
        this.cloudinaryService = cloudinaryService;
        this.loginAttempts = loginAttempts;
        this.adminService = adminService;
        this.audit = audit;
        this.timingPadHash = passwordEncoder.encode("timing-pad-not-a-real-password");
    }

    public AuthConfigResponse config() {
        boolean enabled = isGoogleSignInAvailable();
        return new AuthConfigResponse(
                enabled,
                enabled ? googleTokenService.getClientId() : null
        );
    }

    /** Client ID configured and the super-admin runtime switch is on. */
    private boolean isGoogleSignInAvailable() {
        return googleTokenService.isEnabled() && adminService.isGoogleLoginEnabled();
    }

    private void requireGoogleSignInAvailable() {
        if (!googleTokenService.isEnabled()) {
            throw ApiException.badRequest("Google sign-in is not configured on the server");
        }
        if (!adminService.isGoogleLoginEnabled()) {
            audit.googleLoginRejected("admin-disabled");
            throw ApiException.forbidden("Google sign-in is currently disabled by the administrator");
        }
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        String name = requireName(request.name());
        passwordPolicy.validate(request.password(), email, name);

        if (userRepository.existsByEmailIgnoreCase(email)) {
            audit.registrationRejected("duplicate-email");
            throw ApiException.conflict("Email already registered");
        }

        User user = new User();
        user.setEmail(email);
        user.setName(name);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setAuthProvider("LOCAL");
        // Privilege flags are never taken from the request body.
        user.setSuperAdmin(false);
        user.setFrozen(false);
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            // Concurrent signup with the same address; the unique index is the source of truth.
            audit.registrationRejected("duplicate-email-race");
            throw ApiException.conflict("Email already registered");
        }
        audit.registrationSucceeded(user.getId());
        return toAuth(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);

        if (user == null) {
            // Spend comparable time so response latency does not disclose account existence.
            passwordEncoder.matches(request.password(), timingPadHash);
            audit.loginFailed(email, "unknown-account");
            throw invalidCredentials();
        }

        assertNotLocked(user);

        if (user.getPassword() == null || user.getPassword().isBlank()) {
            passwordEncoder.matches(request.password(), timingPadHash);
            audit.loginFailed(email, "no-password-credential");
            throw invalidCredentials();
        }

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            loginAttempts.recordFailure(user.getId());
            audit.loginFailed(email, "bad-password");
            throw invalidCredentials();
        }

        loginAttempts.recordSuccess(user.getId());
        audit.loginSucceeded(user.getId(), "password");
        return toAuth(user);
    }

    @Transactional
    public AuthResponse loginWithGoogle(GoogleLoginRequest request) {
        requireGoogleSignInAvailable();
        GoogleTokenService.GoogleProfile profile = googleTokenService.verify(request.idToken());

        Optional<User> bySubject = userRepository.findByGoogleId(profile.googleId());
        if (bySubject.isPresent()) {
            User user = bySubject.get();
            // Account status is checked identically for password and Google sign-in.
            assertNotLocked(user);
            // Google profile fields are display-only; they never change email, roles or flags.
            applyGoogleProfileDefaults(user, profile);
            userRepository.save(user);
            loginAttempts.recordSuccess(user.getId());
            audit.googleLogin(user.getId(), "existing-link");
            return toAuth(user);
        }

        Optional<User> byEmail = userRepository.findByEmailIgnoreCase(profile.email());
        if (byEmail.isPresent()) {
            User existing = byEmail.get();
            if (existing.getGoogleId() != null) {
                // A different Google identity is claiming an already-linked account.
                audit.googleLoginRejected("subject-mismatch");
                throw new ApiException(
                        "This email is already linked to a different Google account.",
                        HttpStatus.CONFLICT);
            }
            audit.googleLoginRejected("password-account-requires-explicit-link");
            throw new ApiException(
                    "An account with this email already exists. Sign in with your password, "
                            + "then connect Google from your profile.",
                    HttpStatus.CONFLICT);
        }

        User user = new User();
        user.setEmail(profile.email());
        user.setName(displayNameFor(profile));
        user.setGoogleId(profile.googleId());
        user.setAvatarUrl(sanitizeExternalAvatar(profile.pictureUrl()));
        user.setAuthProvider("GOOGLE");
        user.setPassword(null);
        user.setSuperAdmin(false);
        user.setFrozen(false);
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            audit.googleLoginRejected("concurrent-account-creation");
            throw new ApiException("Could not complete Google sign-in. Please try again.",
                    HttpStatus.CONFLICT);
        }
        audit.googleLogin(user.getId(), "created");
        return toAuth(user);
    }

    public UserResponse me(User user) {
        return toUser(user);
    }

    /**
     * Re-reads the signed-in account inside the caller's transaction.
     *
     * <p>The {@code User} in the security context was loaded by the authentication filter before
     * this transaction began, so it is detached and may be stale. Saving it would {@code merge}
     * every one of its fields back over the row, which can silently undo a password reset, a
     * sign-out-everywhere or an admin freeze that committed in the meantime. Mutations must
     * therefore work on a fresh, managed copy.
     */
    private User reload(User principal) {
        return userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException("Session is no longer valid", HttpStatus.UNAUTHORIZED));
    }

    @Transactional
    public UserResponse updateProfile(User principal, UpdateProfileRequest request) {
        User user = reload(principal);
        requireNotFrozen(user, "You can view but cannot edit your profile.");
        user.setName(requireName(request.name()));

        if (request.avatarUrl() != null) {
            String avatar = request.avatarUrl().trim();
            if (avatar.isBlank()) {
                user.setAvatarUrl(null);
            } else if (avatar.startsWith("data:image/")) {
                user.setAvatarUrl(cloudinaryService.uploadAvatar(user.getId(), avatar));
            } else {
                String allowed = sanitizeExternalAvatar(avatar);
                if (allowed == null) {
                    throw ApiException.badRequest("Invalid profile photo");
                }
                user.setAvatarUrl(allowed);
            }
        }

        userRepository.saveAndFlush(user);
        return toUser(user);
    }

    /**
     * Changes or sets the account password.
     *
     * <p>All previously issued access tokens are revoked, and a replacement token is returned so
     * the caller's own session survives without weakening revocation.
     */
    @Transactional
    public AuthResponse changePassword(User principal, ChangePasswordRequest request) {
        User user = reload(principal);
        requireNotFrozen(user, "You cannot change your password.");

        boolean hasPassword = hasPassword(user);
        if (hasPassword) {
            String current = request.currentPassword();
            if (current == null || current.isBlank()) {
                throw ApiException.badRequest("Current password is required");
            }
            if (!passwordEncoder.matches(current, user.getPassword())) {
                audit.loginFailed(user.getEmail(), "password-change-reauth-failed");
                throw ApiException.badRequest("Current password is incorrect");
            }
            if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
                throw ApiException.badRequest("New password must be different from your current password");
            }
        } else if (user.getGoogleId() == null) {
            // Should be unreachable: an account always has a password or a linked provider.
            throw ApiException.badRequest("This account cannot set a password");
        }

        passwordPolicy.validate(request.newPassword(), user.getEmail(), user.getName());
        user.setPassword(passwordEncoder.encode(request.newPassword()));
        user.setAuthProvider(user.getGoogleId() != null ? "BOTH" : "LOCAL");
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.revokeExistingSessions();
        userRepository.saveAndFlush(user);

        audit.passwordChanged(user.getId());
        return toAuth(user);
    }

    /** Links a Google identity to the signed-in account, re-authenticating with the password. */
    @Transactional
    public UserResponse linkGoogle(User principal, LinkGoogleRequest request) {
        User user = reload(principal);
        requireNotFrozen(user, "You cannot change sign-in methods.");
        requireGoogleSignInAvailable();
        requireReauthentication(user, request.currentPassword());

        if (user.getGoogleId() != null) {
            throw ApiException.conflict("This account already has Google sign-in connected");
        }

        GoogleTokenService.GoogleProfile profile = googleTokenService.verify(request.idToken());
        Optional<User> owner = userRepository.findByGoogleId(profile.googleId());
        if (owner.isPresent() && !owner.get().getId().equals(user.getId())) {
            throw ApiException.conflict("That Google account is already connected to another user");
        }

        user.setGoogleId(profile.googleId());
        user.setAuthProvider(hasPassword(user) ? "BOTH" : "GOOGLE");
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("That Google account is already connected to another user");
        }
        audit.googleLinked(user.getId());
        return toUser(user);
    }

    /** Disconnects Google sign-in, refusing when it is the account's only login method. */
    @Transactional
    public UserResponse unlinkGoogle(User principal, UnlinkGoogleRequest request) {
        User user = reload(principal);
        requireNotFrozen(user, "You cannot change sign-in methods.");

        if (user.getGoogleId() == null) {
            throw ApiException.badRequest("Google sign-in is not connected to this account");
        }
        if (!hasPassword(user)) {
            throw ApiException.badRequest(
                    "Set a password before disconnecting Google, otherwise you could not sign in.");
        }
        requireReauthentication(user, request.currentPassword());

        user.setGoogleId(null);
        user.setAuthProvider("LOCAL");
        userRepository.saveAndFlush(user);
        audit.googleUnlinked(user.getId());
        return toUser(user);
    }

    /** Signs the account out everywhere by invalidating all issued access tokens. */
    @Transactional
    public void revokeAllSessions(User principal) {
        User user = reload(principal);
        user.revokeExistingSessions();
        userRepository.saveAndFlush(user);
        audit.sessionsRevoked(user.getId(), "user-logout-all");
    }

    private void requireReauthentication(User user, String currentPassword) {
        if (!hasPassword(user)) {
            return;
        }
        if (currentPassword == null || currentPassword.isBlank()
                || !passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
    }

    private void requireNotFrozen(User user, String detail) {
        if (user.isFrozen()) {
            throw ApiException.forbidden("Your account is frozen. " + detail);
        }
    }

    private boolean hasPassword(User user) {
        return user.getPassword() != null && !user.getPassword().isBlank();
    }

    /** Fills in display fields only when we have nothing, so user edits are never overwritten. */
    private void applyGoogleProfileDefaults(User user, GoogleTokenService.GoogleProfile profile) {
        if (user.getName() == null || user.getName().isBlank()) {
            user.setName(displayNameFor(profile));
        }
        if (user.getAvatarUrl() == null || user.getAvatarUrl().isBlank()) {
            user.setAvatarUrl(sanitizeExternalAvatar(profile.pictureUrl()));
        }
    }

    private String displayNameFor(GoogleTokenService.GoogleProfile profile) {
        String name = profile.name();
        if (name != null && !name.isBlank()) {
            return truncate(name.trim(), 80);
        }
        String email = profile.email();
        int at = email.indexOf('@');
        return truncate(at > 0 ? email.substring(0, at) : email, 80);
    }

    /** Only https URLs on known image hosts are stored; anything else is dropped. */
    private String sanitizeExternalAvatar(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        try {
            URI uri = URI.create(url.trim());
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
                return null;
            }
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            boolean allowed = ALLOWED_AVATAR_HOSTS.stream()
                    .anyMatch(h -> host.equals(h) || host.endsWith("." + h));
            return allowed ? uri.toString() : null;
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private ApiException invalidCredentials() {
        // Identical message and status for unknown account, wrong password and provider mismatch.
        return ApiException.badRequest("Invalid email or password");
    }

    private void assertNotLocked(User user) {
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(Instant.now())) {
            long minutes = Math.max(1, ChronoUnit.MINUTES.between(Instant.now(), user.getLockedUntil()));
            throw new ApiException(
                    "Account temporarily locked after too many failed attempts. Try again in about "
                            + minutes + " minute(s).",
                    HttpStatus.TOO_MANY_REQUESTS
            );
        }
    }

    private String normalizeEmail(String email) {
        if (email == null) {
            throw ApiException.badRequest("Email is required");
        }
        // Unicode/whitespace canonicalisation before the uniqueness check.
        String normalized = java.text.Normalizer
                .normalize(email, java.text.Normalizer.Form.NFKC)
                .strip()
                .toLowerCase(Locale.ROOT);
        if (normalized.isEmpty() || normalized.length() > 254 || !normalized.contains("@")) {
            throw ApiException.badRequest("Enter a valid email address");
        }
        return normalized;
    }

    private String requireName(String name) {
        String value = name == null ? "" : java.text.Normalizer
                .normalize(name, java.text.Normalizer.Form.NFKC)
                .replaceAll("[\\p{Cntrl}\\p{Cf}]", "")
                .strip();
        if (value.length() < 2) {
            throw ApiException.badRequest("Name must be at least 2 characters");
        }
        return truncate(value, 80);
    }

    private static String truncate(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }

    private AuthResponse toAuth(User user) {
        String token = jwtService.generateAccessToken(user.getId(), user.sessionEpochMs());
        return new AuthResponse(token, toUser(user));
    }

    private UserResponse toUser(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getName(),
                user.getAvatarUrl(),
                user.getAuthProvider(),
                user.getCreatedAt(),
                user.isSuperAdmin(),
                user.isFrozen(),
                hasPassword(user),
                user.getGoogleId() != null
        );
    }
}
