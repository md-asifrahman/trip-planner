package com.tripplanner.security;

import com.tripplanner.model.User;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Date;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Verifies that only fully valid access tokens for this deployment authenticate a request. */
class TokenSecurityTest extends SecurityTestSupport {

    private static final String TEST_SECRET =
            "test-only-signing-key-that-is-long-enough-for-hs256-abcdefghijklmnop";
    private static final String ISSUER = "wanderly-test";
    private static final String AUDIENCE = "wanderly-test-web";

    private SecretKey key() {
        return Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8));
    }

    @Test
    @DisplayName("a request with no token is 401, not 403 or 500")
    void missingToken() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Authentication required"));
    }

    @Test
    @DisplayName("malformed and empty bearer values are refused")
    void malformedToken() throws Exception {
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer not-a-jwt"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer "))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").header("Authorization", "Basic dXNlcjpwYXNz"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("an unsigned alg=none token is refused")
    void algNoneRejected() throws Exception {
        String header = base64Url("{\"alg\":\"none\",\"typ\":\"JWT\"}");
        String payload = base64Url("{\"sub\":\"any-user\",\"iss\":\"" + ISSUER
                + "\",\"aud\":\"" + AUDIENCE + "\",\"typ\":\"access\",\"exp\":9999999999}");
        String unsigned = header + "." + payload + ".";

        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + unsigned))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("a token signed with a different key is refused")
    void tamperedSignatureRejected() throws Exception {
        User user = persistUser(uniqueEmail("tamper"), STRONG_PASSWORD, false, false);
        SecretKey attackerKey = Keys.hmacShaKeyFor(
                "an-entirely-different-key-of-sufficient-length-0123456789".getBytes(StandardCharsets.UTF_8));

        String forged = Jwts.builder()
                .subject(user.getId())
                .issuer(ISSUER)
                .audience().add(AUDIENCE).and()
                .claim("typ", "access")
                .claim("sv", user.sessionEpochMs())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(attackerKey)
                .compact();

        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + forged))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("payload tampering breaks the signature")
    void modifiedPayloadRejected() throws Exception {
        User victim = persistUser(uniqueEmail("victim"), STRONG_PASSWORD, false, false);
        User attacker = persistUser(uniqueEmail("attacker"), STRONG_PASSWORD, false, false);

        String[] parts = tokenFor(attacker).split("\\.");
        String swapped = base64Url("{\"sub\":\"" + victim.getId() + "\",\"iss\":\"" + ISSUER
                + "\",\"aud\":\"" + AUDIENCE + "\",\"typ\":\"access\",\"exp\":9999999999}");

        mvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + parts[0] + "." + swapped + "." + parts[2]))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("expired tokens are refused")
    void expiredTokenRejected() throws Exception {
        User user = persistUser(uniqueEmail("expired"), STRONG_PASSWORD, false, false);
        String expired = signed(user, ISSUER, AUDIENCE, "access", -120_000);

        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + expired))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("a token minted for a different issuer or audience is refused")
    void wrongIssuerOrAudienceRejected() throws Exception {
        User user = persistUser(uniqueEmail("iss"), STRONG_PASSWORD, false, false);

        mvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + signed(user, "other-issuer", AUDIENCE, "access", 60_000)))
                .andExpect(status().isUnauthorized());

        mvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + signed(user, ISSUER, "other-audience", "access", 60_000)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("a token of another type cannot be used as an access token")
    void wrongTokenTypeRejected() throws Exception {
        User user = persistUser(uniqueEmail("typ"), STRONG_PASSWORD, false, false);

        mvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + signed(user, ISSUER, AUDIENCE, "refresh", 60_000)))
                .andExpect(status().isUnauthorized());

        mvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + signed(user, ISSUER, AUDIENCE, null, 60_000)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("changing the password revokes previously issued tokens and rotates the caller's")
    void passwordChangeRevokesSessions() throws Exception {
        User user = persistUser(uniqueEmail("revoke"), STRONG_PASSWORD, false, false);
        String oldDeviceToken = tokenFor(user);
        String otherDeviceToken = tokenFor(user);

        String response = mvc.perform(put("/api/auth/me/password")
                        .header("Authorization", "Bearer " + oldDeviceToken)
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "currentPassword", STRONG_PASSWORD,
                                "newPassword", "Rotated!Secret7"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn().getResponse().getContentAsString();

        String rotated = json.readTree(response).get("token").asText();
        assertThat(rotated).isNotEqualTo(oldDeviceToken);

        // Both pre-change tokens are dead, including the one that made the request.
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + oldDeviceToken))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + otherDeviceToken))
                .andExpect(status().isUnauthorized());

        // The replacement token works, so the caller's own session is not broken.
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + rotated))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("the wrong current password does not change the password")
    void passwordChangeRequiresCurrentPassword() throws Exception {
        User user = persistUser(uniqueEmail("reauth"), STRONG_PASSWORD, false, false);

        mvc.perform(put("/api/auth/me/password")
                        .header("Authorization", bearer(user))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "currentPassword", "Not!TheRight1",
                                "newPassword", "Rotated!Secret7"))))
                .andExpect(status().isBadRequest());

        User reloaded = userRepository.findById(user.getId()).orElseThrow();
        assertThat(passwordEncoder.matches(STRONG_PASSWORD, reloaded.getPassword())).isTrue();
    }

    @Test
    @DisplayName("signing out everywhere invalidates issued tokens server-side")
    void logoutAllRevokesTokens() throws Exception {
        User user = persistUser(uniqueEmail("logout"), STRONG_PASSWORD, false, false);
        String token = tokenFor(user);

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/auth/logout-all")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    private String signed(User user, String issuer, String audience, String type, long offsetMs) {
        var builder = Jwts.builder()
                .subject(user.getId())
                .issuer(issuer)
                .audience().add(audience).and()
                .claim("sv", user.sessionEpochMs())
                .issuedAt(new Date(System.currentTimeMillis() - 1000))
                .expiration(new Date(System.currentTimeMillis() + offsetMs));
        if (type != null) {
            builder.claim("typ", type);
        }
        return builder.signWith(key()).compact();
    }

    private static String base64Url(String value) {
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }
}
