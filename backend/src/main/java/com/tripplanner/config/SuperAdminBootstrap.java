package com.tripplanner.config;

import com.tripplanner.model.AppSetting;
import com.tripplanner.model.User;
import com.tripplanner.repository.AppSettingRepository;
import com.tripplanner.repository.UserRepository;
import com.tripplanner.service.AdminService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@Order(2)
public class SuperAdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SuperAdminBootstrap.class);

    private final UserRepository userRepository;
    private final AppSettingRepository appSettingRepository;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;
    private final String name;

    public SuperAdminBootstrap(
            UserRepository userRepository,
            AppSettingRepository appSettingRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.super-admin.email:}") String email,
            @Value("${app.super-admin.password:}") String password,
            @Value("${app.super-admin.name:Super Admin}") String name
    ) {
        this.userRepository = userRepository;
        this.appSettingRepository = appSettingRepository;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.password = password;
        this.name = name;
    }

    @Override
    public void run(ApplicationArguments args) {
        ensureDefaultCurrency();
        ensureGoogleLoginSetting();
        ensureSuperAdmin();
    }

    private void ensureDefaultCurrency() {
        if (appSettingRepository.findById(AdminService.DEFAULT_CURRENCY_KEY).isEmpty()) {
            appSettingRepository.save(new AppSetting(
                    AdminService.DEFAULT_CURRENCY_KEY,
                    AdminService.FALLBACK_CURRENCY
            ));
            log.info("Seeded default currency {}", AdminService.FALLBACK_CURRENCY);
        }
    }

    private void ensureGoogleLoginSetting() {
        if (appSettingRepository.findById(AdminService.GOOGLE_LOGIN_ENABLED_KEY).isEmpty()) {
            appSettingRepository.save(new AppSetting(
                    AdminService.GOOGLE_LOGIN_ENABLED_KEY,
                    String.valueOf(AdminService.FALLBACK_GOOGLE_LOGIN_ENABLED)
            ));
            log.info("Seeded Google login enabled={}", AdminService.FALLBACK_GOOGLE_LOGIN_ENABLED);
        }
    }

    private void ensureSuperAdmin() {
        if (email == null || email.isBlank()) {
            log.info("SUPER_ADMIN_EMAIL not set — skip super admin bootstrap");
            return;
        }
        String normalized = email.trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalized).orElse(null);
        if (user == null) {
            if (password == null || password.isBlank()) {
                log.warn("SUPER_ADMIN_EMAIL set but SUPER_ADMIN_PASSWORD missing — cannot create admin");
                return;
            }
            user = new User();
            user.setEmail(normalized);
            user.setName(name != null && !name.isBlank() ? name.trim() : "Super Admin");
            user.setPassword(passwordEncoder.encode(password));
            user.setAuthProvider("LOCAL");
            user.setSuperAdmin(true);
            user.setFrozen(false);
            userRepository.save(user);
            log.info("Created super admin account for {}", normalized);
            return;
        }
        if (!user.isSuperAdmin()) {
            user.setSuperAdmin(true);
            user.setFrozen(false);
            userRepository.save(user);
            log.info("Promoted {} to super admin", normalized);
        }
    }
}
