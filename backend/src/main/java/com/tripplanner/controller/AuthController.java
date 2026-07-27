package com.tripplanner.controller;

import com.tripplanner.dto.AuthDtos.*;
import com.tripplanner.security.AuthUtils;
import com.tripplanner.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/config")
    public AuthConfigResponse config() {
        return authService.config();
    }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/google")
    public AuthResponse google(@Valid @RequestBody GoogleLoginRequest request) {
        return authService.loginWithGoogle(request);
    }

    @GetMapping("/me")
    public UserResponse me() {
        return authService.me(AuthUtils.currentUser());
    }

    @PutMapping("/me")
    public UserResponse updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return authService.updateProfile(AuthUtils.currentUser(), request);
    }

    /** Returns a fresh token because changing the password revokes all previously issued ones. */
    @PutMapping("/me/password")
    public AuthResponse changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        return authService.changePassword(AuthUtils.currentUser(), request);
    }

    @PostMapping("/me/google")
    public UserResponse linkGoogle(@Valid @RequestBody LinkGoogleRequest request) {
        return authService.linkGoogle(AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/me/google")
    public UserResponse unlinkGoogle(@Valid @RequestBody UnlinkGoogleRequest request) {
        return authService.unlinkGoogle(AuthUtils.currentUser(), request);
    }

    /** Server-side sign-out: invalidates every access token issued for this account. */
    @PostMapping("/logout-all")
    public Map<String, String> logoutAll() {
        authService.revokeAllSessions(AuthUtils.currentUser());
        return Map.of("message", "All sessions signed out");
    }
}
