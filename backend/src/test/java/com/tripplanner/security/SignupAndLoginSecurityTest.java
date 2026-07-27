package com.tripplanner.security;

import com.tripplanner.model.User;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SignupAndLoginSecurityTest extends SecurityTestSupport {

    @Test
    @DisplayName("valid signup issues a token and never returns the password hash")
    void validSignup() throws Exception {
        String email = uniqueEmail("signup");
        String body = mvc.perform(postJson("/api/auth/register",
                        Map.of("email", email, "name", "Ada Lovelace", "password", STRONG_PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value(email))
                .andExpect(jsonPath("$.user.superAdmin").value(false))
                .andExpect(jsonPath("$.user.password").doesNotExist())
                .andReturn().getResponse().getContentAsString();

        assertThat(body).doesNotContain("$2a$").doesNotContain("$2b$");
        assertThat(userRepository.findByEmailIgnoreCase(email)).isPresent();
    }

    @Test
    @DisplayName("signup cannot self-assign privileges via extra request fields")
    void signupCannotEscalate() throws Exception {
        String email = uniqueEmail("escalate");
        mvc.perform(postJson("/api/auth/register", Map.of(
                        "email", email,
                        "name", "Mallory",
                        "password", STRONG_PASSWORD,
                        "superAdmin", true,
                        "frozen", false,
                        "id", "attacker-chosen-id")))
                .andExpect(status().isOk());

        User created = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertThat(created.isSuperAdmin()).isFalse();
        assertThat(created.getId()).isNotEqualTo("attacker-chosen-id");
    }

    @Test
    @DisplayName("email uniqueness is case-insensitive and whitespace-insensitive")
    void duplicateSignupIsRejected() throws Exception {
        String email = uniqueEmail("dupe");
        mvc.perform(postJson("/api/auth/register",
                        Map.of("email", email, "name", "First", "password", STRONG_PASSWORD)))
                .andExpect(status().isOk());

        mvc.perform(postJson("/api/auth/register",
                        Map.of("email", email.toUpperCase(),
                                "name", "Second", "password", STRONG_PASSWORD)))
                .andExpect(status().isConflict());

        assertThat(userRepository.findAll().stream()
                .filter(u -> u.getEmail().equalsIgnoreCase(email))
                .count()).isEqualTo(1);
    }

    @Test
    @DisplayName("concurrent duplicate signup creates exactly one account")
    void concurrentDuplicateSignup() throws Exception {
        String email = uniqueEmail("race");
        int attempts = 6;
        ExecutorService pool = Executors.newFixedThreadPool(attempts);
        try {
            List<Callable<Integer>> tasks = IntStream.range(0, attempts)
                    .<Callable<Integer>>mapToObj(i -> () -> mvc.perform(postJson("/api/auth/register",
                                    Map.of("email", email, "name", "Racer", "password", STRONG_PASSWORD)))
                            .andReturn().getResponse().getStatus())
                    .toList();

            List<Future<Integer>> results = pool.invokeAll(tasks);
            long created = 0;
            for (Future<Integer> result : results) {
                if (result.get() == 200) {
                    created++;
                }
            }
            assertThat(created).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }

        assertThat(userRepository.findAll().stream()
                .filter(u -> u.getEmail().equalsIgnoreCase(email))
                .count()).isEqualTo(1);
    }

    @Test
    @DisplayName("weak, breached and identity-derived passwords are rejected")
    void weakPasswordsRejected() throws Exception {
        for (String weak : List.of("short1!A", "Password123!", "alllowercase1!", "NoSpecial1234")) {
            mvc.perform(postJson("/api/auth/register",
                            Map.of("email", uniqueEmail("weak"), "name", "Weak", "password", weak)))
                    .andExpect(status().isBadRequest());
        }

        mvc.perform(postJson("/api/auth/register",
                        Map.of("email", "jonathan@example.test", "name", "Jon",
                                "password", "Jonathan99!x")))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("passwords longer than bcrypt's 72-byte input are rejected, not truncated")
    void overlongPasswordRejected() throws Exception {
        mvc.perform(postJson("/api/auth/register",
                        Map.of("email", uniqueEmail("long"), "name", "Longy",
                                "password", "Aa1!" + "x".repeat(80))))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("invalid email and oversized fields are rejected by bean validation")
    void invalidInputRejected() throws Exception {
        mvc.perform(postJson("/api/auth/register",
                        Map.of("email", "not-an-email", "name", "Nope", "password", STRONG_PASSWORD)))
                .andExpect(status().isBadRequest());

        mvc.perform(postJson("/api/auth/register",
                        Map.of("email", uniqueEmail("big"), "name", "n".repeat(500),
                                "password", STRONG_PASSWORD)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("login failures are generic for unknown account and wrong password alike")
    void loginErrorsAreGeneric() throws Exception {
        User user = persistUser(uniqueEmail("known"), STRONG_PASSWORD, false, false);

        String unknown = mvc.perform(postJson("/api/auth/login",
                        Map.of("email", uniqueEmail("nobody"), "password", STRONG_PASSWORD)))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();

        String wrongPassword = mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", "Different!Pass9")))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();

        assertThat(unknown).isEqualTo(wrongPassword);
        assertThat(unknown).contains("Invalid email or password");
    }

    @Test
    @DisplayName("valid login succeeds and returns no sensitive fields")
    void validLogin() throws Exception {
        User user = persistUser(uniqueEmail("login"), STRONG_PASSWORD, false, false);

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail().toUpperCase(), "password", STRONG_PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.hasPassword").value(true))
                .andExpect(jsonPath("$.user.password").doesNotExist())
                .andExpect(jsonPath("$.user.googleId").doesNotExist())
                .andExpect(jsonPath("$.user.failedLoginAttempts").doesNotExist())
                .andExpect(jsonPath("$.user.sessionsValidFrom").doesNotExist());
    }

    @Test
    @DisplayName("a Google-only account cannot be logged into with a password")
    void googleOnlyAccountRejectsPasswordLogin() throws Exception {
        User user = persistUser(uniqueEmail("googleonly"), null, false, false);

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", STRONG_PASSWORD)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));
    }

    @Test
    @DisplayName("repeated wrong passwords lock the account, and the lock survives the failed request")
    void repeatedFailuresLockTheAccount() throws Exception {
        User user = persistUser(uniqueEmail("brute"), STRONG_PASSWORD, false, false);

        for (int i = 0; i < 5; i++) {
            mvc.perform(postJson("/api/auth/login",
                            Map.of("email", user.getEmail(), "password", "Wrong!Password" + i)))
                    .andExpect(status().isBadRequest());
        }

        // The counter must be committed even though the failing request ended in an exception.
        User reloaded = userRepository.findById(user.getId()).orElseThrow();
        assertThat(reloaded.getLockedUntil()).isNotNull();
        // Time-boxed, so an attacker cannot deny service to the account permanently.
        assertThat(reloaded.getLockedUntil()).isBefore(Instant.now().plusSeconds(16 * 60));

        // Even the correct password is refused while the lock stands.
        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", STRONG_PASSWORD)))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("a successful login clears the failure counter")
    void successResetsFailureCounter() throws Exception {
        User user = persistUser(uniqueEmail("reset"), STRONG_PASSWORD, false, false);

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", "Wrong!Password1")))
                .andExpect(status().isBadRequest());
        assertThat(userRepository.findById(user.getId()).orElseThrow().getFailedLoginAttempts())
                .isEqualTo(1);

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", STRONG_PASSWORD)))
                .andExpect(status().isOk());
        assertThat(userRepository.findById(user.getId()).orElseThrow().getFailedLoginAttempts())
                .isZero();
    }

    @Test
    @DisplayName("per-client rate limiting stops credential stuffing across many accounts")
    void rateLimitingEngages() throws Exception {
        // Distinct emails each time, so only the request-rate limiter can stop this.
        int limited = 0;
        String retryAfter = null;
        for (int i = 0; i < 30; i++) {
            var response = mvc.perform(postJson("/api/auth/login",
                            Map.of("email", uniqueEmail("stuff"), "password", "Wrong!Password1")))
                    .andReturn().getResponse();
            if (response.getStatus() == 429) {
                limited++;
                retryAfter = response.getHeader("Retry-After");
            }
        }

        assertThat(limited).isPositive();
        assertThat(retryAfter).isEqualTo("60");
    }

    @Test
    @DisplayName("frozen accounts can sign in and read, but cannot mutate")
    void frozenAccountIsReadOnly() throws Exception {
        User frozen = persistUser(uniqueEmail("frozen"), STRONG_PASSWORD, false, true);

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", frozen.getEmail(), "password", STRONG_PASSWORD)))
                .andExpect(status().isOk());

        mvc.perform(get("/api/auth/me").header("Authorization", bearer(frozen)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.frozen").value(true));

        mvc.perform(postJson("/api/trips", Map.of("title", "Nope"))
                        .header("Authorization", bearer(frozen)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("deleting an account immediately invalidates its tokens")
    void deletedUserLosesAccess() throws Exception {
        User user = persistUser(uniqueEmail("deleted"), STRONG_PASSWORD, false, false);
        String auth = bearer(user);

        mvc.perform(get("/api/auth/me").header("Authorization", auth))
                .andExpect(status().isOk());

        userRepository.deleteById(user.getId());

        mvc.perform(get("/api/auth/me").header("Authorization", auth))
                .andExpect(status().isUnauthorized());
    }
}
