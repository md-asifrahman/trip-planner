package com.tripplanner.service;

import com.tripplanner.dto.AuthDtos.ForgotPasswordRequest;
import com.tripplanner.dto.AuthDtos.ResetPasswordRequest;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.PasswordResetToken;
import com.tripplanner.model.User;
import com.tripplanner.repository.PasswordResetTokenRepository;
import com.tripplanner.repository.UserRepository;
import com.tripplanner.security.PasswordPolicy;
import com.tripplanner.security.SecurityAuditLogger;
import com.tripplanner.service.mail.PasswordResetMailer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

/**
 * Self-service password reset.
 *
 * <h2>Design</h2>
 * <ol>
 *   <li><b>No account enumeration.</b> {@link #requestReset} returns the same result for a
 *       registered address, an unregistered one, and a Google-only account. Delivery failures are
 *       swallowed by the mailer for the same reason.</li>
 *   <li><b>The raw token is never stored.</b> Only its SHA-256 hash reaches the database, so read
 *       access to {@code password_reset_tokens} does not yield a working link.</li>
 *   <li><b>One live link per account.</b> Issuing a token invalidates any outstanding one, and
 *       redeeming a token invalidates the rest.</li>
 *   <li><b>Redemption is a full credential rotation.</b> The password is replaced, lockout
 *       counters are cleared, and every previously issued access token is revoked — so a reset
 *       also evicts an attacker who already holds a session.</li>
 *   <li><b>Google-only accounts are never converted.</b> They receive a notice instead of a link,
 *       matching the linking policy documented on {@link AuthService}.</li>
 * </ol>
 */
@Service
public class PasswordResetService {

    private static final int TOKEN_BYTES = 32;
    /** Guard against a single mailbox being flooded from many source addresses. */
    private static final Duration THROTTLE_WINDOW = Duration.ofMinutes(15);

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicy passwordPolicy;
    private final PasswordResetMailer mailer;
    private final SecurityAuditLogger audit;
    private final SecureRandom random = new SecureRandom();

