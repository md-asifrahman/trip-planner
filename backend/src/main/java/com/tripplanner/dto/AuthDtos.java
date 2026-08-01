package com.tripplanner.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public class AuthDtos {

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 2, max = 80) String name,
            @NotBlank @Size(min = 10, max = 128) String password
    ) {}

    public record LoginRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 128) String password
    ) {}

    public record GoogleLoginRequest(@NotBlank @Size(max = 4096) String idToken) {}

    public record AuthConfigResponse(boolean googleEnabled, String googleClientId) {}

    public record AuthResponse(String token, UserResponse user) {}

    /**
     * Public projection of an account. Deliberately excludes the password hash, Google subject id,
     * lockout counters and the session epoch.
     */
    public record UserResponse(
            String id,
            String email,
            String name,
            String avatarUrl,
            String authProvider,
            Instant createdAt,
            boolean superAdmin,
            boolean frozen,
            boolean hasPassword,
            boolean googleLinked
    ) {}

    public record UpdateProfileRequest(
            @NotBlank @Size(min = 2, max = 80) String name,
            @Size(max = 700_000) String avatarUrl
    ) {}

    /**
     * {@code currentPassword} is required whenever the account already has one. It may be omitted
     * only when a Google-only account is setting its first password.
     */
    public record ChangePasswordRequest(
            @Size(max = 128) String currentPassword,
            @NotBlank @Size(min = 10, max = 128) String newPassword
    ) {}

    /**
     * Starts a password reset. The response is deliberately identical whether or not the address
     * is registered, so this carries no hint of account existence.
     */
    public record ForgotPasswordRequest(
            @NotBlank @Email @Size(max = 254) String email
    ) {}

    /** Redeems a reset link. The token arrives from the emailed URL, never from a session. */
    public record ResetPasswordRequest(
            @NotBlank @Size(max = 200) String token,
            @NotBlank @Size(min = 10, max = 128) String newPassword
    ) {}

    /** Whether a reset link is still usable, so the page can say so before asking for a password. */
    public record ResetTokenStatusResponse(boolean valid) {}

    /** Links a Google identity to the signed-in account. Re-authentication is required. */
    public record LinkGoogleRequest(
            @NotBlank @Size(max = 4096) String idToken,
            @Size(max = 128) String currentPassword
    ) {}

    /** Unlinking is only possible when a password remains as a login method. */
    public record UnlinkGoogleRequest(
            @NotBlank @Size(max = 128) String currentPassword
    ) {}
}
