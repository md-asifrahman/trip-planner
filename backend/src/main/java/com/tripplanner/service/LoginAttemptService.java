package com.tripplanner.service;

import com.tripplanner.model.User;
import com.tripplanner.repository.UserRepository;
import com.tripplanner.security.SecurityAuditLogger;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Per-account failed-login bookkeeping.
 *
 * <p>These updates run in their own transaction ({@link Propagation#REQUIRES_NEW}). A failed login
 * ends by throwing, which rolls the caller's transaction back — so incrementing the counter inline
 * silently discarded it and the lockout never took effect.
 */
@Service
public class LoginAttemptService {

    static final int MAX_FAILED_ATTEMPTS = 5;
    static final int LOCK_MINUTES = 15;

    private final UserRepository userRepository;
    private final SecurityAuditLogger audit;

    public LoginAttemptService(UserRepository userRepository, SecurityAuditLogger audit) {
        this.userRepository = userRepository;
        this.audit = audit;
    }

    /** Records a failed attempt and locks the account for a bounded period once the limit is hit. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailure(String userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return;
        }
        int attempts = user.getFailedLoginAttempts() + 1;
        if (attempts >= MAX_FAILED_ATTEMPTS) {
            // Time-boxed: an attacker cannot deny service to an account indefinitely.
            user.setLockedUntil(Instant.now().plus(LOCK_MINUTES, ChronoUnit.MINUTES));
            user.setFailedLoginAttempts(0);
            audit.accountLocked(user.getId());
        } else {
            user.setFailedLoginAttempts(attempts);
        }
        userRepository.saveAndFlush(user);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordSuccess(String userId) {
        userRepository.findById(userId).ifPresent(user -> {
            if (user.getFailedLoginAttempts() != 0 || user.getLockedUntil() != null) {
                user.setFailedLoginAttempts(0);
                user.setLockedUntil(null);
                userRepository.saveAndFlush(user);
            }
        });
    }
}
