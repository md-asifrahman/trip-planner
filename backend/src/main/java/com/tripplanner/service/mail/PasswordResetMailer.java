package com.tripplanner.service.mail;

import com.tripplanner.model.User;

/**
 * Delivers password-reset correspondence.
 *
 * <p>Implementations must never throw in a way that changes the API response: whether delivery
 * succeeded is not something the caller of "forgot password" is allowed to learn, because that
 * would disclose whether the address is registered.
 */
public interface PasswordResetMailer {

    /** Sends the one-time reset link. {@code resetUrl} already contains the raw token. */
    void sendResetLink(User user, String resetUrl, long ttlMinutes);

    /**
     * Sent when the address belongs to a Google-only account. Deliberately carries no reset link:
     * a Google identity is never silently converted into a password account.
     */
    void sendGoogleOnlyNotice(User user);

    /** True when mail is only being written to the log rather than actually delivered. */
    default boolean isDeliveryConfigured() {
        return true;
    }
}
