package com.tripplanner.security;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.tripplanner.config.SecurityProperties;
import com.tripplanner.exception.ApiException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * Verifies Google Identity Services ID tokens with Google's official verifier.
 *
 * <p>{@link GoogleIdTokenVerifier} checks the RS256 signature against Google's current published
 * keys, the {@code iss} claim, the {@code aud} claim against our configured client id, and the
 * expiry. On top of that this service enforces:
 * <ul>
 *   <li>{@code email_verified} — an unverified address must never be used for account matching.</li>
 *   <li>a present, non-blank {@code sub}, which is the only stable Google account identifier.</li>
 *   <li>an optional {@code hd} (hosted domain) allowlist when domain restriction is configured.</li>
 * </ul>
 * Profile fields returned here are treated as untrusted display data by callers.
 */
@Service
public class GoogleTokenService {

    private static final List<String> ACCEPTED_ISSUERS =
            List.of("https://accounts.google.com", "accounts.google.com");

    /**
     * Narrow seam over {@link GoogleIdTokenVerifier#verify(String)} so claim handling can be
     * exercised offline. The signature/issuer/audience/expiry checks it fronts always come from
     * Google's own verifier in production.
     */
    interface IdTokenVerification {
        GoogleIdToken verify(String idToken) throws Exception;
    }

    private final String clientId;
    private final String hostedDomain;
    private final IdTokenVerification verification;

    @Autowired
    public GoogleTokenService(
            @Value("${app.google.client-id:}") String clientId,
            SecurityProperties securityProperties) {
        this.clientId = clientId == null ? "" : clientId.trim();
        String domain = securityProperties.getGoogleHostedDomain();
        this.hostedDomain = domain == null ? "" : domain.trim().toLowerCase(Locale.ROOT);
        if (!this.clientId.isBlank()) {
            GoogleIdTokenVerifier verifier =
                    new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
                            .setAudience(Collections.singletonList(this.clientId))
                            .setIssuers(ACCEPTED_ISSUERS)
                            .build();
            this.verification = verifier::verify;
        } else {
            this.verification = null;
        }
    }

    GoogleTokenService(String clientId, String hostedDomain, IdTokenVerification verification) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.hostedDomain = hostedDomain == null ? "" : hostedDomain.trim().toLowerCase(Locale.ROOT);
        this.verification = verification;
    }

    /** Issuers this service accepts, exposed for configuration assertions in tests. */
    static List<String> acceptedIssuers() {
        return ACCEPTED_ISSUERS;
    }

    public boolean isEnabled() {
        return verification != null;
    }

    /** Public client id only. The OAuth client secret is never used or exposed by this flow. */
    public String getClientId() {
        return clientId;
    }

    public GoogleProfile verify(String idToken) {
        if (!isEnabled()) {
            throw ApiException.badRequest("Google sign-in is not configured on the server");
        }
        if (idToken == null || idToken.isBlank()) {
            throw ApiException.badRequest("Google credential is required");
        }
        GoogleIdToken token;
        try {
            token = verification.verify(idToken);
        } catch (Exception e) {
            // Do not surface library detail or any part of the token.
            throw ApiException.badRequest("Could not verify Google sign-in");
        }
        if (token == null) {
            throw ApiException.badRequest("Invalid Google token");
        }

        GoogleIdToken.Payload payload = token.getPayload();
        String subject = payload.getSubject();
        if (subject == null || subject.isBlank()) {
            throw ApiException.badRequest("Google token is missing an account identifier");
        }
        String email = payload.getEmail();
        if (email == null || email.isBlank()) {
            throw ApiException.badRequest("Google token is missing an email address");
        }
        if (!Boolean.TRUE.equals(payload.getEmailVerified())) {
            throw ApiException.badRequest("Google email is not verified");
        }
        if (!hostedDomain.isBlank()) {
            Object hd = payload.getHostedDomain();
            if (hd == null || !hostedDomain.equalsIgnoreCase(String.valueOf(hd))) {
                throw ApiException.forbidden("This Google account is not allowed to sign in");
            }
        }

        return new GoogleProfile(
                subject,
                email.trim().toLowerCase(Locale.ROOT),
                asString(payload.get("name")),
                asString(payload.get("picture"))
        );
    }

    private static String asString(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    public record GoogleProfile(String googleId, String email, String name, String pictureUrl) {}
}
