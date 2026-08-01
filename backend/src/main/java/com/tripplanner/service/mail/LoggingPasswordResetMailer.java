package com.tripplanner.service.mail;

import com.tripplanner.model.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Development fallback used when no SMTP host is configured: writes the reset link to the log
 * instead of sending it.
 *
 * <p>This exists so the flow is usable locally with zero configuration. It is never acceptable in
 * production — {@code StartupSecurityValidator} refuses to start when
 * {@code app.security.production=true} and this implementation is the active one, because reset
 * links would otherwise be quietly written to a log file that operators can read.
 */
public class LoggingPasswordResetMailer implements PasswordResetMailer {

    private static final Logger log = LoggerFactory.getLogger(LoggingPasswordResetMailer.class);

    @Override
    public void sendResetLink(User user, String resetUrl, long ttlMinutes) {
        log.warn("""

                ==================== DEV ONLY: password reset link ====================
                No MAIL_HOST is configured, so nothing was emailed.
                Account : {}
                Valid   : {} minutes
                Link    : {}
                ======================================================================
                """, user.getEmail(), ttlMinutes, resetUrl);
    }

    @Override
    public void sendGoogleOnlyNotice(User user) {
        log.warn("""

                ==================== DEV ONLY: password reset notice ==================
                No MAIL_HOST is configured, so nothing was emailed.
                Account : {}
                Notice  : this account signs in with Google; no reset link was issued.
                ======================================================================
                """, user.getEmail());
    }

    @Override
    public boolean isDeliveryConfigured() {
        return false;
    }

    @Configuration
    static class FallbackConfiguration {
        /** Only registered when no real mailer (i.e. SMTP) was created. */
        @Bean
        @ConditionalOnMissingBean(PasswordResetMailer.class)
        PasswordResetMailer loggingPasswordResetMailer() {
            return new LoggingPasswordResetMailer();
        }
    }
}
