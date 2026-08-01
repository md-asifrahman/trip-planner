package com.tripplanner.security;

import com.tripplanner.exception.ApiException;
import com.tripplanner.model.User;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Google sign-in behaviour through the real controller, service and persistence layer.
 * Only the outbound token verification is stubbed — its own contract is covered by
 * {@link GoogleTokenServiceTest}.
 */
class GoogleLoginSecurityTest extends SecurityTestSupport {

    @MockitoBean
    private GoogleTokenService googleTokenService;

    private void stubVerified(String sub, String email, String name) {
        when(googleTokenService.isEnabled()).thenReturn(true);
        when(googleTokenService.getClientId()).thenReturn("test-client-id");
        when(googleTokenService.verify(anyString()))
                .thenReturn(new GoogleTokenService.GoogleProfile(sub, email, name, null));
    }

    @Test
    @DisplayName("a new Google user gets an account with no password and no privileges")
    void newGoogleUserIsCreated() throws Exception {
        String email = uniqueEmail("newgoogle");
        stubVerified("google-sub-1", email, "Grace Hopper");

        mvc.perform(postJson("/api/auth/google", Map.of("idToken", "stub-token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.authProvider").value("GOOGLE"))
                .andExpect(jsonPath("$.user.hasPassword").value(false))
                .andExpect(jsonPath("$.user.superAdmin").value(false));

        User created = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertThat(created.getPassword()).isNull();
        assertThat(created.getGoogleId()).isEqualTo("google-sub-1");
        assertThat(created.isSuperAdmin()).isFalse();
    }

    @Test
    @DisplayName("an existing password account is NOT auto-linked by a matching Google email")
    void passwordAccountIsNotSilentlyTakenOver() throws Exception {
        User existing = persistUser(uniqueEmail("hasPassword"), STRONG_PASSWORD, false, false);
        stubVerified("attacker-controlled-sub", existing.getEmail(), "Impostor");

        mvc.perform(postJson("/api/auth/google", Map.of("idToken", "stub-token")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.token").doesNotExist());

        User reloaded = userRepository.findById(existing.getId()).orElseThrow();
        assertThat(reloaded.getGoogleId()).isNull();
        assertThat(reloaded.getAuthProvider()).isEqualTo("LOCAL");
    }

    @Test
    @DisplayName("a different Google subject cannot replace an already linked one")
    void subjectMismatchIsRejected() throws Exception {
        User linked = persistUser(uniqueEmail("linked"), null, false, false);
        String originalSub = linked.getGoogleId();
        stubVerified("different-sub", linked.getEmail(), "Someone Else");

        mvc.perform(postJson("/api/auth/google", Map.of("idToken", "stub-token")))
                .andExpect(status().isConflict());

        assertThat(userRepository.findById(linked.getId()).orElseThrow().getGoogleId())
                .isEqualTo(originalSub);
    }

    @Test
    @DisplayName("sign-in matches on the immutable subject, and does not rewrite the stored email")
    void subjectIsTheStableIdentifier() throws Exception {
        User linked = persistUser(uniqueEmail("stable"), null, false, false);
        String storedEmail = linked.getEmail();
        stubVerified(linked.getGoogleId(), "renamed-at-google@example.test", "Renamed");

        mvc.perform(postJson("/api/auth/google", Map.of("idToken", "stub-token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value(storedEmail));

        assertThat(userRepository.findById(linked.getId()).orElseThrow().getEmail())
                .isEqualTo(storedEmail);
    }

    @Test
    @DisplayName("a rejected Google token yields no session and leaks no detail")
    void invalidGoogleTokenIsRejected() throws Exception {
        when(googleTokenService.isEnabled()).thenReturn(true);
        when(googleTokenService.verify(anyString()))
                .thenThrow(ApiException.badRequest("Invalid Google token"));

        mvc.perform(postJson("/api/auth/google", Map.of("idToken", "forged")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.message").value("Invalid Google token"));

        assertThat(userRepository.count()).isZero();
    }

    @Test
    @DisplayName("Google profile fields never change a name the user has set")
    void googleProfileDoesNotOverwriteUserData() throws Exception {
        User linked = persistUser(uniqueEmail("named"), null, false, false);
        stubVerified(linked.getGoogleId(), linked.getEmail(), "Name From Google");

        mvc.perform(postJson("/api/auth/google", Map.of("idToken", "stub-token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.name").value("Test User"));
    }

    @Test
    @DisplayName("linking requires the account password and rejects an already used Google account")
    void linkingRequiresReauthentication() throws Exception {
        User owner = persistUser(uniqueEmail("linkowner"), STRONG_PASSWORD, false, false);
        stubVerified("sub-to-link", "linkme@example.test", "Link Me");

        // No password supplied.
        mvc.perform(postJson("/api/auth/me/google", Map.of("idToken", "stub-token"))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest());

        // Wrong password supplied.
        mvc.perform(postJson("/api/auth/me/google",
                        Map.of("idToken", "stub-token", "currentPassword", "Wrong!Pass123"))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest());

        assertThat(userRepository.findById(owner.getId()).orElseThrow().getGoogleId()).isNull();

        // Correct password links the identity.
        mvc.perform(postJson("/api/auth/me/google",
                        Map.of("idToken", "stub-token", "currentPassword", STRONG_PASSWORD))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.googleLinked").value(true))
                .andExpect(jsonPath("$.authProvider").value("BOTH"));

        // A second account cannot claim the same Google identity.
        User other = persistUser(uniqueEmail("other"), STRONG_PASSWORD, false, false);
        mvc.perform(postJson("/api/auth/me/google",
                        Map.of("idToken", "stub-token", "currentPassword", STRONG_PASSWORD))
                        .header("Authorization", bearer(other)))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("unlinking the only login method is refused")
    void cannotUnlinkOnlyLoginMethod() throws Exception {
        User googleOnly = persistUser(uniqueEmail("onlygoogle"), null, false, false);
        // Without this the mocked verifier reports Google sign-in as unconfigured, and the link
        // attempt below fails with 400 before reaching the already-linked conflict check.
        stubVerified(googleOnly.getGoogleId(), googleOnly.getEmail(), "Only Google");

        mvc.perform(post("/api/auth/me/google")
                        .header("Authorization", bearer(googleOnly))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("idToken", "stub"))))
                .andExpect(status().isConflict());

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/api/auth/me/google")
                        .header("Authorization", bearer(googleOnly))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("currentPassword", "irrelevant1!A"))))
                .andExpect(status().isBadRequest());

        assertThat(userRepository.findById(googleOnly.getId()).orElseThrow().getGoogleId()).isNotNull();
    }

    @Test
    @DisplayName("a Google-only account can set a first password, then unlink Google")
    void googleOnlyAccountCanAddPasswordThenUnlink() throws Exception {
        User googleOnly = persistUser(uniqueEmail("addpass"), null, false, false);

        String response = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .put("/api/auth/me/password")
                        .header("Authorization", bearer(googleOnly))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("newPassword", "Brand!NewPass9"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.authProvider").value("BOTH"))
                .andExpect(jsonPath("$.user.hasPassword").value(true))
                .andReturn().getResponse().getContentAsString();

        String rotated = json.readTree(response).get("token").asText();

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/api/auth/me/google")
                        .header("Authorization", "Bearer " + rotated)
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("currentPassword", "Brand!NewPass9"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.googleLinked").value(false))
                .andExpect(jsonPath("$.authProvider").value("LOCAL"));
    }

    @Test
    @DisplayName("a frozen account cannot change its sign-in methods")
    void frozenAccountCannotLink() throws Exception {
        User frozen = persistUser(uniqueEmail("frozenlink"), STRONG_PASSWORD, false, true);
        stubVerified("frozen-sub", "frozen@example.test", "Frozen");

        mvc.perform(postJson("/api/auth/me/google",
                        Map.of("idToken", "stub-token", "currentPassword", STRONG_PASSWORD))
                        .header("Authorization", bearer(frozen)))
                .andExpect(status().isForbidden());
    }
}
