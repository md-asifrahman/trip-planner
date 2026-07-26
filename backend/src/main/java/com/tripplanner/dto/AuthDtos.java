package com.tripplanner.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 2, max = 80) String name,
            @NotBlank @Size(min = 10, max = 128) String password
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record GoogleLoginRequest(@NotBlank String idToken) {}

    public record AuthConfigResponse(boolean googleEnabled, String googleClientId) {}

    public record AuthResponse(String token, UserResponse user) {}

    public record UserResponse(String id, String email, String name, String avatarUrl, String authProvider) {}
}
