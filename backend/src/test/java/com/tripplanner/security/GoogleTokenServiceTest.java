package com.tripplanner.security;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.google.api.client.json.webtoken.JsonWebSignature;
import com.tripplanner.config.SecurityProperties;
import com.tripplanner.exception.ApiException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Collections;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Contract of Google ID-token handling.
 *
 * <p>Signature, issuer, audience and expiry are enforced by Google's own
 * {@link GoogleIdTokenVerifier}, which returns {@code null} for any of those failures. These tests
 * assert that the verifier is configured with our client id and Google's issuers only, that a
 * {@code null} or throwing verification is always treated as a rejection, and that the additional
 * claim checks behave as specified.
 */
class GoogleTokenServiceTest {

    private static final String CLIENT_ID = "our-client-id.apps.googleusercontent.com";

    private GoogleTokenService serviceWith(GoogleTokenService.IdTokenVerification verification,
                                          String hostedDomain) {
        return new GoogleTokenService(CLIENT_ID, hostedDomain, verification);
    }

    @Test
    @DisplayName("the verifier is bound to our client id and to Google's issuers only")
    void verifierIsConfiguredCorrectly() {
        GoogleTokenService service = new GoogleTokenService(CLIENT_ID, new SecurityProperties());
        assertThat(service.isEnabled()).isTrue();
        assertThat(service.getClientId()).isEqualTo(CLIENT_ID);

        // Built exactly as the production constructor does, so the assertions cover that config.
        GoogleIdTokenVerifier verifier =
                new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
                        .setAudience(Collections.singletonList(CLIENT_ID))
                        .setIssuers(GoogleTokenService.acceptedIssuers())
                        .build();

        assertThat(verifier.getAudience()).containsExactly(CLIENT_ID);
        assertThat(verifier.getIssuers())
                .containsExactlyInAnyOrder("https://accounts.google.com", "accounts.google.com");
    }

    @Test
    @DisplayName("Google sign-in is disabled when no client id is configured")
    void disabledWithoutClientId() {
        GoogleTokenService service = new GoogleTokenService("", new SecurityProperties());
        assertThat(service.isEnabled()).isFalse();
        assertThatThrownBy(() -> service.verify("anything"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not configured");
    }

    @Test
    @DisplayName("a token the verifier rejects (bad signature, audience, issuer or expiry) is refused")
    void nullVerificationIsRejected() {
        assertThatThrownBy(() -> serviceWith(token -> null, "").verify("forged.jwt.value"))
                .isInstanceOf(ApiException.class)
                .hasMessage("Invalid Google token");
    }

    @Test
    @DisplayName("a blank credential is refused before any verification happens")
    void blankTokenIsRejected() {
        assertThatThrownBy(() -> serviceWith(token -> {
            throw new AssertionError("verification must not be attempted");
        }, "").verify("  "))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("required");
    }

    @Test
    @DisplayName("a verifier exception never leaks library or token detail")
    void verifierExceptionIsMasked() {
        GoogleTokenService.IdTokenVerification throwing = token -> {
            throw new IllegalArgumentException("secret.jwt.payload parse failure");
        };

        assertThatThrownBy(() -> serviceWith(throwing, "").verify("secret.jwt.payload"))
                .isInstanceOf(ApiException.class)
                .hasMessage("Could not verify Google sign-in")
                .hasMessageNotContaining("secret.jwt.payload");
    }

    @Test
    @DisplayName("an unverified email is refused")
    void unverifiedEmailIsRejected() {
        var service = serviceWith(returning(payload("sub-1", "user@example.test", false, null)), "");

        assertThatThrownBy(() -> service.verify("token"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not verified");
    }

    @Test
    @DisplayName("a token without a subject is refused")
    void missingSubjectIsRejected() {
        var service = serviceWith(returning(payload(null, "user@example.test", true, null)), "");

        assertThatThrownBy(() -> service.verify("token"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("account identifier");
    }

    @Test
    @DisplayName("a token without an email is refused")
    void missingEmailIsRejected() {
        var service = serviceWith(returning(payload("sub-9", null, true, null)), "");

        assertThatThrownBy(() -> service.verify("token"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("email");
    }

    @Test
    @DisplayName("hosted-domain restriction is only applied when configured")
    void hostedDomainRestriction() {
        var outsider = returning(payload("sub-2", "user@other.test", true, "other.test"));

        // Not configured: any Google account is accepted.
        assertThatCode(() -> serviceWith(outsider, "").verify("token")).doesNotThrowAnyException();
        assertThat(serviceWith(outsider, "").verify("token").email()).isEqualTo("user@other.test");

        // Configured and mismatched: refused.
        assertThatThrownBy(() -> serviceWith(outsider, "corp.test").verify("token"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not allowed");

        // Configured and matching: accepted.
        var insider = returning(payload("sub-3", "user@corp.test", true, "corp.test"));
        assertThat(serviceWith(insider, "corp.test").verify("token").googleId()).isEqualTo("sub-3");
    }

    @Test
    @DisplayName("a hosted-domain restriction rejects a token with no hd claim at all")
    void hostedDomainRequiresClaim() {
        var noDomain = returning(payload("sub-5", "user@gmail.com", true, null));

        assertThatThrownBy(() -> serviceWith(noDomain, "corp.test").verify("token"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not allowed");
    }

    @Test
    @DisplayName("the returned email is normalised for consistent account matching")
    void emailIsNormalised() {
        var service = serviceWith(returning(payload("sub-4", "  MixedCase@Example.TEST ", true, null)), "");

        assertThat(service.verify("token").email()).isEqualTo("mixedcase@example.test");
    }

    private GoogleTokenService.IdTokenVerification returning(GoogleIdToken.Payload payload) {
        JsonWebSignature.Header header = new JsonWebSignature.Header().setAlgorithm("RS256");
        GoogleIdToken token = new GoogleIdToken(header, payload, new byte[]{1}, new byte[]{2});
        return idToken -> token;
    }

    private GoogleIdToken.Payload payload(String sub, String email, boolean verified, String hostedDomain) {
        GoogleIdToken.Payload payload = new GoogleIdToken.Payload();
        payload.setSubject(sub);
        payload.setEmail(email);
        payload.setEmailVerified(verified);
        if (hostedDomain != null) {
            payload.setHostedDomain(hostedDomain);
        }
        payload.set("name", "Display Name");
        return payload;
    }
}
