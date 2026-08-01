package com.tripplanner.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public class AdminDtos {

    public record AppSettingsResponse(
            String defaultCurrency,
            boolean googleLoginEnabled,
            boolean googleConfigured
    ) {}

    public record UpdateAppSettingsRequest(
            @NotBlank @Size(min = 1, max = 16) String defaultCurrency,
            @NotNull Boolean googleLoginEnabled
    ) {}

    public record AdminUserResponse(
            String id,
            String email,
            String name,
            String authProvider,
            Instant createdAt,
            boolean superAdmin,
            boolean frozen
    ) {}

    public record AdminCreateUserRequest(
            @NotBlank @Size(min = 2, max = 80) String name,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 10, max = 128) String password
    ) {}

    public record FreezeUserRequest(@NotNull Boolean frozen) {}

    public record AdminUsersResponse(List<AdminUserResponse> users) {}
}
