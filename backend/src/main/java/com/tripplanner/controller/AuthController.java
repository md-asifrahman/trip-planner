package com.tripplanner.controller;

import com.tripplanner.dto.AuthDtos.*;
import com.tripplanner.security.AuthUtils;
import com.tripplanner.service.AuthService;
import com.tripplanner.service.PasswordResetService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final PasswordResetService passwordResetService;

    public AuthController(AuthService authService, PasswordResetService passwordResetService) {
        this.authService = authService;
        this.passwordResetService = passwordResetService;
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

    /**
     * Starts a password reset. Always 204, whether or not the address is registered — the
     * response must not disclose account existence.
     */
    @PostMapping("/password/forgot")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        passwordResetService.requestReset(request);
    }

    /** Lets the reset page detect an expired or spent link before asking for a password. */
    @GetMapping("/password/reset")
    public ResetTokenStatusResponse resetTokenStatus(@RequestParam("token") String token) {
        return new ResetTokenStatusResponse(passwordResetService.isTokenRedeemable(token));
    }

    /**
     * Redeems a reset link. Returns no session on purpose: the reset revokes every existing token
     * for the account, so the user signs in again with the new password.
     */
    @PostMapping("/password/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        passwordResetService.resetPassword(request);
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
