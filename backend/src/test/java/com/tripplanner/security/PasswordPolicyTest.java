package com.tripplanner.security;

import com.tripplanner.exception.ApiException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PasswordPolicyTest {

    private final PasswordPolicy policy = new PasswordPolicy();

    @ParameterizedTest
    @ValueSource(strings = {
            "Wander!Trail42",
            "correct horse Battery 9!",
            "Přílet!Praha2026",
            "Aa1!aaaaaa"
    })
    @DisplayName("long and passphrase-style passwords are accepted, including non-ASCII")
    void acceptsStrongPasswords(String password) {
        assertThatCode(() -> policy.validate(password)).doesNotThrowAnyException();
    }

    @ParameterizedTest
    @ValueSource(strings = {"Aa1!aaaa", "Sh0rt!", "x"})
    @DisplayName("short passwords are rejected")
    void rejectsShortPasswords(String password) {
        assertThatThrownBy(() -> policy.validate(password))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("at least 10 characters");
    }

    @ParameterizedTest
    @ValueSource(strings = {"Password123!", "Welcome123!", "Qwerty123!", "Letmein123!"})
    @DisplayName("passwords common in credential-stuffing lists are rejected even when they satisfy composition rules")
    void rejectsBreachedPasswords(String password) {
        assertThatThrownBy(() -> policy.validate(password))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("too common");
    }

    @Test
    @DisplayName("a password containing the account name or email local-part is rejected")
    void rejectsIdentityDerivedPasswords() {
        assertThatThrownBy(() -> policy.validate("Ashleigh!2026", "ashleigh@example.test", "Ashleigh"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("your name or email");

        // A short name must not block otherwise fine passwords.
        assertThatCode(() -> policy.validate("Wander!Trail42", "jo@example.test", "Jo"))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("input longer than bcrypt's 72-byte limit is rejected instead of silently truncated")
    void rejectsInputBeyondBcryptLimit() {
        String seventyTwo = "Aa1!" + "x".repeat(68);
        assertThatCode(() -> policy.validate(seventyTwo)).doesNotThrowAnyException();

        assertThatThrownBy(() -> policy.validate(seventyTwo + "y"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("too long");

        // Multi-byte characters count as bytes, matching bcrypt's own limit.
        assertThatThrownBy(() -> policy.validate("Aa1!" + "é".repeat(40)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("too long");
    }

    @Test
    @DisplayName("a single repeated character is rejected however long it is")
    void rejectsRepeatedCharacters() {
        assertThatThrownBy(() -> policy.validate("aaaaaaaaaaaaaaaa"))
                .isInstanceOf(ApiException.class);
    }

    @Test
    @DisplayName("null and empty passwords are rejected without a NullPointerException")
    void rejectsMissingPassword() {
        assertThatThrownBy(() -> policy.validate(null))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("required");
        assertThatThrownBy(() -> policy.validate(""))
                .isInstanceOf(ApiException.class);
    }
}
