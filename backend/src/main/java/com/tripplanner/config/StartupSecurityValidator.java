package com.tripplanner.config;

import com.tripplanner.service.mail.PasswordResetMailer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;

/**
 * Fails fast on insecure configuration instead of silently starting an exploitable deployment.
 *
 * <p>Known-compromised secrets are matched by SHA-256 digest so this class never contains a
 * plaintext credential. The digests below cover the placeholder secrets that were previously
 * committed to this repository — any deployment still using them can have its tokens forged by
 * anyone who can read the git history.
 */
@Component
public class StartupSecurityValidator implements ApplicationListener<ApplicationReadyEvent> {

    private static final Logger log = LoggerFactory.getLogger(StartupSecurityValidator.class);

    /** SHA-256 of secrets that have appeared in source control or documentation. */
    private static final Set<String> COMPROMISED_SECRET_DIGESTS = Set.of(
            "c3a5822cb198faba74be32c81641393e6c527a15c54869247222adfd2d20e84c",
            "f7cb2e3359fa4db9fa6224a9eff978cd9de17c09fd5f1bd4b5ec27c1fd33a8f5"
    );

    private static final int MIN_JWT_SECRET_BYTES = 32;
    private static final long MAX_RECOMMENDED_TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000L;

    private final SecurityProperties security;
    private final String jwtSecret;
    private final long jwtExpirationMs;
    private final String allowedOrigins;
    private final String databasePassword;
    private final String superAdminPassword;
    private final PasswordResetMailer passwordResetMailer;

    public StartupSecurityValidator(
            SecurityProperties security,
            @Value("${app.jwt.secret}") String jwtSecret,
            @Value("${app.jwt.expiration-ms}") long jwtExpirationMs,
            @Value("${app.cors.allowed-origins}") String allowedOrigins,
            @Value("${spring.datasource.password:}") String databasePassword,
            @Value("${app.super-admin.password:}") String superAdminPassword,
            PasswordResetMailer passwordResetMailer) {
        this.security = security;
        this.jwtSecret = jwtSecret;
        this.jwtExpirationMs = jwtExpirationMs;
        this.allowedOrigins = allowedOrigins;
        this.databasePassword = databasePassword;
        this.superAdminPassword = superAdminPassword;
        this.passwordResetMailer = passwordResetMailer;
    }

    @Override
    public void onApplicationEvent(ApplicationReadyEvent event) {
        List<String> failures = new java.util.ArrayList<>();
        List<String> warnings = new java.util.ArrayList<>();

        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < MIN_JWT_SECRET_BYTES) {
            failures.add("JWT_SECRET must be at least " + MIN_JWT_SECRET_BYTES + " random bytes");
        } else if (COMPROMISED_SECRET_DIGESTS.contains(sha256Hex(jwtSecret))) {
            String message = "JWT_SECRET matches a placeholder value published in source control. "
                    + "Rotate it now: every existing token can be forged.";
            if (security.isProduction()) {
                failures.add(message);
            } else {
                warnings.add(message);
            }
        }

        if (jwtExpirationMs > MAX_RECOMMENDED_TOKEN_LIFETIME_MS) {
            warnings.add("JWT_EXPIRATION_MS is longer than 24h; stolen access tokens stay usable for that long");
        }

        if (allowedOrigins != null && allowedOrigins.contains("*")) {
            failures.add("CLIENT_ORIGIN must not contain '*'");
        }

        if (security.isProduction()) {
            if (allowedOrigins != null) {
                // Checked per entry: one localhost entry must not excuse another plain-http origin.
                for (String origin : allowedOrigins.split(",")) {
                    String o = origin.trim().toLowerCase(java.util.Locale.ROOT);
                    if (o.startsWith("http://") && !isLoopbackOrigin(o)) {
                        failures.add("CLIENT_ORIGIN must use https in production (" + o + ")");
                    }
                }
            }
            if (databasePassword == null || databasePassword.isBlank()) {
                failures.add("DATABASE_PASSWORD must be set in production");
            }
            if (!superAdminPassword.isBlank()) {
                warnings.add("SUPER_ADMIN_PASSWORD is still set; unset it after the account exists "
                        + "so the bootstrap credential does not live in the environment");
            }
            if (!passwordResetMailer.isDeliveryConfigured()) {
                failures.add("MAIL_HOST is not configured, so password reset links would be written "
                        + "to the application log instead of emailed. Configure SMTP or disable "
                        + "password reset.");
            }
        } else {
            if (!passwordResetMailer.isDeliveryConfigured()) {
                warnings.add("MAIL_HOST is not set — password reset links are written to this log "
                        + "instead of being emailed (development only)");
            }
            warnings.add("app.security.production=false — HSTS is disabled and production assertions are skipped");
        }

        warnings.forEach(w -> log.warn("SECURITY CONFIG WARNING: {}", w));

        if (!failures.isEmpty()) {
            failures.forEach(f -> log.error("SECURITY CONFIG ERROR: {}", f));
            throw new IllegalStateException(
                    "Refusing to run with insecure configuration: " + String.join("; ", failures));
        }
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private static boolean isLoopbackOrigin(String origin) {
        return origin.matches("http://(localhost|127\\.0\\.0\\.1|\\[::1])(:\\d+)?/?");
    }
}
