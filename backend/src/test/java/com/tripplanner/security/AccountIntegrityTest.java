package com.tripplanner.security;

import com.tripplanner.dto.AuthDtos.UpdateProfileRequest;
import com.tripplanner.exception.GlobalExceptionHandler;
import com.tripplanner.model.ExpenseSplit;
import com.tripplanner.model.User;
import com.tripplanner.repository.ExpenseSplitRepository;
import com.tripplanner.repository.UserRepository;
import com.tripplanner.service.AdminService;
import com.tripplanner.service.AuthService;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Account state that must survive concurrent requests, deletion, and oversized bodies. */
@SpringBootTest
@ActiveProfiles("test")
class AccountIntegrityTest {

    @Autowired private AuthService authService;
    @Autowired private AdminService adminService;
    @Autowired private UserRepository userRepository;
    @Autowired private ExpenseSplitRepository expenseSplitRepository;
    @Autowired private RequestSizeLimitFilter sizeLimitFilter;
    @Autowired private GlobalExceptionHandler exceptionHandler;

    private User persistUser(String prefix, boolean superAdmin) {
        User user = new User();
        user.setEmail(prefix + "-" + UUID.randomUUID().toString().substring(0, 8) + "@example.test");
        user.setName(prefix);
        user.setAuthProvider("LOCAL");
        user.setPassword("old-hash");
        user.setSuperAdmin(superAdmin);
        return userRepository.saveAndFlush(user);
    }

    @Test
    @DisplayName("a profile save holding a stale account cannot undo a password reset or freeze")
    void staleProfileUpdateDoesNotRestoreOldCredentials() {
        User user = persistUser("victim", false);
        // What the authentication filter put in the security context before the request ran.
        User stale = userRepository.findById(user.getId()).orElseThrow();

        // Meanwhile a password reset and an admin freeze commit.
        User fresh = userRepository.findById(user.getId()).orElseThrow();
        fresh.setPassword("new-hash");
        fresh.revokeExistingSessions();
        Instant revokedAt = fresh.getSessionsValidFrom();
        userRepository.saveAndFlush(fresh);

        assertThatThrownBy(() -> {
            User frozen = userRepository.findById(user.getId()).orElseThrow();
            frozen.setFrozen(true);
            userRepository.saveAndFlush(frozen);
            // The stale request then saves the profile.
            authService.updateProfile(stale, new UpdateProfileRequest("Renamed", null));
        }).hasMessageContaining("frozen");

        User after = userRepository.findById(user.getId()).orElseThrow();
        assertThat(after.getPassword()).isEqualTo("new-hash");
        assertThat(after.getSessionsValidFrom()).isEqualTo(revokedAt);
        assertThat(after.isFrozen()).isTrue();

        // Unfrozen, the update applies to the current row and writes only the profile fields.
        after.setFrozen(false);
        userRepository.saveAndFlush(after);
        authService.updateProfile(stale, new UpdateProfileRequest("Renamed", null));
        User renamed = userRepository.findById(user.getId()).orElseThrow();
        assertThat(renamed.getName()).isEqualTo("Renamed");
        assertThat(renamed.getPassword()).isEqualTo("new-hash");
        assertThat(renamed.getSessionsValidFrom()).isEqualTo(revokedAt);
    }

    @Test
    @DisplayName("an admin can delete a user who has saved expense splits (ADM-09)")
    void deletingAUserWithSavedSplits() {
        User admin = persistUser("admin", true);
        User target = persistUser("splitter", false);
        ExpenseSplit split = new ExpenseSplit();
        split.setUser(target);
        split.setTitle("Dinner");
        expenseSplitRepository.saveAndFlush(split);

        adminService.deleteUser(admin, target.getId());

        assertThat(userRepository.findById(target.getId())).isEmpty();
        assertThat(expenseSplitRepository.findById(split.getId())).isEmpty();
    }

    @Test
    @DisplayName("a body with no Content-Length (chunked) is still cut off at the limit (SEC-09)")
    void chunkedBodyIsLimited() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/trips") {
            @Override
            public long getContentLengthLong() {
                return -1; // what a Transfer-Encoding: chunked request reports
            }

            @Override
            public int getContentLength() {
                return -1;
            }
        };
        request.setContent(new byte[3 * 1024 * 1024]);

        FilterChain readsBody = (req, res) -> req.getInputStream().readAllBytes();
        assertThatThrownBy(() -> sizeLimitFilter.doFilter(request, new MockHttpServletResponse(), readsBody))
                .isInstanceOf(RequestSizeLimitFilter.RequestBodyTooLargeException.class);

        // Spring wraps the read failure; the handler must still answer 413, not 400.
        var wrapped = new HttpMessageNotReadableException("I/O error",
                new RequestSizeLimitFilter.RequestBodyTooLargeException(),
                new MockHttpInputMessage(new byte[0]));
        assertThat(exceptionHandler.handleBadRequest(wrapped).getStatusCode())
                .isEqualTo(HttpStatus.PAYLOAD_TOO_LARGE);

        MockHttpServletRequest small = new MockHttpServletRequest("POST", "/api/trips");
        small.setContent(new byte[1024]);
        sizeLimitFilter.doFilter(small, new MockHttpServletResponse(), readsBody);
    }
}
