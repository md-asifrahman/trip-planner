package com.tripplanner.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SecurityAuditLoggerTest {

    @Test
    @DisplayName("control characters are stripped so log lines cannot be forged")
    void preventsLogInjection() {
        String forged = "user\n2026-01-01 INFO event=login.success userId=admin";
        String sanitized = SecurityAuditLogger.sanitize(forged);

        assertThat(sanitized).doesNotContain("\n").doesNotContain("\r");
        assertThat(sanitized).startsWith("user_");
    }

    @Test
    @DisplayName("values are truncated so a large field cannot flood the log")
    void truncatesLongValues() {
        assertThat(SecurityAuditLogger.sanitize("x".repeat(10_000))).hasSize(120);
    }

    @Test
    @DisplayName("emails are masked so logs do not become an account inventory")
    void masksEmails() {
        assertThat(SecurityAuditLogger.maskEmail("alice@example.test")).isEqualTo("a***@example.test");
        assertThat(SecurityAuditLogger.maskEmail("a@example.test")).isEqualTo("*@example.test");
        assertThat(SecurityAuditLogger.maskEmail("not-an-email")).isEqualTo("***");
        assertThat(SecurityAuditLogger.maskEmail(null)).isEqualTo("unknown");
    }
}
