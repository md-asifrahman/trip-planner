package com.tripplanner.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripplanner.model.User;
import com.tripplanner.repository.TripRepository;
import com.tripplanner.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Base class for security tests. Exercises the real filter chain, controllers, services and JPA
 * persistence; only outbound Google verification is stubbed in the tests that need it.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class SecurityTestSupport {

    protected static final String STRONG_PASSWORD = "Wander!Trail42";

    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper json;
    @Autowired protected UserRepository userRepository;
    @Autowired protected TripRepository tripRepository;
    @Autowired protected PasswordEncoder passwordEncoder;
    @Autowired protected JwtService jwtService;
    @Autowired protected AuthRateLimitFilter rateLimitFilter;

    @BeforeEach
    void resetData() {
        // Trips first: trip_members references users, so accounts cannot be removed while
        // memberships exist.
        tripRepository.deleteAll();
        userRepository.deleteAll();
        // The limiter is per-JVM state shared by every test in this context.
        rateLimitFilter.clear();
    }

    protected String uniqueEmail(String prefix) {
        return prefix + "-" + UUID.randomUUID().toString().substring(0, 8) + "@example.test";
    }

    protected MockHttpServletRequestBuilder postJson(String path, Object body) throws Exception {
        return post(path)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body));
    }

    /** Creates a persisted account directly, bypassing HTTP, for authorization scenarios. */
    protected User persistUser(String email, String password, boolean superAdmin, boolean frozen) {
        User user = new User();
        user.setEmail(email.toLowerCase());
        user.setName("Test User");
        user.setPassword(password == null ? null : passwordEncoder.encode(password));
        user.setAuthProvider(password == null ? "GOOGLE" : "LOCAL");
        user.setSuperAdmin(superAdmin);
        user.setFrozen(frozen);
        if (password == null) {
            user.setGoogleId("google-" + UUID.randomUUID());
        }
        return userRepository.saveAndFlush(user);
    }

    protected String tokenFor(User user) {
        return jwtService.generateAccessToken(user.getId(), user.sessionEpochMs());
    }

    protected String bearer(User user) {
        return "Bearer " + tokenFor(user);
    }
}
