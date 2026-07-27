package com.tripplanner.security;

import com.tripplanner.model.User;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** CORS allowlisting, security headers and error-response hygiene. */
class BrowserSecurityTest extends SecurityTestSupport {

    @Test
    @DisplayName("an allowlisted origin gets a specific Access-Control-Allow-Origin, never a wildcard")
    void allowedOriginIsEchoedExactly() throws Exception {
        mvc.perform(options("/api/auth/login")
                        .header("Origin", "https://app.example.com")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "https://app.example.com"));
    }

    @Test
    @DisplayName("an unlisted origin is refused and never reflected")
    void unknownOriginIsRejected() throws Exception {
        var result = mvc.perform(options("/api/auth/login")
                        .header("Origin", "https://evil.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andReturn();

        assertThat(result.getResponse().getStatus()).isEqualTo(403);
        assertThat(result.getResponse().getHeader("Access-Control-Allow-Origin")).isNull();
    }

    @Test
    @DisplayName("credentialed CORS is not enabled, so no ambient credential can be replayed")
    void credentialsAreNotAllowed() throws Exception {
        var result = mvc.perform(options("/api/auth/login")
                        .header("Origin", "https://app.example.com")
                        .header("Access-Control-Request-Method", "POST"))
                .andReturn();

        assertThat(result.getResponse().getHeader("Access-Control-Allow-Credentials")).isNull();
    }

    @Test
    @DisplayName("API responses carry restrictive browser security headers")
    void securityHeadersArePresent() throws Exception {
        mvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().string("Content-Security-Policy",
                        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"))
                .andExpect(header().exists("Permissions-Policy"));
    }

    @Test
    @DisplayName("HSTS is not advertised when the deployment is not marked production")
    void hstsOnlyInProduction() throws Exception {
        mvc.perform(get("/api/health"))
                .andExpect(header().doesNotExist("Strict-Transport-Security"));
    }

    @Test
    @DisplayName("every response carries a correlation id")
    void requestIdIsReturned() throws Exception {
        mvc.perform(get("/api/health"))
                .andExpect(header().exists("X-Request-Id"));
    }

    @Test
    @DisplayName("the health endpoint reveals nothing about the deployment")
    void healthIsMinimal() throws Exception {
        String body = mvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertThat(body).isEqualTo("{\"status\":\"ok\"}");
    }

    @Test
    @DisplayName("malformed JSON produces a generic error, not a parser trace")
    void malformedJsonIsGeneric() throws Exception {
        String body = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/auth/login")
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"email\": "))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();

        assertThat(body).isEqualTo("{\"message\":\"Request could not be processed\"}");
        assertThat(body).doesNotContain("com.fasterxml").doesNotContain("Exception");
    }

    @Test
    @DisplayName("oversized request bodies are refused before parsing")
    void oversizedBodyRejected() throws Exception {
        String huge = "{\"email\":\"a@b.test\",\"password\":\"" + "x".repeat(3_000_000) + "\"}";

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/auth/login")
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(huge))
                .andExpect(status().isPayloadTooLarge());
    }

    @Test
    @DisplayName("injection payloads are stored as inert data, not executed or reflected as errors")
    void injectionPayloadsAreInert() throws Exception {
        User user = persistUser(uniqueEmail("inject"), STRONG_PASSWORD, false, false);

        for (String payload : new String[]{
                "Robert'); DROP TABLE users;--",
                "' OR '1'='1",
                "<script>alert(1)</script>",
                "../../etc/passwd"}) {
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                            .put("/api/auth/me")
                            .header("Authorization", bearer(user))
                            .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of("name", payload))))
                    .andExpect(status().isOk())
                    // Stored verbatim and JSON-encoded on the way out; no SQL error, no HTML context.
                    .andExpect(jsonPath("$.name").value(payload));
        }

        // The table still exists and the account is intact.
        assertThat(userRepository.findById(user.getId())).isPresent();
    }

    @Test
    @DisplayName("login with an injection payload fails without leaking database detail")
    void loginInjectionIsGeneric() throws Exception {
        // A malformed address is stopped by validation; a well-formed one reaches the
        // parameterized lookup and returns the generic credential error. Neither reveals SQL.
        String malformed = mvc.perform(postJson("/api/auth/login",
                        Map.of("email", "admin@example.test' OR '1'='1", "password", "anything")))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();

        mvc.perform(postJson("/api/auth/login",
                        Map.of("email", "or1eq1@example.test", "password", "' OR '1'='1' --")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        assertThat(malformed).doesNotContainIgnoringCase("sql")
                .doesNotContainIgnoringCase("syntax")
                .doesNotContainIgnoringCase("hibernate");
    }
}
