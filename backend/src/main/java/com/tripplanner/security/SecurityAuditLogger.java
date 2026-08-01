package com.tripplanner.security;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Structured security-event log.
 *
 * <p>Values that originate from a request are passed through {@link #sanitize(String)} so a
 * caller cannot forge extra log lines (CRLF injection) or bloat the log. Emails are masked and
 * credentials, tokens and hashes are never accepted by these methods.
 */
@Component
public class SecurityAuditLogger {

    private static final Logger log = LoggerFactory.getLogger("security.audit");
    private static final int MAX_VALUE_LENGTH = 120;

    public void loginSucceeded(String userId, String method) {
        log.info("event=login.success userId={} method={}", sanitize(userId), sanitize(method));
    }

    public void loginFailed(String emailAttempted, String reason) {
        log.warn("event=login.failure email={} reason={}", maskEmail(emailAttempted), sanitize(reason));
    }

    public void accountLocked(String userId) {
        log.warn("event=account.locked userId={}", sanitize(userId));
    }

    public void registrationSucceeded(String userId) {
        log.info("event=registration.success userId={}", sanitize(userId));
    }

    public void registrationRejected(String reason) {
        log.info("event=registration.rejected reason={}", sanitize(reason));
    }

    public void passwordChanged(String userId) {
        log.info("event=password.changed userId={} sessionsRevoked=true", sanitize(userId));
    }

    /** {@code userId} is null when the address matched no account. */
    public void passwordResetRequested(String userId, String outcome) {
        log.info("event=password.reset.requested userId={} outcome={}",
                userId == null ? "none" : sanitize(userId), sanitize(outcome));
    }

    public void passwordResetCompleted(String userId) {
        log.warn("event=password.reset.completed userId={} sessionsRevoked=true", sanitize(userId));
    }

    public void passwordResetRejected(String reason) {
        log.warn("event=password.reset.rejected reason={}", sanitize(reason));
    }

    public void sessionsRevoked(String userId, String reason) {
        log.info("event=sessions.revoked userId={} reason={}", sanitize(userId), sanitize(reason));
    }

    public void googleLogin(String userId, String outcome) {
        log.info("event=google.login userId={} outcome={}", sanitize(userId), sanitize(outcome));
    }

    public void googleLoginRejected(String reason) {
        log.warn("event=google.login.rejected reason={}", sanitize(reason));
    }

    public void googleLinked(String userId) {
        log.info("event=google.linked userId={}", sanitize(userId));
    }

    public void googleUnlinked(String userId) {
        log.info("event=google.unlinked userId={}", sanitize(userId));
    }

    public void adminAction(String adminUserId, String action, String targetUserId) {
        log.warn("event=admin.{} adminUserId={} targetUserId={}",
                sanitize(action), sanitize(adminUserId), sanitize(targetUserId));
    }

    public void rateLimited(HttpServletRequest request, String clientKey) {
        log.warn("event=ratelimit.blocked path={} client={}",
                sanitize(request.getRequestURI()), sanitize(clientKey));
    }

    public void tokenRejected(HttpServletRequest request, String reason) {
        log.debug("event=token.rejected path={} reason={}",
                sanitize(request.getRequestURI()), sanitize(reason));
    }

    public void authorizationDenied(HttpServletRequest request, String userId) {
        log.warn("event=authz.denied method={} path={} userId={}",
                sanitize(request.getMethod()), sanitize(request.getRequestURI()), sanitize(userId));
    }

    public void serverError(String requestId, String exceptionType) {
        log.error("event=server.error requestId={} exception={}", sanitize(requestId), sanitize(exceptionType));
    }

    /** Keeps only a coarse hint of the address so an operator can spot patterns. */
    public static String maskEmail(String email) {
        if (email == null || email.isBlank()) {
            return "unknown";
        }
        String clean = sanitize(email);
        int at = clean.indexOf('@');
        if (at <= 0) {
            return "***";
        }
        String local = clean.substring(0, at);
        String domain = clean.substring(at + 1);
        String head = local.length() <= 1 ? "*" : local.charAt(0) + "***";
        return head + "@" + domain;
    }

    /** Strips control characters (log forging) and truncates. */
    public static String sanitize(String value) {
        if (value == null) {
            return "unknown";
        }
        StringBuilder sb = new StringBuilder(Math.min(value.length(), MAX_VALUE_LENGTH));
        for (int i = 0; i < value.length() && sb.length() < MAX_VALUE_LENGTH; i++) {
            char c = value.charAt(i);
            sb.append(Character.isISOControl(c) || c == '\n' || c == '\r' ? '_' : c);
        }
        return sb.isEmpty() ? "empty" : sb.toString();
    }
}
