package com.tripplanner.security;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.tripplanner.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.util.Collections;

@Service
public class GoogleTokenService {

    private final String clientId;
    private final GoogleIdTokenVerifier verifier;

    public GoogleTokenService(@Value("${app.google.client-id:}") String clientId) {
        this.clientId = clientId == null ? "" : clientId.trim();
        if (!this.clientId.isBlank()) {
            this.verifier = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
                    .setAudience(Collections.singletonList(this.clientId))
                    .build();
        } else {
            this.verifier = null;
        }
    }

    public boolean isEnabled() {
        return verifier != null;
    }

    public String getClientId() {
        return clientId;
    }

    public GoogleProfile verify(String idToken) {
        if (!isEnabled()) {
            throw ApiException.badRequest("Google sign-in is not configured on the server");
        }
        try {
            GoogleIdToken token = verifier.verify(idToken);
            if (token == null) {
                throw ApiException.badRequest("Invalid Google token");
            }
            GoogleIdToken.Payload payload = token.getPayload();
            if (!Boolean.TRUE.equals(payload.getEmailVerified())) {
                throw ApiException.badRequest("Google email is not verified");
            }
            return new GoogleProfile(
                    payload.getSubject(),
                    payload.getEmail(),
                    (String) payload.get("name"),
                    (String) payload.get("picture")
            );
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw ApiException.badRequest("Could not verify Google sign-in");
        }
    }

    public record GoogleProfile(String googleId, String email, String name, String pictureUrl) {}
}
