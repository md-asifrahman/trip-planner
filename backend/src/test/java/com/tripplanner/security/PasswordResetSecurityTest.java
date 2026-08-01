package com.tripplanner.security;

import com.tripplanner.model.PasswordResetToken;
import com.tripplanner.model.User;
import com.tripplanner.repository.PasswordResetTokenRepository;
import com.tripplanner.service.PasswordResetService;
import com.tripplanner.service.mail.PasswordResetMailer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Password reset through the real controller, service and persistence layer. Only delivery is
 * stubbed, so the assertions below are about what actually reaches the database and the mailer.
 */
class PasswordResetSecurityTest extends SecurityTestSupport {

    private static final String NEW_PASSWORD = "Compass!Ridge77";

    @MockitoBean private PasswordResetMailer mailer;
    @Autowired private PasswordResetTokenRepository tokenRepository;

    @BeforeEach
    void resetMailer() {
        reset(mailer);
        when(mailer.isDeliveryConfigured()).thenReturn(true);
        tokenRepository.deleteAll();
    }

    /** Drives the flow the way the email would: pulls the raw token out of the delivered link. */
    private String requestResetAndCaptureToken(String email) throws Exception {
        mvc.perform(postJson("/api/auth/password/forgot", Map.of("email", email)))
                .andExpect(status().isNoContent());
        ArgumentCaptor<String> url = ArgumentCaptor.forClass(String.class);
        verify(mailer).sendResetLink(any(User.class), url.capture(), anyLong());
        String link = url.getValue();
        return java.net.URLDecoder.decode(
                link.substring(link.indexOf("token=") + 6), java.nio.charset.StandardCharsets.UTF_8);
    }

    @Test
    @DisplayName("an unknown address gets the same response as a real one, and creates no token")
    void unknownAddressIsIndistinguishable() throws Exception {
        User real = persistUser(uniqueEmail("real"), STRONG_PASSWORD, false, false);

        mvc.perform(postJson("/api/auth/password/forgot", Map.of("email", real.getEmail())))
                .andExpect(status().isNoContent());
        mvc.perform(postJson("/api/auth/password/forgot",
                        Map.of("email", "definitely-not-registered@example.test")))
                .andExpect(status().isNoContent());

        // Same status, and only the real account produced a token.
        assertThat(tokenRepository.findAll()).hasSize(1);
        assertThat(tokenRepository.findAll().get(0).getUser().getId()).isEqualTo(real.getId());
    }

    @Test
    @DisplayName("the raw token is never persisted — only its hash")
    void tokenIsStoredHashed() throws Exception {
        User user = persistUser(uniqueEmail("hash"), STRONG_PASSWORD, false, false);
        String rawToken = requestResetAndCaptureToken(user.getEmail());

        List<PasswordResetToken> stored = tokenRepository.findAll();
        assertThat(stored).hasSize(1);
        assertThat(stored.get(0).getTokenHash())
                .isNotEqualTo(rawToken)
                .hasSize(64)
                .isEqualTo(PasswordResetService.hash(rawToken));
    }