    private final Duration tokenTtl;
    private final int maxRequestsPerWindow;
    private final String appBaseUrl;

    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetTokenRepository tokenRepository,
            PasswordEncoder passwordEncoder,
            PasswordPolicy passwordPolicy,
            PasswordResetMailer mailer,
            SecurityAuditLogger audit,
            @Value("${app.password-reset.token-ttl-minutes:30}") long tokenTtlMinutes,
            @Value("${app.password-reset.max-requests-per-window:3}") int maxRequestsPerWindow,
            @Value("${app.app-url:}") String appUrl,
            @Value("${app.cors.allowed-origins}") String allowedOrigins) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicy = passwordPolicy;
        this.mailer = mailer;
        this.audit = audit;
        this.tokenTtl = Duration.ofMinutes(tokenTtlMinutes);
        this.maxRequestsPerWindow = maxRequestsPerWindow;
        this.appBaseUrl = resolveBaseUrl(appUrl, allowedOrigins);
    }

    /** APP_URL when set, otherwise the first configured browser origin. */
    private static String resolveBaseUrl(String appUrl, String allowedOrigins) {
        if (appUrl != null && !appUrl.isBlank()) {
            return trimTrailingSlash(appUrl.trim());
        }
        String first = String.valueOf(allowedOrigins).split(",")[0].trim();
        if (first.isEmpty()) {
            throw new IllegalStateException(
                    "APP_URL or CLIENT_ORIGIN must be set so reset links can be addressed");
        }
        return trimTrailingSlash(first);
    }

    private static String trimTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    /**
     * Starts a reset. Always completes normally: the caller learns nothing about the address.
     */
    @Transactional
    public void requestReset(ForgotPasswordRequest request) {
        String email = normalizeEmail(request.email());
        Optional<User> found = email == null ? Optional.empty() : userRepository.findByEmailIgnoreCase(email);

        if (found.isEmpty()) {
            audit.passwordResetRequested(null, "unknown-account");
            return;
        }

        User user = found.get();

        if (user.getPassword() == null || user.getPassword().isBlank()) {
            // Google-only: notify, but never issue a token that would create a password.
            audit.passwordResetRequested(user.getId(), "google-only-account");
            mailer.sendGoogleOnlyNotice(user);
            return;
        }

        if (user.isFrozen()) {
            // A frozen account cannot make changes; issuing a link would be misleading.
            audit.passwordResetRequested(user.getId(), "frozen-account");
            return;
        }

        Instant now = Instant.now();
        if (tokenRepository.countRecentForUser(user.getId(), now.minus(THROTTLE_WINDOW)) >= maxRequestsPerWindow) {
            audit.passwordResetRequested(user.getId(), "throttled");
            return;
        }

        // Only one link may be live at a time.
        tokenRepository.invalidateOutstandingForUser(user.getId(), now);

        byte[] raw = new byte[TOKEN_BYTES];
        random.nextBytes(raw);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);

        PasswordResetToken token = new PasswordResetToken();
        token.setUser(user);
        token.setTokenHash(hash(rawToken));
        token.setExpiresAt(now.plus(tokenTtl));
        token.setCreatedAt(now);
        tokenRepository.saveAndFlush(token);

        audit.passwordResetRequested(user.getId(), "link-sent");
        mailer.sendResetLink(user, buildResetUrl(rawToken), tokenTtl.toMinutes());
    }

    /** Lets the reset page report an expired or already-used link before asking for a password. */
    @Transactional(readOnly = true)
    public boolean isTokenRedeemable(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return false;
        }
        return tokenRepository.findByTokenHash(hash(rawToken))
                .map(t -> t.isRedeemable(Instant.now()))
                .orElse(false);
    }

    /**
     * Redeems a token and rotates the credential. Existing sessions are revoked, so the caller is
     * deliberately <em>not</em> signed in — they must log in with the new password.
     */
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        Instant now = Instant.now();
        PasswordResetToken token = tokenRepository.findByTokenHash(hash(request.token()))
                .filter(t -> t.isRedeemable(now))
                .orElseThrow(() -> {
                    audit.passwordResetRejected("invalid-or-expired-token");
                    // One message for "never existed", "expired" and "already used".
                    return ApiException.badRequest(
                            "This reset link is invalid or has expired. Request a new one.");
                });

        User user = token.getUser();

        if (user.isFrozen()) {
            audit.passwordResetRejected("frozen-account");
            throw ApiException.forbidden("Your account is frozen. Contact an administrator.");
        }

        passwordPolicy.validate(request.newPassword(), user.getEmail(), user.getName());

        if (user.getPassword() != null && passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw ApiException.badRequest("New password must be different from your current password");
        }

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        user.setAuthProvider(user.getGoogleId() != null ? "BOTH" : "LOCAL");
        // A reset is also the recovery path out of a lockout.
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        // Evicts anyone already holding a session for this account, including an attacker.
        user.revokeExistingSessions();
        userRepository.saveAndFlush(user);

        token.setUsedAt(now);
        tokenRepository.saveAndFlush(token);
        tokenRepository.invalidateOutstandingForUser(user.getId(), now);

        audit.passwordResetCompleted(user.getId());
    }

    private String buildResetUrl(String rawToken) {
        return appBaseUrl + "/reset-password?token="
                + java.net.URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
    }

    /**
     * Hex-encoded SHA-256 of a raw token. Public so tests can assert that what lands in the
     * database is the digest and never the token itself; it derives nothing from a secret.
     */
    public static String hash(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(rawToken.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    /** Mirrors {@code AuthService} normalisation; returns null rather than throwing, so a
     *  malformed address is indistinguishable from an unregistered one. */
    private String normalizeEmail(String email) {
        if (email == null) {
            return null;
        }
        String normalized = java.text.Normalizer
                .normalize(email, java.text.Normalizer.Form.NFKC)
                .strip()
                .toLowerCase(java.util.Locale.ROOT);
        if (normalized.isEmpty() || normalized.length() > 254 || !normalized.contains("@")) {
            return null;
        }
        return normalized;
    }
}
