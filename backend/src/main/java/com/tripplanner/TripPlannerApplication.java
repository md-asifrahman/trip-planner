package com.tripplanner;

import com.tripplanner.config.DotEnvLoader;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

// Authentication is JWT-only (JwtAuthFilter), so Spring's default in-memory user with a generated
// password is never used; excluding it removes that dormant credential and its startup warning.
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@ConfigurationPropertiesScan
public class TripPlannerApplication {
    public static void main(String[] args) {
        DotEnvLoader.load();
        SpringApplication.run(TripPlannerApplication.class, args);
    }
}
