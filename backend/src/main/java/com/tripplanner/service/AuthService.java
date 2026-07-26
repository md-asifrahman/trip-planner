package com.tripplanner.service;

import com.tripplanner.dto.AuthDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.User;
import com.tripplanner.repository.UserRepository;
import com.tripplanner.security.GoogleTokenService;
import com.tripplanner.security.JwtService;
import com.tripplanner.security.PasswordPolicy;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class AuthService {

    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final int LOCK_MINUTES = 15;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final PasswordPolicy passwordPolicy;
    private final GoogleTokenService googleTokenService;

    /** Dummy hash so missing-user logins take similar time to real ones. */
    private final String timingPadHash;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            PasswordPolicy passwordPolicy,
            GoogleTokenService googleTokenService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.passwordPolicy = passwordPolicy;
        this.googleTokenService = googleTokenService;
        this.timingPadHash = passwordEncoder.encode("timing-pad-not-a-real-password");
    }

    public AuthConfigResponse config() {
        return new AuthConfigResponse(
                googleTokenService.isEnabled(),
                googleTokenService.isEnabled() ? googleTokenService.getClientId() : null
        );
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        passwordPolicy.validate(request.password());
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("Email already registered");
        }
        User user = new User();
        user.setEmail(email);
        user.setName(request.name().trim());
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setAuthProvider("LOCAL");
        userRepository.save(user);
        return toAuth(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);

        if (user == null) {
            passwordEncoder.matches(request.password(), timingPadHash);
            throw ApiException.badRequest("Invalid email or password");
        }

        assertNotLocked(user);

        if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw ApiException.badRequest("This account uses Google sign-in. Please continue with Google.");
        }

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            registerFailedAttempt(user);
            throw ApiException.badRequest("Invalid email or password");
        }

        clearLock(user);
        return toAuth(user);
    }

    @Transactional
    public AuthResponse loginWithGoogle(GoogleLoginRequest request) {
        GoogleTokenService.GoogleProfile profile = googleTokenService.verify(request.idToken());
        String email = normalizeEmail(profile.email());

        User user = userRepository.findByGoogleId(profile.googleId())
                .or(() -> userRepository.findByEmailIgnoreCase(email))
                .orElse(null);

        if (user == null) {
            user = new User();
            user.setEmail(email);
            user.setName(profile.name() != null && !profile.name().isBlank() ? profile.name() : email.split("@")[0]);
            user.setGoogleId(profile.googleId());
            user.setAvatarUrl(profile.pictureUrl());
            user.setAuthProvider("GOOGLE");
            user.setPassword(null);
            userRepository.save(user);
        } else {
            assertNotLocked(user);
            if (user.getGoogleId() == null) {
                user.setGoogleId(profile.googleId());
                user.setAuthProvider(user.getPassword() != null ? "BOTH" : "GOOGLE");
            }
            if (profile.pictureUrl() != null) {
                user.setAvatarUrl(profile.pictureUrl());
            }
            if (profile.name() != null && !profile.name().isBlank()) {
                user.setName(profile.name());
            }
            clearLock(user);
            userRepository.save(user);
        }

        return toAuth(user);
    }

    public UserResponse me(User user) {
        return toUser(user);
    }

    private void assertNotLocked(User user) {
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(Instant.now())) {
            long minutes = Math.max(1, ChronoUnit.MINUTES.between(Instant.now(), user.getLockedUntil()));
            throw new ApiException(
                    "Account temporarily locked after too many failed attempts. Try again in about " + minutes + " minute(s).",
                    HttpStatus.TOO_MANY_REQUESTS
            );
        }
    }

    private void registerFailedAttempt(User user) {
        int attempts = user.getFailedLoginAttempts() + 1;
        user.setFailedLoginAttempts(attempts);
        if (attempts >= MAX_FAILED_ATTEMPTS) {
            user.setLockedUntil(Instant.now().plus(LOCK_MINUTES, ChronoUnit.MINUTES));
            user.setFailedLoginAttempts(0);
        }
        userRepository.save(user);
    }

    private void clearLock(User user) {
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        userRepository.save(user);
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private AuthResponse toAuth(User user) {
        String token = jwtService.generateToken(user.getId(), user.getEmail());
        return new AuthResponse(token, toUser(user));
    }

    private UserResponse toUser(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getName(), user.getAvatarUrl(), user.getAuthProvider());
    }
}