    @Test
    @DisplayName("a valid link sets the new password and lets the user sign in with it")
    void resetSetsTheNewPassword() throws Exception {
        User user = persistUser(uniqueEmail("reset"), STRONG_PASSWORD, false, false);
        String rawToken = requestResetAndCaptureToken(user.getEmail());

        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isNoContent());

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", NEW_PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", STRONG_PASSWORD)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("a reset revokes access tokens issued before it")
    void resetRevokesExistingSessions() throws Exception {
        User user = persistUser(uniqueEmail("revoke"), STRONG_PASSWORD, false, false);
        String existingSession = bearer(user);

        // The pre-existing session works.
        mvc.perform(get("/api/auth/me").header("Authorization", existingSession))
                .andExpect(status().isOk());

        String rawToken = requestResetAndCaptureToken(user.getEmail());
        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isNoContent());

        // ...and is dead afterwards, so a reset also evicts an attacker holding a session.
        mvc.perform(get("/api/auth/me").header("Authorization", existingSession))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("a token cannot be redeemed twice")
    void tokenIsSingleUse() throws Exception {
        User user = persistUser(uniqueEmail("once"), STRONG_PASSWORD, false, false);
        String rawToken = requestResetAndCaptureToken(user.getEmail());

        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isNoContent());
        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", "Second!Attempt99")))
                .andExpect(status().isBadRequest());

        // The second attempt must not have changed anything.
        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", NEW_PASSWORD)))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("an expired token is refused")
    void expiredTokenIsRefused() throws Exception {
        User user = persistUser(uniqueEmail("expired"), STRONG_PASSWORD, false, false);
        String rawToken = requestResetAndCaptureToken(user.getEmail());

        PasswordResetToken token = tokenRepository.findAll().get(0);
        token.setExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        tokenRepository.saveAndFlush(token);

        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("a forged token is refused")
    void forgedTokenIsRefused() throws Exception {
        persistUser(uniqueEmail("forge"), STRONG_PASSWORD, false, false);

        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", "not-a-real-token-value", "newPassword", NEW_PASSWORD)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("requesting a new link invalidates the previous one")
    void newRequestSupersedesTheOldLink() throws Exception {
        User user = persistUser(uniqueEmail("supersede"), STRONG_PASSWORD, false, false);

        String firstToken = requestResetAndCaptureToken(user.getEmail());
        reset(mailer);
        when(mailer.isDeliveryConfigured()).thenReturn(true);
        String secondToken = requestResetAndCaptureToken(user.getEmail());

        assertThat(firstToken).isNotEqualTo(secondToken);

        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", firstToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isBadRequest());
        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", secondToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("a Google-only account is told to use Google and never gets a token")
    void googleOnlyAccountGetsNoToken() throws Exception {
        User googleOnly = persistUser(uniqueEmail("googleonly"), null, false, false);

        mvc.perform(postJson("/api/auth/password/forgot", Map.of("email", googleOnly.getEmail())))
                .andExpect(status().isNoContent());

        verify(mailer).sendGoogleOnlyNotice(any(User.class));
        verify(mailer, never()).sendResetLink(any(), anyString(), anyLong());
        assertThat(tokenRepository.findAll()).isEmpty();
    }

    @Test
    @DisplayName("the new password must satisfy the password policy")
    void weakPasswordIsRejected() throws Exception {
        User user = persistUser(uniqueEmail("weak"), STRONG_PASSWORD, false, false);
        String rawToken = requestResetAndCaptureToken(user.getEmail());

        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", "password123")))
                .andExpect(status().isBadRequest());

        // Still usable, so a rejected attempt does not burn the link.
        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("a reset clears an active lockout")
    void resetClearsLockout() throws Exception {
        User user = persistUser(uniqueEmail("locked"), STRONG_PASSWORD, false, false);
        user.setFailedLoginAttempts(5);
        user.setLockedUntil(Instant.now().plus(15, ChronoUnit.MINUTES));
        userRepository.saveAndFlush(user);

        // Locked out before the reset.
        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", STRONG_PASSWORD)))
                .andExpect(status().isTooManyRequests());

        String rawToken = requestResetAndCaptureToken(user.getEmail());
        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isNoContent());

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", user.getEmail(), "password", NEW_PASSWORD)))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("a frozen account is not issued a link")
    void frozenAccountGetsNoLink() throws Exception {
        User frozen = persistUser(uniqueEmail("frozen"), STRONG_PASSWORD, false, true);

        mvc.perform(postJson("/api/auth/password/forgot", Map.of("email", frozen.getEmail())))
                .andExpect(status().isNoContent());

        verify(mailer, never()).sendResetLink(any(), anyString(), anyLong());
        assertThat(tokenRepository.findAll()).isEmpty();
    }

    @Test
    @DisplayName("repeated requests for one account stop issuing links")
    void requestsAreThrottledPerAccount() throws Exception {
        User user = persistUser(uniqueEmail("throttle"), STRONG_PASSWORD, false, false);

        // Default allowance is 3 per window.
        for (int i = 0; i < 3; i++) {
            mvc.perform(postJson("/api/auth/password/forgot", Map.of("email", user.getEmail())))
                    .andExpect(status().isNoContent());
        }
        mvc.perform(postJson("/api/auth/password/forgot", Map.of("email", user.getEmail())))
                .andExpect(status().isNoContent());

        // The fourth request produced no additional link, but still answered identically.
        verify(mailer, times(3)).sendResetLink(any(), anyString(), anyLong());
    }

    @Test
    @DisplayName("the status endpoint reports whether a link is still usable")
    void statusEndpointReportsUsability() throws Exception {
        User user = persistUser(uniqueEmail("status"), STRONG_PASSWORD, false, false);
        String rawToken = requestResetAndCaptureToken(user.getEmail());

        mvc.perform(get("/api/auth/password/reset").param("token", rawToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true));

        mvc.perform(postJson("/api/auth/password/reset",
                        Map.of("token", rawToken, "newPassword", NEW_PASSWORD)))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/auth/password/reset").param("token", rawToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false));
    }

    @Test
    @DisplayName("reset endpoints are reachable without a session")
    void endpointsArePublic() throws Exception {
        mvc.perform(postJson("/api/auth/password/forgot", Map.of("email", "someone@example.test")))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/auth/password/reset").param("token", "whatever"))
                .andExpect(status().isOk());
    }
}
