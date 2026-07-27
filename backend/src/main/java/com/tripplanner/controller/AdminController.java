package com.tripplanner.controller;

import com.tripplanner.dto.AdminDtos.*;
import com.tripplanner.security.AuthUtils;
import com.tripplanner.service.AdminService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/settings")
    public AppSettingsResponse getSettings() {
        adminService.requireSuperAdmin(AuthUtils.currentUser());
        return adminService.getSettings();
    }

    @PutMapping("/settings")
    public AppSettingsResponse updateSettings(@Valid @RequestBody UpdateAppSettingsRequest request) {
        return adminService.updateSettings(AuthUtils.currentUser(), request);
    }

    @GetMapping("/users")
    public AdminUsersResponse listUsers() {
        return adminService.listUsers(AuthUtils.currentUser());
    }

    @PostMapping("/users")
    public AdminUserResponse createUser(@Valid @RequestBody AdminCreateUserRequest request) {
        return adminService.createUser(AuthUtils.currentUser(), request);
    }

    @PutMapping("/users/{userId}/freeze")
    public AdminUserResponse freezeUser(
            @PathVariable String userId,
            @Valid @RequestBody FreezeUserRequest request
    ) {
        return adminService.setFrozen(AuthUtils.currentUser(), userId, Boolean.TRUE.equals(request.frozen()));
    }

    @DeleteMapping("/users/{userId}")
    public Map<String, String> deleteUser(@PathVariable String userId) {
        adminService.deleteUser(AuthUtils.currentUser(), userId);
        return Map.of("message", "deleted");
    }
}
