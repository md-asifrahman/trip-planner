package com.tripplanner.security;

import com.tripplanner.exception.ApiException;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Password strength rules.
 *
 * <p>Alignment notes against NIST SP 800-63B: length is the primary control, pasting and long
 * passphrases are allowed, and a breached/trivial-password blocklist is applied. The composition
 * requirements are retained because the product's signup UI documents them, but they are
 * intentionally checked <em>after</em> length and blocklist checks so the strongest signal wins.
 */
@Component
public class PasswordPolicy {

    private static final int MIN_LENGTH = 10;

    /**
     * bcrypt only hashes the first 72 bytes. Rejecting longer input avoids silently ignoring the
     * tail of a passphrase (which would make two different passwords interchangeable).
     */
    private static final int MAX_BYTES = 72;

    private static final Pattern UPPER = Pattern.compile("[A-Z]");
    private static final Pattern LOWER = Pattern.compile("[a-z]");
    private static final Pattern DIGIT = Pattern.compile("[0-9]");
    private static final Pattern SPECIAL = Pattern.compile("[^A-Za-z0-9]");
    private static final Pattern REPEATED_ONLY = Pattern.compile("^(.)\\1+$");

    /**
     * Small embedded blocklist of passwords that dominate credential-stuffing lists (including
     * variants that satisfy the composition rules). A full breach corpus, e.g. a k-anonymity
     * lookup against Pwned Passwords, is the recommended production upgrade.
     */
    private static final Set<String> BLOCKED = Set.of(
            "password", "password1", "password1!", "password123", "password123!",
            "passw0rd", "passw0rd!", "p@ssword1", "p@ssw0rd1", "p@ssw0rd!",
            "qwerty123", "qwerty123!", "qwertyuiop", "1q2w3e4r5t",
            "letmein123", "letmein123!", "welcome123", "welcome123!", "welcome1!",
            "admin12345", "administrator", "admin123!", "adminadmin1",
            "iloveyou123", "sunshine123", "princess123", "football123",
            "monkey123456", "dragon123456", "trustno1234", "abc123456",
            "1234567890", "12345678901", "123456789012",
            "changeme123", "changeme123!", "secret123!", "secretpassword",
            "wanderly123", "wanderly123!", "tripplanner1", "tripplanner123",
            "qazwsxedc123", "zaq12wsxcde3"
    );

    /** Validates a new password with no user context available. */
    public void validate(String password) {
        validate(password, null, null);
    }

    /**
     * @param email account email, rejected as a password substring when supplied
     * @param name  account display name, rejected as a password substring when supplied
     */
    public void validate(String password, String email, String name) {
        if (password == null || password.isEmpty()) {
            throw ApiException.badRequest("Password is required");
        }
        if (password.length() < MIN_LENGTH) {
            throw ApiException.badRequest("Password must be at least " + MIN_LENGTH + " characters");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw ApiException.badRequest(
                    "Password is too long. Please use " + MAX_BYTES + " bytes or fewer.");
        }
        if (!password.equals(password.strip()) && password.strip().length() < MIN_LENGTH) {
            throw ApiException.badRequest("Password must not rely on leading or trailing spaces");
        }

        String normalized = password.toLowerCase(Locale.ROOT);
        if (BLOCKED.contains(normalized) || REPEATED_ONLY.matcher(password).matches()) {
            throw ApiException.badRequest("This password is too common. Please choose a different one.");
        }
        if (containsIdentity(normalized, email) || containsIdentity(normalized, name)) {
            throw ApiException.badRequest("Password must not contain your name or email address");
        }

        if (!UPPER.matcher(password).find()
                || !LOWER.matcher(password).find()
                || !DIGIT.matcher(password).find()
                || !SPECIAL.matcher(password).find()) {
            throw ApiException.badRequest(
                    "Password must include uppercase, lowercase, a number, and a special character");
        }
    }

    private boolean containsIdentity(String normalizedPassword, String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        String candidate = value.toLowerCase(Locale.ROOT).trim();
        int at = candidate.indexOf('@');
        if (at > 0) {
            candidate = candidate.substring(0, at);
        }
        // Ignore very short names so a two-letter display name cannot block every password.
        return candidate.length() >= 4 && normalizedPassword.contains(candidate);
    }
}
