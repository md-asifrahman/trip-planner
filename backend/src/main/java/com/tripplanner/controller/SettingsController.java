package com.tripplanner.controller;

import com.tripplanner.dto.AdminDtos.AppSettingsResponse;
import com.tripplanner.service.AdminService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {

    private final AdminService adminService;

    public SettingsController(AdminService adminService) {
        this.adminService = adminService;
    }

    /** Public app defaults (currency, etc.) — safe for guests and signed-in users. */
    @GetMapping("/defaults")
    public AppSettingsResponse defaults() {
        return adminService.getSettings();
    }
}
